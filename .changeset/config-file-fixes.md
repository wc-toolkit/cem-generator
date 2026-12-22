---
"@wc-toolkit/cem-generator": patch
"@wc-toolkit/cem-generator-cli": patch
---

**Config file options are respected by the CLI.** `tsConfigPath` and `sort` set in `cem-generator.config.*` were overridden by CLI defaults. `--tsconfig` and `--no-sort` now only apply when passed. CLI `include` and `exclude` defaults apply only when neither the config file nor the command line sets them, so config values are no longer widened.

**Missing tsconfig falls back consistently.** `createProgramFromTsConfig()` uses the same fallback as `generateCem()` when the tsconfig can't be read (tsconfig.json in the same directory, then source discovery) instead of throwing `Unable to read tsconfig`.

**Docs.** The `deprecatedLast` default is documented and in JSDoc as `true`, matching behavior.
