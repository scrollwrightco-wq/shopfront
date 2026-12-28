# Shopfront

Find local businesses with no website listed, build them one, and keep everything you charge.

Shopfront is a free, open-source web app with no accounts, credits or server. AI writing is optional and uses your own API key.

**Use it now:** https://scrollwrightco-wq.github.io/shopfront/

## What it does

- **Find:** search any town on OpenStreetMap and filter to businesses with no website listed.
- **Check:** click a business for its address, phone, hours and other details, with its Google rating card and links to its reviews.
- **Build:** start from a template filled with the business's own details. Click text to edit it, add a photo, and pick a style and colour.
- **Write (optional):** have Claude write the text from facts you give it, using your own API key.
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

## AI writing

Open a site, add a few facts about the business, paste a Claude API key and choose **Write the text**. **Undo** brings back what was there before.

- **Cost:** a run usually costs a few US cents, billed by Anthropic to the key you use. [Get a key](https://platform.claude.com/docs/en/get-api-key), and consider setting a spend limit in the Claude Console.
- **Your key:** it goes only to Anthropic and is kept in the browser tab until you close it. It is never saved with your sites or included in backups. Avoid using it on a shared computer.
- **What is sent:** the business name, type, address, hours, service titles and your facts.
- **Accuracy:** Claude is told not to invent anything, but check every line before you publish.
- **Model:** set in `js/ai.js`. The default, Claude Opus 5.6, needs an organization with standard 30-day data retention.

## Good to know

- "No website listed" means OpenStreetMap has none on record. The business may still have one, so check first.
- Opening a business loads a Google Maps card, which sends its name and address to Google. The card needs no key, but Google could change or withdraw it. Reviews themselves open on Google.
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
