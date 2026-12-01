import { useMemo, useState } from 'react'
import { Camera, Search, X } from 'lucide-react'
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
  const [hoveredItemId, setHoveredItemId] = useState(null)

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
    setHoveredItemId(null)
    setSearchTerm('')
    setSelectedCategory('All Items')
    setSortOrder('newest')
  }

  const handleSelectItem = (item) => {
    setHoveredItemId(null)
    setSelectedItem(item)
  }

  const handleCardPointerMove = (event, itemId) => {
    if (event.pointerType === 'touch') return
    const movementX = event.movementX ?? 0
    const movementY = event.movementY ?? 0
    if (movementX !== 0 || movementY !== 0) setHoveredItemId(itemId)
  }

  const activeHoveredItemId = visibleItems.some((item) => item.id === hoveredItemId)
    ? hoveredItemId
    : null

  return (
    <div className="site-shell found-page-shell">
      <Navbar />
      <main className="found-page-content page-width">
        <header className="found-page-hero">
          <p className="found-page-eyebrow">Found Items</p>
          <div className="found-page-title-row">
            <h1>Someone found something.</h1>
            <button
              className="found-report-trigger"
              type="button"
              onClick={() => {
                setHoveredItemId(null)
                setIsReportModalOpen(true)
              }}
            >
              <Camera aria-hidden="true" />
              Report Found Item
            </button>
          </div>
          <p className="found-page-intro">
            Browse items found around your campus and reclaim what belongs to you.
          </p>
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
              onChange={(event) => {
                setHoveredItemId(null)
                setSearchTerm(event.target.value)
              }}
            />
            {searchTerm && (
              <button
                className="found-clear-search"
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setHoveredItemId(null)
                  setSearchTerm('')
                }}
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
                  onClick={() => {
                    setHoveredItemId(null)
                    setSelectedCategory(category)
                  }}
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
                onChange={(event) => {
                  setHoveredItemId(null)
                  setSortOrder(event.target.value)
                }}
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
              </select>
            </label>
          </div>

          {visibleItems.length > 0 ? (
            <div
              className={`found-item-grid${activeHoveredItemId ? ' has-spotlight' : ''}`}
              onPointerLeave={() => setHoveredItemId(null)}
            >
              {visibleItems.map((item) => (
                <div
                  className={`found-item-wrapper${activeHoveredItemId === item.id ? ' is-spotlighted' : ''}`}
                  key={item.id}
                  onPointerEnter={(event) => handleCardPointerMove(event, item.id)}
                  onPointerMove={(event) => handleCardPointerMove(event, item.id)}
                  onPointerLeave={() => setHoveredItemId(null)}
                  onFocusCapture={() => setHoveredItemId(item.id)}
                  onBlurCapture={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget)) {
                      setHoveredItemId(null)
                    }
                  }}
                >
                  <LostItemCard
                    item={item}
                    onSelect={handleSelectItem}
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
          onClose={() => {
            setHoveredItemId(null)
            setSelectedItem(null)
          }}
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
