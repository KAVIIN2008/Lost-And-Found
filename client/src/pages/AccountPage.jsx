import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import Navbar from '../components/Navbar.jsx'
import UserProfileSummary from '../components/UserProfileSummary.jsx'
import campusBg from '../assets/campus-background.jpg'
import './AuthPages.css'

function AccountPage() {
  const { user, logout, isSubmitting, error } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    try {
      await logout()
      navigate('/', { replace: true })
    } catch {
      // The context exposes the error without clearing the signed-in user.
    }
  }

  return (
    <div\n      className="site-shell auth-page-shell"\n      style={{ "--campus-background": `url("${campusBg}")` }}\n    >
      <Navbar />
      <main className="auth-page-main page-width">
        <section className="auth-panel account-panel" aria-labelledby="account-heading">
          <p className="auth-eyebrow">Your CampusFind profile</p>
          <h1 id="account-heading">Account details</h1>
          <UserProfileSummary user={user} />
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="button" onClick={handleLogout} disabled={isSubmitting}>
            {isSubmitting ? 'Signing out…' : 'Log out'}
          </button>
        </section>
      </main>
    </div>
  )
}

export default AccountPage
