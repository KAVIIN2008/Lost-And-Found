import { CalendarDays, ImageOff, MapPin, PackageCheck, ShieldCheck } from 'lucide-react'
import ModalDialog from './ModalDialog.jsx'

function FoundItemDetailsModal({ item, onClose }) {
  return (
    <ModalDialog
      className="found-item-modal"
      backdropClassName="found-item-modal-backdrop"
      title={item.name}
      description={`${item.category} found at ${item.location}, reported ${item.reportedDate}.`}
      onClose={onClose}
    >
      <div className="found-modal-layout">
        <div className="found-modal-image-column">
          {item.image ? (
            <img className="found-modal-image" src={item.image} alt={item.imageAlt} />
          ) : (
            <div className="found-modal-image-placeholder" role="img" aria-label="No item photo provided">
              <ImageOff aria-hidden="true" />
              <span>No item photo provided</span>
            </div>
          )}
        </div>
        <div className="found-modal-content">
          <span className="found-modal-status"><PackageCheck aria-hidden="true" /> Found item</span>
          <h2>{item.name}</h2>
          <span className="found-modal-category">{item.category}</span>
          <section className="found-modal-description" aria-labelledby="found-description-heading">
            <h3 id="found-description-heading">Description</h3>
            <p>{item.description}</p>
          </section>
          <div className="found-modal-facts">
            <section aria-labelledby="found-location-heading">
              <h3 id="found-location-heading"><MapPin aria-hidden="true" /> Found location</h3>
              <p>{item.location}</p>
            </section>
            <section aria-labelledby="found-date-heading">
              <h3 id="found-date-heading"><CalendarDays aria-hidden="true" /> Date reported</h3>
              <p>{item.reportedDate}</p>
            </section>
          </div>
          <section className="found-verification" aria-labelledby="found-verification-heading">
            <h3 id="found-verification-heading"><ShieldCheck aria-hidden="true" /> Ownership verification</h3>
            <p>
              Secure ownership questions and answer checks require backend support and are not
              available yet. No verification answer is shown or stored in this page.
            </p>
          </section>
          <div className="found-claim-action">
            <button type="button" disabled aria-describedby="claim-pending-note">
              Claim Item
            </button>
            <p id="claim-pending-note">Claims will be available after secure verification is implemented.</p>
          </div>
        </div>
      </div>
    </ModalDialog>
  )
}

export default FoundItemDetailsModal
