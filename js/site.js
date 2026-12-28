// Turns a site record into one self-contained HTML page. No scripts in the output.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const color = c => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#1f5f4a');
const image = u => (/^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(u || '') ? u : '');
const httpsUrl = u => (/^https:\/\//i.test(u || '') ? u : '');

export const THEMES = { classic: 'Classic', bold: 'Bold', calm: 'Calm' };

// Starter wording. Deliberately makes no claims about years, awards or reviews.
const STARTERS = {
  restaurant: ['Good food, close to home', 'See the menu', '#9c2f23', ['Eat in', 'Takeaway', 'Group bookings']],
  cafe: ['Stop in for something good', 'What we serve', '#8a4b20', ['Coffee and tea', 'Fresh bakes', 'Light lunches']],
  beauty: ['Look good, feel like yourself', 'Treatments', '#7a3558', ['Cuts and styling', 'Colour', 'Treatments']],
  auto: ['Back on the road, sorted properly', 'What we do', '#1d4f91', ['Servicing', 'Repairs', 'Tyres and brakes']],
  health: ['Care from people who know you', 'How we can help', '#1b6672', ['Check-ups', 'Treatment', 'Advice']],
  trades: ['The job done right', 'What we do', '#a34a12', ['New work', 'Repairs', 'Free quotes']],
  office: ['Clear advice, plainly given', 'How we can help', '#2c4270', ['First consultation', 'Ongoing support', 'One-off advice']],
  shop: ['Your local shop, open to all', 'In the shop', '#1f5f4a', ['In store now', 'Special orders', 'Gift ideas']],
  other: ['Local, friendly and here to help', 'What we do', '#1f5f4a', ['Our services', 'Bookings', 'Enquiries']],
};
export const CATEGORIES = Object.keys(STARTERS);

const DAYS = { Mo: 'Mon', Tu: 'Tue', We: 'Wed', Th: 'Thu', Fr: 'Fri', Sa: 'Sat', Su: 'Sun', PH: 'Public holidays' };
export const readableHours = h => String(h || '').split(';').map(p => p.trim().replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, d => DAYS[d]).replace(/\boff\b/g, 'closed')).filter(Boolean).join('\n');

export function newSite(b) {
  const [headline, servicesTitle, accent, services] = STARTERS[b.category] || STARTERS.other;
  return {
    id: b.id, name: b.name, theme: 'classic', accent, headline,
    tagline: `${b.name}${b.address ? `, ${b.address}` : ''}. Call or drop in.`,
    servicesTitle,
    services: services.map(title => ({ title, text: 'Add a sentence about this.' })),
    aboutTitle: `About ${b.name}`,
    about: 'Write a few lines here about who runs the business and what customers come for.',
    phone: b.phone || '', email: b.email || '', address: b.address || '', hours: readableHours(b.hours),
    hero: '', formEndpoint: '', lang: 'en',
  };
}

function inkOn(hex) {
  const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b > .179 ? '#111' : '#fff';
}

const BASE = `*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;color:var(--ink);background:var(--bg);font:1.0625rem/1.6 var(--body);overflow-wrap:break-word}
img{display:block;max-width:100%}a{color:inherit}h1,h2,h3{font-family:var(--head);line-height:1.1;text-wrap:balance;margin:0}p{margin:0}
.w{max-width:68rem;margin:auto;padding:0 1.25rem}header .w{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding-block:1.1rem}
.logo{font:700 1.2rem var(--head)}.btn{display:inline-block;background:var(--a);color:var(--on);padding:.8rem 1.3rem;border:0;border-radius:var(--r);font:600 1rem var(--body);text-decoration:none;cursor:pointer}
.hero h1{font-size:clamp(2.4rem,7vw,4.5rem)}.hero p{font-size:1.2rem;max-width:34rem;text-wrap:pretty;margin:1.2rem 0 1.8rem}.hero img{width:100%;object-fit:cover;border-radius:var(--r)}
section{padding:4rem 0}h2{font-size:clamp(1.7rem,4vw,2.5rem);margin-bottom:1.6rem}h3{font-size:1.25rem;margin-bottom:.4rem}
.s{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(15rem,100%),1fr));gap:2rem}.about p{max-width:40rem;white-space:pre-line}
.c{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(18rem,100%),1fr));gap:2.5rem}.c dt{font-weight:700;margin-top:1rem}.c dd{margin:0;white-space:pre-line}
form{display:grid;gap:.9rem}label{display:grid;gap:.3rem;font-weight:600}input,textarea{font:inherit;padding:.7rem;border:1px solid #8a8a8a;border-radius:var(--r);background:#fff;color:#111;width:100%}
footer{padding:2rem 0;border-top:1px solid color-mix(in srgb,var(--ink) 18%,transparent)}:focus-visible{outline:3px solid var(--a);outline-offset:3px}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}`;

const THEME_CSS = {
  classic: `:root{--bg:#fff;--ink:#23211f;--r:4px;--head:Georgia,"Times New Roman",serif;--body:system-ui,sans-serif}
.hero .w{display:grid;gap:2.5rem;align-items:center}.hero img{aspect-ratio:4/3}@media(min-width:48rem){.has-img .w{grid-template-columns:1.1fr 1fr}}
.services{background:color-mix(in srgb,var(--a) 8%,#fff)}`,
  bold: `:root{--bg:#fff;--ink:#141414;--r:0;--head:"Arial Black",Impact,system-ui,sans-serif;--body:Arial,system-ui,sans-serif}
.hero{background:var(--a);color:var(--on)}.hero h1{font-size:clamp(2.6rem,9vw,6rem);letter-spacing:-.03em}.hero .btn{background:var(--on);color:var(--a)}.hero img{max-height:28rem;margin-top:3rem}
.s>div{border-top:5px solid var(--a);padding-top:1rem}.contact{background:#141414;color:#fff}`,
  calm: `:root{--bg:#f3f5f1;--ink:#29332e;--r:1.2rem;--head:"Avenir Next",Avenir,"Segoe UI",system-ui,sans-serif;--body:"Avenir Next",Avenir,"Segoe UI",system-ui,sans-serif}
.hero{text-align:center}.hero h1{font-weight:500}.hero p{margin-inline:auto}.hero img{max-height:30rem;margin-top:3rem}
.s{display:block}.s>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(14rem,100%),1fr));gap:.3rem 2rem;padding:1.3rem 0;border-top:1px solid #c5cec7}h2{font-weight:500}`,
};

export function renderSite(s) {
  const a = color(s.accent), hero = image(s.hero), endpoint = httpsUrl(s.formEndpoint);
  const f = (tag, key, val) => `<${tag} data-f="${key}">${esc(val)}</${tag}>`;
  const tel = String(s.phone || '').split(';')[0].replace(/[^\d+]/g, '');
  const cta = tel ? `<a class="btn" href="tel:${tel}">Call us</a>` : '<a class="btn" href="#contact">Get in touch</a>';
  const row = (label, html) => (html ? `<dt>${label}</dt><dd>${html}</dd>` : '');
  const ld = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: s.name, telephone: s.phone || undefined, email: s.email || undefined, address: s.address || undefined };
  return `<!doctype html>
<html lang="${esc(s.lang || 'en')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; form-action https:; base-uri 'none'">
<title>${esc(s.name)}</title><meta name="description" content="${esc(s.tagline)}"><meta property="og:title" content="${esc(s.name)}"><meta property="og:description" content="${esc(s.tagline)}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>:root{--a:${a};--on:${inkOn(a)}}${BASE}${THEME_CSS[s.theme] || THEME_CSS.classic}</style></head><body>
<header><div class="w"><span class="logo" data-f="name">${esc(s.name)}</span><a href="#contact">Contact</a></div></header>
<main><section class="hero${hero ? ' has-img' : ''}"><div class="w"><div>${f('h1', 'headline', s.headline)}${f('p', 'tagline', s.tagline)}${cta}</div>${hero ? `<img src="${esc(hero)}" alt="">` : ''}</div></section>
${s.services?.length ? `<section class="services"><div class="w">${f('h2', 'servicesTitle', s.servicesTitle)}<div class="s">${s.services.map((x, i) => `<div>${f('h3', `services.${i}.title`, x.title)}${f('p', `services.${i}.text`, x.text)}</div>`).join('')}</div></div></section>` : ''}
<section class="about"><div class="w">${f('h2', 'aboutTitle', s.aboutTitle)}${f('p', 'about', s.about)}</div></section>
<section class="contact" id="contact"><div class="w"><h2>Contact</h2><div class="c"><dl>${row('Phone', tel && `<a href="tel:${tel}">${esc(s.phone)}</a>`)}${row('Email', s.email && `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>`)}${row('Address', s.address && `<a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(`${s.name} ${s.address}`)}">${esc(s.address)}</a>`)}${row('Opening hours', esc(s.hours))}</dl>
${endpoint ? `<form method="post" action="${esc(endpoint)}"><label>Name<input name="name" autocomplete="name" required></label><label>Email<input type="email" name="email" autocomplete="email" required></label><label>Message<textarea name="message" rows="4" required></textarea></label><button class="btn">Send message</button></form>` : ''}</div></div></section></main>
<footer><div class="w">${esc(s.name)}</div></footer></body></html>`;
}

export function setField(site, path, value) {
  const m = /^services\.(\d+)\.(title|text)$/.exec(path);
  if (m) { if (site.services[m[1]]) site.services[m[1]][m[2]] = value; }
  else if (['name', 'headline', 'tagline', 'servicesTitle', 'aboutTitle', 'about'].includes(path)) site[path] = value;
}

export function toCsv(rows) {
  const cols = ['name', 'kind', 'phone', 'email', 'address', 'website', 'social', 'status', 'notes'];
  // A leading quote stops spreadsheets running cells as formulas. Phone numbers keep their +.
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^\+[\d\s()\-;+]+$/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  return [cols.join(','), ...rows.map(r => cols.map(c => cell(r[c])).join(','))].join('\r\n');
}
