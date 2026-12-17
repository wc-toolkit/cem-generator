# @wc-toolkit/cem-generator

Core engine package for developers and agents building CEM analysis flows.

## Who should use this

- Tooling developers building custom manifest generation workflows
- Plugin authors implementing detector or annotator plugins
- Agents automating source analysis over TypeScript projects

## What this package does

- Builds a shared `ts.Program` from a project's `tsconfig.json`
- Runs detector plugins per source file and merges fragments by class name
- Runs annotator plugins after manifest assembly with additive-only enforcement
- Includes built-in vanilla `HTMLElement` detection (always on)
- Includes built-in CSS-only detection for documented custom-element selectors
  in `.css` files, including `:is()`/`:where()`/`@scope` selectors and slots
- Re-exports shared helpers from `@wc-toolkit/cem-generator-utils`

## Plugin lifecycle

- `shouldAnalyze(sourceText, filePath)` runs once per detector per file as a cheap prefilter
- `onFile(context)` runs for analyzed files and returns class fragments
- `afterAllFiles(manifest, context)` runs once for cross-file detector enrichment with additive-only patch semantics
- `afterGenerate(manifest, context)` runs after CEM conversion and validation for output-side effects such as generated integration files
- `afterAllFiles`, `afterManifest`, and `afterGenerate` receive a `ProgramContext` (`typescript`, `program`, `checker`) shared by the run. `FileContext` (for `onFile`) carries `typescript` and `checker` too
- Annotators run after detectors and are also additive-only

## Main exports

- `generateCem`
- `buildProgramFromTsconfig`
- `vanillaBuiltin`
- Types from `./types`
- Utility re-exports: `resolveInheritedCollection`, `getJSDocInfo`, `getJSDocTagsNamed`

## Integration pattern

```ts
import { generateCem } from "@wc-toolkit/cem-generator";
import { myPlugin } from "@wc-toolkit/plugin-my-framework";

const manifest = generateCem({
  plugins: [myPlugin()],
  conflictPolicy: "last-wins", // default
});
```

## Agent notes

- Treat detector `shouldAnalyze()` as a fast prefilter and keep it text-cheap.
- Keep detector output isolated to its own fragment; avoid cross-plugin coupling.
- Additive enrichment belongs in annotators, not detectors.
- Use detector `afterAllFiles` only for cross-file detection that still belongs to detector logic.
- Resolve inheritance after full manifest assembly using shared utils.

## Cross-file detector example

- See `examples/plugins/define-registration-plugin.ts` for a minimal `afterAllFiles` pattern that collects `customElements.define()` calls and writes `tagName` via `byDeclaration` patch keys.

## Benchmarking

- `pnpm bench` generates fixed synthetic projects in a temp directory and reports cold and
  warm timings with a manifest hash for each size.
- `pnpm bench:compare` measures this build against another build (for example a worktree on an
  older TypeScript version) in fresh processes, alternating their order between rounds. It
  prints medians and verifies that both builds produce identical manifests.

```sh
BENCH_BASELINE=/path/to/other/packages/core/dist/index.js \
BENCH_BASELINE_LABEL="TypeScript 6.0.3" \
BENCH_CURRENT_LABEL="TypeScript 7.1" \
pnpm bench:compare
```

To compare compiler servers on the same build, point both sides at one `dist` and set
`BENCH_BASELINE_COMPILER` and/or `BENCH_CURRENT_COMPILER` (each sets `CEM_GENERATOR_COMPILER` for
that side only).

Optional: `BENCH_FIXTURES` (comma-separated fixture names), `BENCH_ITERATIONS`, `BENCH_ROUNDS`,
`BENCH_FIXTURE_ROOT` (reused between runs), and `BENCH_OUT_DIR` (writes a JSON report). Fixtures
cover simple components, mixed component/model projects, template-heavy elements, ordinary CSS,
and alias-heavy types. Add fixtures in `bench/fixtures.mjs`; they are generated, never committed.

## Demo

- Run `pnpm --filter @wc-toolkit/cem-generator demo`
- Input fixtures live in `packages/core/demo/fixtures/` and include both JS and TS examples.
- Output manifest is written to `packages/core/demo/custom-elements.json`.
