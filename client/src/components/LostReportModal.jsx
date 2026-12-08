import { useEffect, useRef, useState } from 'react'
import { Camera, MapPin, RotateCcw, Trash2, Upload } from 'lucide-react'
import ModalDialog from './ModalDialog.jsx'

const maximumImageSize = 10 * 1024 * 1024

function LostReportModal({ onClose }) {
  const [image, setImage] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [imageError, setImageError] = useState('')
  const [location, setLocation] = useState(null)
  const [locationStatus, setLocationStatus] = useState('idle')
  const [locationError, setLocationError] = useState('')
  const cameraInputRef = useRef(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const captureLocation = () => {
    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationStatus('unavailable')
      setLocationError('Location tagging requires HTTPS (or localhost) and a browser that supports location.')
      return
    }

    setLocationStatus('requesting')
    setLocationError('')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          capturedAt: new Date(position.timestamp).toISOString(),
        })
        setLocationStatus('granted')
      },
      (error) => {
        setLocationStatus(error.code === error.PERMISSION_DENIED ? 'denied' : 'error')
        setLocationError(
          error.code === error.PERMISSION_DENIED
            ? 'Location permission was denied. Allow it in your browser settings and try again.'
            : error.code === error.POSITION_UNAVAILABLE
              ? 'Your device could not determine its current location.'
              : 'The location request timed out. Please try again.',
        )
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    )
  }

  const handleImageChange = (event) => {
    const [file] = event.target.files ?? []
    event.target.value = ''
    if (!file) return

    if (!file.type.toLowerCase().startsWith('image/')) {
      setImageError('Choose an image file to continue.')
      return
    }

    if (file.size === 0 || file.size > maximumImageSize) {
      setImageError('Choose a non-empty image smaller than 10 MB.')
      return
    }

    setPreviewUrl((currentUrl) => {
      if (currentUrl) URL.revokeObjectURL(currentUrl)
      return URL.createObjectURL(file)
    })
    setImage(file)
    setImageError('')
    captureLocation()
  }

  const clearImage = () => {
    setImage(null)
    setPreviewUrl((currentUrl) => {
      if (currentUrl) URL.revokeObjectURL(currentUrl)
      return ''
    })
    setImageError('')
    setLocation(null)
    setLocationStatus('idle')
    setLocationError('')
  }

  return (
    <ModalDialog
      className="lost-report-modal"
      title="Report a lost item"
      description="Take a photo and capture its GPS location. Your browser will ask for location permission after the photo is selected."
      onClose={onClose}
    >
      <div className="lost-report-content">
        <section className="lost-report-photo" aria-labelledby="lost-report-photo-heading">
          <div className="lost-report-section-heading">
            <h3 id="lost-report-photo-heading">Item photo</h3>
            <p>Open your device camera or choose an existing image (up to 10 MB).</p>
          </div>

          {image ? (
            <div className="lost-report-preview">
              <img src={previewUrl} alt={`Preview of ${image.name}`} />
              <div className="lost-report-image-actions">
                <button type="button" onClick={() => cameraInputRef.current?.click()}>
                  <RotateCcw aria-hidden="true" />
                  Retake photo
                </button>
                <button type="button" onClick={() => fileInputRef.current?.click()}>
                  <Upload aria-hidden="true" />
                  Choose another
                </button>
                <button type="button" onClick={clearImage}>
                  <Trash2 aria-hidden="true" />
                  Remove photo
                </button>
              </div>
            </div>
          ) : (
            <div className="lost-report-photo-actions">
              <button type="button" onClick={() => cameraInputRef.current?.click()}>
                <Camera aria-hidden="true" />
                Open camera
              </button>
              <button type="button" onClick={() => fileInputRef.current?.click()}>
                <Upload aria-hidden="true" />
                Choose photo
              </button>
            </div>
          )}

          <input
            ref={cameraInputRef}
            className="lost-report-file-input"
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="Take or retake a photo"
            tabIndex={-1}
            onChange={handleImageChange}
          />
          <input
            ref={fileInputRef}
            className="lost-report-file-input"
            type="file"
            accept="image/*"
            aria-label="Choose a photo from this device"
            tabIndex={-1}
            onChange={handleImageChange}
          />
          <p className="lost-report-help">
            On a phone or tablet, Open camera requests the rear camera. On a desktop, your browser may show an image picker if no camera capture flow is available.
          </p>
          {imageError && <p className="lost-report-error" role="alert">{imageError}</p>}
        </section>

        <section className="lost-report-location" aria-labelledby="lost-report-location-heading">
          <div>
            <h3 id="lost-report-location-heading">Photo location tag</h3>
            <p>Location tagging starts after you take or choose a photo. You can also refresh the coordinates here.</p>
          </div>
          <button
            className="lost-report-location-button"
            type="button"
            onClick={captureLocation}
            disabled={locationStatus === 'requesting'}
          >
            <MapPin aria-hidden="true" />
            {locationStatus === 'requesting'
              ? 'Getting location…'
              : locationStatus === 'granted'
                ? 'Refresh location'
                : 'Add GPS location'}
          </button>
          {location && (
            <p className="lost-report-gps-success" role="status">
              GPS location captured: {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
              {' '}(accuracy ±{Math.round(location.accuracy)} m)
            </p>
          )}
          {locationError && <p className="lost-report-error" role="alert">{locationError}</p>}
        </section>

        <p className="lost-report-note" role="note">
          The photo and GPS details are currently held in this form preview only. They are not uploaded or saved to your account yet.
        </p>
      </div>
    </ModalDialog>
  )
}

export default LostReportModal
