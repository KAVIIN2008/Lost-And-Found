import { useMemo, useState } from 'react'
import { Plus, Search, X } from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import LostItemCard from '../components/LostItemCard.jsx'
import LostItemDetailsModal from '../components/LostItemDetailsModal.jsx'
import ModalDialog from '../components/ModalDialog.jsx'
import campusBg from '../assets/campus-background.jpg'
import { lostItems } from '../data/lostItems.js'
import './LostPage.css'

const categories = [
  'All Items',
  'Electronics',
  'Bags',
  'ID Cards',
  'Books',
  'Accessories',
  'Other',
]

function LostPage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All Items')
  const [sortOrder, setSortOrder] = useState('newest')
  const [selectedItem, setSelectedItem] = useState(null)
  const [isReportModalOpen, setIsReportModalOpen] = useState(false)
  const [hoveredItemId, setHoveredItemId] = useState(null)

  const visibleItems = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase()
    return lostItems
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

  const activeHoveredItemId = visibleItems.some((item) => item.id === hoveredItemId)
    ? hoveredItemId
    : null

  const handleCardPointerMove = (event, itemId) => {
    if (event.pointerType === 'touch') return
    const movementX = event.movementX ?? 0
    const movementY = event.movementY ?? 0
    if (movementX !== 0 || movementY !== 0) setHoveredItemId(itemId)
  }

  const handleSelectItem = (item) => {
    setHoveredItemId(null)
    setSelectedItem(item)
  }

  return (
    <div
      className="site-shell lost-page-shell"
      style={{ '--campus-background': `url("${campusBg}")` }}
    >
      <Navbar />
      <main className="lost-page-content page-width">
        <header className="lost-page-hero">
          <div className="lost-hero-copy">
            <p className="lost-page-eyebrow">Lost &amp; Found · Campus community</p>
            <h1>Find what you&apos;ve lost.</h1>
            <p className="lost-page-intro">
              Search reported items and reconnect with what belongs to you.
            </p>
          </div>
          <div className="lost-hero-action">
            <span>Something missing?</span>
            <button
              className="report-lost-button"
              type="button"
              onClick={() => setIsReportModalOpen(true)}
            >
              <Plus aria-hidden="true" />
              Report Lost Item
            </button>
          </div>
        </header>

        <section className="lost-search-section" aria-label="Search lost items">
          <div className="lost-search-box">
            <Search aria-hidden="true" />
            <label className="visually-hidden" htmlFor="lost-item-search">
              Search by item name or description
            </label>
            <input
              className="campus-text-control campus-text-control--search"
              id="lost-item-search"
              type="text"
              placeholder="Search by item name..."
              value={searchTerm}
              onChange={(event) => {
                setHoveredItemId(null)
                setSearchTerm(event.target.value)
              }}
            />
            {searchTerm && (
              <button
                className="clear-search-button"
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
          <div className="lost-category-scroller" aria-label="Filter by category">
            <div className="lost-category-filters" role="group" aria-label="Item categories">
              {categories.map((category) => (
                <button
                  className={`lost-filter-chip${selectedCategory === category ? ' is-selected' : ''}`}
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

        <section className="lost-listing-section" aria-labelledby="lost-listing-heading">
          <div className="lost-listing-heading">
            <div>
              <p className="lost-listing-eyebrow">Campus community listings</p>
              <h2 id="lost-listing-heading">Recently reported</h2>
            </div>
            <label className="lost-sort-control">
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
              className={`lost-item-grid${activeHoveredItemId ? ' has-spotlight' : ''}`}
              onPointerLeave={() => setHoveredItemId(null)}
            >
              {visibleItems.map((item) => (
                <div
                  className={`lost-item-wrapper${activeHoveredItemId === item.id ? ' is-spotlighted' : ''}`}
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
                  <LostItemCard item={item} onSelect={handleSelectItem} />
                </div>
              ))}
            </div>
          ) : (
            <div className="lost-empty-state">
              <span className="lost-empty-icon" aria-hidden="true"><Search /></span>
              <h3>No lost items found.</h3>
              <p>Try another search term or category.</p>
              <button type="button" onClick={clearFilters}>Clear filters</button>
            </div>
          )}
        </section>
      </main>

      {selectedItem && (
        <LostItemDetailsModal item={selectedItem} onClose={() => setSelectedItem(null)} />
      )}
      {isReportModalOpen && (
        <ModalDialog
          className="lost-report-modal"
          title="Report a lost item"
          description="The reporting form is not available yet."
          onClose={() => setIsReportModalOpen(false)}
        >
          <div className="lost-report-content">
            <p>For now, browse the reported items here. A report form will be added in a future update.</p>
          </div>
        </ModalDialog>
      )}
    </div>
  )
}

export default LostPage
