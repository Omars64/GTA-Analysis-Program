import { archiveReference, catalogVehicle, cfxImages, cfxReference, normalize } from './catalog.js'
import referenceImages from './data/activity-media.json'
import localMedia from './data/reference-media-local.json'

const rockstarMedia = 'https://media-rockstargames-com.akamaized.net/tina-uploads/posts/'
const rockstarNewswire = 'https://www.rockstargames.com/newswire/article/'
const activityIndex = [
  {
    pattern: /\bacid lab\b/,
    post: '1753533k3k5ok8', slug: 'start-seeing-double-with-bonuses-on-acid-lab-sell-missions',
    image: '84504a7c1b233687aa6e864d101fa776da4d8746.jpg',
  },
  {
    pattern: /\bcluckin bell farm raid\b/,
    post: 'ak59k21ook1o28', slug: 'the-cluckin-bell-farm-raid-coming-march-7-to-gta-online',
    image: '5cd8a612ff7bedb189c4d4c948a62a2305251a56.jpg',
  },
  {
    pattern: /\b(?:the )?(?:first|last) dose\b/,
    post: 'ak29o778715171', slug: 'get-2x-gta-and-rp-on-all-los-santos-drug-wars-story-missions',
    image: '8758f3d122dcea7890a14c82dc0df3fb8797e65e.jpg',
  },
  {
    pattern: /\bnightclub\b/,
    post: '255k722k711443', slug: 'los-santos-dance-floors-come-alive-with-nightclub-bonuses',
    image: '12787aa3bdc6146566332c2e2a295751587c9d87.jpg',
  },
]

const aliases = {
  garages: ['garage properties'],
  'special cargo warehouses': ['special cargo'],
  'celebrity solutions agencies': ['agency', 'celebrity solutions agency'],
  bunkers: ['bunker', 'gunrunning'],
  hangars: ['hangar', 'air freight cargo'],
}
const propertyOrJob = referenceImages.map(([subject, url, source_url]) => {
  const title = normalize(subject)
  return {
    matches: [title, title.replace(/^the /, ''), title.replace(/s$/, ''), ...(aliases[title] || [])],
    photo: { url, source_url, label: `${subject} · GTA Online reference image` },
  }
}).sort((a, b) => b.matches[0].length - a.matches[0].length)

export function isVehicleItem(row) {
  return row.entity_type === 'vehicle' || Boolean(catalogVehicle(row.item || ''))
}

export function mediaForItem(row) {
  const name = normalize(row.item || '')
  const supplied = [
    ['hunting pack remix', '/poc-media/hunting-pack-remix.jpeg'],
    ['community combat series', '/poc-media/community-combat-series.jpeg'],
  ].find(([label]) => name.includes(label))
  const local = Object.entries(localMedia).find(([label]) => name.includes(normalize(label)))
  const vehicle = catalogVehicle(row.item || '')
  const photos = (vehicle?.image_urls || []).map(url => ({
    url, source_url: url.startsWith(cfxImages) ? cfxReference : archiveReference, label: 'Vehicle reference photo',
  }))
  for (const source of row.image_sources || []) {
    if (/^https:\/\//i.test(source.url) || /^\/review\/vehicles\/[a-z0-9_]+\.png$/.test(source.url)) photos.push(source)
  }
  const known = activityIndex.find(activity => activity.pattern.test(normalize(row.item)))
  if (known) photos.push({
    url: rockstarMedia + known.post + '/' + known.image,
    source_url: rockstarNewswire + known.post + '/' + known.slug,
    label: 'Rockstar activity artwork',
  })
  if (!vehicle) {
    const name = ` ${normalize(row.item)} `
    const match = propertyOrJob.find(entry => entry.matches.some(label => label.length > 4 && name.includes(` ${label} `)))
    if (match) photos.push(match.photo)
  }
  if (local) photos.unshift({ url: local[1].url, source_url: local[1].source, label: 'GTA Online reference image' })
  if (supplied) photos.unshift({ url: supplied[1], label: 'GTA Online activity image supplied by Omar Solanki' })
  return [...new Map(photos.map(photo => [photo.url, photo])).values()]
}
