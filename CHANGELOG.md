# Changelog

## 3.1.0

First public version.

- Forced moves have their own label and no longer count towards accuracy.
- The engine's first choice and checkmates are never penalised.
- A missed mate in five or fewer moves is always mentioned.
- "Superbe" (great move) now means the only good move.
- Batch analysis gives the same result whatever the number of engines.
- 44 opening lines added.

Known limits: evaluations are capped at ±10 pawns, about one label in five changes between depth 14 and 18, level benchmarks were computed with the 3.0 rules, and sleep during an analysis is untested.
