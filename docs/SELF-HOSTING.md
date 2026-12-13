# Self-hosting QR Studio

The frontend is static files. Any HTTPS file host works.

## GitHub Pages

1. Fork or push this repository.
2. Settings → Pages → **GitHub Actions**.
3. Push to `main`. The workflow in `.github/workflows/pages.yml` publishes the site.
4. Optional: Settings → Pages → Custom domain.

A `.nojekyll` file is included so GitHub does not process the tree as a Jekyll site.

## Docker

```bash
docker compose up --build -d
```

Listens on port **8080**. Change the mapping in `docker-compose.yml` if needed.

```bash
docker build -t qr-studio .
docker run --rm -p 8080:80 qr-studio
```

## nginx

Copy the repo into the web root and use `docker/nginx.conf` as a starting point: `try_files` falls back to `index.html` for client routes.

## Caddy

```caddy
qr.example.com {
	root * /var/www/qrstudio
	file_server
	encode gzip
	try_files {path} /index.html
}
```

A local `Caddyfile` is included for container experiments.

## Branding

Edit `config.js`:

```js
window.QR_STUDIO_CONFIG = {
  appName: 'QR Studio',
  defaultWorkerUrl: 'https://go.example.com',
  analyticsId: '',
};
```

Swap `assets/icons/logo.svg` and the GitHub URL in `index.html` if you maintain a fork.

## What you still need for tracking

Hosting the UI is not enough for analytics. Deploy the Worker and Apps Script as in [TRACKING.md](TRACKING.md), then [CUSTOM-DOMAIN.md](CUSTOM-DOMAIN.md) if you want `go.yourdomain.com`.
