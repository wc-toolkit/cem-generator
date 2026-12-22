---
title: Sorting
description: Sort manifest entries alphabetically for consistent, deterministic output.
---

The manifest can be sorted alphabetically for consistent, predictable output. This makes diffs cleaner and output deterministic.

## Options

```ts
const manifest = generateCem({
  sort: true, // default: true
  deprecatedLast: true, // default: true
});
```

| Option           | Type      | Default | Description                                                             |
| ---------------- | --------- | ------- | ----------------------------------------------------------------------- |
| `sort`           | `boolean` | `true`  | Sort manifest entries alphabetically. Set `false` to keep source order. |
| `deprecatedLast` | `boolean` | `true`  | When sorting, move deprecated items to the end of their lists.          |

Sorting applies to the manifest entries produced from documented declarations:

```ts
/** A component with current and legacy APIs. */
export class MyComponent extends HTMLElement {
  /** The current active state. */
  active = false;

  /** The preferred action. */
  activate() {}

  /**
   * The legacy action retained for compatibility.
   * @deprecated Use `activate()` instead.
   */
  oldActivate() {}
}
```

## CLI

```bash
# Sorting enabled by default
cem generate

# Disable sorting
cem generate --no-sort

# Deprecated items are moved to the end of each list by default.
# Set deprecatedLast: false in the config file to keep them in alphabetical order.
cem generate --deprecated-last
```

## What gets sorted

- **Modules** — by file path
- **Declarations** — by name
- **Exports** — by name
- **Members** — by name
- **Attributes** — by name
- **Events** — by name
- **Slots** — by name
- **CSS Properties** — by name
- **CSS Parts** — by name
- **CSS States** — by name

## Deprecated last

When `deprecatedLast: true`, items documented with `@deprecated` are grouped at
the end of their respective lists while maintaining alphabetical order within
each group:

```json
{
  "members": [
    { "name": "activeMethod" },
    { "name": "regularField" },
    { "name": "deprecatedMethod", "deprecated": "Use activeMethod instead" },
    { "name": "oldField", "deprecated": true }
  ]
}
```
