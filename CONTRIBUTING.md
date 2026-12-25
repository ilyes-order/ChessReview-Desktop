# Contributing

Issues and pull requests are welcome, in English or French.

**Good places to start**

- Translating the interface. Texts are currently written in French directly in `src/`, so a first step is to extract them.
- Reporting a move whose label looks wrong. Please include the position (FEN), the move, the depth and the label you expected.
- Testing with PGN files from other sites and programs.

**Before opening a pull request**

```powershell
pnpm install
pnpm engine
pnpm test
pnpm build
```

- Add a test for each fix. It should fail without the change.
- Do not tune thresholds to match one game. Changes to `src/model.ts` need a measurement on many games.
- Do not commit real games, libraries or backups: they contain other people's names.
