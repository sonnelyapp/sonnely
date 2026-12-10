# Contributing

Thanks for helping with Sonnely! Bug reports, ideas and pull requests are all welcome.

## Before you start

- **Apple Music needs a developer key.** Running the player locally needs a MusicKit key from the
  [Apple Developer Program](https://developer.apple.com/programs/) (paid). Setup: [`docs/setup-apple-music.md`](docs/setup-apple-music.md).
- **Official vs unofficial API:** read [`docs/apple-api.md`](docs/apple-api.md). Don’t widen the amp `/me` proxy
  without an issue first — it increases Apple ToS / developer-account risk.
- **No key? You can still help** with UI and styling, translations and copy, lyrics (LRCLIB), Linux/Mac packaging,
  docs, and bug reports. Say in the PR what you could and couldn't test.
- For a bigger change, open an issue first so we can agree on the approach.

## Run it

```sh
pnpm install
cp .env.example .env.local   # fill in your Apple keys
pnpm dev                     # http://localhost:3000
```

Desktop app (Tauri): see [`desktop/README.md`](desktop/README.md).

## Pull requests

- One feature or fix per PR, on its own branch.
- Before opening: `pnpm lint`, `pnpm typecheck`, and `pnpm test` should pass.
- Add a screenshot or short clip for anything visible.
- Style: no semicolons, double quotes, keep lines under ~120 characters. Comments in English or Korean are both fine.
- Never commit keys, tokens or `.env.local`.
- Security bugs: email per [SECURITY.md](SECURITY.md). Don’t file a public issue.

## License

Sonnely is [AGPL-3.0](LICENSE). By sending a pull request you agree your contribution is released under the same license.
