# Sonnely

An open-source Apple Music client for Windows, Mac and Linux.

[Download](https://sonnely.app) · [한국어](https://sonnely.app/ko)

<p align="center">
  <a href="https://sonnely.app">
    <img src="https://sonnely.app/opengraph-image" alt="Sonnely" width="640" />
  </a>
</p>

Full playback needs an Apple Music subscription. Not affiliated with Apple.

The app isn't code-signed yet, so the first launch shows a warning. **Mac:** System Settings → Privacy & Security → *Open Anyway*. **Windows:** *More info* → *Run anyway*.

Library reads prefer official MusicKit; some library edits and fallbacks use a server proxy to Apple’s web-player API. That has **ToS / account risk** — see [`docs/apple-api.md`](docs/apple-api.md). Privacy: we don’t store your Music User Token; it may transit our host briefly for those requests ([privacy](https://sonnely.app/privacy)).

## Develop

```sh
pnpm install
pnpm dev
```

Apple Music keys: [`docs/setup-apple-music.md`](docs/setup-apple-music.md). API boundaries: [`docs/apple-api.md`](docs/apple-api.md). Desktop: [`desktop/README.md`](desktop/README.md).

Want to help? See [CONTRIBUTING.md](CONTRIBUTING.md).

Security reports: [SECURITY.md](SECURITY.md) (private report or email — don’t open a public issue).

## License

[AGPL-3.0](LICENSE)
