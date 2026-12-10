# Security

## Report a vulnerability

Please **do not** open a public GitHub issue for security problems.

Preferred: use GitHub’s private vulnerability reporting on this repo  
(Security → Report a vulnerability), or email **help@sonnely.app**.

Machine-readable contact: `https://sonnely.app/.well-known/security.txt`

Include:

- What is affected (web player, desktop app, API route, dependency, …)
- Steps to reproduce, or a proof of concept
- Impact (token leak, account access, RCE, …)
- Your preferred contact if you want a reply

We aim to reply within a few days. Please give us a reasonable window before public disclosure.

## Scope

In scope:

- https://sonnely.app and https://app.sonnely.app
- The desktop apps built from this repository
- Secrets handling (Apple Music keys, updater signing keys, GitHub Actions)

Out of scope (unless you found a bug in *our* handling):

- Apple Music / MusicKit / DRM itself
- Issues that only work if the attacker already has the victim’s Apple ID session
- Reports that need social engineering or physical access

## Maintainer notes

- Apple Music developer keys (`APPLE_*`) stay in server env only — never `NEXT_PUBLIC_`.
- **Music User Token** may hit `/api/apple-music/me` for library write/fallback reads. Never log it, never store it, never put it in analytics. Prefer official MusicKit for reads (`src/lib/apple/me-client.ts`).
- Updater signing private keys and `RELEASES_TOKEN` stay in GitHub Secrets / offline backup only.
- Full Content-Security-Policy is not enabled yet: MusicKit and Widevine break easily. Frame embedding is blocked (`frame-ancestors 'none'`).
- Unofficial amp-api usage: see [`docs/apple-api.md`](docs/apple-api.md).
