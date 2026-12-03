import { useMemo, useState } from 'react'
import { Camera, Search, X } from 'lucide-react'
import campusBg from '../assets/campus-background.jpg'
import FoundReportModal from '../components/FoundReportModal.jsx'
import FoundItemDetailsModal from '../components/FoundItemDetailsModal.jsx'
import LostItemCard from '../components/LostItemCard.jsx'
import Navbar from '../components/Navbar.jsx'
import { foundItems } from '../data/foundItems.js'
import './FoundPage.css'

const categories = [
  'All Items',
  'Electronics',
  'Bags',
  'ID Cards',
  'Books',
  'Accessories',
  'Other',
]

function FoundPage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All Items')
  const [sortOrder, setSortOrder] = useState('newest')
  const [selectedItem, setSelectedItem] = useState(null)
  const [isReportModalOpen, setIsReportModalOpen] = useState(false)

  const visibleItems = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase()
    return foundItems
      .filter((item) => {
        const matchesSearch = !query
          || item.name.toLocaleLowerCase().includes(query)
          || item.description.toLocaleLowerCase().includes(query)
        const matchesCategory = selectedCategory === 'All Items'
          || item.category === selectedCategory
        return matchesSearch && matchesCategory
      })
      .sort((first, second) => {
        const dateDifference = Date.parse(first.reportedAt) - Date.parse(second.reportedAt)
        return sortOrder === 'newest' ? -dateDifference : dateDifference
      })
  }, [searchTerm, selectedCategory, sortOrder])

  const clearFilters = () => {
    setSearchTerm('')
    setSelectedCategory('All Items')
    setSortOrder('newest')
  }

  return (
    <div
      className="site-shell found-page-shell"
      style={{ '--campus-background': `url("${campusBg}")` }}
    >
      <Navbar />
      <main className="found-page-content page-width">
        <header className="found-page-hero">
          <div className="found-hero-copy">
            <p className="found-page-eyebrow">Found &amp; Found · Campus community</p>
            <h1>Someone found something.</h1>
            <p className="found-page-intro">
              Browse items found around your campus and help reconnect them with their owners.
            </p>
          </div>
          <div className="found-hero-action">
            <span>Found something?</span>
            <button
              className="found-report-trigger"
              type="button"
              onClick={() => setIsReportModalOpen(true)}
            >
              <Camera aria-hidden="true" />
              Report Found Item
            </button>
          </div>
        </header>

        <section className="found-search-section" aria-label="Search found items">
          <div className="found-search-box">
            <Search aria-hidden="true" />
            <label className="visually-hidden" htmlFor="found-item-search">
              Search found items by name or description
            </label>
            <input
              className="campus-text-control campus-text-control--search"
              id="found-item-search"
              type="text"
              placeholder="Search found items..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
            {searchTerm && (
              <button
                className="found-clear-search"
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchTerm('')}
              >
                <X aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="found-category-scroller">
            <div className="found-category-filters" role="group" aria-label="Filter by category">
              {categories.map((category) => (
                <button
                  className={`found-filter-chip${selectedCategory === category ? ' is-selected' : ''}`}
                  type="button"
                  key={category}
                  aria-pressed={selectedCategory === category}
                  onClick={() => setSelectedCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="found-listing-section" aria-labelledby="found-listing-heading">
          <div className="found-listing-heading">
            <div>
              <p className="found-listing-eyebrow">Campus community listings</p>
              <h2 id="found-listing-heading">Recently found</h2>
            </div>
            <label className="found-sort-control">
              <span>Sort by</span>
              <select
                className="campus-text-control"
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value)}
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
              </select>
            </label>
          </div>

          {visibleItems.length > 0 ? (
            <div className="found-item-grid">
              {visibleItems.map((item) => (
                <div className="found-item-wrapper" key={item.id}>
                  <LostItemCard
                    item={item}
                    onSelect={setSelectedItem}
                    status="Found"
                    variant="found"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="found-empty-state">
              <span className="found-empty-icon" aria-hidden="true"><Search /></span>
              <h3>No found items available.</h3>
              <p>Try another search term or category.</p>
              <button type="button" onClick={clearFilters}>Clear Filters</button>
            </div>
          )}
        </section>
      </main>

      {selectedItem && (
        <FoundItemDetailsModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
        />
      )}
      {isReportModalOpen && (
        <FoundReportModal
          categories={categories}
          onClose={() => setIsReportModalOpen(false)}
        />
      )}
    </div>
  )
}

export default FoundPage
