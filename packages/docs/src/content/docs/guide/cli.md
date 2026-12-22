---
title: CLI
description: Use the cem CLI to generate Custom Elements Manifests from the command line.
---

The `@wc-toolkit/cem-generator-cli` package provides a `cem` command for generating manifests without writing code.

## Install

```bash
npm install -D @wc-toolkit/cem-generator-cli
```

Or use it directly with `npx`:

```bash
npx @wc-toolkit/cem-generator-cli generate
```

## Quick Start

Set up a project configuration interactively, then generate the manifest:

```bash
cem init
cem generate
```

`cem init` creates `cem-generator.config.mjs` and asks what library you use to
author your web components. Choose `nothing` for vanilla custom elements, which
are supported by the generator without an additional plugin.

After plugin selection, the interactive flow asks whether to install the
selected plugin packages. It detects `pnpm`, `yarn`, `bun`, or `npm` from the
project lockfile.

The integrations prompt offers React wrappers for React 18 and below, JSX types
for React 19+, SolidJS, and Preact, Vue.js and Svelte type integrations, and .NET
Tools (ASP.NET Tag Helpers and Blazor wrappers). Integrations are only offered in
the interactive prompt; `--plugin` selects parser plugins only.

The `.NET Tools` integration writes placeholder `packageId`, `namespace`, and
`version` values into the config. Update them before generating.

If the project has a `package.json`, init also asks whether to add the default
manifest location as its `customElements` property. `--yes` skips this prompt.

For a non-interactive CLI setup, pass the mode and plugin names directly:

```bash
cem init --mode cli --plugin lit svelte
```

Add `--install` to install selected packages in a scripted setup:

```bash
cem init --mode cli --plugin lit svelte --install
```

The selected plugin packages must be installed in the project. For example:

```bash
npm install -D @wc-toolkit/cem-generator-lit @wc-toolkit/cem-generator-svelte
```

The generated config imports and enables the selected plugins:

```js
import { litPlugin } from "@wc-toolkit/cem-generator-lit";

export default {
  plugins: [litPlugin()],
};
```

Set the generated manifest path in the config with `filePath`:

```js
export default {
  filePath: "./dist/custom-elements.json",
  plugins: [litPlugin()],
};
```

The `--output` flag overrides `filePath` for a single invocation.

Use `cem init --mode cli --yes` to create a vanilla-only config without
prompting. An existing config is not overwritten unless `--force` is provided.
Use `--config <path>` to write the config to a different location.

To use the generator from code instead, choose code when prompted or run:

```bash
cem init --mode code --plugin lit
```

This creates both `cem-generator.config.mjs` and `generate-cem.ts`. The
generated script imports the shared config, calls `generateCem()`, and writes
`custom-elements.json`. Run it with `tsx generate-cem.ts`.

After `cem init` completes, it prints the `package.json` script to add and the
appropriate package-manager command to run it. CLI mode uses `cem generate`,
while code mode uses `tsx` for the generated script.

## Initialize a project

Available plugin names are `lit`, `fast`, `stencil`, `preact`, `vue`, `solid`,
`svelte`, `lwc`, and `effect-ui`.

| Command                                      | Description                                                        |
| -------------------------------------------- | ------------------------------------------------------------------ |
| `cem init`                                   | Prompt for framework plugins and create `cem-generator.config.mjs` |
| `cem init --mode cli --plugin lit vue`       | Create a config with selected plugins                              |
| `cem init --mode code --plugin lit`          | Create a code-based `generate-cem.ts` workflow                     |
| `cem init --mode cli --yes`                  | Create a vanilla-only config without prompting                     |
| `cem init --mode cli --plugin lit --install` | Create a config and install selected plugins                       |
| `cem init --force`                           | Overwrite an existing config or generated code file                |
| `cem init --config ./config/cem.mjs`         | Write a CLI config to a custom path                                |

### Init options

| Option                | Description                                                                                         | Default                                   |
| --------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `-c, --config <path>` | Config file to create                                                                               | `./cem-generator.config.mjs`              |
| `--mode <mode>`       | `cli` or `code`. Prompted when omitted.                                                             | `cli` with `--yes`                        |
| `--output <path>`     | Generated code file, used in code mode only                                                         | `./generate-cem.ts`                       |
| `--plugin <names...>` | Parser plugins to include. Skips the plugin prompt.                                                 | —                                         |
| `--install`           | Install the generator, `tsx` (code mode), and selected plugin packages                              | Prompted only without `--mode` or `--yes` |
| `--yes`               | Skip all prompts and create a vanilla-only config. Does not add `customElements` to `package.json`. | —                                         |
| `--force`             | Overwrite existing files instead of failing                                                         | —                                         |

## Generate a manifest

```bash
# Generate manifest with defaults (./tsconfig.json -> ./custom-elements.json)
cem generate

# With options
cem generate --tsconfig tsconfig.json --output custom-elements.json

# Regenerate on source changes
cem generate --watch
```

## Options

| Option                                 | Description                                                                                                        | Default                                       |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| `--tsconfig <path>`                    | Path to `tsconfig.json`. Only overrides the config file when passed.                                               | `./tsconfig.json`                             |
| `-c, --config <path>`                  | Path to generator config file                                                                                      | auto-detected                                 |
| `-o, --output <path>`                  | Output file path; overrides config `filePath`                                                                      | `./custom-elements.json`                      |
| `--include <patterns...>`              | Glob patterns to include                                                                                           | `src/**/*.{ts,tsx,js,jsx}` when `src/` exists |
| `--exclude <patterns...>`              | Glob patterns to exclude                                                                                           | tests, stories, `dist`, `node_modules`        |
| `--no-inheritance`                     | Disable inheritance materialization                                                                                | —                                             |
| `--plugin <paths...>`                  | Additional plugin paths to load                                                                                    | —                                             |
| `--conflict-policy <policy>`           | Detector conflict policy: `throw` \| `last-wins`                                                                   | `last-wins`                                   |
| `--no-sort`                            | Disable alphabetical sorting of manifest entries                                                                   | sorted                                        |
| `--deprecated-last`                    | Move deprecated items to the end of sorted lists. Set `deprecatedLast: false` in the config file to turn this off. | on (`true`)                                   |
| `--validate-exported-types <severity>` | Exported-type validation: `off` \| `warning` \| `error`                                                            | `off`                                         |
| `--validation-invariants <severity>`   | Manifest invariant validation: `off` \| `warning` \| `error`                                                       | `error`                                       |
| `--compiler <path>`                    | Compiler server executable (see [Compiler](/guide/configuration/#compiler))                                        | `tsrs` (bundled)                              |
| `--watch`                              | Regenerate when source files change                                                                                | —                                             |

Run `cem generate --help` for the full list.

### Config file and CLI flags

A config file is loaded automatically (see [Configuration](/guide/configuration/)).
When both are present, flags are merged with the config file using these rules:

- Single-value options such as `tsConfigPath`, `sort`, and `conflictPolicy`: the
  flag wins, but only when it is passed. A value in the config file is used otherwise.
- Array options such as `include` and `exclude`: flag values are appended to the
  config file values.
- The default `--include` and `--exclude` values are only used when neither the
  config file nor the command line sets them.

```bash
# Uses the config file's include plus the extra include from the flag
cem generate --include "src/extra/**"
```

```bash
cem generate \
  --tsconfig tsconfig.lib.json \
  --output dist/custom-elements.json \
  --include "src/**" \
  --exclude "**/*.test.ts" \
  --conflict-policy last-wins
```

## Examples

### Basic usage

```bash
cem generate
```

### Custom include/exclude patterns

```bash
cem generate --include "src/components/**" --exclude "**/*.test.ts"
```

### Disable inheritance

```bash
cem generate --no-inheritance
```

### Load custom plugins

Plugins must be pre-compiled JavaScript files:

```bash
cem generate --plugin ./dist/my-plugin.js
```

## CI/CD Usage

Add to your build scripts:

```json
{
  "scripts": {
    "build:cem": "cem generate --tsconfig tsconfig.json --output custom-elements.json",
    "prepare": "npm run build:cem"
  }
}
```

## Programmatic API

For advanced use cases, use the core package directly:

```ts
import { generateCem } from "@wc-toolkit/cem-generator";
import fs from "node:fs";

const manifest = generateCem();

fs.writeFileSync("custom-elements.json", JSON.stringify(manifest, null, 2));
```

### Programmatic watch mode

Use a generator session when an application needs to regenerate the manifest as
source files change. Each run creates its own TypeScript program.

```ts
import { createGeneratorSession } from "@wc-toolkit/cem-generator";
import fs from "node:fs";

const session = createGeneratorSession({ tsConfigPath: "./tsconfig.json" });
const watch = session.watch({
  onManifest(manifest) {
    fs.writeFileSync("custom-elements.json", JSON.stringify(manifest, null, 2) + "\n");
  },
  onError(error) {
    console.error(error);
  },
});

await watch.ready;
// Call watch.close() when the host application shuts down.
```

The initial generation is delivered through `onManifest`, and subsequent
changes are debounced by 120ms by default. Use `watch.close()` or
`session.close()` to stop watching.
