import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { createProgramFromTsConfig } from "../dist/program.js";

test("falls back to discovering source files when the tsconfig is missing", () => {
  fs.mkdirSync("/tmp/opencode", { recursive: true });
  const projectDir = fs.mkdtempSync("/tmp/opencode/cem-fallback-");
  const sourceFile = path.join(projectDir, "src", "my-element.ts");
  fs.mkdirSync(path.dirname(sourceFile), { recursive: true });
  fs.writeFileSync(sourceFile, "export class MyElement extends HTMLElement {}\n");

  const result = createProgramFromTsConfig({
    tsConfigPath: path.join(projectDir, "missing-tsconfig.json"),
  });
  try {
    assert.ok(result.program.getSourceFileNames().includes(sourceFile));
  } finally {
    result.dispose();
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
});
