# @wc-toolkit/cem-generator-effect-ui

Detects web components published with Effect UI's `BrowserHost.defineElement` and adds them to the Custom Elements Manifest.

## Supported conventions

```ts
export const TourForm = Html.component({
  name: "TourForm",
  props: Schema.Struct({ unitId: Schema.String, compact: Schema.Boolean }),
  events: TourEvents,
  // ...
}).make({/* init, update, view */});

export const tourFormElement = BrowserHost.defineElement("unit-tour-form", TourForm, {
  props: { unitId: "", compact: false },
  attributes: { unitId: Schema.String },
});
```

- **Tag name** comes from the first argument of `defineElement`. Names without a hyphen are skipped.
- **Declaration name** comes from the component's `name` option. Its JSDoc becomes the description.
- **Members** are the keys of the `props` option and the `attributes` map. Types come from the component's `props` Schema, or from the default value when no Schema is available.
- **Attributes** come from the `attributes` map. Names are kebab-cased (`unitId` → `unit-id`).
- **Events** come from a `UiSchema.TaggedEnum` passed as `events`. Each tag becomes an event named by its lowercased tag, and its `detail` type includes `_tag` along with the payload fields.
- **Definitions** are followed through `.make(...)` and through identifiers, including across files.

## Limits

- `Schema` types are mapped for primitives, literals, `NullOr`, `Array`, `Union`, and `Struct`. Anything else becomes `unknown`.
- Events are only read from `UiSchema.TaggedEnum`. Other event declarations are skipped.
- `Html.customElement` consumers are not published elements and are ignored.
