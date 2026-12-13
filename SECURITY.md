# Security

## What this project stores

| Data | Where |
| --- | --- |
| Local history | Browser `localStorage` on the visitor's device |
| Worker URL / sheet ID (setup form) | Browser `localStorage` |
| Tracked destinations and scans | **Your** Google Sheet, via Apps Script |
| Scan IP / UA / coarse geo | Worker request headers → Sheet (if tracking is enabled) |

The static UI does not include a backend of its own. Self-hosters should serve it over HTTPS.

## Apps Script access

The web app must be deployed with access **Anyone** so the Worker can call it. That means anyone who knows the script URL can post actions. Treat the `/exec` URL as a secret: do not commit it, and rotate by creating a new deployment if it leaks.

For stronger setups, put the Worker on an authenticated Cloudflare Access path for `/api/*` while leaving `/r/:id` public.

## Reporting a vulnerability

Open a **private** security advisory on GitHub if the repository has that enabled, or email the maintainer listed on the GitHub profile. Do not file a public issue for exploitable bugs in the Worker or Apps Script.
