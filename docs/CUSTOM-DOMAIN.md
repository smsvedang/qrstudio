# Custom domains

You can put the **UI** and the **short links** on the same hostname or on two hostnames.

## Option A — studio on Pages, shorts on a Worker

| Host | Role |
| --- | --- |
| `studio.example.com` | Static QR Studio UI |
| `go.example.com` | Worker `/r/:id` redirects |

1. GitHub Pages → custom domain `studio.example.com` (A/AAAA or CNAME as GitHub documents).
2. Cloudflare DNS: CNAME or A for `go` → Workers custom domain / route `go.example.com/*`.
3. In the app Setup, set Worker URL to `https://go.example.com`.

Printed codes then look like `https://go.example.com/r/abc1234`.

## Option B — everything on Cloudflare

Serve the static site from **Workers + Assets** or **Pages**, and attach the Worker script as the fallback for `/r/*` and `/api/*`. This repo ships the Worker as a standalone script for the simplest mental model (Option A).

## TLS

Use HTTPS everywhere. Phone cameras and `getUserMedia` expect a secure origin. Cloudflare and GitHub Pages issue certificates automatically once DNS is correct.

## CORS

The Worker already sends `Access-Control-Allow-Origin: *` so a UI on another subdomain can call `/api/*`. Restrict this in `worker/worker.js` if you only want your studio origin to manage codes.
