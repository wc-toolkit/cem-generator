# @wc-toolkit/cem-generator-effect-ui

## 2.0.1

### Patch Changes

- Updated dependencies [34168d1]
- Updated dependencies [34168d1]
  - @wc-toolkit/cem-generator-utils@1.0.1
  - @wc-toolkit/cem-generator@1.2.1

## 2.0.0

### Patch Changes

- c832b8a: Drop the direct `tsrs` dependency and read the TypeScript API from `@wc-toolkit/cem-generator` instead. `@wc-toolkit/cem-generator` is now a required peer dependency, because the plugin uses its runtime exports, so the generator in use provides the same TypeScript copy. This needs the generator release that exports `typescriptApi` and the flag enums.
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

## 1.0.0

### Major Changes

- 363f109: Release 1.0. The Effect UI plugin detects components published with `BrowserHost.defineElement` and adds them to the Custom Elements Manifest, including events from `UiSchema.TaggedEnum`, `Schema.Union`, `Schema.TaggedStruct`, and `Schema.Struct` with a `_tag` literal, and definitions followed through `.make(...)`, `Component.define`, and across files.
