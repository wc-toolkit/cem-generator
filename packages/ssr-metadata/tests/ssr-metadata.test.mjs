import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { generateCem } from "../../core/dist/pipeline.js";
import { ssrMetadataPlugin } from "../dist/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tsConfigPath = path.resolve(__dirname, "fixtures/tsconfig.json");

const manifest = generateCem({ tsConfigPath, plugins: [ssrMetadataPlugin()] });
const declarations = new Map(
  manifest.modules.flatMap((module) =>
    module.declarations.map((declaration) => [declaration.name, { module: module.path, ...declaration }]),
  ),
);
const ssrOf = (name) => declarations.get(name)?.["x-ssr"];

test("vanilla component: minimal, with a declared dependency", () => {
  assert.deepEqual(ssrOf("MyCard"), {
    framework: "vanilla",
    domComplexity: "minimal",
    dependencies: ["my-child"],
    needsLightDomChildren: false,
    needsAncestorStack: false,
  });
  assert.equal(declarations.get("MyCard").tagName, "my-card");
});

test("lit component with nested elements and static styles, self-reference and unknown tags pruned", () => {
  const meta = ssrOf("MyParent");
  assert.equal(meta.framework, "lit");
  assert.equal(meta.domComplexity, "full");
  assert.deepEqual(meta.dependencies, ["my-child"]);
  assert.equal(meta.staticStyles, ":host { display: block; }");
});

test("vanilla component that needs the full DOM", () => {
  assert.equal(ssrOf("MyList").domComplexity, "full");
});

test("client-only component with an unguarded browser API", () => {
  assert.equal(ssrOf("MyChart").domComplexity, "client-only");
});

test("fast component: framework, tag from define({ name }), and full DOM", () => {
  assert.equal(declarations.get("FastCounter").tagName, "fast-counter");
  assert.equal(ssrOf("FastCounter").framework, "fast");
  assert.equal(ssrOf("FastCounter").domComplexity, "full");
});

test("stencil component: tag and styles from the Component decorator", () => {
  assert.equal(declarations.get("StencilCounter").tagName, "stencil-counter");
  assert.equal(ssrOf("StencilCounter").framework, "stencil");
  assert.equal(ssrOf("StencilCounter").staticStyles, ":host { display: flex; }");
});

test("framework is inherited across files through a custom base", () => {
  assert.equal(ssrOf("ChildElement").framework, "lit");
  assert.equal(ssrOf("ChildElement").domComplexity, "full");
});

test("a component that reads ancestors is full tier, because the chain is built in the DOM", () => {
  assert.equal(ssrOf("AncestorReader").needsAncestorStack, true);
  assert.equal(ssrOf("AncestorReader").domComplexity, "full");
});

test("a declared slot flags light DOM children", () => {
  assert.equal(ssrOf("SlotHelper").needsLightDomChildren, true);
});

test("a library helper name alone does not flag light DOM children", () => {
  assert.equal(ssrOf("HelperOnly").needsLightDomChildren, false);
});

test("a browser API after an isServer early return is not client-only", () => {
  assert.notEqual(ssrOf("ServerGuarded").domComplexity, "client-only");
});

test("a feature test for the API itself is a guard", () => {
  assert.notEqual(ssrOf("FeatureGuarded").domComplexity, "client-only");
});

test("a positive !isServer guard is a guard", () => {
  assert.notEqual(ssrOf("PositiveServerGuard").domComplexity, "client-only");
});

test("classes that do not extend an element base get no x-ssr", () => {
  assert.equal(ssrOf("NotAnElement"), undefined);
});
