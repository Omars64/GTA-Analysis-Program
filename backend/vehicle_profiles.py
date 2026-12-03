"""On-demand, source-attributed vehicle specifications and web image fallback."""
import re
import time
from urllib.parse import urljoin

from network import get_soup, fetch_context
from storage import store
from vehicle_intelligence import vehicle_key, _norm, load_catalog, _best_catalog_match

BASE = 'https://www.gtabase.com/grand-theft-auto-v/vehicles/'
BASES = ('https://www.gtabase.com/vehicles/grand-theft-auto-v/', BASE)
LOOKUP_VERSION = 4


def parse_profile(soup, url, name):
    title = soup.title.get_text(' ', strip=True) if soup.title else ''
    # Exact model boundary: do not confuse e.g. Comet with Comet Retro Custom.
    page_name = re.split(r'\s*[|:]\s*', title)[0]
    if vehicle_key(page_name) != vehicle_key(name):
        return None
    fields, performance = {}, {}
    for row in soup.select('.field-entry'):
        label, value = row.select_one('.field-label'), row.select_one('.field-value')
        if not label or not value:
            continue
        label_text = label.get_text(' ', strip=True).rstrip(':')
        text = value.get_text(' ', strip=True)
        if row.find_parent(class_='gta5-stats') and label_text.lower() in {'speed', 'acceleration', 'braking', 'handling', 'overall'}:
            try:
                number = float(text)
                if 0 <= number <= 100:
                    performance[label_text] = number
            except ValueError:
                pass
        elif label_text in {'Vehicle Class', 'Manufacturer', 'Vehicle Features', 'GTA Online Price', 'Top Speed', 'Top Speed (Game Files)', 'Lap Time', 'Seats', 'Mass / Weight', 'Drive Train', 'Gears'}:
            fields[label_text] = text[:1000]
    resistance = soup.select_one('.field-entry.explosive-resistance .field-value')
    durability = []
    if resistance:
        for row in resistance.select('tr'):
            cells = row.find_all('td')
            if len(cells) == 2:
                durability.append({'weapon': cells[0].get_text(' ', strip=True), 'hits': cells[1].get_text(' ', strip=True)})
    condition = resistance.select_one('.field-prefix') if resistance else None
    images = []
    # Newer pages use a generic og:image; their actual vehicle photo is in the
    # page's structured image/gallery, sometimes served as an optimized WebP.
    for img in soup.select('img[itemprop="url"], img.ig-slideshow-image[data-ig-lazy-src]'):
        raw = img.get('data-ig-lazy-src') or img.get('data-src') or img.get('src')
        if not raw:
            continue
        image = urljoin(url, raw).split('#')[0]
        if image.startswith('https://') and image not in images:
            images.append(image)
        if len(images) >= 5:
            break
    for meta in soup.select('meta[property="og:image"], meta[name="twitter:image"]'):
        content = (meta.get('content') or '').strip()
        if not content:
            continue
        image = urljoin(url, content)
        if image.startswith('https://') and '/images/resources/' not in image and image not in images:
            images.append(image)
    return {'name': name, 'source_url': url, 'fields': fields, 'performance': performance,
            'durability': durability, 'durability_conditions': condition.get_text(' ', strip=True) if condition else '',
            'image_urls': images, 'available': True}


def get_profile(name):
    key = vehicle_key(name)
    cached = store.get('vehicle-profiles', key)
    if cached and cached.get('lookup_version') == LOOKUP_VERSION and time.time() - cached.get('checked_at', 0) < (604800 if cached.get('available') else 3600):
        return cached
    match, _ = _best_catalog_match(name, load_catalog())
    manufacturer_name = re.sub(r'\b(?:motorcycle )?company\b', '', _norm(name))
    slugs = list(dict.fromkeys(filter(None, [(match or {}).get('page_slug'), key.replace(' ', '-'), '-'.join(manufacturer_name.split()), _norm(name).replace(' ', '-') ])))
    profile = None
    with fetch_context(timeout=7, budget=25):
        for url in (base + slug for slug in slugs for base in BASES):
            try:
                profile = parse_profile(get_soup(url), url, name)
                if profile:
                    break
            except InterruptedError:
                raise
            except Exception:
                continue
        if not profile:
            # Search the public vehicle index when a model uses an unexpected slug.
            try:
                directory = store.get('vehicle-profiles', '_directory')
                if not directory or directory.get('lookup_version') != LOOKUP_VERSION or time.time() - directory.get('checked_at', 0) > 604800:
                    soup = get_soup(BASE)
                    links = {}
                    for link in soup.select('a[href]'):
                        url = urljoin(BASE, link['href']).split('?')[0].rstrip('/')
                        heading = link.select_one('h2, h3, .name')
                        label = heading.get_text(' ', strip=True) if heading else link.get('title') or link.get_text(' ', strip=True)
                        if url.startswith(BASES) and label:
                            links.setdefault(vehicle_key(label), url)
                    directory = {'links': links, 'checked_at': time.time(), 'lookup_version': LOOKUP_VERSION}
                    store.put('vehicle-profiles', '_directory', directory)
                url = directory['links'].get(key)
                if url:
                    profile = parse_profile(get_soup(url), url, name)
            except InterruptedError:
                raise
            except Exception:
                pass
    result = profile or {'name': name, 'available': False, 'image_urls': [], 'fields': {}, 'performance': {}, 'durability': []}
    result['checked_at'] = time.time()
    result['lookup_version'] = LOOKUP_VERSION
    store.put('vehicle-profiles', key, result)
    return result
