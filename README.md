# Sonnely

> Where sound stays. / 소리가 머무는 곳.

**An open-source Apple Music client for desktop** — lyrics that fill in word by word, immersive now-playing modes, your library, charts, radio, and a few-MB installer.

Not affiliated with Apple. You need an [Apple Music](https://www.apple.com/apple-music/) subscription for full playback.

[Website](https://sonnely.app) · [Download](https://sonnely.app) · [Releases](https://github.com/siregon72/sonnely-releases/releases/latest) · [한국어 소개](https://sonnely.app/ko)

<p align="center">
  <a href="https://sonnely.app">
    <img src="https://sonnely.app/opengraph-image" alt="Sonnely" width="640" />
  </a>
</p>

## Download

| Platform | Installer |
| --- | --- |
| **Windows** 10 / 11 | [Sonnely-Windows-Setup.exe](https://github.com/siregon72/sonnely-releases/releases/latest/download/Sonnely-Windows-Setup.exe) (~2MB) |
| **Mac** (Apple Silicon & Intel) | [Sonnely-Mac.dmg](https://github.com/siregon72/sonnely-releases/releases/latest/download/Sonnely-Mac.dmg) (~5MB) |
| **Linux** (.deb) | [Sonnely-Linux.deb](https://github.com/siregon72/sonnely-releases/releases/latest/download/Sonnely-Linux.deb) |

First launch may show an unsigned-app warning (no paid code signing yet). Windows: *More info → Run anyway*. Mac: *Privacy & Security → Open Anyway*.

## Highlights

- **Now playing modes** — classic, immersive, vinyl, shelf, lyrics
- **Synced lyrics** — word-by-word fill (via [LRCLIB](https://lrclib.net)), delay adjust for Bluetooth
- **Your library** — playlists, albums, songs, likes, add / remove / reorder
- **Charts, new music, radio** — including live stations in the desktop app
- **Desktop-first** — shortcuts, sleep timer, system tray option, auto-update
- **Light footprint** — Windows/Mac use the OS webview (Tauri); Linux uses a Chrome app window

Without signing in you get 30-second previews. Full songs need Apple Music connected in the app.

## Stack

| Area | Choice |
| --- | --- |
| Web player | Next.js, React, TypeScript, Tailwind |
| Desktop | Tauri 2 (Windows · macOS), Chrome `--app` on Linux |
| Music | Apple MusicKit JS + Apple Music API |
| Hosting | Vercel (`sonnely.app` / `app.sonnely.app`) |

Installers are published to the public [`sonnely-releases`](https://github.com/siregon72/sonnely-releases) repo so the code repo stays the place for issues and PRs.

## Develop

1. Follow [`docs/setup-apple-music.md`](docs/setup-apple-music.md) and put keys in `.env.local` (see `.env.example`).
2. `pnpm install` then `pnpm dev` → http://localhost:3000
3. Desktop app: see [`desktop/README.md`](desktop/README.md) (`cd desktop && npm install && npm run dev`)

Never commit `.env.local` or Apple `.p8` keys.

## Contributing

Issues and PRs are welcome. One feature or fix per PR keeps review easy. Please keep UI copy in Korean 해요체 if you change player strings.

## License

[GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only)

You can use, change, and share this project. If you distribute a modified version **or run it as a network service others can use**, you must publish that source under the same license.

Apple, Apple Music, and MusicKit are trademarks of Apple Inc. Sonnely is an independent personal project and is not endorsed by Apple.
