# Per Scholas AI Hub

Cloudflare Workers Static Assets host for applications built during the Per Scholas AI Solutions Developer program.

This repository is intentionally minimal. The permanent dashboard and design system are deferred; the current root page only redirects to the first deployed app.

## Deployed paths

| Path | App | Source |
|---|---|---|
| `/apps/recall/` | Recall flashcards | [AmirhosseinOlyaei/flashcards-app](https://github.com/AmirhosseinOlyaei/flashcards-app) |

## Architecture

- Cloudflare Workers Static Assets, not Cloudflare Pages.
- Asset-only static hosting: no Worker runtime script is required for the current static apps.
- Program apps are published under `/apps/<app-slug>/` so every project has a stable path on one host.
- The first app slug is `recall`, matching the product name shown in the app rather than the implementation term `flashcards`.

## Local verification

```bash
pnpm install
pnpm check
pnpm dev
```

## Deployment

```bash
pnpm deploy
```

Deployment requires Cloudflare authentication for an account permitted to manage the `perscholas-ai-hub` Worker. The initial deployment may be performed through the Cloudflare API when local Wrangler credentials are unavailable.

## Updating Recall

Copy the current static files from the Recall source repository into `public/apps/recall/`, run `pnpm check`, deploy, and verify `/apps/recall/` in a browser. A deterministic sync/promotion workflow should be added when the hub dashboard is designed.
