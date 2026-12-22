# @wc-toolkit/cem-generator-cli

CLI tool for generating Custom Elements Manifests.

## Installation

```bash
pnpm add -w @wc-toolkit/cem-generator-cli
```

## Usage

```bash
# Create a config and choose parser plugins and integrations interactively
cem init

# Create a config with selected plugins without prompting
cem init --plugin lit svelte

# Generate manifest using tsconfig.json in current directory
cem generate

# Specify custom tsconfig and output path
cem generate --tsconfig ./tsconfig.json --output ./custom-elements.json

# Include/exclude specific files
cem generate --include "src/components/**" --exclude "**/*.test.ts"

# Use custom plugins
cem generate --plugin ./my-plugin.js

# Disable inheritance materialization
cem generate --no-inheritance
```

## Options

`cem init` writes `cem-generator.config.mjs`. In interactive mode it first asks
which parser plugins to use, then presents a multi-select list of integrations:
`react-wrappers`, `jsx-types`, `vuejs-types`, `svelte-types`, and `dotnet-tools`.
The type integrations use `./types` and strongly typed events by default. The
`dotnet-tools` integration adds `dotnetTypesGeneratorPlugin` from
`@wc-toolkit/dotnet-tools/plugin` with placeholder `packageId`, `namespace`, and
`version` values (`Acme.Components` and `1.0.0`) that you must update before
generating. The command
also asks whether to add the generated manifest to `package.json` as the
`customElements` property. It supports `--plugin <names...>`,
`--yes`, `--force`, and `--config <path>`.

When accepted, the package.json property uses the default manifest path:

```json
{
  "customElements": "custom-elements.json"
}
```

Use `filePath` in the config when the manifest belongs in a build directory.

`cem generate` uses source-oriented include/exclude defaults when neither the
config file nor the command line sets them. Flags are appended to config file
values. The TypeScript configuration still controls which files enter the program.

`--tsconfig` only overrides the config file's `tsConfigPath` when it is passed.
`--no-sort` only overrides the config file's `sort` when it is passed.

The config file may set `filePath` to choose the generated manifest path. The
`--output` flag takes precedence when supplied.

When `cem init` installs dependencies, CLI mode installs
`@wc-toolkit/cem-generator-cli`, while code mode installs
`@wc-toolkit/cem-generator` and `tsx`. Selected parser and integration
packages are installed alongside the workflow package. The command prints the
`package.json` script to add and the package-manager command to run it.

In an interactive terminal, use the arrow keys to move through lists, Space to
toggle checkbox selections, and Enter to confirm. Non-interactive input falls
back to comma-separated selection numbers.

| Option                                 | Description                                                                                                        | Default                                             |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| `--tsconfig <path>`                    | Path to tsconfig.json                                                                                              | `./tsconfig.json`                                   |
| `-c, --config <path>`                  | Path to the generator config file                                                                                  | auto-detected                                       |
| `-o, --output <path>`                  | Output file path; overrides config `filePath`                                                                      | `./custom-elements.json`                            |
| `--include <patterns...>`              | Glob patterns to include                                                                                           | `src/**/*.{ts,tsx,js,jsx}` when `src/` exists       |
| `--exclude <patterns...>`              | Glob patterns to exclude                                                                                           | Tests, specs, stories, `dist/`, and `node_modules/` |
| `--no-inheritance`                     | Disable inheritance materialization                                                                                | -                                                   |
| `--plugin <paths...>`                  | Additional plugin paths to load                                                                                    | -                                                   |
| `--conflict-policy <policy>`           | Detector conflict policy: `throw` \| `last-wins`                                                                   | `last-wins`                                         |
| `--no-sort`                            | Disable alphabetical sorting of manifest entries                                                                   | sorted                                              |
| `--deprecated-last`                    | Move deprecated items to the end of sorted lists. Set `deprecatedLast: false` in the config file to turn this off. | on (`true`)                                         |
| `--validate-exported-types <severity>` | Exported-type validation: `off` \| `warning` \| `error`                                                            | `off`                                               |
| `--validation-invariants <severity>`   | Manifest invariant validation: `off` \| `warning` \| `error`                                                       | `error`                                             |
| `--compiler <path>`                    | Compiler server executable override                                                                                | `tsrs` (bundled)                                    |
| `--watch`                              | Regenerate when source files change                                                                                | -                                                   |

See the [CLI reference](https://cem-generator.wc-toolkit.com/guide/cli/) for how
flags combine with the config file.

## Example

```bash
# Basic manifest generation
cem generate --tsconfig tsconfig.json --output custom-elements.json
```
