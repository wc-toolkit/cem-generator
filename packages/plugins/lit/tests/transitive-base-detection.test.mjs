import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { generateCem } from "../../../core/dist/pipeline.js";
import { litPlugin } from "../dist/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesTsConfig = path.resolve(__dirname, "fixtures/tsconfig.json");

test("detects Lit components extending a custom base declared in another file", () => {
  const manifest = generateCem({ tsConfigPath: fixturesTsConfig, plugins: [litPlugin()] });
  const declaration = manifest.modules
    .flatMap((module) => module.declarations)
    .find((item) => item.name === "TransitiveLitElement");

  assert.ok(declaration, "Expected TransitiveLitElement declaration");
  assert.equal(declaration.tagName, "transitive-lit-element");
  assert.equal(declaration.superclass?.name, "CustomLitBase");
});

test("keeps registered Lit classes custom elements when their tag is dynamic", () => {
  const manifest = generateCem({ tsConfigPath: fixturesTsConfig, plugins: [litPlugin()] });
  const declaration = manifest.modules
    .flatMap((module) => module.declarations)
    .find((item) => item.name === "DynamicRegisteredLitElement");

  assert.equal(declaration?.customElement, true);
  assert.equal(declaration?.tagName, undefined);
});

test("ignores subclasses of base classes unrelated to Lit", () => {
  const manifest = generateCem({ tsConfigPath: fixturesTsConfig, plugins: [litPlugin()] });
  const declaration = manifest.modules
    .flatMap((module) => module.declarations)
    .find((item) => item.name === "UnrelatedElement");

  assert.equal(declaration, undefined);
});

test("detects Lit components extending a base held in a constant", () => {
  const manifest = generateCem({ tsConfigPath: fixturesTsConfig, plugins: [litPlugin()] });
  const declarations = manifest.modules.flatMap((module) => module.declarations);

  const declaration = declarations.find((item) => item.name === "ConstantBaseElement");
  assert.equal(declaration?.tagName, "constant-base-element");
  assert.equal(declaration?.superclass?.name, "SignalBase");
  assert.equal(
    declarations.find((item) => item.name === "SelfReferencingBaseElement"),
    undefined,
  );
});

test("resolves inheritedFrom modules that have no manifest entry of their own", () => {
  const inheritedModule = (options) => {
    const manifest = generateCem({
      tsConfigPath: fixturesTsConfig,
      plugins: [litPlugin()],
      ...options,
    });
    assert.ok(!manifest.modules.some((module) => module.path.includes("mixin-only-module")));
    return manifest.modules
      .flatMap((module) => module.declarations)
      .find((item) => item.name === "MixinOnlyConsumer")
      ?.members?.find((member) => member.name === "mixinOnlyValue")?.inheritedFrom?.module;
  };

  assert.equal(inheritedModule(), "mixin-only-module.ts");
  assert.equal(
    inheritedModule({
      modulePathResolver: {
        modulePathTemplate: (modulePath) =>
          `dist/${path.basename(modulePath).replace(/\.ts$/, ".js")}`,
      },
    }),
    "dist/mixin-only-module.js",
  );
});
