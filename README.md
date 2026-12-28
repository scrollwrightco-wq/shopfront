# Shopfront

Find local businesses with no website listed, build them one, and keep everything you charge.

Shopfront is a free, open-source web app. It has no accounts, credits, API keys or server.

## What it does

- **Find:** search any town on OpenStreetMap and filter to businesses with no website listed.
- **Build:** start from a template filled with the business's own details. Click text to edit it, add a photo, and pick a style and colour.
- **Track:** keep leads, notes and statuses. Export them as CSV.
- **Hand over:** download each site as one HTML file that you can host anywhere.

## Run it

Python 3 is enough. There is nothing to install or build.

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open http://localhost:4173.

## Host it free on GitHub Pages

1. Fork this repository, or push it to your own.
2. Open **Settings > Pages**.
3. Under **Deploy from a branch**, choose `main` and `/ (root)`, then save.

## Put a client's site online

Rename the downloaded file to `index.html` and upload it to any static host, such as GitHub Pages, Netlify or Cloudflare Pages. Connect the client's domain in that host's settings. Check the host's terms for commercial use.

To charge clients, use your own payment provider. Shopfront does not handle payments.

## Good to know

- "No website listed" means OpenStreetMap has none on record. The business may still have one, so check first.
- Leads and sites are saved only in your browser. Use **Back up** regularly.
- Searches use the public Overpass and Nominatim servers, which are shared and rate limited. For heavy use, run your own and change the addresses in `js/places.js`.
- Follow local rules on contacting businesses and storing contact details.

## Tests

```bash
npm test
```

Needs Node 20 or later.

## Credits

Business data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the ODbL. If you share exported listings, that licence applies. Maps use [Leaflet](https://leafletjs.com).

Code is under the [MIT licence](LICENSE).
