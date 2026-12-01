import { useState } from 'react'
import { Box, Menu, UserRound, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import UserProfileSummary from './UserProfileSummary.jsx'

const navigation = [
  { label: 'Home', to: '/' },
  { label: 'Lost Items', to: '/lost' },
  { label: 'Found Items', to: '/found' },
]

function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const { user, logout, isSubmitting, error } = useAuth()

  const closeMenu = () => setIsMenuOpen(false)
  const isActiveLink = (to) => pathname === to
  const handleLogout = async () => {
    try {
      await logout()
      closeMenu()
    } catch {
      closeMenu()
    }
  }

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
          {user ? (
            <div className="nav-account">
              <UserProfileSummary user={user} />
              <div className="nav-account-actions">
                <Link to="/account">Account</Link>
                <button type="button" onClick={handleLogout} disabled={isSubmitting}>Log out</button>
              </div>
              {error && <span className="nav-auth-error" role="status">{error}</span>}
            </div>
          ) : (
            <div className="nav-guest-actions">
              <Link className="nav-register-link" to="/register">Register</Link>
              <Link className="login-button" to="/login">
                <UserRound aria-hidden="true" />
                Login
              </Link>
            </div>
          )}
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
          {user ? (
            <div className="mobile-account">
              <UserProfileSummary user={user} />
              <Link to="/account" onClick={closeMenu}>Account</Link>
              <button type="button" onClick={handleLogout} disabled={isSubmitting}>Log out</button>
              {error && <span className="nav-auth-error" role="status">{error}</span>}
            </div>
          ) : (
            <div className="mobile-auth-actions">
              <Link className="login-button" to="/login" onClick={closeMenu}>
                <UserRound aria-hidden="true" />
                Login
              </Link>
              <Link to="/register" onClick={closeMenu}>Create an account</Link>
            </div>
          )}
        </nav>
      )}
    </header>
  )
}

export default Navbar
