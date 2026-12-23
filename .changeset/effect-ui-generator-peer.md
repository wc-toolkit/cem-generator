---
"@wc-toolkit/cem-generator-effect-ui": patch
---

Drop the direct `tsrs` dependency and read the TypeScript API from `@wc-toolkit/cem-generator` instead. `@wc-toolkit/cem-generator` is now a required peer dependency, because the plugin uses its runtime exports, so the generator in use provides the same TypeScript copy. This needs the generator release that exports `typescriptApi` and the flag enums.
