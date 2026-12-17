---
"@wc-toolkit/cem-generator-effect-ui": major
---

Release 1.0. The Effect UI plugin detects components published with `BrowserHost.defineElement` and adds them to the Custom Elements Manifest, including events from `UiSchema.TaggedEnum`, `Schema.Union`, `Schema.TaggedStruct`, and `Schema.Struct` with a `_tag` literal, and definitions followed through `.make(...)`, `Component.define`, and across files.
