# User guide

QR Studio is a browser app. You do not create an account. Codes are generated on your device.

## Create

1. Open **Create**.
2. Pick a type (URL is the default).
3. Fill required fields.
4. Optionally set colors, size, error correction, label, campaign, and a logo.
5. Tap **Generate QR code**.
6. Download PNG, SVG, or a hi-res PNG for print.

**Logo tip:** use error correction **H** and keep the logo under ~20% of the code.

## History

The last 50 codes stay in this browser's `localStorage`. Clearing site data removes them. History is not synced across devices.

## Scanner

- **Camera** uses the rear camera when the browser allows it (HTTPS required on most phones).
- **Upload** decodes a screenshot or photo with jsQR, entirely locally.

## Bulk

Paste one value per line. Choose URL, text, phone, or number. Download individually or all at once. Bulk codes are not tracked.

## Tracking (optional)

See [TRACKING.md](TRACKING.md). Only **URL** types encode the Worker path. Other types (Wi‑Fi, vCard, UPI, …) embed the payload directly so they work without a network hop.

## Themes and PWA

Dark and light themes persist in `localStorage`. Add the site to the home screen from a supporting mobile browser for a standalone window.
