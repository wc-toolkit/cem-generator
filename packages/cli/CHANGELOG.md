# @wc-toolkit/cem-generator-cli

## 1.0.5

### Patch Changes

- Updated dependencies [34168d1]
  - @wc-toolkit/cem-generator@1.2.1

## 1.0.4

### Patch Changes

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

- 5483b0a: **Config file options are respected by the CLI.** `tsConfigPath` and `sort` set in `cem-generator.config.*` were overridden by CLI defaults. `--tsconfig` and `--no-sort` now only apply when passed. CLI `include` and `exclude` defaults apply only when neither the config file nor the command line sets them, so config values are no longer widened.

  **Missing tsconfig falls back consistently.** `createProgramFromTsConfig()` uses the same fallback as `generateCem()` when the tsconfig can't be read (tsconfig.json in the same directory, then source discovery) instead of throwing `Unable to read tsconfig`.

  **Docs.** The `deprecatedLast` default is documented and in JSDoc as `true`, matching behavior.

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

## 0.3.4

### Patch Changes

- Updated dependencies [db8ab36]
  - @wc-toolkit/cem-generator@0.2.10

## 0.3.3

### Patch Changes

- Updated dependencies [2cdfdb2]
  - @wc-toolkit/cem-generator-utils@0.1.8
  - @wc-toolkit/cem-generator@0.2.9

## 0.3.2

### Patch Changes

- Updated dependencies [09892f8]
  - @wc-toolkit/cem-generator@0.2.8

## 0.3.1

### Patch Changes

- Updated dependencies [41ebd31]
  - @wc-toolkit/cem-generator@0.2.7

## 0.3.0

### Minor Changes

- d8385ff: Add `dotnet-tools` to the `cem init` integration choices. Selecting it writes a `dotnetTypesGeneratorPlugin` entry from `@wc-toolkit/dotnet-tools/plugin` into the generated config.

## 0.2.7

### Patch Changes

- Updated dependencies [bd04e61]
  - @wc-toolkit/cem-generator@0.2.6

## 0.2.6

### Patch Changes

- Updated dependencies [237ce63]
  - @wc-toolkit/cem-generator-utils@0.1.7
  - @wc-toolkit/cem-generator@0.2.5

## 0.2.5

### Patch Changes

- Updated dependencies [2427586]
  - @wc-toolkit/cem-generator@0.2.4

## 0.2.4

### Patch Changes

- 5f41e6e: Add `@wc-toolkit/cem-generator-lwc`, a detector plugin for Salesforce Lightning Web Components. It documents `@api` properties as attributes and members, `@api` methods, dispatched `CustomEvent`s, template slots, and bundle-based tag names. The CLI `--plugin` option now accepts `lwc`.

## 0.2.3

### Patch Changes

- Updated dependencies [176b325]
  - @wc-toolkit/cem-generator-utils@0.1.6
  - @wc-toolkit/cem-generator@0.2.3

## 0.2.2

### Patch Changes

- Updated dependencies [a4849ab]
  - @wc-toolkit/cem-generator@0.2.2

## 0.2.1

### Patch Changes

- 223c0e4: Standardize the workspace and published packages on the TypeScript 6 compiler API.
- Updated dependencies [223c0e4]
  - @wc-toolkit/cem-generator-utils@0.1.5
  - @wc-toolkit/cem-generator@0.2.1

## 0.2.0

### Minor Changes

- bb083d4: Add reusable TypeScript programs for watch-mode generation and CLI `--watch` support.

  The programmatic `createGeneratorSession()` API, Vite, Rollup, Rolldown, and Webpack watch reruns now reuse the previous TypeScript program instead of rebuilding the project from scratch. Initial builds are unchanged, while subsequent reruns avoid most TypeScript program and type-checker setup time.

### Patch Changes

- Updated dependencies [bb083d4]
  - @wc-toolkit/cem-generator@0.2.0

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

- Updated dependencies [fec3642]
- Updated dependencies [f10d934]
  - @wc-toolkit/cem-generator@0.1.5

## 0.1.5

### Patch Changes

- 6236312: Improve `cem init` prompts by asking which library authors the web components, adding a vanilla `nothing` option, and clarifying integration choices.

## 0.1.4

### Patch Changes

- Updated dependencies [e60e512]
  - @wc-toolkit/cem-generator@0.1.4

## 0.1.3

### Patch Changes

- 0c4ccf1: Allow the CLI to use a manifest path from generator configuration, optionally
  add the generated manifest to `package.json` during initialization, and resolve
  runtime module paths correctly for packages nested in workspaces.
- Updated dependencies [0c4ccf1]
- Updated dependencies [c9b8d84]
  - @wc-toolkit/cem-generator@0.1.3

## 0.1.2

### Patch Changes

- cfdaf56: Add arrow-key multi-select prompts for parser plugins and project integrations.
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
