import { useCallback, useEffect, useMemo, useState } from 'react'
import CartPanel from '../components/CartPanel'
import ChatPanel from '../components/ChatPanel'
import ProfileDialog from '../components/ProfileDialog'
import Sidebar from '../components/Sidebar'
import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'
import {
  cancelOrder as cancelOrderRequest,
  chatWithGenie,
  getApiErrorMessage,
  getOrders,
} from '../services/api'

function makeMessage(role, content, extra = {}) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    role,
    content,
    time: new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(new Date()),
    ...extra,
  }
}

function readSavedMessages(key, firstName) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null')
    if (Array.isArray(saved) && saved.length) return saved
  } catch {
    localStorage.removeItem(key)
  }
  return [makeMessage(
    'assistant',
    `Hey ${firstName}, I’m Genie — here to help you find something lovely to eat. Tell me what you’re craving, and I’ll take care of the details.`,
  )]
}

export default function GenieWorkspace() {
  const { user, logout, saveProfile } = useAuth()
  const { refreshCart, clearCart } = useCart()
  const conversationKey = `twiggy-genie-conversation-${user.id}`
  const messagesKey = `twiggy-genie-messages-${user.id}`
  const [conversationId, setConversationId] = useState(
    () => localStorage.getItem(conversationKey) || '',
  )
  const [messages, setMessages] = useState(
    () => readSavedMessages(messagesKey, user.name.split(/\s+/)[0]),
  )
  const [busy, setBusy] = useState(false)
  const [orders, setOrders] = useState([])
  const [selectedOrderId, setSelectedOrderId] = useState('')
  const [profileOpen, setProfileOpen] = useState(false)
  const [preview, setPreview] = useState(null)
  const [highValueSecondConfirmation, setHighValueSecondConfirmation] = useState(false)
  const [workspaceError, setWorkspaceError] = useState('')

  useEffect(() => {
    localStorage.setItem(messagesKey, JSON.stringify(messages.slice(-80)))
  }, [messages, messagesKey])

  useEffect(() => {
    if (conversationId) localStorage.setItem(conversationKey, conversationId)
    else localStorage.removeItem(conversationKey)
  }, [conversationId, conversationKey])

  const refreshOrders = useCallback(async () => {
    const response = await getOrders()
    const nextOrders = response.data.data
    setOrders(nextOrders)
    setSelectedOrderId((selected) =>
      selected && nextOrders.some((order) => order.orderId === selected)
        ? selected
        : nextOrders[0]?.orderId || '',
    )
    return nextOrders
  }, [])

  useEffect(() => {
    let active = true
    const loadOrders = () => getOrders()
      .then((response) => {
        if (!active) return
        const nextOrders = response.data.data
        setOrders(nextOrders)
        setSelectedOrderId((selected) =>
          selected && nextOrders.some((order) => order.orderId === selected)
            ? selected
            : nextOrders[0]?.orderId || '',
        )
      })
      .catch((requestError) => {
        if (active) setWorkspaceError(getApiErrorMessage(requestError))
      })
    loadOrders()
    const timer = window.setInterval(loadOrders, 12000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  const selectedOrder = useMemo(
    () => orders.find((order) => order.orderId === selectedOrderId) || null,
    [orders, selectedOrderId],
  )

  const sendMessage = useCallback(async (text) => {
    if (busy) return
    setBusy(true)
    setWorkspaceError('')
    setMessages((current) => [...current, makeMessage('user', text)])
    try {
      const response = await chatWithGenie({
        conversationId: conversationId || undefined,
        message: text,
      })
      const result = response.data.data
      if (result.conversationId) setConversationId(result.conversationId)
      setMessages((current) => [...current, makeMessage('assistant', result.message, {
        toolTrace: result.toolTrace || [],
      })])

      if (result.preview) {
        setPreview(result.preview)
        setHighValueSecondConfirmation(
          result.message.toLowerCase().includes('needs a second confirmation'),
        )
      }
      if (result.order?.status === 'PLACED') {
        setPreview(null)
        setHighValueSecondConfirmation(false)
        setSelectedOrderId(result.order.orderId)
        try {
          await clearCart()
        } catch {
          setWorkspaceError('Your order was placed, but we could not clear the cart. Please review it before ordering again.')
        }
        await refreshOrders().catch((requestError) => {
          setWorkspaceError(getApiErrorMessage(requestError))
        })
      }
      await refreshCart().catch((requestError) => {
        setWorkspaceError(getApiErrorMessage(requestError))
      })
    } catch (requestError) {
      const message = getApiErrorMessage(requestError)
      const toolTrace = requestError.response?.data?.toolTrace || []
      setWorkspaceError(message)
      setMessages((current) => [...current, makeMessage(
        'assistant',
        `I couldn’t reach the ordering service just now. ${message}`,
        { toolTrace },
      )])
    } finally {
      setBusy(false)
    }
  }, [busy, conversationId, clearCart, refreshCart, refreshOrders])

  function startNewChat() {
    setConversationId('')
    setMessages([makeMessage(
      'assistant',
      `Hey ${user.name.split(/\s+/)[0]}, I’m Genie — here to help you find something lovely to eat. Tell me what you’re craving, and I’ll take care of the details.`,
    )])
    setPreview(null)
    setHighValueSecondConfirmation(false)
    setWorkspaceError('')
  }

  useEffect(() => {
    function handleShortcut(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        startNewChat()
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  })

  async function handleCancelOrder(order) {
    if (!window.confirm(`Cancel order from ${order.restaurant.name}?`)) return
    setWorkspaceError('')
    try {
      await cancelOrderRequest(order.orderId)
      await refreshOrders()
    } catch (requestError) {
      setWorkspaceError(getApiErrorMessage(requestError))
    }
  }

  async function handleLogout() {
    try {
      await logout()
    } catch (requestError) {
      setWorkspaceError(getApiErrorMessage(requestError))
    }
  }

  return (
    <div className="workspace-shell">
      <Sidebar
        user={user}
        orders={orders}
        selectedOrderId={selectedOrderId}
        onNewChat={startNewChat}
        onOpenProfile={() => setProfileOpen(true)}
        onSelectOrder={setSelectedOrderId}
        onLogout={handleLogout}
      />
      <ChatPanel user={user} messages={messages} busy={busy} onSend={sendMessage} />
      <CartPanel
        preview={preview}
        highValueSecondConfirmation={highValueSecondConfirmation}
        selectedOrder={selectedOrder}
        busy={busy}
        onPreview={() => sendMessage('Preview my order')}
        onConfirm={() => sendMessage('confirm order')}
        onCancelOrder={handleCancelOrder}
        onCartChanged={() => {
          setPreview(null)
          setHighValueSecondConfirmation(false)
        }}
      />

      {workspaceError && (
        <div className="workspace-alert" role="alert">
          <span>{workspaceError}</span>
          <button type="button" onClick={() => setWorkspaceError('')} aria-label="Dismiss">×</button>
        </div>
      )}
      {profileOpen && (
        <ProfileDialog
          user={user}
          onClose={() => setProfileOpen(false)}
          onSave={saveProfile}
        />
      )}
    </div>
  )
}
