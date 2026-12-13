# Contributing to QR Studio

Thanks for helping make a serious open-source QR studio.

## Ground rules

- Keep the UI **static** — no required build step for the core app.
- Generation must work **without** a Worker.
- Prefer small, reviewable pull requests.
- Match existing naming, spacing, and CSS variables.

## Local preview

```bash
npx --yes serve .
# or
docker compose up --build
```

## Where to change things

| Want to… | Edit |
| --- | --- |
| Layout / theme | `assets/css/app.css`, `index.html` |
| Generator / scanner | `assets/js/app.js` |
| Redirect / API | `worker/worker.js` |
| Sheet schema | `apps-script/Code.gs` |
| Docs | `docs/`, `README.md` |

## Pull requests

1. Fork and branch from `main`.
2. Describe the user-visible change.
3. If you touch tracking, note how you tested `/health`, create, list, and redirect.
4. Do not commit secrets, Sheet IDs, or personal Analytics IDs.

## Issues

Use the templates under `.github/ISSUE_TEMPLATE`. Search first — duplicate reports slow everyone down.
