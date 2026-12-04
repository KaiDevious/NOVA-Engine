# NOVA Engine

A separate backend project for NOVA OS.

## Deployment status

The Cloudflare Worker deployment foundation is configured. Once the GitHub Actions secrets are present, pushes to `main` that change `worker/**`, `wrangler.toml`, or the deployment workflow automatically deploy the Worker.

**This is an API foundation, not yet a working cloud browser.** Browser rendering and Wisp transport are explicitly reported as not configured.

## Cloudflare deployment setup

In this repository's GitHub Settings → Secrets and variables → Actions, add:

- `CLOUDFLARE_API_TOKEN` — an account API token with permission to edit Workers.
- `CLOUDFLARE_ACCOUNT_ID` — your Cloudflare account ID.

Do not commit either value or share it in chat. The deployment workflow is `.github/workflows/deploy-engine.yml`.

Expected Worker name: `nova-engine`. After deployment, its default address will be shown in the GitHub Actions deployment log, typically `https://nova-engine.<your-workers-subdomain>.workers.dev`.

## Endpoints

- `GET /health` — service status.
- `POST /api/policy/check` — checks whether an HTTP(S) destination hostname is in the configured exact-host allowlist.

The allowlist is empty by default, so all destination checks are denied until an administrator configures it. The API does not fetch or proxy websites.

## Architecture

- NOVA OS remains the frontend on GitHub Pages.
- NOVA Engine is a separate Cloudflare Worker API.
- A managed browser-rendering runtime and authenticated interactive session transport still need to be implemented.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
