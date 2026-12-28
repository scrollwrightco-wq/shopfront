// Everything the user saves lives in this browser.
const KEY = 'shopfront.v1';
export const STATUSES = { new: 'New', talking: 'Talking', client: 'Client', no: 'Not interested' };
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);

export function clean(d) {
  const out = { leads: {}, sites: {} };
  if (!isObj(d) || !isObj(d.leads) || !isObj(d.sites)) throw new Error('That file is not a Shopfront backup.');
  for (const [id, l] of Object.entries(d.leads)) if (isObj(l) && typeof l.name === 'string') out.leads[id] = { ...l, id, status: STATUSES[l.status] ? l.status : 'new' };
  for (const [id, s] of Object.entries(d.sites)) if (isObj(s) && out.leads[id]) out.sites[id] = { ...s, id, services: Array.isArray(s.services) ? s.services.filter(isObj) : [] };
  return out;
}
export function load() { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return { leads: {}, sites: {} }; } }
export function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } }
