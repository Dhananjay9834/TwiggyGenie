import { useEffect, useRef, useState } from 'react'
import ToolTrace from './ToolTrace'

const suggestions = [
  'Something spicy, vegetarian and under ₹300',
  'Find me a Jain-friendly dinner',
  'Show me cheaper options',
]

function MessageBubble({ message }) {
  const isAssistant = message.role === 'assistant'
  return (
    <article className={`message-row ${isAssistant ? 'assistant-message' : 'user-message'}`}>
      {isAssistant && <span className="genie-avatar" aria-hidden="true">t</span>}
      <div className="message-content">
        <div className="message-author">{isAssistant ? 'Genie' : 'You'} <span>{message.time}</span></div>
        <div className={`message-bubble ${isAssistant ? 'assistant-bubble' : 'user-bubble'}`}>
          <p>{message.content}</p>
        </div>
        {isAssistant && <ToolTrace items={message.toolTrace} />}
      </div>
      {!isAssistant && <span className="user-message-avatar" aria-hidden="true">you</span>}
    </article>
  )
}

export default function ChatPanel({ user, messages, busy, onSend }) {
  const [draft, setDraft] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, busy])

  async function submit(event) {
    event.preventDefault()
    const message = draft.trim()
    if (!message || busy) return
    setDraft('')
    await onSend(message)
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  return (
    <main className="chat-column">
      <header className="chat-topbar">
        <div className="chat-title-wrap">
          <span className="genie-avatar topbar-avatar" aria-hidden="true">t</span>
          <div><h1>Your Genie</h1><p><span className="online-dot" /> Ready to make something lovely</p></div>
        </div>
        <div className="profile-quick-facts">
          <span className="diet-pill"><span className="diet-marker is-veg"><span /></span>{user.diet}</span>
          {user.defaultBudget > 0 && <span className="budget-pill">Up to ₹{user.defaultBudget}</span>}
        </div>
      </header>

      <section className="chat-scroll-area" aria-label="Conversation">
        <div className="chat-date-divider"><span>TODAY</span></div>
        <div className="welcome-note">
          <span className="welcome-sparkle" aria-hidden="true">✦</span>
          <div><strong>Hey {user.name.split(/\s+/)[0]}, what sounds good?</strong><p>Tell me what you’re craving, and I’ll find something that fits your taste and your table.</p></div>
        </div>
        {messages.map((message) => <MessageBubble key={message.id} message={message} />)}
        {messages.length <= 1 && (
          <div className="suggestion-block">
            <span className="workspace-eyebrow">A FEW IDEAS TO GET YOU STARTED</span>
            <div className="suggestion-chips">
              {suggestions.map((suggestion) => (
                <button type="button" key={suggestion} onClick={() => onSend(suggestion)} disabled={busy}>{suggestion}<span aria-hidden="true">↗</span></button>
              ))}
            </div>
          </div>
        )}
        {busy && (
          <div className="message-row assistant-message" role="status" aria-live="polite">
            <span className="genie-avatar" aria-hidden="true">t</span>
            <div className="message-content">
              <div className="message-author">Genie <span>thinking</span></div>
              <div className="typing-bubble"><i /><i /><i /></div>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </section>

      <div className="chat-compose-wrap">
        <form className="chat-compose" onSubmit={submit}>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Tell Genie what you’re in the mood for..."
            aria-label="Message Genie"
            rows={1}
            maxLength={2000}
            disabled={busy}
          />
          <button className="send-button" type="submit" disabled={busy || !draft.trim()} aria-label="Send message">
            {busy ? <span className="send-spinner" /> : <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12 20 4l-5 16-3-7-8-1Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="m12 13 8-9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>}
          </button>
        </form>
        <div className="compose-footnote"><span>↵ to send</span><span>Genie checks every dish against your preferences</span></div>
      </div>
    </main>
  )
}
