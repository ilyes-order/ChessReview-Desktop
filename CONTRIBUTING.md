# Contributing

Issues and pull requests are welcome, in English or French.

**Good places to start**

- Improving the English texts. Every text is written in both languages, side by side: `t('Parties','Games')`. Names, openings and error messages are translated in `src/i18n.ts`.
- Reporting a move whose label looks wrong. Please include the position (FEN), the move, the depth and the label you expected.
- Testing with PGN files from other sites and programs.

**Before opening a pull request**

```powershell
pnpm install
pnpm engine
pnpm test
pnpm build
```

- Write new texts in both languages. A test fails if a screen contains French outside `t()`.
- Add a test for each fix. It should fail without the change.
- Do not tune thresholds to match one game. Changes to `src/model.ts` need a measurement on many games.
- Do not commit real games, libraries or backups: they contain other people's names.
