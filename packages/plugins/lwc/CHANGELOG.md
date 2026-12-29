# @wc-toolkit/cem-generator-lwc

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

## 1.1.3

### Patch Changes

- Updated dependencies [1d4600f]
  - @wc-toolkit/cem-generator@1.1.1

## 1.1.2

### Patch Changes

- Updated dependencies [4982088]
  - @wc-toolkit/cem-generator@1.1.0

## 1.1.1

### Patch Changes

- Updated dependencies [5483b0a]
  - @wc-toolkit/cem-generator@1.0.1

## 1.1.0

### Minor Changes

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

## 1.0.7

### Patch Changes

- Updated dependencies [db8ab36]
  - @wc-toolkit/cem-generator@0.2.10

## 1.0.6

### Patch Changes

- 2cdfdb2: Add a shared `inheritsFrom()` heritage walker and reuse it in the core vanilla
  detector and the Lit, FAST, and LWC plugins. Custom base classes are now
  resolved the same way everywhere, including bases declared in other modules and
  mixin arguments.
- Updated dependencies [2cdfdb2]
  - @wc-toolkit/cem-generator-utils@0.1.8
  - @wc-toolkit/cem-generator@0.2.9

## 1.0.5

### Patch Changes

- Updated dependencies [09892f8]
  - @wc-toolkit/cem-generator@0.2.8

## 1.0.4

### Patch Changes

- Updated dependencies [41ebd31]
  - @wc-toolkit/cem-generator@0.2.7

## 1.0.3

### Patch Changes

- Updated dependencies [bd04e61]
  - @wc-toolkit/cem-generator@0.2.6

## 1.0.2

### Patch Changes

- Updated dependencies [237ce63]
  - @wc-toolkit/cem-generator-utils@0.1.7
  - @wc-toolkit/cem-generator@0.2.5

## 1.0.1

### Patch Changes

- Updated dependencies [2427586]
  - @wc-toolkit/cem-generator@0.2.4

## 1.0.0

### Major Changes

- 5f41e6e: Add `@wc-toolkit/cem-generator-lwc`, a detector plugin for Salesforce Lightning Web Components. It documents `@api` properties as attributes and members, `@api` methods, dispatched `CustomEvent`s, template slots, and bundle-based tag names. The CLI `--plugin` option now accepts `lwc`.

### Minor Changes

- e45f1f3: Document the LWC plugin `namespace` option and expand guidance for class-level and member-level JSDoc usage in LWC components.
