---
"@wc-toolkit/cem-generator": patch
---

Resolve references to project files that have no module entry in the manifest, such as `inheritedFrom.module` for a mixin in its own file, instead of emitting the absolute source path.

`modulePathTemplate` is now also called for these referenced files, with `name` and `tagName` set to `undefined`, as it already was for modules without a tagged element. Templates that use either value should fall back to `modulePath`.
