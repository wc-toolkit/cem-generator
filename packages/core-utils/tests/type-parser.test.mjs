import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import ts from "typescript";
import { getParsedTypeText } from "../dist/index.js";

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
  try {
    const program = ts.createProgram([fileName], {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      strict: true,
      lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
      noEmit: true,
    });
    const checker = program.getTypeChecker();
    const sourceFile = program.getSourceFile(fileName);
    const classNode = sourceFile.statements.find((statement) =>
      ts.isClassDeclaration(statement),
    );
    const members = new Map(
      classNode.members
        .filter((member) => ts.isPropertyDeclaration(member))
        .map((member) => [member.name.text, member]),
    );
    return run((name) => getParsedTypeText(members.get(name), checker));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

test("string literal types keep quotes, backslashes and newlines valid", () => {
  parsedMembers((parsed) => {
    assert.equal(parsed("quote"), "'it\\'s' | 'say \"hi\"' | 'C:\\\\new' | 'line\\nbreak' | undefined");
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
