import { searchArea, findTown, locate, googleLinks, webLink } from './places.js';
import { renderSite, newSite, readableHours, setField, toCsv, THEMES, CATEGORIES, esc } from './site.js';
import { writeText } from './ai.js';
import { load, save, clean, STATUSES } from './store.js';

const $ = id => document.getElementById(id);
let db = load(), places = [], current = null, toastTimer;

function toast(text) { $('toast').textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 4500); }
function persist() { if (!save(db)) toast('Browser storage is full, so this change is not saved. Use a smaller photo.'); $('count').textContent = Object.keys(db.leads).length || ''; }
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'site';

function show(view) {
  for (const v of ['find', 'leads', 'editor']) $(v).hidden = v !== view;
  document.querySelectorAll('[data-view]').forEach(b => (b.dataset.view === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  if (view === 'leads') drawLeads();
  if (view === 'find') { map?.invalidateSize(); drawPlaces(); }
}
document.querySelectorAll('[data-view]').forEach(b => { b.onclick = () => show(b.dataset.view); });

// ---- Find
const map = window.L?.map('map').setView([51.3813, -2.359], 16);
const pins = map && L.layerGroup().addTo(map);
if (map) L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
else { $('msg').textContent = 'The map could not load. Check your connection. You can still add businesses under Leads.'; $('search').disabled = true; }

const visible = () => places.filter(p => (!$('only').checked || !p.website) && (!$('chains').checked || !p.chain));

function drawPlaces() {
  if (!map) return;
  const rows = visible(), list = $('results');
  pins.clearLayers(); list.replaceChildren();
  for (const p of rows) {
    const li = document.createElement('li');
    li.innerHTML = `<button class="name">${esc(p.name)}</button><span class="meta">${esc(p.kind)}${p.address ? `, ${esc(p.address)}` : ''}</span><span class="meta">${p.website ? 'Has a website' : p.social ? '<b>Social page only</b>' : '<b>No website listed</b>'}</span><div class="row"><button class="build">${db.sites[p.id] ? 'Edit site' : 'Build site'}</button><button class="keep" ${db.leads[p.id] ? 'disabled' : ''}>${db.leads[p.id] ? 'Saved' : 'Save lead'}</button></div>`;
    const pin = L.circleMarker([p.lat, p.lon], { radius: 8, weight: 2, color: '#fff', fillOpacity: 1, fillColor: p.website ? '#68738a' : '#d9480f' }).bindTooltip(esc(p.name)).addTo(pins);
    pin.on('click', () => openPlace(p));
    li.querySelector('.name').onclick = () => openPlace(p);
    li.querySelector('.build').onclick = () => edit(p);
    li.querySelector('.keep').onclick = e => { keep(p); e.target.textContent = 'Saved'; e.target.disabled = true; };
    list.append(li);
  }
  if (places.length) $('msg').textContent = `${rows.length} shown of ${places.length} found${places.length >= 790 ? ' (the limit, so zoom in to see the rest)' : ''}. Listings can be out of date, so check before you visit.`;
}
// ---- Business details
let openId = null, halo = null, listScroll = 0;
const panel = $('place').parentElement;

async function openPlace(p) {
  if (!panel.classList.contains('detail')) listScroll = panel.scrollTop;
  openId = p.id;
  const link = (v, label) => { const u = webLink(v); return u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(label || v)}</a>` : esc(v); };
  const phone = String(p.phone || '').split(';')[0], tel = phone.replace(/[^\d+]/g, '');
  const row = (k, html) => (html ? `<dt>${esc(k)}</dt><dd>${html}</dd>` : '');
  const extra = (Array.isArray(p.extra) ? p.extra : []).filter(Array.isArray);
  $('place').innerHTML = `<button id="back">Back to results</button>
<div><h2 tabindex="-1">${esc(p.name)}</h2><p class="meta">${esc(p.kind)}</p></div>
<div class="row wrap"><button class="primary build">${db.sites[p.id] ? 'Edit site' : 'Build site'}</button><button class="keep" ${db.leads[p.id] ? 'disabled' : ''}>${db.leads[p.id] ? 'Saved' : 'Save lead'}</button></div>
<dl>${row('Address', `<span id="addr">${esc(p.address) || 'Not listed'}</span>`)}${row('Phone', tel ? `<a href="tel:${tel}">${esc(phone)}</a>` : 'Not listed')}${row('Email', p.email && `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`)}${row('Website', p.website ? link(p.website) : '<b>None listed</b>')}${row('Social', p.social && link(p.social))}${row('Opening hours', esc(readableHours(p.hours)) || 'Not listed')}${extra.map(([k, v]) => row(k, esc(v))).join('')}</dl>
<h3>On Google</h3><div id="google"></div>
<p class="hint">Details above come from OpenStreetMap. Ratings and reviews come from Google, which may match a different business, so check the name. No rating shown? Google may not list it under this name, or it may have closed.</p>`;
  $('back').onclick = closePlace;
  $('place').querySelector('.build').onclick = () => edit(p);
  $('place').querySelector('.keep').onclick = e => { keep(p); e.target.textContent = 'Saved'; e.target.disabled = true; };
  panel.classList.add('detail'); panel.scrollTop = 0;
  $('place').querySelector('h2').focus({ preventScroll: true });
  halo?.remove(); halo = null;
  if (map && p.lat != null) { map.panTo([p.lat, p.lon]); halo = L.circleMarker([p.lat, p.lon], { radius: 14, weight: 4, color: '#2349c5', fill: false, interactive: false }).addTo(map); }

  const at = p.lat == null ? {} : await locate(p.lat, p.lon).catch(() => ({}));
  if (openId !== p.id) return;
  const near = [at.street, at.town].filter(Boolean).join(', ');
  if (!p.address && near) $('addr').textContent = `Near ${near}`;
  const g = googleLinks(p, at);
  $('google').innerHTML = `<div class="gmap"><iframe title="${esc(p.name)} on Google Maps" src="${esc(g.embed)}" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe></div><div class="row wrap"><a class="btn" href="${esc(g.maps)}" target="_blank" rel="noopener noreferrer">Reviews and photos</a><a class="btn" href="${esc(g.search)}" target="_blank" rel="noopener noreferrer">Google search</a></div>`;
  fitGoogle();
}

// Google leaves the rating out of small maps, so the map is drawn at 440 by 330 and scaled to fit.
function fitGoogle() { const box = panel.querySelector('.gmap'); if (box?.clientWidth) box.style.setProperty('--k', box.clientWidth / 440); }
addEventListener('resize', fitGoogle);

function closePlace() {
  openId = null; halo?.remove(); halo = null;
  panel.classList.remove('detail'); $('place').replaceChildren(); drawPlaces();
  panel.scrollTop = listScroll;
}

$('only').onchange = $('chains').onchange = drawPlaces;

$('search').onclick = async () => {
  if (!map) return;
  if (map.getZoom() < 14) { $('msg').textContent = 'Zoom in to a neighbourhood or town centre first.'; return; }
  const b = map.getBounds();
  $('search').disabled = true; $('msg').textContent = 'Searching…';
  try {
    places = await searchArea({ south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() }, AbortSignal.timeout(40000));
    drawPlaces();
    if (!places.length) $('msg').textContent = 'No businesses are mapped here. Try a busier area.';
  } catch (e) { $('msg').textContent = e.name === 'TimeoutError' ? 'The map server took too long. Zoom in and try again.' : e instanceof TypeError ? 'Could not reach the map server. Check your connection and try again.' : e.message; }
  finally { $('search').disabled = false; }
};
$('town').onsubmit = async e => {
  e.preventDefault();
  if (!map) return;
  try { const hit = await findTown($('q').value.trim()); if (hit) { map.setView([hit.lat, hit.lon], 16); $('msg').textContent = 'Now search this area.'; } else $('msg').textContent = 'No match for that place. Try adding the country.'; }
  catch { $('msg').textContent = 'Place search is unavailable. Move the map by hand instead.'; }
};

// ---- Leads
function keep(p) { if (!db.leads[p.id]) { db.leads[p.id] = { ...p, status: 'new', notes: '' }; persist(); } }

function drawLeads() {
  const box = $('leadlist'), order = Object.keys(STATUSES);
  const leads = Object.values(db.leads).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.name.localeCompare(b.name));
  box.innerHTML = leads.length ? '' : '<p class="empty">No leads yet. Save one from the map, or add a business you already know.</p>';
  for (const l of leads) {
    const el = document.createElement('div'); el.className = 'lead';
    el.innerHTML = `<div><h2>${esc(l.name)}</h2><p class="meta">${[l.kind, l.address, l.phone, l.email].filter(Boolean).map(esc).join('<br>')}</p></div>
<div><label class="sr">Notes for ${esc(l.name)}</label><textarea rows="2" placeholder="Notes, price agreed, payment link" aria-label="Notes for ${esc(l.name)}">${esc(l.notes)}</textarea></div>
<div class="row wrap"><select aria-label="Status of ${esc(l.name)}" style="width:auto">${order.map(k => `<option value="${k}" ${k === l.status ? 'selected' : ''}>${STATUSES[k]}</option>`).join('')}</select><button class="i">Details</button><button class="e">${db.sites[l.id] ? 'Edit site' : 'Build site'}</button><button class="d">Remove</button></div>`;
    el.querySelector('label').remove();
    el.querySelector('textarea').onchange = e => { l.notes = e.target.value; persist(); };
    el.querySelector('select').onchange = e => { l.status = e.target.value; persist(); };
    el.querySelector('.i').onclick = () => { show('find'); openPlace(l); };
    el.querySelector('.e').onclick = () => edit(l);
    el.querySelector('.d').onclick = () => { if (confirm(`Remove ${l.name} and its site? This cannot be undone.`)) { delete db.leads[l.id]; delete db.sites[l.id]; persist(); drawLeads(); } };
    box.append(el);
  }
}
$('csv').onclick = () => download('leads.csv', '\ufeff' + toCsv(Object.values(db.leads).map(l => ({ ...l, status: STATUSES[l.status] }))), 'text/csv');
$('backup').onclick = () => download('shopfront-backup.json', JSON.stringify(db), 'application/json');
$('restore').onclick = () => $('file').click();
$('file').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const next = clean(JSON.parse(await file.text()));
    if (Object.keys(db.leads).length && !confirm('Replace everything saved in this browser with the backup?')) return;
    db = next; persist(); drawLeads(); toast('Backup restored.');
  } catch { toast('That file is not a Shopfront backup.'); }
};
const addForm = $('addbox').querySelector('form');
addForm.category.innerHTML = CATEGORIES.map(c => `<option value="${c}">${c[0].toUpperCase() + c.slice(1)}</option>`).join('');
$('add').onclick = () => { addForm.reset(); $('addbox').returnValue = ''; $('addbox').showModal(); };
$('addbox').onclose = () => {
  if ($('addbox').returnValue !== 'ok') return;
  const v = Object.fromEntries(new FormData(addForm));
  keep({ ...v, id: `own/${crypto.randomUUID()}`, kind: v.category }); drawLeads();
};

// ---- Editor
function edit(p) {
  keep(p);
  if (!db.sites[p.id]) { db.sites[p.id] = newSite(p); persist(); }
  current = db.sites[p.id];
  drawFields(); preview(); show('editor');
}

// The API key lives in this tab only. It is never saved with sites or put in backups.
const getKey = () => { try { return sessionStorage.getItem('shopfront.key') || ''; } catch { return ''; } };
const setKey = k => { try { k ? sessionStorage.setItem('shopfront.key', k) : sessionStorage.removeItem('shopfront.key'); } catch { /* storage blocked */ } };
let writing = false, undo = null;

async function writeWithAi() {
  const site = current, key = $('key').value.trim();
  if (writing) return;
  if (!key) { $('aimsg').textContent = 'Paste your Claude API key first.'; $('key').focus(); return; }
  setKey(key);
  writing = true; drawFields();
  $('aimsg').textContent = 'This can take up to a minute.';
  let message;
  try {
    const text = await writeText(site, db.leads[site.id]?.kind, key);
    undo = { site, text: structuredClone(Object.fromEntries(Object.keys(text).map(k => [k, site[k]]))) };
    Object.assign(site, text);
    persist();
    message = 'Done. Check that every line is true before you publish.';
  } catch (e) { message = e.message; }
  writing = false;
  drawFields();
  if (site === current) { preview(); $('aimsg').textContent = message; } else toast(`${site.name}: ${message}`);
}

function drawFields() {
  const s = current, input = (k, label, type = 'text', extra = '') => `<label>${label}<input name="${k}" type="${type}" value="${esc(s[k])}" ${extra}></label>`;
  $('fields').innerHTML = `<h1>${esc(s.name)}</h1>
<label>Style<select name="theme">${Object.entries(THEMES).map(([k, v]) => `<option value="${k}" ${k === s.theme ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
${input('accent', 'Colour', 'color')}
<label>Main photo<input id="photo" type="file" accept="image/*"></label>${s.hero ? '<button type="button" id="nophoto">Remove photo</button>' : ''}
<h2>Write with AI</h2>
<label>Facts about the business<textarea name="facts" rows="4" placeholder="Family run, two chairs, walk-ins welcome">${esc(s.facts)}</textarea></label>
<label>Your Claude API key<input id="key" type="password" autocomplete="off" spellcheck="false" value="${esc(getKey())}"></label>
<div class="row"><button type="button" id="write" class="primary" ${writing ? 'disabled' : ''}>${writing ? 'Writing…' : 'Write the text'}</button>${undo?.site === s ? '<button type="button" id="undo">Undo</button>' : ''}</div>
<p id="aimsg" class="hint" role="status"></p>
<p class="hint">Each run usually costs a few US cents, billed to your key. The key is forgotten when you close this tab. The business name, type, address, hours, services and facts are sent to Anthropic. <a href="https://platform.claude.com/docs/en/get-api-key" target="_blank" rel="noopener">Get a key</a></p>
<h2>Services</h2><div class="row"><button type="button" id="more">Add one</button><button type="button" id="less" ${s.services.length ? '' : 'disabled'}>Remove last</button></div>
<h2>Contact details</h2>${input('phone', 'Phone', 'tel')}${input('email', 'Email', 'email')}${input('address', 'Address')}
<label>Opening hours<textarea name="hours" rows="4">${esc(s.hours)}</textarea></label>
<h2>Contact form</h2>${input('formEndpoint', 'Form address', 'url', 'placeholder="https://"')}<p class="hint">Paste the address from a form service such as Formspree. Leave it blank for no form.</p>
${input('lang', 'Language code', 'text', 'maxlength="8"')}`;
  const redraw = () => { persist(); drawFields(); preview(); };
  $('more').onclick = () => { current.services.push({ title: 'New service', text: 'Add a sentence about this.' }); redraw(); };
  $('less').onclick = () => { current.services.pop(); redraw(); };
  $('key').onchange = e => setKey(e.target.value.trim());
  $('write').onclick = writeWithAi;
  if ($('undo')) $('undo').onclick = () => { Object.assign(current, undo.text); undo = null; redraw(); $('aimsg').textContent = 'Your earlier text is back.'; };
  if ($('nophoto')) $('nophoto').onclick = () => { current.hero = ''; redraw(); };
  $('photo').onchange = async e => {
    const site = current;
    try { site.hero = await shrink(e.target.files[0]); if (site === current) redraw(); else persist(); } catch { toast('That photo could not be read. Try a JPG or PNG.'); }
  };
}
let timer;
$('fields').onsubmit = e => e.preventDefault();
$('fields').oninput = e => {
  if (!e.target.name) return;
  current[e.target.name] = e.target.value;
  clearTimeout(timer); timer = setTimeout(() => { persist(); preview(); }, 250);
};

async function shrink(file) {
  const bmp = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .8);
}

let scroll = 0;
function preview() { scroll = $('frame').contentWindow?.scrollY || 0; $('frame').srcdoc = renderSite(current); }
$('frame').onload = () => {
  const doc = $('frame').contentDocument, site = current;
  if (!doc || !site) return;
  doc.documentElement.style.scrollBehavior = 'auto';
  $('frame').contentWindow.scrollTo(0, scroll);
  doc.addEventListener('click', e => { if (e.target.closest?.('a')) e.preventDefault(); });
  doc.addEventListener('submit', e => e.preventDefault());
  doc.querySelectorAll('[data-f]').forEach(el => {
    el.contentEditable = 'true'; el.spellcheck = true;
    el.addEventListener('paste', e => { e.preventDefault(); doc.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && el.dataset.f !== 'about') { e.preventDefault(); el.blur(); } });
    el.addEventListener('input', () => { setField(site, el.dataset.f, el.innerText.trim()); persist(); });
  });
};
$('phone').onclick = e => { const on = $('frame').classList.toggle('phone'); e.target.setAttribute('aria-pressed', on); };
$('open').onclick = () => { const url = URL.createObjectURL(new Blob([renderSite(current)], { type: 'text/html' })); window.open(url, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(url), 60000); };
$('download').onclick = () => {
  if (/Add a sentence about this\.|Write a few lines here/.test(JSON.stringify(current)) && !confirm('This site still has placeholder text. Download it anyway?')) return;
  download(`${slug(current.name)}.html`, renderSite(current), 'text/html');
};

persist();
