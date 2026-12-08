import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import AccountPage from './pages/AccountPage.jsx'
import MyReportsPage from './pages/MyReportsPage.jsx'
import ClaimedItemsPage from './pages/ClaimedItemsPage.jsx'
import ClaimRequestsPage from './pages/ClaimRequestsPage.jsx'
import AuthPage from './pages/AuthPage.jsx'
import FoundPage from './pages/FoundPage.jsx'
import LandingPage from './pages/LandingPage.jsx'
import LostPage from './pages/LostPage.jsx'
import './App.css'

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/lost" element={<LostPage />} />
          <Route path="/found" element={<FoundPage />} />
          <Route path="/claimed" element={<ProtectedRoute><ClaimedItemsPage /></ProtectedRoute>} />
          <Route path="/my-reports" element={<ProtectedRoute><MyReportsPage /></ProtectedRoute>} />
          <Route path="/claims" element={<ProtectedRoute><ClaimRequestsPage /></ProtectedRoute>} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route
            path="/account"
            element={(
              <ProtectedRoute>
                <AccountPage />
              </ProtectedRoute>
            )}
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
