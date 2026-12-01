import { BrowserRouter, Route, Routes } from 'react-router-dom'
import FoundPage from './pages/FoundPage.jsx'
import LandingPage from './pages/LandingPage.jsx'
import LostPage from './pages/LostPage.jsx'
import './App.css'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/lost" element={<LostPage />} />
        <Route path="/found" element={<FoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
