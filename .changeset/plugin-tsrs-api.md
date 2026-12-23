---
"@wc-toolkit/cem-generator": minor
---

Expose the TypeScript API that plugins need, so plugins can depend on `@wc-toolkit/cem-generator` alone instead of importing `tsrs`.

- Types: the `ts` namespace (AST node types), and `Checker`, `Program`, `Type`, and `TsSymbol` (the checker's `Symbol`, renamed so it does not shadow the global).
- `typescriptApi`: the API object passed as `context.typescript`, now exported. It includes the `tsrs/sync` type guards (`isStringLiteralType`, `isNumberLiteralType`, and the other `is*Type` helpers) and the flag enums `SymbolFlags`, `TypeFlags`, and `ObjectFlags`. The guards and enums are also exported from the entry.
- `@wc-toolkit/cem-generator/testing`: `createFileContext` and `withFileContext` build a `FileContext` and `ProgramContext` from a source string for plugin tests. `withFileContext` disposes the compiler server even when the test throws.

The package now declares an `exports` map (`.`, `./testing`, `./package.json`). Existing imports from the package root are unchanged.
