# @wc-toolkit/cem-generator-ssr-metadata

A cem-generator plugin that adds `x-ssr` metadata to each custom element declaration, for the [wc-ssr](../../../wc-ssr/README.md) renderer. It is the same rule set as `cem-plugin-ssr-metadata` (the analyzer plugin), written against this generator's detector API.

```ts
// cem.config.ts (or your generator config)
import { ssrMetadataPlugin } from "@wc-toolkit/cem-generator-ssr-metadata";

export default {
  plugins: [ssrMetadataPlugin()],
};
```

## What it adds

```ts
interface SsrMetadata {
  framework: "lit" | "fast" | "stencil" | "vanilla";
  domComplexity: "minimal" | "full" | "client-only";
  dependencies: string[];          // defined tags this component renders inside itself
  needsLightDomChildren: boolean;
  needsAncestorStack: boolean;
  staticStyles?: string;
}
```

## How it differs from the analyzer plugin

- Framework detection uses `inheritsFrom()`, so a component whose `LitElement` or `FASTElement` base is in another file is still detected. A class that extends an unrelated base gets no `x-ssr`.
- `declare class` declarations are ignored.
- Dependencies are pruned to tags defined in the final manifest, after all detectors have run (`afterManifest`), so the pruning sees tags from every file.

## Rules

- `framework`: `LitElement` or `FASTElement` in the inheritance chain; a `@Component` decorator imported from `@stencil/core`; otherwise `vanilla`.
- `domComplexity`: `client-only` for an unguarded `getContext`, `IntersectionObserver`, `ResizeObserver`, `localStorage`, `sessionStorage`, or `requestAnimationFrame`. Otherwise `full` for imperative DOM APIs (`createElement`, `querySelector(All)`, `appendChild`, `insertBefore`, `closest`), or for `lit`, `fast`, or `stencil`. Otherwise `minimal`. A use is guarded by `typeof window !== 'undefined'` in an enclosing `if`, ternary, or `&&`, or after an early return on `typeof window === 'undefined'`.
- `dependencies`: hyphenated tags in `html` templates, `createElement` string arguments, and `innerHTML` assignments.
- `needsAncestorStack` (`closest`, `parentElement`, `parentNode` on `this`, or `@consume`) also makes `domComplexity` `full`, because the ancestor chain is built in the DOM. `needsLightDomChildren` and `staticStyles` follow the analyzer plugin's rules (see `packages/cem-plugin-ssr-metadata/README.md` in the wc-ssr repo).

## Limits

- Only the constructor, `connectedCallback`, `willUpdate`, and `render` are scanned.
- Tags come from the manifest's `tagName`. Stencil `@Component({ tag })` and FAST `define({ name })` are read by this plugin, so FAST and Stencil tags are set here too.
- `styleUrl` is not read.
- `@consume` context is flagged, but the context protocol is not implemented by the engine.

## Tests

```sh
pnpm test:ssr-metadata
```

Fixtures in `tests/fixtures` cover vanilla, Lit with nested elements and styles, full DOM, client-only, FAST, Stencil, cross-file inheritance, and an unrelated base class.
