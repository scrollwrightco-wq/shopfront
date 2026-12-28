// Business search on OpenStreetMap data. No API key needed.
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';

const AMENITY = 'restaurant|cafe|bar|pub|fast_food|ice_cream|dentist|doctors|clinic|veterinary|pharmacy|driving_school|car_wash|childcare';
const OFFICE = 'lawyer|accountant|estate_agent|insurance|architect|tax_advisor|travel_agent';

export function buildQuery({ south, west, north, east }) {
  const box = [south, west, north, east].map(n => n.toFixed(5)).join(',');
  return `[out:json][timeout:25];(
nwr["name"]["shop"](${box});
nwr["name"]["craft"](${box});
nwr["name"]["amenity"~"^(${AMENITY})$"](${box});
nwr["name"]["office"~"^(${OFFICE})$"](${box});
nwr["name"]["leisure"~"^(fitness_centre|dance)$"](${box});
nwr["name"]["tourism"~"^(guest_house|hotel)$"](${box});
);out center tags 800;`;
}

// Which starter template suits this business.
export function categoryOf(t) {
  if (/^(restaurant|fast_food|bar|pub)$/.test(t.amenity)) return 'restaurant';
  if (/^(cafe|ice_cream)$/.test(t.amenity) || /^(bakery|pastry|coffee|confectionery)$/.test(t.shop)) return 'cafe';
  if (/^(hairdresser|beauty|massage|tattoo|cosmetics)$/.test(t.shop)) return 'beauty';
  if (/^(car_repair|car|tyres|car_parts|motorcycle|bicycle)$/.test(t.shop) || t.amenity === 'car_wash') return 'auto';
  if (/^(dentist|doctors|clinic|veterinary|pharmacy)$/.test(t.amenity)) return 'health';
  if (t.craft) return 'trades';
  if (t.office) return 'office';
  if (t.shop) return 'shop';
  return 'other';
}

export function parsePlace(el) {
  const t = el.tags || {};
  const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
  if (!t.name || lat == null || lon == null) return null;
  const website = t.website || t['contact:website'] || t.url || t['contact:url'] || '';
  const social = t['contact:facebook'] || t['contact:instagram'] || t.facebook || t.instagram || '';
  const socialSite = /^(https?:\/\/)?([\w-]+\.)*(facebook|instagram|linktr)\.(com|ee)(\/|$)/i.test(website);
  return {
    id: `${el.type}/${el.id}`,
    name: t.name,
    kind: (t.shop || t.amenity || t.craft || t.office || t.leisure || t.tourism || '').replace(/[_;]/g, ' '),
    category: categoryOf(t),
    lat, lon,
    phone: t.phone || t['contact:phone'] || t['contact:mobile'] || '',
    email: t.email || t['contact:email'] || '',
    address: [[t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '), t['addr:city'], t['addr:postcode']].filter(Boolean).join(', '),
    hours: t.opening_hours || '',
    website: socialSite ? '' : website,
    social: social || (socialSite ? website : ''),
    chain: Boolean(t.brand || t['brand:wikidata']),
  };
}

export async function searchArea(bounds, signal) {
  const res = await fetch(OVERPASS, { method: 'POST', body: new URLSearchParams({ data: buildQuery(bounds) }), signal });
  if (res.status === 429 || res.status === 504) throw new Error('The free map server is busy. Wait a minute, then search again.');
  if (!res.ok) throw new Error(`The map server returned an error (${res.status}). Try again shortly.`);
  const data = await res.json();
  if (data.remark && !data.elements?.length) throw new Error('That search took too long. Zoom in and try again.');
  return (data.elements || []).map(parsePlace).filter(Boolean);
}

export async function findTown(q) {
  const res = await fetch(`${NOMINATIM}?${new URLSearchParams({ q, format: 'jsonv2', limit: '1' })}`);
  if (!res.ok) throw new Error('Place search is unavailable. Move the map by hand instead.');
  const [hit] = await res.json();
  return hit ? { lat: +hit.lat, lon: +hit.lon } : null;
}
