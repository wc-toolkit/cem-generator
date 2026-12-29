import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { generateCem } from "../dist/pipeline.js";

const externalModule = path.resolve("/outside-project/external.ts");

// The vanilla detector does not list mixin members, so a detector supplies the references.
const detector = {
  name: "unlisted-reference-detector",
  shouldAnalyze: (sourceText) => sourceText.includes("FixtureElement"),
  onFile: (context) => ({
    FixtureElement: {
      name: "FixtureElement",
      tagName: "fixture-element",
      members: [
        {
          kind: "field",
          name: "shared",
          inheritedFrom: {
            name: "SharedMixin",
            module: context.filePath.replace("element.ts", "shared-mixin.ts"),
          },
        },
        {
          kind: "field",
          name: "external",
          inheritedFrom: { name: "ExternalMixin", module: externalModule },
        },
      ],
    },
  }),
};

function generate(modulePathResolver) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "cem-unlisted-module-test-"));
  try {
    fs.writeFileSync(path.join(root, "element.ts"), "export const FixtureElement = 1;\n");
    fs.writeFileSync(path.join(root, "shared-mixin.ts"), "export const SharedMixin = 1;\n");
    const tsConfigPath = path.join(root, "tsconfig.json");
    fs.writeFileSync(tsConfigPath, JSON.stringify({ include: ["*.ts"] }));
    const manifest = generateCem({ tsConfigPath, plugins: [detector], modulePathResolver });
    const members = manifest.modules[0].declarations[0].members;
    return {
      paths: manifest.modules.map((module) => module.path),
      reference: (name) => members.find((member) => member.name === name).inheritedFrom.module,
    };
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

test("references to project files without a module entry are not absolute", () => {
  const { paths, reference } = generate();

  assert.deepEqual(paths, ["element.ts"]);
  assert.equal(reference("shared"), "shared-mixin.ts");
});

test("modulePathTemplate resolves unlisted files without a name or tag name", () => {
  const calls = [];
  const { reference } = generate({
    modulePathTemplate: (modulePath, name, tagName) => {
      const file = path.basename(modulePath, ".ts");
      calls.push([file, name, tagName]);
      return `dist/${file}.js`;
    },
  });

  assert.equal(reference("shared"), "dist/shared-mixin.js");
  assert.deepEqual(calls, [
    ["element", "FixtureElement", "fixture-element"],
    ["shared-mixin", undefined, undefined],
  ]);
});

test("references outside the project are left unchanged", () => {
  assert.equal(generate().reference("external"), externalModule);
});
