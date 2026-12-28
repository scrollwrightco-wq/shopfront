import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePlace, buildQuery, googleLinks, webLink } from '../js/places.js';
import { renderSite, newSite, toCsv, readableHours, setField, CATEGORIES } from '../js/site.js';
import { clean } from '../js/store.js';
import { buildRequest, readReply, explainError } from '../js/ai.js';

const el = tags => ({ type: 'node', id: 1, lat: 1, lon: 2, tags: { name: 'A', ...tags } });

test('website detection', () => {
  assert.equal(parsePlace(el({ 'contact:website': 'https://a.com' })).website, 'https://a.com');
  assert.equal(parsePlace(el({ shop: 'bakery' })).website, '');
  const fb = parsePlace(el({ website: 'https://www.facebook.com/a' }));
  assert.equal(fb.website, ''); assert.match(fb.social, /facebook/);
  assert.equal(parsePlace(el({ website: 'https://notfacebook.com' })).website, 'https://notfacebook.com');
});
test('unnamed or unplaced elements are dropped', () => {
  assert.equal(parsePlace({ type: 'way', id: 2, tags: { name: 'x' } }), null);
  assert.equal(parsePlace({ type: 'node', id: 2, lat: 1, lon: 1, tags: {} }), null);
});
test('query contains the bounding box', () => assert.match(buildQuery({ south: 1, west: 2, north: 3, east: 4 }), /1\.00000,2\.00000,3\.00000,4\.00000/));
test('hostile listing data cannot inject markup', () => {
  const bad = '"><img src=x onerror=alert(1)></script><script>alert(1)</script>';
  const s = newSite({ id: 'x', name: bad, address: bad, phone: bad, email: bad, hours: bad, category: 'shop' });
  Object.assign(s, { accent: '</style><script>', hero: 'javascript:alert(1)', formEndpoint: 'javascript:alert(1)', lang: bad });
  const html = renderSite(s);
  assert.equal(html.match(/<script/g).length, 1);
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('javascript:'));
});
test('every category renders', () => { for (const category of CATEGORIES) assert.match(renderSite(newSite({ id: 'x', name: 'Z', category })), /<h1/); });
test('hours', () => assert.equal(readableHours('Mo-Fr 09:00-17:00; Su off'), 'Mon-Fri 09:00-17:00\nSun closed'));
test('csv blocks formulas but keeps phones', () => {
  const out = toCsv([{ name: '=1+1', phone: '+44 1225 000000', notes: 'a "b"' }]);
  assert.ok(out.includes(`"'=1+1"`)); assert.ok(out.includes('"+44 1225 000000"')); assert.ok(out.includes('"a ""b"""'));
});
test('setField ignores unknown paths', () => { const s = newSite({ id: 'x', name: 'Z' }); setField(s, '__proto__.x', 1); setField(s, 'services.0.title', 'Hi'); assert.equal(s.services[0].title, 'Hi'); assert.equal({}.x, undefined); });
test('backup validation', () => { assert.throws(() => clean({ a: 1 })); assert.equal(clean({ leads: { a: { name: 'A', status: 'zz' } }, sites: {} }).leads.a.status, 'new'); });

const text = { headline: ' H ', tagline: 'T', servicesTitle: 'S', services: [{ title: 'a', text: 'b' }, { title: '', text: 'x' }], aboutTitle: 'A', about: 'B' };
const reply = (d, stop_reason = 'end_turn') => ({ stop_reason, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(d) }] });
test('AI request carries the facts and leaves out contact details', () => {
  const body = JSON.stringify(buildRequest({ ...newSite({ id: 'x', name: 'Zed', phone: '0123', email: 'a@b.c' }), facts: 'two chairs' }, 'hairdresser'));
  assert.ok(body.includes('two chairs') && body.includes('hairdresser') && body.includes('Zed'));
  assert.ok(!body.includes('0123') && !body.includes('a@b.c'));
});
test('AI reply is trimmed and empty services dropped', () => { const r = readReply(reply(text)); assert.equal(r.headline, 'H'); assert.equal(r.services.length, 1); });
test('bad AI replies are rejected', () => {
  for (const stop of ['refusal', 'max_tokens', 'schema_enforcement_failed']) assert.throws(() => readReply(reply(text, stop)));
  assert.throws(() => readReply(reply({ ...text, about: '' }))); assert.throws(() => readReply(reply({ ...text, services: [] })));
  assert.throws(() => readReply({ stop_reason: 'end_turn', content: [] }));
});
test('AI errors are explained', () => { assert.match(explainError(401, 'CORS requests are not allowed for this Organization'), /blocks requests/); assert.match(explainError(400, 'Your credit balance is too low'), /credit/); assert.match(explainError(401), /not accepted/); });
test('extra details are readable', () => {
  const x = Object.fromEntries(parsePlace(el({ cuisine: 'fish_and_chips;pizza', wheelchair: 'limited', 'payment:cash': 'yes', takeaway: 'weird' })).extra);
  assert.equal(x.Cuisine, 'fish and chips, pizza'); assert.equal(x['Wheelchair access'], 'Partly'); assert.equal(x.Payment, 'Cash'); assert.equal(x.Takeaway, undefined);
});
test('links are safe', () => {
  assert.equal(webLink('javascript:alert(1)'), ''); assert.equal(webLink('somehandle'), ''); assert.equal(webLink('www.a.com/x'), 'https://www.a.com/x');
  const q = new URL(googleLinks({ name: 'A&B', kind: 'cafe', address: '1 High St, BA1' }, { street: 'High St', town: 'Bath', country: 'United Kingdom' }).maps).searchParams.get('query');
  assert.equal(q, 'A&B cafe, High St, Bath, United Kingdom');
  assert.ok(googleLinks({ name: 'Zed', address: '1 High St' }).maps.includes('1+High+St'));
});
