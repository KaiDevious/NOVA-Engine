# NOVA Engine

A separate backend project for NOVA OS.

## Current stage

This repository starts the engine foundation. It is **not yet a live browser service**.

The intended architecture is:
- NOVA OS remains the user interface on GitHub Pages.
- NOVA Engine provides authenticated backend APIs.
- Browser rendering runs in an isolated, managed browser environment.
- The engine enforces an explicit destination allowlist and does not provide an unrestricted proxy, tunnel, or network-restriction bypass.

## Repository layout

- `src/server.js` — small Node.js HTTP API for health and destination-policy checks.
- `.env.example` — local configuration example.
- `docs/ARCHITECTURE.md` — implementation plan and security boundaries.

## Run locally

Requires Node.js 20 or newer.

```sh
cp .env.example .env
node src/server.js
```

The API listens on port 8787 by default.

- `GET /health`
- `POST /api/policy/check` with JSON body `{"url":"https://example.com"}`

Set `NOVA_ALLOWED_HOSTS` to a comma-separated list of exact hostnames. No destinations are permitted until an administrator configures the list.

## Deployment

No hosting or cloud browser has been configured yet. Do not put API tokens or secrets in this repository. Configure secrets in the deployment platform when a deployment target is selected.
