import { useEffect, useRef, useState } from 'react'
import api from '../api/client.js'
import InfoDialog from './InfoDialog.jsx'
import GroundedImage from './GroundedImage.jsx'
import { catalogVehicle, withCatalogSpecs } from '../catalog.js'

export default function VehicleCard({ vehicle, reportId, index, profileName }) {
  const [failed, setFailed] = useState([])
  const [profile, setProfile] = useState(null)
  const [requested, setRequested] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [inView, setInView] = useState(false)
  const card = useRef(null)
  const model = profileName ? vehicle.id : undefined
  const catalog = profileName ? vehicle : catalogVehicle(vehicle.name)
  const image = [...(vehicle.backup_image_urls || []), ...(catalog?.image_urls || []), ...(profile?.image_urls || []), vehicle.image_url]
    .find(url => url && !failed.includes(url))
  const needsProfile = requested || (inView && !image)

  useEffect(() => {
    if (!('IntersectionObserver' in window)) {
      setInView(true)
      return
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setInView(true)
        observer.disconnect()
      }
    }, { rootMargin: '100px' })
    observer.observe(card.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!needsProfile || profile || (!reportId && !profileName)) return
    const controller = new AbortController()
    setLoading(true)
    setError('')
    const options = { signal: controller.signal, timeout: 35000 }
    const request = reportId
      ? api.get(`/history/${encodeURIComponent(reportId)}/vehicles/${index}`, options)
      : api.get('/vehicles/profile', { ...options, params: { name: profileName, model } })
    request.then(({ data }) => setProfile(data))
      .catch(e => { if (!controller.signal.aborted) setError(e.response?.data?.error || 'Vehicle details could not be loaded.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [needsProfile, profile, reportId, index, profileName, model])

  function media() {
    return image
      ? <GroundedImage key={image} src={image} alt={vehicle.name}
          onError={() => setFailed(previous => previous.includes(image) ? previous : [...previous, image])} />
      : <div className="vehicle-placeholder"><small>{loading ? 'Looking up photo…' : 'Photo unavailable'}</small></div>
  }

  const category = vehicle.vehicle_class || vehicle.category
  const specs = catalog ? withCatalogSpecs(profile || {}, catalog) : profile
  const credit = image?.startsWith('https://docs-backend.fivem.net/vehicles/')
    ? 'https://docs.fivem.net/docs/game-references/vehicle-references/vehicle-models/'
    : image?.startsWith('/review/vehicles/') || image?.startsWith('https://raw.githubusercontent.com/MericcaN41/')
      ? 'https://github.com/MericcaN41/gta5carimages' : null
  return <article className="vehicle-card review-vehicle" ref={card}>
    <div className="vehicle-media vehicle-stage">{media()}</div>
    <div className="vehicle-body">
      <div>
        <h3>{vehicle.name}</h3>
        {(category || vehicle.manufacturer) && <p>{[vehicle.manufacturer, category].filter(Boolean).join(' · ')}</p>}
      </div>
      <InfoDialog title={vehicle.name} label={`View ${vehicle.name} specifications`} onOpen={() => setRequested(true)}>
        <div className="vehicle-media vehicle-stage">{media()}</div>
        {vehicle.details && <p>{vehicle.details}</p>}
        {loading && <p role="status">Loading sourced specifications…</p>}
        {error && <p role="alert">{error}</p>}
        {specs && <>
          {Object.keys(specs.fields || {}).length > 0 && <dl className="vehicle-specs">
            {Object.entries(specs.fields).filter(([, value]) => value != null).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
          </dl>}
          {profile && specs.available && specs.has_extended_specs === false && <p>Extended specifications are unavailable. Basic fields are from the vehicle catalog.</p>}
          {!specs.available && <p>Specifications are unavailable for this model.</p>}
          {Object.keys(specs.performance || {}).length > 0 && <>
            <h3>Performance</h3>
            {Object.entries(specs.performance).map(([name, score]) => <label className="vehicle-stat" key={name}>
              {name}<span>{score.toFixed(2)} / 100</span><meter min="0" max="100" value={score}>{score}</meter>
            </label>)}
          </>}
          {specs.durability?.length > 0 && <>
            <h3>Durability</h3><p>{specs.durability_conditions}</p>
            <dl className="vehicle-specs">{specs.durability.map(row => <div key={row.weapon}><dt>{row.weapon}</dt><dd>{row.hits} hit(s) to destroy</dd></div>)}</dl>
          </>}
          {specs.source_url && <p><a href={specs.source_url} target="_blank" rel="noreferrer">Specifications from GTABase ↗</a></p>}
        </>}
        {credit && <p><a href={credit} target="_blank" rel="noreferrer">Photo source ↗</a></p>}
      </InfoDialog>
    </div>
  </article>
}
