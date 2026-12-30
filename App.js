import React from 'react'
import './src/i18n'
import Navigation from './src/navigation/Navigation'
import { installApiLanguageHeader } from './src/helpers/ApiLanguage'
import { CartProvider } from './src/context/CartContext'
import { WishlistProvider } from './src/context/WishlistContext'
import { CurrencyProvider } from './src/context/CurrencyContext'

installApiLanguageHeader()

const App = () => {
  return (
    <CurrencyProvider>
      <CartProvider>
        <WishlistProvider>
          <Navigation />
        </WishlistProvider>
      </CartProvider>
    </CurrencyProvider>
  )
}

export default App
