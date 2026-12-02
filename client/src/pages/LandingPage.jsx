import FeatureFooter from '../components/FeatureFooter.jsx'
import FeatureStrip from '../components/FeatureStrip.jsx'
import HeroSection from '../components/HeroSection.jsx'
import LostFoundCards from '../components/LostFoundCards.jsx'
import Navbar from '../components/Navbar.jsx'

function LandingPage() {
  return (
    <div className="site-shell" id="home">
      <Navbar />
      <main className="page-width">
        <HeroSection />
        <FeatureStrip />
        <LostFoundCards />
        <FeatureFooter />
      </main>
    </div>
  )
}

export default LandingPage
