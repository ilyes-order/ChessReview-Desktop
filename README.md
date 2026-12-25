<div align="center">

<img src="docs/images/icon.png" width="96" alt="">

# ChessReview

**Free, private chess game review for Windows, powered by Stockfish 19.**

Import your games, find the moves that decided them, and train on your own mistakes.<br>
No account, no subscription, no limit on reviews. Your games stay on your computer.

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)
[![License: GPL v3](https://img.shields.io/badge/license-GPLv3-blue.svg)](LICENSE)
![Windows](https://img.shields.io/badge/platform-Windows%2010%2F11-0078D6)
![Stockfish 19](https://img.shields.io/badge/engine-Stockfish%2019-4c9a5f)

[Français](README.fr.md) · [How moves are classified](docs/classification.md) · [Measured accuracy](docs/validation.md)

</div>

![Move-by-move review of Morphy's Opera Game](docs/images/review.png)

> Available in English and French. ChessReview follows your Windows language, and you can change it in Settings.

## What it does

- **Reviews every move.** Brilliant, great, best, excellent, good, book, forced, inaccuracy, mistake, miss, blunder, with a short explanation and the better move.
- **Analyses in batches.** Drop a PGN file with hundreds of games, pause whenever you like, resume later.
- **Shows what to work on.** Openings, game phases, tactics, time trouble and trends across all your games. It tells you when a sample is too small to conclude.
- **Turns mistakes into exercises.** Replay your own positions and find the move you missed.
- **Protects your library.** Verified single-file backups, restore with confirmation, and damaged games set aside instead of blocking everything.

| Game report | Insights |
|---|---|
| ![Game report](docs/images/report.png) | ![Insights](docs/images/insights.png) |

| Skills by situation | Training on your mistakes |
|---|---|
| ![Skills](docs/images/skills.png) | ![Training](docs/images/training.png) |

<sub>Screenshots use Morphy's 1858 Opera Game and a demo library of engine-generated games.</sub>

## Honest numbers

Many tools claim to match Chess.com. This one shows what was measured.

- On **553 public games**, the accuracy score differs from Chess.com's by **3.8 points** on average (depth 14).
- Move labels cannot be compared at scale, because Chess.com does not publish them through its API.
- About one label in five changes between depth 14 and depth 18, mostly between neighbouring labels.
- Beyond ±10 pawns the evaluation is capped, so a careless move in a won position may still be called excellent.

The method, results and limits are in [docs/validation.md](docs/validation.md). ChessReview does not reproduce Chess.com's CAPS2 formula, which is not public.

## Install

Download `ChessReview-Setup-x.y.z.exe` from the [Releases](../../releases) page and run it. Installers are built from this source code by [GitHub Actions](../../actions/workflows/release.yml), and each release lists the SHA-256 of its file.

The program is not code-signed, so Windows may show a warning. If you prefer, you can build it yourself.

## Build from source

You need Windows 10 or 11 (64-bit), [Node.js](https://nodejs.org) 24 and [pnpm](https://pnpm.io) 10.

```powershell
pnpm install
pnpm engine     # downloads the official Stockfish 19 and checks its SHA-256
pnpm test
pnpm package    # builds the installer into release/
```

To run without packaging: `pnpm build`, then `pnpm desktop`.

## Privacy

Games, analyses and settings are stored in a local SQLite database (`%APPDATA%\ChessReview`). ChessReview has no telemetry, no account and no server. The embedded Chromium engine may contact Google for its own components.

## Built with

Electron, React, TypeScript, SQLite, [chess.js](https://github.com/jhlywa/chess.js) and [Stockfish](https://stockfishchess.org).

## License

The code is released under the [GNU GPL v3](LICENSE). Stockfish is also under GPL v3 and runs as a separate program. The chess pieces are by Colin M. L. Burnett, adapted, under [CC BY-SA 3.0](vendor/ATTRIBUTION.md). Other notices are in [`vendor/`](vendor/THIRD_PARTY_NOTICES.md).

ChessReview is an independent project. It is not affiliated with Chess.com, Lichess or the Stockfish team.

---

If ChessReview helps you, a ⭐ helps other players find it.
