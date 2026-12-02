---
"@wc-toolkit/cem-generator-utils": patch
"@wc-toolkit/cem-generator": patch
---

Fix expanded `parsedType` text for string literals containing quotes, backslashes or newlines, bigint literals (now keep the `n` suffix), and inline mapped types (properties without a declaration are no longer `unknown`). A type that appears more than once in one expansion is also expanded at each occurrence instead of falling back to its alias name.
