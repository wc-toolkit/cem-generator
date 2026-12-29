# @wc-toolkit/cem-generator-utils

## 1.0.1

### Patch Changes

- 34168d1: `inheritsFrom()` follows a base class held in a variable, such as `const Base = SignalWatcher(CardBase) as typeof CardBase`, and ignores type assertions and parentheses around a base. Elements extending such a base are no longer missing from the manifest.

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

## 0.1.8

### Patch Changes

- 2cdfdb2: Add a shared `inheritsFrom()` heritage walker and reuse it in the core vanilla
  detector and the Lit, FAST, and LWC plugins. Custom base classes are now
  resolved the same way everywhere, including bases declared in other modules and
  mixin arguments.

## 0.1.7

### Patch Changes

- 237ce63: Fix inheritance resolution to key declaration identity by `module#name` instead
  of class name alone. This prevents false circular-superclass errors when a
  subclass shares the same class name as an imported/aliased superclass from a
  different module.

  Also adds regression coverage for both the same-name cross-module inheritance
  case and true circular superclass chains.

## 0.1.6

### Patch Changes

- 176b325: Share literal-only initializer defaults across core, Solid, FAST, and Stencil. Computed expressions are no longer serialized as manifest defaults.

## 0.1.5

### Patch Changes

- 223c0e4: Standardize the workspace and published packages on the TypeScript 6 compiler API.

## 0.1.4

### Patch Changes

- 8fe821d: Read lowercase `@cssstate` JSDoc tags as CSS custom states and keep them out of custom tag output.
- 2fba859: Preserve valid JSDoc CSS custom property syntax annotations in generated manifests.

## 0.1.3

### Patch Changes

- 301a28c: Upgrade the workspace compiler to TypeScript 7 while retaining the TypeScript 6 compiler API compatibility package for AST and type analysis.

## 0.1.2

### Patch Changes

- 51cf06c: Update package documentation links and site branding for the custom CEM Generator domain.

## 0.1.1

### Patch Changes

- cfdaf56: Add configurable type parsing modes: `public` by default, `all`, or `none`.
- cfdaf56: Bound parsed TypeScript expansion and support nested object types in JSDoc event tags without oversized output or malformed event names.
