import AuthScreen from './components/AuthScreen'
import { AuthProvider } from './context/AuthProvider'
import { useAuth } from './hooks/useAuth'
import { CartProvider } from './context/CartProvider'
import GenieWorkspace from './pages/GenieWorkspace'
import './App.css'
import './workspace.css'

function AppContent() {
  const { user, ready } = useAuth()
  if (!ready) {
    return <div className="app-loading"><span className="button-spinner" />Preparing your table...</div>
  }
  if (!user) return <AuthScreen />

  return (
    <CartProvider key={user.id} userId={user.id}>
      <GenieWorkspace />
    </CartProvider>
  )
}

function App() {
  return <AuthProvider><AppContent /></AuthProvider>
}

export default App
