# Scan tracking

Tracking is optional. URL codes work as static payloads if no Worker URL is configured.

## 1. Google Sheet

Create a sheet. Copy the ID between `/d/` and `/edit`.

The script creates two tabs if they are missing:

- `QR_Codes` — id, final URL, label, campaign, created at, active, scan count
- `Scans` — timestamp, id, IP, device, OS, browser, city, region, country, user agent

## 2. Apps Script

1. [script.google.com](https://script.google.com) → New project.
2. Paste `apps-script/Code.gs`.
3. Set `SHEET_ID`.
4. Deploy → New deployment → **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Authorize and copy the `https://script.google.com/macros/s/…/exec` URL.

Treat that URL as a secret. See [SECURITY.md](../SECURITY.md).

## 3. Cloudflare Worker

1. Create a Worker.
2. Paste `worker/worker.js` (or `npx wrangler deploy` from `worker/` after `wrangler secret put APPS_SCRIPT_URL`).
3. If you paste in the dashboard, set `APPS_SCRIPT_URL` at the top of the file.
4. Deploy. Copy `https://<name>.<subdomain>.workers.dev` or your custom domain.

Health check: `GET /health` should return JSON.

## 4. Connect the UI

Setup → paste the Worker origin → **Test connection**. Generate a URL QR. Confirm a row appears in `QR_Codes`, then scan it and confirm `Scans`.

## Edit without reprinting

Tracked QRs → **Edit** → new https URL. The Worker resolves `/r/:id` on each scan.

## Shortener

On the URL form, **Shorten URL** creates a tracked id with campaign `shortener` and shows `https://<worker>/r/<id>`.
