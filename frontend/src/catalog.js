import records from './data/vehicle-catalog.json'

const localPhotos = new Set(['adder', 'jugular', 'toreador', 'zentorno'])
export const cfxReference = 'https://docs.fivem.net/docs/game-references/vehicle-references/vehicle-models/'
export const archiveReference = 'https://github.com/MericcaN41/gta5carimages'
export const cfxImages = 'https://docs-backend.fivem.net/vehicles/'
const archiveImages = 'https://raw.githubusercontent.com/MericcaN41/gta5carimages/master/images/'

export function normalize(value = '') {
  return (value || '').normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

const vehicles = records.map(([id, modelName, manufacturer, vehicleClass, seats, photo, cfx]) => {
  const name = manufacturer && !normalize(modelName).startsWith(normalize(manufacturer) + ' ') ? `${manufacturer} ${modelName}` : modelName
  const images = [
    localPhotos.has(id) && `/review/vehicles/${id}.png`,
    cfx && `${cfxImages}${id}.webp`,
    photo && archiveImages + encodeURIComponent(photo),
  ].filter(Boolean)
  return { id, name, manufacturer, seats, vehicle_class: vehicleClass, image_urls: images, image_url: images[0],
    match: normalize(`${name} ${id}`), names: new Set([normalize(name), normalize(modelName)]) }
}).sort((a, b) => Number(Boolean(b.image_url)) - Number(Boolean(a.image_url)) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id))

const matches = new Map()
for (const vehicle of vehicles) {
  for (const name of vehicle.names) {
    matches.set(name, matches.has(name) ? null : vehicle)
  }
}
const manufacturers = [...new Set(vehicles.map(vehicle => vehicle.manufacturer).filter(Boolean))].sort((a, b) => a.localeCompare(b))

export function catalogVehicle(name) {
  return matches.get(normalize(name.split(/\s+[—–-]\s+/)[0])) || null
}

export function vehiclePage(query, manufacturer, page) {
  const size = 6
  const terms = normalize(query).split(' ').filter(Boolean)
  const rows = vehicles.filter(vehicle => (!manufacturer || vehicle.manufacturer === manufacturer) && terms.every(term => vehicle.match.includes(term)))
  const start = (page - 1) * size
  return { items: rows.slice(start, start + size), total: rows.length, page_size: size, manufacturers }
}

export function withCatalogSpecs(profile, vehicle) {
  return {
    ...profile,
    name: vehicle.name,
    available: true,
    has_extended_specs: profile.has_extended_specs ?? Boolean(profile.available),
    fields: { 'Model ID': vehicle.id, 'Vehicle Class': vehicle.vehicle_class, Manufacturer: vehicle.manufacturer,
      Seats: vehicle.seats || undefined, ...profile.fields },
  }
}
