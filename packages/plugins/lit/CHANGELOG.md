# @wc-toolkit/cem-generator-lit

## 2.0.1

### Patch Changes

- Updated dependencies [34168d1]
- Updated dependencies [34168d1]
  - @wc-toolkit/cem-generator-utils@1.0.1
  - @wc-toolkit/cem-generator@1.2.1

## 2.0.0

### Patch Changes

- c832b8a: Drop the direct `tsrs` dependency and read the TypeScript API from `@wc-toolkit/cem-generator` instead. `@wc-toolkit/cem-generator` is now a required peer dependency, because these plugins use its runtime exports, so the generator in use provides the same TypeScript copy. This needs the generator release that exports `typescriptApi` and the flag enums.
- Updated dependencies [2c935a8]
  - @wc-toolkit/cem-generator@1.2.0

## 1.0.3

### Patch Changes

- Updated dependencies [1d4600f]
  - @wc-toolkit/cem-generator@1.1.1

## 1.0.2

### Patch Changes

- Updated dependencies [4982088]
  - @wc-toolkit/cem-generator@1.1.0

## 1.0.1

### Patch Changes

- Updated dependencies [5483b0a]
  - @wc-toolkit/cem-generator@1.0.1

## 1.0.0

### Major Changes

- b28b87f: **Migrate to tsrs.** The generator now uses the `tsrs` Rust compiler and its `tsrs/sync`, `tsrs/ast`, and `tsrs/ast/is` entry points. The `typescript` package is no longer a dependency of any published package. The `compilerPath` option (`--compiler` in the CLI, `CEM_GENERATOR_COMPILER` in the environment) remains available as an override. Generation fails if `tsrs` is not available on the current platform, and the packages now declare Node `^22.22.2 || ^24.15.0 || >=26.0.0`, which is needed to load the native binary path. Exported-type validation asks the program which files are default library files, so standard library types are recognised regardless of compiler. `validateGeneratedManifest()` accepts an optional trailing `program` argument for this; without it the previous path check applies.

  **Stable release.** The generator is now on the TypeScript 7.1 compiler client API (`tsrs/sync`, `tsrs/ast`, `tsrs/ast/is`).

  Breaking changes:

  - `FileContext.checker` is a `Checker` from `tsrs/sync`, and `sourceFile` nodes are AST nodes from `tsrs/ast`. Plugins that used classic `ts.*` APIs must switch to the new entry points.
  - `Symbol.declarations` and `valueDeclaration` are handles; resolve them with `.resolve()` or the new `symbolDeclarations()` / `primaryDeclaration()` helpers exported from `@wc-toolkit/cem-generator-utils`.
  - `generateCemWithProgram()` and the `programResult` field are removed. Each run creates and disposes its own compiler program; watch mode no longer reuses the previous program.
  - `createProgramFromTsConfig()` returns a result that must be disposed with `dispose()`.
  - String literal union members in parsed types keep the order they are written in the source. Other union member order follows the TypeScript 7.1 checker and can differ from TypeScript 6 output.

  Other changes:

  - Run-level `ProgramContext` is passed to `afterAllFiles`, `afterManifest`, and `afterGenerate` as a second argument (`typescript`, `program`, `checker`). Hooks that take one argument keep working. `FileContext` also gains `typescript`, so `onFile` plugins can use the same API without importing it.
  - Expanded `parsedType` text is fixed for string literals containing quotes, backslashes or newlines, bigint literals (now keep the `n` suffix), and inline mapped types. A type that appears more than once in one expansion is expanded at each occurrence instead of falling back to its alias name.
  - Checker queries are cached and batched, and declaration files are no longer transferred into JavaScript.

### Patch Changes

- Updated dependencies [b28b87f]
  - @wc-toolkit/cem-generator@1.0.0
  - @wc-toolkit/cem-generator-utils@1.0.0

## 0.1.27

### Patch Changes

- Updated dependencies [db8ab36]
  - @wc-toolkit/cem-generator@0.2.10

## 0.1.26

### Patch Changes

- 3cc4e91: Detect Lit components that extend custom base classes, including bases declared in other files.
- Updated dependencies [2cdfdb2]
  - @wc-toolkit/cem-generator-utils@0.1.8
  - @wc-toolkit/cem-generator@0.2.9

## 0.1.25

### Patch Changes

- Updated dependencies [09892f8]
  - @wc-toolkit/cem-generator@0.2.8

## 0.1.24

### Patch Changes

- f512c09: Capture reactive property metadata from decorated Lit getters and setters,
  including JSDoc and tags written on either half of the accessor pair.

## 0.1.23

### Patch Changes

- Updated dependencies [41ebd31]
  - @wc-toolkit/cem-generator@0.2.7

## 0.1.22

### Patch Changes

- Updated dependencies [bd04e61]
  - @wc-toolkit/cem-generator@0.2.6

## 0.1.21

### Patch Changes

- Updated dependencies [237ce63]
  - @wc-toolkit/cem-generator-utils@0.1.7
  - @wc-toolkit/cem-generator@0.2.5

## 0.1.20

### Patch Changes

- e33faf9: Emit custom JSDoc tags on Lit class declarations when `customJsDocTags` is enabled, matching the other framework plugins.

## 0.1.19

### Patch Changes

- Updated dependencies [2427586]
  - @wc-toolkit/cem-generator@0.2.4

## 0.1.18

### Patch Changes

- c57d034: Use the shared exact-literal default extractor for decorated Lit fields. Const string and number literals resolve to their values, explicit `@default` tags remain authoritative, and computed initializers are omitted.
- Updated dependencies [176b325]
  - @wc-toolkit/cem-generator-utils@0.1.6
  - @wc-toolkit/cem-generator@0.2.3

## 0.1.17

### Patch Changes

- Updated dependencies [a4849ab]
  - @wc-toolkit/cem-generator@0.2.2

## 0.1.16

### Patch Changes

- 223c0e4: Standardize the workspace and published packages on the TypeScript 6 compiler API.
- Updated dependencies [223c0e4]
  - @wc-toolkit/cem-generator-utils@0.1.5
  - @wc-toolkit/cem-generator@0.2.1

## 0.1.15

### Patch Changes

- Updated dependencies [bb083d4]
  - @wc-toolkit/cem-generator@0.2.0

## 0.1.14

### Patch Changes

- 67460a5: Preserve initializer defaults for Lit decorated properties and their generated attributes.

## 0.1.13

### Patch Changes

- Updated dependencies [8fe821d]
- Updated dependencies [defd658]
- Updated dependencies [2fba859]
- Updated dependencies [77f8852]
  - @wc-toolkit/cem-generator-utils@0.1.4
  - @wc-toolkit/cem-generator@0.1.12

## 0.1.12

### Patch Changes

- Updated dependencies [07d3105]
  - @wc-toolkit/cem-generator@0.1.11

## 0.1.11

### Patch Changes

- 301a28c: Upgrade the workspace compiler to TypeScript 7 while retaining the TypeScript 6 compiler API compatibility package for AST and type analysis.
- Updated dependencies [301a28c]
  - @wc-toolkit/cem-generator-utils@0.1.3
  - @wc-toolkit/cem-generator@0.1.10

## 0.1.10

### Patch Changes

- Updated dependencies [f7f9f92]
  - @wc-toolkit/cem-generator@0.1.9

## 0.1.9

### Patch Changes

- Updated dependencies [7bc58bc]
  - @wc-toolkit/cem-generator@0.1.8

## 0.1.8

### Patch Changes

- 51cf06c: Update package documentation links and site branding for the custom CEM Generator domain.
- Updated dependencies [51cf06c]
  - @wc-toolkit/cem-generator@0.1.7
  - @wc-toolkit/cem-generator-utils@0.1.2

## 0.1.7

### Patch Changes

- d544733: Republish relative module paths and imported-style CSS property detection.
- Updated dependencies [d544733]
  - @wc-toolkit/cem-generator@0.1.6

## 0.1.6

### Patch Changes

- 9af4301: Detect slots in Lit templates and use the shared template scanner for CSS parts.

## 0.1.5

### Patch Changes

- f886695: Detect CSS custom properties declared in imported Lit style templates.
- Updated dependencies [fec3642]
- Updated dependencies [f10d934]
  - @wc-toolkit/cem-generator@0.1.5

## 0.1.4

### Patch Changes

- Updated dependencies [e60e512]
  - @wc-toolkit/cem-generator@0.1.4

## 0.1.3

### Patch Changes

- c9b8d84: Preserve custom Lit and FAST superclass relationships and mark members
  inherited from those base classes with `inheritedFrom` metadata.
- Updated dependencies [0c4ccf1]
- Updated dependencies [c9b8d84]
  - @wc-toolkit/cem-generator@0.1.3

## 0.1.2

### Patch Changes

- Updated dependencies [cfdaf56]
- Updated dependencies [6cea3e9]
- Updated dependencies [cfdaf56]
- Updated dependencies [cfdaf56]
  - @wc-toolkit/cem-generator@0.1.2
  - @wc-toolkit/cem-generator-utils@0.1.1

## 0.1.1

### Patch Changes

- Updated dependencies [627703d]
  - @wc-toolkit/cem-generator@0.1.1
