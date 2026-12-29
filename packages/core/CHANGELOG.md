# @wc-toolkit/cem-generator

## 1.2.1

### Patch Changes

- 34168d1: Resolve references to project files that have no module entry in the manifest, such as `inheritedFrom.module` for a mixin in its own file, instead of emitting the absolute source path.

  `modulePathTemplate` is now also called for these referenced files, with `name` and `tagName` set to `undefined`, as it already was for modules without a tagged element. Templates that use either value should fall back to `modulePath`.

- Updated dependencies [34168d1]
  - @wc-toolkit/cem-generator-utils@1.0.1

## 1.2.0

### Minor Changes

- 2c935a8: Expose the TypeScript API that plugins need, so plugins can depend on `@wc-toolkit/cem-generator` alone instead of importing `tsrs`.

  - Types: the `ts` namespace (AST node types), and `Checker`, `Program`, `Type`, and `TsSymbol` (the checker's `Symbol`, renamed so it does not shadow the global).
  - `typescriptApi`: the API object passed as `context.typescript`, now exported. It includes the `tsrs/sync` type guards (`isStringLiteralType`, `isNumberLiteralType`, and the other `is*Type` helpers) and the flag enums `SymbolFlags`, `TypeFlags`, and `ObjectFlags`. The guards and enums are also exported from the entry.
  - `@wc-toolkit/cem-generator/testing`: `createFileContext` and `withFileContext` build a `FileContext` and `ProgramContext` from a source string for plugin tests. `withFileContext` disposes the compiler server even when the test throws.

  The package now declares an `exports` map (`.`, `./testing`, `./package.json`). Existing imports from the package root are unchanged.

## 1.1.1

### Patch Changes

- 1d4600f: Point the package homepage at the documentation overview instead of a page that does not exist.

## 1.1.0

### Minor Changes

- 4982088: **FAST-style registrations set the element's tag.** `ClassName.define({ name: "tag" })`, as FAST uses, now sets `tagName` and marks the class as a custom element, the same as `customElements.define()`. The `name` can be a string literal or a constant of a literal type.

## 1.0.1

### Patch Changes

- 5483b0a: **Config file options are respected by the CLI.** `tsConfigPath` and `sort` set in `cem-generator.config.*` were overridden by CLI defaults. `--tsconfig` and `--no-sort` now only apply when passed. CLI `include` and `exclude` defaults apply only when neither the config file nor the command line sets them, so config values are no longer widened.

  **Missing tsconfig falls back consistently.** `createProgramFromTsConfig()` uses the same fallback as `generateCem()` when the tsconfig can't be read (tsconfig.json in the same directory, then source discovery) instead of throwing `Unable to read tsconfig`.

  **Docs.** The `deprecatedLast` default is documented and in JSDoc as `true`, matching behavior.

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
  - @wc-toolkit/cem-generator-utils@1.0.0

## 0.2.10

### Patch Changes

- db8ab36: Infer custom-element status from a tag name or an explicit registration signal instead of class inheritance alone.

## 0.2.9

### Patch Changes

- 2cdfdb2: Add a shared `inheritsFrom()` heritage walker and reuse it in the core vanilla
  detector and the Lit, FAST, and LWC plugins. Custom base classes are now
  resolved the same way everywhere, including bases declared in other modules and
  mixin arguments.
- Updated dependencies [2cdfdb2]
  - @wc-toolkit/cem-generator-utils@0.1.8

## 0.2.8

### Patch Changes

- 09892f8: Merge member metadata declared on either half of a getter/setter pair instead of
  letting the second declaration discard JSDoc summaries, attributes, defaults,
  and reflection flags.

## 0.2.7

### Patch Changes

- 41ebd31: Derive attribute types from linked members when generating the Custom Elements Manifest.

## 0.2.6

### Patch Changes

- bd04e61: Skip `declare`-only class property declarations when generating class members.

  This prevents TypeScript declaration-only API narrowing (for example typed
  `addEventListener` fields) from being emitted as runtime-settable members in
  the generated Custom Elements Manifest.

## 0.2.5

### Patch Changes

- 237ce63: Fix inheritance resolution to key declaration identity by `module#name` instead
  of class name alone. This prevents false circular-superclass errors when a
  subclass shares the same class name as an imported/aliased superclass from a
  different module.

  Also adds regression coverage for both the same-name cross-module inheritance
  case and true circular superclass chains.

- Updated dependencies [237ce63]
  - @wc-toolkit/cem-generator-utils@0.1.7

## 0.2.4

### Patch Changes

- 2427586: The vanilla detector takes a class whose base classes reach `HTMLElement`, as a subclass of an abstract base element, and reads the tag of `customElements.define(TAG, Element)` when `TAG` is a constant.

## 0.2.3

### Patch Changes

- 176b325: Share literal-only initializer defaults across core, Solid, FAST, and Stencil. Computed expressions are no longer serialized as manifest defaults.
- Updated dependencies [176b325]
  - @wc-toolkit/cem-generator-utils@0.1.6

## 0.2.2

### Patch Changes

- a4849ab: Skip interpolated tokens when discovering template slots, CSS parts, and CSS states.

## 0.2.1

### Patch Changes

- 223c0e4: Standardize the workspace and published packages on the TypeScript 6 compiler API.
- Updated dependencies [223c0e4]
  - @wc-toolkit/cem-generator-utils@0.1.5

## 0.2.0

### Minor Changes

- bb083d4: Add reusable TypeScript programs for watch-mode generation and CLI `--watch` support.

  The programmatic `createGeneratorSession()` API, Vite, Rollup, Rolldown, and Webpack watch reruns now reuse the previous TypeScript program instead of rebuilding the project from scratch. Initial builds are unchanged, while subsequent reruns avoid most TypeScript program and type-checker setup time.

## 0.1.12

### Patch Changes

- defd658: Fix inferred method return types so unannotated methods emit the return value type instead of the full method signature.
- 77f8852: Mark getter-only class accessors as readonly fields in generated manifests.
- Updated dependencies [8fe821d]
- Updated dependencies [2fba859]
  - @wc-toolkit/cem-generator-utils@0.1.4

## 0.1.11

### Patch Changes

- 07d3105: Discover supported source files automatically when a project does not have a `tsconfig.json`.

## 0.1.10

### Patch Changes

- 301a28c: Upgrade the workspace compiler to TypeScript 7 while retaining the TypeScript 6 compiler API compatibility package for AST and type analysis.
- Updated dependencies [301a28c]
  - @wc-toolkit/cem-generator-utils@0.1.3

## 0.1.9

### Patch Changes

- f7f9f92: Emit `HTMLUnknownElement` as the superclass of CSS-only custom element declarations.

## 0.1.8

### Patch Changes

- 7bc58bc: Detect CSS-only custom elements referenced through selector lists, `:is()`, `:where()`, and `@scope` roots, and emit their documented and discovered slots.

## 0.1.7

### Patch Changes

- 51cf06c: Update package documentation links and site branding for the custom CEM Generator domain.
- Updated dependencies [51cf06c]
  - @wc-toolkit/cem-generator-utils@0.1.2

## 0.1.6

### Patch Changes

- d544733: Republish relative module paths and imported-style CSS property detection.

## 0.1.5

### Patch Changes

- fec3642: Detect CSS custom properties from imported style references in framework components.
- f10d934: Use project-relative module paths when package exports do not provide a runtime mapping.

## 0.1.4

### Patch Changes

- e60e512: Detect documented CSS-only custom elements in standalone stylesheets, including CSS custom properties, `@property` metadata, CSS-documented attributes, and inferred literal attribute value types.

## 0.1.3

### Patch Changes

- 0c4ccf1: Allow the CLI to use a manifest path from generator configuration, optionally
  add the generated manifest to `package.json` during initialization, and resolve
  runtime module paths correctly for packages nested in workspaces.
- c9b8d84: Preserve custom Lit and FAST superclass relationships and mark members
  inherited from those base classes with `inheritedFrom` metadata.

## 0.1.2

### Patch Changes

- cfdaf56: Add configurable type parsing modes: `public` by default, `all`, or `none`.
- 6cea3e9: Resolve CEM module paths through package exports and emit project-relative source paths.
- cfdaf56: Emit CEM module source paths relative to the project directory.
- cfdaf56: Bound parsed TypeScript expansion and support nested object types in JSDoc event tags without oversized output or malformed event names.
- Updated dependencies [cfdaf56]
- Updated dependencies [cfdaf56]
  - @wc-toolkit/cem-generator-utils@0.1.1

## 0.1.1

### Patch Changes

- 627703d: Rename the completion lifecycle plugin hook to `afterGenerate`.
