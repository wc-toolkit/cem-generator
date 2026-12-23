---
"@wc-toolkit/cem-generator-fast": patch
"@wc-toolkit/cem-generator-lit": patch
"@wc-toolkit/cem-generator-lwc": patch
"@wc-toolkit/cem-generator-preact": patch
"@wc-toolkit/cem-generator-solid": patch
"@wc-toolkit/cem-generator-stencil": patch
"@wc-toolkit/cem-generator-svelte": patch
"@wc-toolkit/cem-generator-vue": patch
---

Drop the direct `tsrs` dependency and read the TypeScript API from `@wc-toolkit/cem-generator` instead. `@wc-toolkit/cem-generator` is now a required peer dependency, because these plugins use its runtime exports, so the generator in use provides the same TypeScript copy. This needs the generator release that exports `typescriptApi` and the flag enums.
