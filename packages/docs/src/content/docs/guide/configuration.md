---
title: Configuration
description: Overview of generateCem() options, the config file format, and where each option is documented.
---

## Config File

cem-generator automatically loads configuration from a
`cem-generator.config.{js,mjs,cjs,ts}` file in the current working directory (or
a custom path via `--config`).

```js
// cem-generator.config.mjs
export default {
  // CLI-only: path written by `cem generate`; --output overrides it
  filePath: "./dist/custom-elements.json",
  // Glob patterns limiting analyzed files
  include: ["src/components/**/*.ts"],
  // Glob patterns removing files from analysis
  exclude: ["**/*.stories.ts", "**/*.test.ts"],
  // Parsed type expansion: "none" | "public" (default) | "all"
  typeParsing: "public",
  // How to handle detector conflicts
  conflictPolicy: "last-wins",
  // Inheritance materialization; set false to disable
  inheritance: false,
};
```

### Supported Config File Names

| Filename                   | Description                           |
| -------------------------- | ------------------------------------- |
| `cem-generator.config.mjs` | ES Module (recommended)               |
| `cem-generator.config.js`  | CommonJS / ES Module                  |
| `cem-generator.config.cjs` | Explicit CommonJS                     |
| `cem-generator.config.ts`  | TypeScript (requires `tsx` installed) |

**Priority order**: The first matching file found is used (in the order above).

#### TypeScript Config Files

To use a `.ts` config file, install `tsx`:

```bash
npm install --save-dev tsx
```

The config file can use TypeScript syntax and import types from `@wc-toolkit/cem-generator`:

```ts
// cem-generator.config.ts
import type { GeneratorConfig } from "@wc-toolkit/cem-generator";

export default {
  include: ["src/**/*.ts"],
  exclude: ["**/*.test.ts"],
  conflictPolicy: "last-wins",
} satisfies GeneratorConfig;
```

## Option Overview

Each option is listed once. Options with a feature page link to it for details.

| Option               | Type                                | Default                                       | Details                                              |
| -------------------- | ----------------------------------- | --------------------------------------------- | ---------------------------------------------------- |
| `tsConfigPath`       | `string`                            | `"./tsconfig.json"`                           | [Using tsconfig](#using-tsconfig) below              |
| `include`            | `string[]`                          | `undefined`                                   | [File filtering](#file-filtering) below              |
| `exclude`            | `string[]`                          | `undefined`                                   | [File filtering](#file-filtering) below              |
| `plugins`            | `Plugin[]`                          | `[]`                                          | [Creating plugins](/plugins/creating-plugins/)       |
| `conflictPolicy`     | `"throw" \| "last-wins"`            | `"last-wins"`                                 | [Conflict policy](#conflict-policy) below            |
| `typeParsing`        | `"none" \| "public" \| "all"`       | `"public"`                                    | [Type parsing](/guide/features/type-parsing/)        |
| `inheritance`        | `false \| InheritancePluginOptions` | `{}`                                          | [Inheritance](/guide/features/inheritance/)          |
| `sort`               | `boolean`                           | `true`                                        | [Sorting](/guide/features/sorting/)                  |
| `deprecatedLast`     | `boolean`                           | `true`                                        | [Sorting](/guide/features/sorting/)                  |
| `customJsDocTags`    | `boolean \| CustomTagOptions`       | `false`                                       | [Custom JSDoc tags](/guide/features/jsdoc-tags/)     |
| `modulePathResolver` | `ModulePathResolverOptions`         | `{}`                                          | [Module paths](/guide/features/module-paths/)        |
| `validation`         | `ManifestValidationOptions`         | `{ invariants: "error", exportTypes: "off" }` | [Generation validation](/guide/features/validation/) |
| `compilerPath`       | `string`                            | `tsrs` (bundled with the package)             | [Compiler](#compiler) below                          |

`filePath` is a CLI config option and is not passed to `generateCem()`. It
controls where `cem generate` writes the returned manifest. Use `--output` to
override it for one invocation. See the [CLI page](/guide/cli/#options).

## Input Files

### Using tsconfig

A tsconfig is optional. The generator works with plain JavaScript projects and
projects without TypeScript, but adding one gives more accurate output.

With a tsconfig, the generator builds its program from your project's settings, so
it reads files, path aliases, and module resolution the same way your build does.
That matters for inherited members, imported types, and public type expansion,
which depend on what the compiler can resolve.

The default is `./tsconfig.json` in the working directory, so no config is needed
when it's there. To use a different file, set `tsConfigPath` in the config file:

```js
// cem-generator.config.mjs
export default {
  tsConfigPath: "./tsconfig.lib.json",
};
```

Or pass `--tsconfig` on the command line, which overrides the config file:

```bash
cem generate --tsconfig tsconfig.lib.json
```

Without a tsconfig, or when the one at `tsConfigPath` can't be read, the generator
falls back to `tsconfig.json` in the same directory. If that is also missing, it
analyzes every `.ts`, `.tsx`, `.js`, `.jsx`, `.mts`, `.cts`, `.mjs`, and `.cjs`
file under the directory, skipping `node_modules`, `.git`, and `dist`. That
includes tests and stories, so use `exclude` to drop them. The fallback has no
path mappings and default compiler options, so imports through aliases may not
resolve and output can differ from a project with a tsconfig.

### File filtering

Glob patterns are matched against:

- Absolute file path
- Path relative to `process.cwd()`
- Path relative to tsconfig directory
- Basename

Supported: `*`, `**`, `?`, `{a,b}`, `[...]`

```ts
include: ["src/components/**"]; // Everything under src/components/
exclude: ["**/*.test.ts", "**/*.stories.ts"];
```

`include` and `exclude` both limit the files that are analyzed. `exclude` wins
when a file matches both. When neither is set, every non-declaration file in the
program outside `node_modules` is analyzed.

## Analysis

### Conflict policy

When two detectors produce different values for the same class field,
`conflictPolicy` decides what happens:

- `"last-wins"` (default): the later detector's value replaces the earlier one.
- `"throw"`: generation fails on any non-equal conflict.

The CLI equivalent is `--conflict-policy`.

## Compiler

| Option         | Type     | Default                           | Description                                     |
| -------------- | -------- | --------------------------------- | ----------------------------------------------- |
| `compilerPath` | `string` | `tsrs` (bundled with the package) | Compiler server executable override. See below. |

The generator talks to a TypeScript 7.1 compiler server over its `--api` protocol. It uses the
[`tsrs`](https://github.com/oxc-project/tsrs) Rust port of the compiler, which is installed with the
package. Generation fails with an error if `tsrs` is not available on the current platform.

You can override the default with the `compilerPath` option, the `--compiler` CLI flag, or the
`CEM_GENERATOR_COMPILER` environment variable. Precedence is: option, then environment variable,
then `withCompilerPath` scope, then the bundled `tsrs` binary. The path is resolved from the working
directory (the bundler plugin resolves it from the project root), and generation fails with a clear
error if the file does not exist.

```ts
generateCem({ compilerPath: "node_modules/@tsrs/darwin-arm64/tsrs" });
```

```bash
cem generate --compiler node_modules/@tsrs/darwin-arm64/tsrs
CEM_GENERATOR_COMPILER=node_modules/@tsrs/darwin-arm64/tsrs cem generate
```

Every compiler client in a run uses the chosen executable, including the one used to parse
documentation snippets.

## Validation

`validation` has three fields:

| Field         | Type                            | Default        | Description                                                   |
| ------------- | ------------------------------- | -------------- | ------------------------------------------------------------- |
| `invariants`  | `"off" \| "warning" \| "error"` | `"error"`      | Checks the manifest's internal references and schema version. |
| `exportTypes` | `"off" \| "warning" \| "error"` | `"off"`        | Checks that local types used by public APIs are exported.     |
| `onWarning`   | `(message: string) => void`     | `console.warn` | Receives warnings. Warnings never stop generation.            |

The checks run on the finished manifest before it is returned or written. See
[Generation validation](/guide/features/validation/) for what each rule checks and
how to handle failures.

The CLI flags `--validation-invariants` and `--validate-exported-types` set these
values and override the config file.

## CLI Flags

Command-line flags, and how they combine with config file values, are documented on the
[CLI page](/guide/cli/#options).
