---
title: Effect UI Plugin
description: Generate a Custom Elements Manifest for Effect UI components published with BrowserHost.defineElement.
---

`@wc-toolkit/cem-generator-effect-ui` detects web components published from
[Effect UI](https://ui.effect.website) with `BrowserHost.defineElement`.

:::note
This plugin is for custom elements you **author** with Effect UI's `BrowserHost.defineElement`. It does not generate bindings for using custom elements in Effect UI views. For typed bindings that consume custom elements, use the [Effect UI wrappers](https://wc-toolkit.com/integrations/effect-ui/) from WC Toolkit.
:::

## Installation

```sh
pnpm add -D @wc-toolkit/cem-generator-effect-ui
```

## Detects

- `BrowserHost.defineElement("tag-name", Component, options)` calls
- the component's `name`, and its JSDoc description
- `props` from the component's `Schema.Struct`, with types mapped from their Schemas
- the `props` and `attributes` options of `defineElement`, with attribute names in kebab-case
- events from `UiSchema.TaggedEnum`, `Schema.Union`, `Schema.TaggedStruct`, and `Schema.Struct` with a `_tag` literal
- component definitions followed through `.make(...)`, `Component.define`, and identifiers, including across files

For example:

```ts
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { BrowserHost, Html } from "effect/ui/html";

const TourEvents = UiSchema.TaggedEnum({
  TourBooked: { unitId: Schema.String, seats: Schema.Number },
});

/** A booking form for one unit. */
export const TourForm = Html.component({
  name: "TourForm",
  props: Schema.Struct({ unitId: Schema.String, compact: Schema.Boolean }),
  model: Schema.Struct({}),
  message: UiSchema.TaggedEnum({ ClickedBook: {} }),
  events: TourEvents,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => h.p(`Tour of ${h.props.unitId}`),
});

export const tourFormElement = BrowserHost.defineElement("unit-tour-form", TourForm, {
  props: { unitId: "", compact: false },
  attributes: { unitId: Schema.String },
});
```

This produces a `unit-tour-form` declaration with a `unitId` member linked to
the `unit-id` attribute, and a `tourbooked` event whose `detail` type is
`{ _tag: "TourBooked"; unitId: string; seats: number }`.

Components built with `Component.define` work the same way. Define them with
`Component.define` and call `.make` on the definition.

## Limits

- Type mapping covers `Schema.String`, `Number`, `Boolean`, `BigInt`, `Null`,
  `Undefined`, `Unknown`, `Literal`, `Literals`, `NullOr`, `UndefinedOr`,
  `optional`, `optionalKey`, `Array`, `Union`, `Struct`, and `TaggedStruct`.
  Other Schemas are typed as `unknown`.
- Attributes must decode from strings, as `defineElement` requires. Use a
  string Schema, or a literal union, for attributes.
- `Html.customElement` consumes an element that another library defines, so it
  does not produce a declaration.
- Components whose `name` or `defineElement` tag is not a literal are skipped.
- Tag names without a hyphen are skipped.
