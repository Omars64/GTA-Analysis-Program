const readablePhoto = /^https:\/\/(?:docs-backend\.fivem\.net|raw\.githubusercontent\.com)\//

function alignTires(image) {
  const canvas = document.createElement('canvas')
  canvas.width = 100
  canvas.height = Math.max(1, Math.round(100 * image.naturalHeight / image.naturalWidth))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return
  try {
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    for (let y = canvas.height - 1; y >= 0; y--) {
      let opaque = 0
      for (let x = 0; x < canvas.width; x++) if (pixels[(y * canvas.width + x) * 4 + 3] >= 170) opaque++
      if (opaque >= 3) {
        const padding = 100 * (canvas.height - y - 1) / canvas.height
        image.style.setProperty('--tire-offset', `${Math.min(padding, 30)}%`)
        break
      }
    }
  } catch { /* Keep the floor alignment if a provider does not expose pixels. */ }
}

export default function GroundedImage({ src, alt, onError }) {
  return <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer"
    crossOrigin={readablePhoto.test(src) ? 'anonymous' : undefined}
    onLoad={event => alignTires(event.currentTarget)} onError={onError} />
}
