---
"@wc-toolkit/cem-generator": minor
"@wc-toolkit/cem-generator-utils": minor
"@wc-toolkit/cem-generator-cli": minor
"@wc-toolkit/cem-generator-bundler": minor
---

Use `tsrs` as the only compiler for all TypeScript 7.1 API clients.

The generator now uses the `tsrs` Rust compiler and its `tsrs/sync`, `tsrs/ast`,
and `tsrs/ast/is` entry points. The `typescript` package is no longer a dependency
of any published package. The `compilerPath` option (`--compiler` in the CLI,
`CEM_GENERATOR_COMPILER` in the environment) remains available as an override.
Generation fails if `tsrs` is not available on the current platform. The package now
declares Node `>=22.12.0`, which is needed to load the native binary path.

Exported-type validation continues to ask the program which files are default
library files, so standard library types are recognised regardless of which
compiler is used. `validateGeneratedManifest()` accepts an optional trailing
`program` argument for this; without it the previous path check applies.
