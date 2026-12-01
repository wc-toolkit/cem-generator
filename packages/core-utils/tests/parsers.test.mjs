import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import * as is from "tsrs/ast/is";
import {
  createCompilerApi,
  getNodeTypeText,
  parseCemClassTags,
  parseCemMemberTags,
} from "../dist/index.js";

const source = `
/**
 * Demo element
 * @summary Utility parser demo
 * @tag demo-el
 * @cssprop --demo-color - Demo color token
 */
class DemoEl extends HTMLElement {
  /** @attribute @default primary */
  mode = "primary";

  /** @summary Execute action */
  run(count = 1) { return count; }
}
`;

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

function withClassNode(run) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "cem-core-utils-test-"));
  const fileName = path.join(tempDir, "input.ts");
  fs.writeFileSync(fileName, source);
  const api = createCompilerApi();
  try {
    const program = api.createProgram([fileName], {
      target: 9,
      module: 7,
      lib: ["lib.es2022.d.ts"],
    });
    const checker = program.getProject().checker;
    const sourceFile = program.getSourceFile(fileName);
    assert.ok(sourceFile, "the input file is part of the program");
    const classNode = sourceFile.statements.find((statement) =>
      is.isClassDeclaration(statement),
    );
    assert.ok(classNode, "the input declares a class");
    return run({ classNode, checker });
  } finally {
    api.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

test("parseCemClassTags reads the summary, tag name and css properties", () => {
  withClassNode(({ classNode }) => {
    assert.deepEqual(plain(parseCemClassTags(classNode)), {
      summary: "Utility parser demo",
      tagName: "demo-el",
      cssProperties: [{ name: "--demo-color", description: "Demo color token" }],
    });
  });
});

test("parseCemMemberTags reads attribute and default tags from a property", () => {
  withClassNode(({ classNode, checker }) => {
    const mode = classNode.members.find((member) => is.isPropertyDeclaration(member));
    assert.deepEqual(parseCemMemberTags(mode).default, "primary");
    assert.equal(parseCemMemberTags(mode).attributeFromFieldName, true);
    assert.equal(getNodeTypeText(mode, checker), "string");
  });
});

test("parseCemMemberTags and getNodeTypeText describe a method", () => {
  withClassNode(({ classNode, checker }) => {
    const run = classNode.members.find((member) => is.isMethodDeclaration(member));
    assert.deepEqual(plain(parseCemMemberTags(run)), {
      attributeFromFieldName: false,
      summary: "Execute action",
    });
    assert.equal(getNodeTypeText(run, checker), "(count?: number) => number");
  });
});
