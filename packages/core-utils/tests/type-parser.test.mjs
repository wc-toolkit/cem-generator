import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import * as is from "tsrs/ast/is";
import { createCompilerApi, getParsedTypeText } from "../dist/index.js";

const source = `
export type Target = "_blank" | "_self";
export type Quote = "it's" | 'say "hi"' | "C:\\\\new" | "line\\nbreak";
export type Big = 10n | 20n;

export class MyEl extends HTMLElement {
  quote?: Quote;
  big?: Big;
  inlineMapped?: { [K in "x" | "y"]: Target };
}
`;

function parsedMembers(run) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "cem-type-parser-test-"));
  const fileName = path.join(tempDir, "input.ts");
  fs.writeFileSync(fileName, source);
  const api = createCompilerApi();
  try {
    const program = api.createProgram([fileName], {
      target: 9,
      module: 7,
      strict: true,
      lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
    });
    const checker = program.getProject().checker;
    const sourceFile = program.getSourceFile(fileName);
    const classNode = sourceFile.statements.find((statement) =>
      is.isClassDeclaration(statement),
    );
    const members = new Map(
      classNode.members
        .filter((member) => is.isPropertyDeclaration(member))
        .map((member) => [member.name.text, member]),
    );
    return run((name) => getParsedTypeText(members.get(name), checker));
  } finally {
    api.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

test("string literal types keep quotes, backslashes and newlines valid", () => {
  parsedMembers((parsed) => {
    const members = parsed("quote").split(" | ").sort();
    assert.deepEqual(members, [
      "'C:\\\\new'",
      "'it\\'s'",
      "'line\\nbreak'",
      "'say \"hi\"'",
      "undefined",
    ]);
  });
});

test("bigint literal types keep the bigint suffix", () => {
  parsedMembers((parsed) => {
    assert.equal(parsed("big"), "10n | 20n | undefined");
  });
});

test("inline mapped types resolve each property type", () => {
  parsedMembers((parsed) => {
    assert.equal(
      parsed("inlineMapped"),
      "{ x: '_blank' | '_self'; y: '_blank' | '_self' } | undefined",
    );
  });
});
