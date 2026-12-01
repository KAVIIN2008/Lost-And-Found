import { useState } from 'react'
import { Box, Menu, UserRound, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

const navigation = [
  { label: 'Home', to: '/' },
  { label: 'Lost Items', to: '/lost' },
  { label: 'Found Items', to: '/found' },
]

function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { pathname } = useLocation()

  const closeMenu = () => setIsMenuOpen(false)
  const isActiveLink = (to) => pathname === to

  return (
    <header className="site-header">
      <div className="navbar page-width">
        <Link className="brand" to="/" aria-label="CampusFind home" onClick={closeMenu}>
          <span className="brand-mark" aria-hidden="true">
            <Box />
          </span>
          <span className="brand-copy">
            <span className="brand-name">CampusFind</span>
            <span className="brand-subtitle">Campus Lost &amp; Found Network</span>
          </span>
        </Link>

        <nav className="desktop-nav" aria-label="Main navigation">
          {navigation.map(({ label, to }) => (
            <Link
              key={label}
              to={to}
              aria-current={isActiveLink(to) ? 'page' : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="header-actions">
          <button
            className="login-button"
            type="button"
            aria-label="Login (coming soon)"
            title="Sign-in is not available yet"
          >
            <UserRound aria-hidden="true" />
            Login
          </button>
        </div>

        <button
          className="menu-toggle"
          type="button"
          aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={isMenuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          {isMenuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>

      {isMenuOpen && (
        <nav className="mobile-nav page-width" id="mobile-navigation" aria-label="Mobile navigation">
          {navigation.map(({ label, to }) => (
            <Link
              key={label}
              to={to}
              aria-current={isActiveLink(to) ? 'page' : undefined}
              onClick={closeMenu}
            >
              {label}
            </Link>
          ))}
          <button
            className="login-button"
            type="button"
            aria-label="Login (coming soon)"
            title="Sign-in is not available yet"
          >
            <UserRound aria-hidden="true" />
            Login
          </button>
        </nav>
      )}
    </header>
  )
}

export default Navbar
