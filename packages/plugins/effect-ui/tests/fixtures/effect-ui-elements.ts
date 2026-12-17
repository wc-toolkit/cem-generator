import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { BrowserHost, Html } from "effect/ui/html";

const TourMessage = UiSchema.TaggedEnum({ ClickedBook: {} });

const TourEvents = UiSchema.TaggedEnum({
  TourBooked: { unitId: Schema.String, seats: Schema.Number },
});

/** A booking form for one unit. */
export const TourForm = Html.component({
  name: "TourForm",
  props: Schema.Struct({ unitId: Schema.String, compact: Schema.Boolean }),
  model: Schema.Struct({}),
  message: TourMessage,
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

const Todo = Schema.Struct({ id: Schema.String, title: Schema.String, done: Schema.Boolean });

const TodoMessage = UiSchema.TaggedEnum({ ClickedToggle: {} });

export const TodoItem = Html.component({
  name: "TodoItem",
  props: Schema.Struct({ todo: Todo }),
  model: Schema.Struct({}),
  message: TodoMessage,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => h.li(h.props.todo.title),
});

export const todoItemElement = BrowserHost.defineElement("todo-item", TodoItem, {
  props: { todo: { id: "", title: "", done: false } },
  attributes: {},
});

const BannerEvents = Schema.Union([
  Schema.TaggedStruct("Dismissed", {}),
  Schema.Struct({ _tag: Schema.Literal("Expanded"), height: Schema.optionalKey(Schema.Number) }),
]);

export const Banner = Html.component({
  name: "Banner",
  props: Schema.Struct({
    title: Schema.optional(Schema.String),
    tone: Schema.Literals(["info", "warn"]),
  }),
  model: Schema.Struct({}),
  message: TourMessage,
  events: BannerEvents,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => h.p(h.props.tone),
});

export const bannerElement = BrowserHost.defineElement("app-banner", Banner, {
  props: { title: "", tone: "info" },
  attributes: { title: Schema.String, tone: Schema.Literals(["info", "warn"]) },
});

const ColorPicker = Html.customElement({
  tag: "hex-color-picker",
  properties: { color: Schema.String },
  events: { "color-changed": Schema.Struct({ value: Schema.String }) },
});

export const Swatch = Html.component({
  name: "Swatch",
  model: Schema.String,
  message: TourMessage,
}).make({
  init: () => "#1e1b4b",
  update: ($) => $.model,
  view: (h, color) => ColorPicker(h).color(color),
});
