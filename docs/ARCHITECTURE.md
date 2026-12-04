# NOVA Engine architecture

## Goal

Provide NOVA OS with a cloud-hosted rendering capability while keeping the UI and backend separate.

## Components

1. **NOVA UI** — existing GitHub Pages application.
2. **NOVA Engine API** — authentication, session ownership, policy enforcement, and orchestration.
3. **Managed browser runtime** — isolated Chromium sessions supplied by a browser-rendering host.
4. **NOVA display client** — receives an approved browser view and forwards user input through the authenticated session API.

## Important protocol distinction

Wisp is a transport protocol, not a browser renderer. A Wisp relay alone does not create a browser, interpret HTML, execute JavaScript, or provide a safe session model. This project does not start an unrestricted Wisp relay.

## Security requirements before browser sessions are enabled

- Require authentication for every session and action.
- Enforce an administrator-managed destination allowlist.
- Block loopback, private, link-local, and cloud metadata addresses; validate DNS results and redirects to prevent SSRF.
- Isolate browser contexts by user/session and expire them.
- Never expose browser-provider credentials or CDP endpoints to the frontend.
- Apply request, session-duration, concurrency, and bandwidth limits.
- Do not provide a feature intended to evade school, workplace, parental, or network controls.
- Do not log page contents, passwords, or session cookies.

## Implementation phases

1. Health API and destination-policy foundation (current).
2. Choose and configure a managed browser-rendering host.
3. Add authenticated session creation and lifecycle APIs.
4. Add a supported interactive display/input channel.
5. Integrate NOVA UI and test approved destinations.
6. Add deployment automation, monitoring, and abuse controls.

The service is not ready for general browsing until phases 2–5 are implemented and tested.
