import HomePage from './pages/HomePage'
import { CartProvider } from './context/CartProvider'
import './App.css'

function App() {
  return (
    <CartProvider>
      <HomePage />
    </CartProvider>
  )
}

export default App
