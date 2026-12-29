import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import * as is from "tsrs/ast/is";
import { createCompilerApi, inheritsFrom } from "../dist/index.js";

const source = `
class Target {}
class Unrelated {}
class Middle extends Target {}
declare function mixin<T>(base: T): T;

const Constant = Middle;
const Cast = mixin(Middle as unknown as typeof Target) as unknown as typeof Middle;
const Wrapped = (<any>Middle)! satisfies unknown;
const Chained = Cast;
const UnrelatedConstant = mixin(Unrelated) as typeof Unrelated;
const Cyclic: any = (Cyclic as any)!;

class ExtendsClass extends Middle {}
class ExtendsConstant extends Constant {}
class ExtendsCast extends Cast {}
class ExtendsWrapped extends Wrapped {}
class ExtendsChained extends Chained {}
class ExtendsInlineCast extends (mixin(Middle) as typeof Middle) {}
class ExtendsUnrelatedConstant extends UnrelatedConstant {}
class ExtendsCyclic extends Cyclic {}
`;

function inheritingClasses(targetName) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "cem-heritage-test-"));
  const fileName = path.join(tempDir, "input.ts");
  fs.writeFileSync(fileName, source);
  const api = createCompilerApi();
  try {
    const program = api.createProgram([fileName], { target: 9, module: 7, strict: true });
    const checker = program.getProject().checker;
    return program
      .getSourceFile(fileName)
      .statements.filter((node) => is.isClassDeclaration(node))
      .filter((node) =>
        inheritsFrom(node, checker, ({ expression }) => expression.text === targetName),
      )
      .map((node) => node.name.text);
  } finally {
    api.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

test("inheritsFrom follows bases held in variables and ignores type-only syntax", () => {
  assert.deepEqual(inheritingClasses("Target"), [
    "Middle",
    "ExtendsClass",
    "ExtendsConstant",
    "ExtendsCast",
    "ExtendsWrapped",
    "ExtendsChained",
    "ExtendsInlineCast",
  ]);
});

test("inheritsFrom stops at unrelated and self-referencing variables", () => {
  assert.deepEqual(inheritingClasses("Unrelated"), ["ExtendsUnrelatedConstant"]);
  assert.deepEqual(inheritingClasses("Missing"), []);
});
