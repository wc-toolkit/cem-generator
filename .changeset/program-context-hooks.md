---
"@wc-toolkit/cem-generator": minor
---

Pass a run-level `ProgramContext` to `afterAllFiles`, `afterManifest`, and `afterGenerate` as a second argument: `typescript` (the TypeScript API), `program` (the run's program), and `checker`. Hooks that take one argument keep working.

`FileContext` also gains `typescript`, so `onFile` plugins can use the same TypeScript API without importing it.
