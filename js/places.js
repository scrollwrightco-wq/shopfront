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

const YES_NO = { yes: 'Yes', no: 'No', limited: 'Partly', only: 'Only' };
function extras(t) {
  const words = v => v.replace(/_/g, ' ').replace(/;\s*/g, ', ');
  const pay = [['cash', 'Cash'], ['cards', 'Cards'], ['credit_cards', 'Credit cards'], ['debit_cards', 'Debit cards'], ['contactless', 'Contactless']].filter(([k]) => t[`payment:${k}`] === 'yes').map(([, v]) => v).join(', ');
  return [
    ['About', t.description], ['Cuisine', t.cuisine && words(t.cuisine)],
    ['Takeaway', YES_NO[t.takeaway]], ['Delivery', YES_NO[t.delivery]], ['Outdoor seating', YES_NO[t.outdoor_seating]],
    ['Wheelchair access', YES_NO[t.wheelchair]], ['Payment', pay], ['Run by', t.operator],
    ['Listing last checked', t.check_date || t['survey:date']],
  ].filter(([, v]) => v);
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
    street: t['addr:street'] || '',
    city: t['addr:city'] || '',
    hours: t.opening_hours || '',
    website: socialSite ? '' : website,
    social: social || (socialSite ? website : ''),
    extra: extras(t),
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

// Street, town and country at a point. Fills gaps in listings and keeps Google lookups in the right place.
export async function locate(lat, lon) {
  const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${new URLSearchParams({ lat, lon, format: 'jsonv2', zoom: '18' })}`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('Address lookup failed');
  const a = (await res.json()).address || {};
  return { street: a.road || a.pedestrian || a.footway || '', town: a.city || a.town || a.village || a.municipality || a.county || '', country: a.country || '' };
}

// Links for looking a business up on Google. No key needed.
// Name, type, street and town finds the business; a house number tends to find the building instead.
export function googleLinks(p, at = {}) {
  const kind = p.kind && p.kind !== 'yes' && !p.name.toLowerCase().includes(p.kind.toLowerCase()) ? p.kind : '';
  const place = [p.street || at.street, p.city || at.town, at.country];
  if (!place.some(Boolean)) place.push(p.address);
  const q = [[p.name, kind].filter(Boolean).join(' '), ...place].filter(Boolean).join(', ');
  return {
    maps: `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: q })}`,
    search: `https://www.google.com/search?${new URLSearchParams({ q: `${q} reviews` })}`,
    embed: `https://www.google.com/maps?${new URLSearchParams({ q, z: '17', output: 'embed' })}`,
  };
}

// Listings hold full links, bare domains and social handles. Only the first two can be linked.
export function webLink(v) {
  const s = String(v || '').split(';')[0].trim();
  if (/^https?:\/\//i.test(s)) return s;
  return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(s) ? `https://${s}` : '';
}

export async function findTown(q) {
  const res = await fetch(`${NOMINATIM}?${new URLSearchParams({ q, format: 'jsonv2', limit: '1' })}`);
  if (!res.ok) throw new Error('Place search is unavailable. Move the map by hand instead.');
  const [hit] = await res.json();
  return hit ? { lat: +hit.lat, lon: +hit.lon } : null;
}
