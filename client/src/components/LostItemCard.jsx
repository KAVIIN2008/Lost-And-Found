function LostItemCard({ item, onSelect, status = 'Lost', variant = 'lost' }) {
  return (
    <button
      className={`lost-item-card${variant === 'found' ? ' found-item-card' : ''}`}
      type="button"
      onClick={() => onSelect(item)}
      aria-label={`View details for ${item.name}`}
    >
      <img
        className="lost-item-image"
        src={item.image}
        alt={item.imageAlt}
        loading="lazy"
      />
      <span className="lost-item-card-content">
        <span className="lost-item-card-heading">
          <span className="lost-item-name">{item.name}</span>
          <span className="lost-status">{status}</span>
        </span>
        <span className="lost-category">{item.category}</span>
        <span className="lost-item-meta">
          <span>{item.location}</span>
          <span>Reported {item.reportedDate}</span>
        </span>
      </span>
    </button>
  )
}

export default LostItemCard
