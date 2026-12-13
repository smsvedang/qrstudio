# QR Studio

**Open-source QR generator you can host on your own domain.** Create 12 types of codes in the browser, brand them, print them, and optionally track every scan with infrastructure you own — a Cloudflare Worker and a Google Sheet.

[![License: MIT](https://img.shields.io/badge/License-MIT-indigo.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-22c55e.svg)](CONTRIBUTING.md)
[![Self-host](https://img.shields.io/badge/self--host-Docker%20%7C%20Pages%20%7C%20nginx-6366f1.svg)](docs/SELF-HOSTING.md)

> Generation is 100% client-side. Tracking is optional. There is no vendor lock-in and no paid SaaS dependency for the core product.

## Why this exists

Most QR tools either watermark your codes, hide analytics behind a paywall, or keep destination URLs on someone else's servers. QR Studio is a static app plus two copy-paste backends. Fork it, put it on `qr.yourdomain.com`, and keep posters, stickers, and scan logs under your control.

## Features

| Area | What you get |
| --- | --- |
| Types | URL, text, Wi‑Fi, vCard, email, SMS, phone, WhatsApp, UPI, location, event, number |
| Design | Colors, presets, error correction, logo overlay, PNG / SVG / hi-res export |
| Tracking | Short `/r/:id` links, edit destination without reprinting, scan device / OS / geo |
| Tools | Bulk generate, camera + image scanner, local history |
| Hosting | GitHub Pages, Docker, nginx, Caddy, any static host |
| Product | Dark / light theme, PWA, mobile bottom nav, in-app guides |

## Quick start

```bash
git clone https://github.com/smsvedang/qr-studio.git
cd qr-studio
docker compose up --build
# open http://localhost:8080
```

Or open `index.html` through any static server (GitHub Pages, nginx, `npx serve`). Opening as `file://` works for generation but not for fetching Worker/Apps Script source in the docs tabs.

**Live demo:** use GitHub Pages on this repository after the workflow runs.

## Architecture

```
Phone camera
    │  scans printed QR
    ▼
Your domain Worker  ──302──►  final URL (editable later)
    │
    └── log scan ──► Apps Script ──► Google Sheet (you own)
```

The UI never has to know Google credentials. It only talks to your Worker.

## Self-host on your domain

1. Serve the static files (Pages, Docker, or nginx). See [docs/SELF-HOSTING.md](docs/SELF-HOSTING.md).
2. Optionally attach a custom domain to Pages (`studio.example.com`).
3. Deploy [`worker/worker.js`](worker/worker.js) and bind `qr.example.com` (or the same host via a route).
4. Deploy [`apps-script/Code.gs`](apps-script/Code.gs) as a web app (Execute as **Me**, access **Anyone**).
5. Open **Setup** in the app and paste the Worker origin. Or set `defaultWorkerUrl` in [`config.js`](config.js).

Full walkthrough: [docs/TRACKING.md](docs/TRACKING.md) · custom domains: [docs/CUSTOM-DOMAIN.md](docs/CUSTOM-DOMAIN.md).

## Documentation

| Guide | Contents |
| --- | --- |
| [User guide](docs/USER-GUIDE.md) | Create, style, print, scan |
| [QR types](docs/QR-TYPES.md) | Payload formats |
| [Self-hosting](docs/SELF-HOSTING.md) | Pages, Docker, nginx, Caddy |
| [Custom domain](docs/CUSTOM-DOMAIN.md) | DNS, TLS, branded short links |
| [Tracking](docs/TRACKING.md) | Worker + Sheets setup |
| [Security](SECURITY.md) | What is stored where |
| [Contributing](CONTRIBUTING.md) | How to send a PR |

## Configure an instance

```js
// config.js
window.QR_STUDIO_CONFIG = {
  appName: 'QR Studio',
  defaultWorkerUrl: 'https://qr.example.com',
  analyticsId: '', // empty disables Google Analytics
};
```

Replace `assets/icons/logo.svg` to brand the app. Analytics is **off** unless you set an ID — self-hosters do not phone home.

## Stack

- Vanilla HTML / CSS / JS (no build step)
- [qrcodejs](https://github.com/davidshimjs/qrcodejs) and [jsQR](https://github.com/cozmo/jsQR) from CDN
- Cloudflare Workers + Google Apps Script for optional tracking

## License

[MIT](LICENSE) © Vedang Soni

If this saves you a SaaS bill, star the repo and tell someone who still reprints posters when a URL changes.
