# Run log

- 2026-11-28 — Task 1 done: Vite 6 + Preact + TS strict scaffold, vitest/jsdom, zod content schema + loader (6 tests pass, build OK). Ruling: activity variants use `.passthrough()` so type-specific fields aren't stripped before Tasks 4–8 add them; parent-instructionTr and duplicate-id rules live in the unit's `superRefine` (zod discriminated unions can't hold refined members). Spec and plan were already in docs/.
