---
"@wc-toolkit/cem-generator-utils": patch
---

`inheritsFrom()` follows a base class held in a variable, such as `const Base = SignalWatcher(CardBase) as typeof CardBase`, and ignores type assertions and parentheses around a base. Elements extending such a base are no longer missing from the manifest.
