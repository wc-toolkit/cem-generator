---
"@wc-toolkit/cem-generator": minor
---

**FAST-style registrations set the element's tag.** `ClassName.define({ name: "tag" })`, as FAST uses, now sets `tagName` and marks the class as a custom element, the same as `customElements.define()`. The `name` can be a string literal or a constant of a literal type.
