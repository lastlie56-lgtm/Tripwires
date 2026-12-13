# GHOSTLINE

**A night shift with ghosts in it.** GHOSTLINE is a story-driven, terminal-style cyber-noir game about surveillance, trust, and the people caught between a street crew and the bureau watching them.

- **Browser edition:** [`game/`](game/) — static and playable when served locally; the landing page and game route are ready for Pages.
- **Android APK:** [Download the official v6.4 build](https://github.com/lastlie56-lgtm/Tripwires/releases/download/v6.4/GHOSTLINE-v6.4.apk); see the [GitHub release notes](https://github.com/lastlie56-lgtm/Tripwires/releases/tag/v6.4).
- **Support:** [ghostlinehr@gmail.com](mailto:ghostlinehr@gmail.com)

Free to play, no account, no ads, no in-app purchases. The Android game works offline; its signed update check is optional and can be disabled in the game settings. GHOSTLINE is fiction, not a real-world security tool.

## What’s in this repository

- `index.html`, `styles.css`, `site.js`, `assets/` — official landing page and original GHOSTLINE campaign artwork.
- `game/` — the complete browser-playable game package (content build 56), including its local scripts, icons, manifest, and in-game legal documents.
- `.github/workflows/pages.yml` — static GitHub Pages deployment.

The browser game runs as a static site; no build step, account, or third-party runtime dependency is required. Open `game/index.html` from a local static server, or use the Play link above.

## Android v6.4

The official APK is hosted on [Google Drive](https://drive.google.com/file/d/1C7y7IKRvDJdhD4Pe_dw11VWXfVMNO8fv/view?usp=drivesdk); the [v6.4 GitHub release notes](https://github.com/lastlie56-lgtm/Tripwires/releases/tag/v6.4) document this build. It is 79,219,146 bytes and targets Android 7.0 or newer.

**SHA-256:** `ff27e20229ca63ef24001f6c31f10f1b3149506d7adc05f0b514d63d5e4aa269`

See [the install and verification guide](docs/INSTALL-GHOSTLINE-v6.4.md) before installing. Only use an APK whose hash matches the value above.

## Local preview

From the repository root:

```sh
python3 -m http.server 4173 --bind 0.0.0.0
```

Then open `http://localhost:4173/` for the landing page or `http://localhost:4173/game/` to enter the game. The game is designed for desktop and mobile; landscape orientation gives the terminal deck more room.

## Publishing

The Pages workflow is configured for pushes to `main` and the current Arena work branch. The initial Pages enablement was blocked because the GitHub connection cannot create a Pages site; after repository Pages permission is restored, select **GitHub Actions** as the Pages source and the site will deploy from the root, with the game at `/game/`. Until then, use the local preview command above. The site is plain HTML, CSS, and JavaScript.

## Rights

GHOSTLINE and its source, story, art, sound, characters, name, and game design remain © 2026 GHOSTLINE, all rights reserved. This repository is the official publication; public visibility is not an open-source licence or permission to reuse, modify, repackage, or redistribute the game. See the in-game [Copyright & Ownership](game/legal/copyright.html), [Terms](game/legal/terms.html), and [Licences](game/legal/licenses.html) documents. The underlying game’s notices are retained in the published files.
