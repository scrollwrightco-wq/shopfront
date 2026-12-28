import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePlace, buildQuery } from '../js/places.js';
import { renderSite, newSite, toCsv, readableHours, setField, CATEGORIES } from '../js/site.js';
import { clean } from '../js/store.js';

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
