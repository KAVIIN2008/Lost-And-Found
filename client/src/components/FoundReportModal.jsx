import { useEffect, useRef, useState } from 'react'
import { Camera, MapPin, RotateCcw, Trash2, Upload } from 'lucide-react'
import ModalDialog from './ModalDialog.jsx'

const maximumImageSize = 10 * 1024 * 1024

function getLocalDateTime() {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

function FoundReportModal({ categories, onClose }) {
  const [image, setImage] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [imageError, setImageError] = useState('')
  const [gpsStatus, setGpsStatus] = useState('idle')
  const [gpsError, setGpsError] = useState('')
  const [reportMessage, setReportMessage] = useState('')
  const [form, setForm] = useState({
    name: '',
    category: '',
    description: '',
    location: '',
    foundAt: getLocalDateTime(),
  })
  const cameraInputRef = useRef(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const clearImage = () => {
    setImage(null)
    setPreviewUrl('')
    setImageError('')
  }

  const handleImageChange = (event) => {
    const [file] = event.target.files ?? []
    event.target.value = ''
    if (!file) return

    if (!file.type.toLowerCase().startsWith('image/')) {
      setImage(null)
      setPreviewUrl('')
      setImageError('Choose an image file to continue.')
      return
    }

    if (file.size === 0 || file.size > maximumImageSize) {
      setImage(null)
      setPreviewUrl('')
      setImageError('Choose a non-empty image smaller than 10 MB.')
      return
    }

    setPreviewUrl(URL.createObjectURL(file))
    setImage(file)
    setImageError('')
    setReportMessage('')
  }

  const requestLocationPermission = () => {
    if (!window.isSecureContext || !navigator.geolocation) {
      setGpsStatus('unavailable')
      setGpsError('Location access requires a supported browser and a secure connection (HTTPS or localhost).')
      return
    }

    setGpsStatus('requesting')
    setGpsError('')
    navigator.geolocation.getCurrentPosition(
      () => {
        setGpsStatus('granted')
        setReportMessage('')
      },
      (error) => {
        setGpsStatus(error.code === error.PERMISSION_DENIED ? 'denied' : 'error')
        if (error.code === error.PERMISSION_DENIED) {
          setGpsError('Location permission was denied. Allow location access in your browser settings, then try again.')
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setGpsError('Your current location is unavailable. Check your device location settings and try again.')
        } else {
          setGpsError('The location request timed out. Please try again.')
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    )
  }

  const handleFieldChange = (event) => {
    const { name, value } = event.target
    setForm((currentForm) => ({ ...currentForm, [name]: value }))
    setReportMessage('')
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!image || gpsStatus !== 'granted') {
      setReportMessage('Add an item image and grant location permission before continuing.')
      return
    }

    setReportMessage(
      'Your report is ready, but report uploads are not connected yet. Nothing has been submitted.',
    )
  }

  return (
    <ModalDialog
      className="found-report-modal"
      backdropClassName="found-report-modal-backdrop"
      title="Report a found item"
      description="Add a photo and item details. Location permission is required."
      onClose={onClose}
    >
      <form className="found-report-form" onSubmit={handleSubmit}>
        <section className="found-report-photo" aria-labelledby="found-report-photo-heading">
          <div className="found-report-section-heading">
            <h3 id="found-report-photo-heading">Item photo</h3>
            <p>Use your camera or choose an image (up to 10 MB).</p>
          </div>

          {image ? (
            <div className="found-report-preview">
              <img src={previewUrl} alt={`Preview of ${image.name}`} />
              <div className="found-report-image-actions">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  aria-label="Retake photo"
                >
                  <RotateCcw aria-hidden="true" />
                  Retake
                </button>
                <button type="button" onClick={() => fileInputRef.current?.click()}>
                  <Upload aria-hidden="true" />
                  Choose another
                </button>
                <button type="button" onClick={clearImage}>
                  <Trash2 aria-hidden="true" />
                  Remove image
                </button>
              </div>
            </div>
          ) : (
            <div className="found-report-photo-actions">
              <button type="button" onClick={() => cameraInputRef.current?.click()}>
                <Camera aria-hidden="true" />
                Take a photo
              </button>
              <button type="button" onClick={() => fileInputRef.current?.click()}>
                <Upload aria-hidden="true" />
                Choose image
              </button>
            </div>
          )}

          <input
            ref={cameraInputRef}
            className="found-report-file-input"
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="Take or retake an item photo"
            tabIndex={-1}
            onChange={handleImageChange}
            onCancel={() => setImageError('No photo was selected. If camera access was denied or unavailable, choose an image instead.')}
          />
          <input
            ref={fileInputRef}
            className="found-report-file-input"
            type="file"
            accept="image/*"
            aria-label="Choose an item image from this device"
            tabIndex={-1}
            onChange={handleImageChange}
          />
          <p className="found-report-help">
            If camera capture is unavailable or blocked, choose an image instead or check your browser permissions.
          </p>
          {imageError && <p className="found-report-error" role="alert">{imageError}</p>}
        </section>

        <div className="found-report-fields">
          <label>
            Item name
            <input
              className="campus-text-control"
              name="name"
              type="text"
              autoComplete="off"
              maxLength={100}
              required
              value={form.name}
              onChange={handleFieldChange}
            />
          </label>
          <label>
            Category
            <select
              className="campus-text-control"
              name="category"
              required
              value={form.category}
              onChange={handleFieldChange}
            >
              <option value="" disabled>Select a category</option>
              {categories.filter((category) => category !== 'All Items').map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </label>
          <label className="found-report-field-full">
            Description
            <textarea
              className="campus-text-control"
              name="description"
              rows="3"
              maxLength={1000}
              required
              value={form.description}
              onChange={handleFieldChange}
            />
          </label>
          <label>
            Where was it found?
            <input
              className="campus-text-control"
              name="location"
              type="text"
              autoComplete="off"
              maxLength={160}
              required
              value={form.location}
              onChange={handleFieldChange}
            />
          </label>
          <label>
            Date and time found
            <input
              className="campus-text-control"
              name="foundAt"
              type="datetime-local"
              required
              value={form.foundAt}
              onChange={handleFieldChange}
            />
          </label>
        </div>

        <section className="found-report-location" aria-labelledby="found-report-location-heading">
          <div>
            <h3 id="found-report-location-heading">Location permission</h3>
            <p>
              Allow device location to verify this report. Your written location is also required.
            </p>
          </div>
          <button
            className="found-report-location-button"
            type="button"
            onClick={requestLocationPermission}
            disabled={gpsStatus === 'requesting'}
          >
            <MapPin aria-hidden="true" />
            {gpsStatus === 'requesting' ? 'Checking location…' : gpsStatus === 'granted' ? 'Location allowed' : 'Allow location'}
          </button>
          {gpsStatus === 'granted' && (
            <p className="found-report-gps-success" role="status">
              Device location permission granted.
            </p>
          )}
          {gpsError && <p className="found-report-error" role="alert">{gpsError}</p>}
        </section>

        <p className="found-report-backend-note">
          Report uploads are not connected yet. Submitting will not save or publish this report.
        </p>
        {reportMessage && <p className="found-report-status" role="status">{reportMessage}</p>}
        <button
          className="found-report-submit"
          type="submit"
          disabled={!image || gpsStatus !== 'granted'}
        >
          Prepare report
        </button>
      </form>
    </ModalDialog>
  )
}

export default FoundReportModal
