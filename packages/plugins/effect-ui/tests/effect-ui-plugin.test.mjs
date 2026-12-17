import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { generateCem } from "../../../core/dist/pipeline.js";
import { effectUiPlugin } from "../dist/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesTsConfig = path.resolve(__dirname, "fixtures/tsconfig.json");

function generate() {
  return generateCem({ tsConfigPath: fixturesTsConfig, plugins: [effectUiPlugin()] });
}

function findDeclaration(manifest, name) {
  return manifest.modules
    .flatMap((module) => module.declarations)
    .find((declaration) => declaration.name === name);
}

test("detects defineElement components with props, attributes and tagged events", () => {
  const manifest = generate();
  const tourForm = findDeclaration(manifest, "TourForm");

  assert.equal(tourForm?.tagName, "unit-tour-form");
  assert.equal(tourForm?.description, "A booking form for one unit.");
  assert.deepEqual(
    tourForm?.members
      ?.map(({ name, type, attribute }) => ({ name, type: type?.text, attribute }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [
      { name: "compact", type: "boolean", attribute: undefined },
      { name: "unitId", type: "string", attribute: "unit-id" },
    ],
  );
  assert.deepEqual(
    tourForm?.attributes?.map(({ name, type, fieldName }) => ({
      name,
      type: type?.text,
      fieldName,
    })),
    [{ name: "unit-id", type: "string", fieldName: "unitId" }],
  );
  assert.deepEqual(
    tourForm?.events?.map(({ name, type }) => ({ name, type: type?.text })),
    [{ name: "tourbooked", type: '{ _tag: "TourBooked"; unitId: string; seats: number }' }],
  );
  assert.equal(
    manifest.modules
      .flatMap((module) => module.exports ?? [])
      .some(
        (entry) =>
          entry.kind === "custom-element-definition" &&
          entry.name === "unit-tour-form" &&
          entry.declaration.name === "TourForm",
      ),
    true,
  );
});

test("uses the component props schema for member types when defineElement has only defaults", () => {
  const todoItem = findDeclaration(generate(), "TodoItem");

  assert.equal(todoItem?.tagName, "todo-item");
  assert.deepEqual(
    todoItem?.members?.map(({ name, type }) => ({ name, type: type?.text })),
    [{ name: "todo", type: "{ id: string; title: string; done: boolean }" }],
  );
  assert.equal(todoItem?.attributes, undefined);
  assert.equal(todoItem?.events, undefined);
});

test("maps optional fields, literal unions and union events from Schema", () => {
  const banner = findDeclaration(generate(), "Banner");

  assert.equal(banner?.tagName, "app-banner");
  assert.deepEqual(
    banner?.members
      ?.map(({ name, type, attribute }) => ({ name, type: type?.text, attribute }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [
      { name: "title", type: "string | undefined", attribute: "title" },
      { name: "tone", type: '"info" | "warn"', attribute: "tone" },
    ],
  );
  assert.deepEqual(
    banner?.events?.map(({ name, type }) => ({ name, type: type?.text })),
    [
      { name: "dismissed", type: '{ _tag: "Dismissed" }' },
      { name: "expanded", type: '{ _tag: "Expanded"; height?: number }' },
    ],
  );
});

test("ignores Html.customElement consumers that do not publish an element", () => {
  const manifest = generate();
  const declarations = manifest.modules.flatMap((module) => module.declarations);

  assert.equal(
    declarations.some((declaration) => declaration.tagName === "hex-color-picker"),
    false,
  );
  assert.equal(findDeclaration(manifest, "Swatch"), undefined);
});
