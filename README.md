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

## Guarded cloud-browser test

The first browser-session endpoint is deliberately restricted to the NOVA site:

- `POST /api/session/start` — creates a 10-minute Browser Run session, opens `https://kaidevious.github.io/NOVA-OS/`, and returns a five-minute Cloudflare Live View URL.
- `POST /api/session/close` — closes a session by ID.
- Browser Run guardrails permit only the exact `kaidevious.github.io` hostname for this test.

The Worker requires a secret named `NOVA_SESSION_KEY`. In the Cloudflare dashboard, open **Workers & Pages → nova-engine → Settings → Variables and Secrets**, add it as a **Secret**, and choose a long random value. Do not put the value in GitHub source, a public variable, or chat. The NOVA homepage prompts for this key when starting a test and does not save it.

The Wrangler config now declares the Browser Run binding named `BROWSER`. The account must have Browser Run enabled and available. If deployment reports a Browser Run binding or entitlement error, enable Browser Run for the account in Cloudflare and rerun the deployment workflow.

This is an initial controlled test, not a general-purpose proxy or full in-page browser yet. Live View opens in a separate browser tab; it is not embedded in NOVA.
