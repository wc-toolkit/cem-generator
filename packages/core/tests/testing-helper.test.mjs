import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { createFileContext, withFileContext } from "../dist/testing.js";
import { typescriptApi } from "../dist/typescript-api.js";
import { resolveCompilerPath } from "../../core-utils/dist/index.js";

function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code !== "ESRCH";
  }
}

async function waitForExit(pid, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (isProcessAlive(pid)) {
    if (Date.now() > deadline) return false;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  return true;
}

function findVariableDeclaration(sourceFile, name) {
  let found;
  const visit = (node) => {
    if (found) return;
    if (typescriptApi.isVariableDeclaration(node) && node.name.getText() === name) {
      found = node;
      return;
    }
    node.forEachChild(visit);
  };
  visit(sourceFile);
  return found;
}

test("builds a FileContext and ProgramContext that match what generateCem passes to plugins", () => {
  const fixture = createFileContext("const PAGE_SIZE = 10;\n");
  try {
    const { fileContext, programContext } = fixture;
    assert.equal(fileContext.filePath.endsWith("index.ts"), true);
    assert.equal(fileContext.sourceText, "const PAGE_SIZE = 10;\n");
    assert.equal(fileContext.typescript, typescriptApi);
    assert.equal(fileContext.typeParsing, "public");
    assert.equal(programContext.typescript, typescriptApi);
    assert.equal(programContext.checker, fileContext.checker);
    assert.ok(programContext.program.getSourceFileNames().includes(fileContext.filePath));
  } finally {
    fixture.dispose();
  }
});

test("the checker resolves a const identifier to its literal type", () => {
  const fixture = createFileContext("const PAGE_SIZE = 10;\n");
  try {
    const { fileContext } = fixture;
    const declaration = findVariableDeclaration(fileContext.sourceFile, "PAGE_SIZE");
    const type = fileContext.checker.getTypeAtLocation(declaration.name);
    assert.equal(fileContext.typescript.isNumberLiteralType(type), true);
    assert.equal(type.value, 10);
  } finally {
    fixture.dispose();
  }
});

test("writes extra project files so the source can import them", () => {
  const fixture = createFileContext(
    'import { Base } from "./lib/base";\nexport class Button extends Base {}\n',
    {
      fileName: "components/button.ts",
      files: { "lib/base.ts": "export class Base {}\n" },
    },
  );
  try {
    const { fileContext, programContext } = fixture;
    assert.equal(fileContext.filePath.endsWith(path.join("components", "button.ts")), true);
    assert.ok(
      programContext.program.getSourceFileNames().some((file) => file.endsWith("lib/base.ts")),
    );
    assert.equal(fileContext.sourceText.includes("./lib/base"), true);
  } finally {
    fixture.dispose();
  }
});

test("merges compilerOptions over the defaults", () => {
  const fixture = createFileContext("export {};\n", { compilerOptions: { strict: false } });
  try {
    const options = fixture.programContext.program.getCompilerOptions();
    assert.equal(options.strict, false);
    assert.equal(options.experimentalDecorators, true);
  } finally {
    fixture.dispose();
  }
});

test("passes typeParsing through to the FileContext", () => {
  const fixture = createFileContext("export {};\n", { typeParsing: "all" });
  try {
    assert.equal(fixture.fileContext.typeParsing, "all");
  } finally {
    fixture.dispose();
  }
});

test("dispose() shuts down the compiler server and removes the temporary project", async () => {
  const wrapperDir = fs.mkdtempSync(path.join(os.tmpdir(), "cem-testing-wrapper-"));
  const pidFile = path.join(wrapperDir, "pid");
  const wrapper = path.join(wrapperDir, "compiler");
  fs.writeFileSync(
    wrapper,
    `#!/bin/sh\necho $$ > "${pidFile}"\nexec "${resolveCompilerPath()}" "$@"\n`,
    { mode: 0o755 },
  );

  try {
    const fixture = createFileContext("export const value = 1;\n", { compilerPath: wrapper });
    const pid = Number(fs.readFileSync(pidFile, "utf8"));
    assert.equal(isProcessAlive(pid), true, "compiler server should run while the fixture is live");
    assert.equal(fs.existsSync(fixture.projectDir), true);

    fixture.dispose();

    assert.equal(await waitForExit(pid), true, "compiler server should exit after dispose()");
    assert.equal(fs.existsSync(fixture.projectDir), false);
  } finally {
    fs.rmSync(wrapperDir, { recursive: true, force: true });
  }
});

test("dispose() can be called more than once", () => {
  const fixture = createFileContext("export {};\n");
  fixture.dispose();
  assert.doesNotThrow(() => fixture.dispose());
});

test("withFileContext disposes the fixture when the callback throws", async () => {
  let projectDir;
  await assert.rejects(
    withFileContext("export {};\n", {}, (fixture) => {
      projectDir = fixture.projectDir;
      assert.equal(fs.existsSync(projectDir), true);
      throw new Error("plugin assertion failed");
    }),
    /plugin assertion failed/,
  );
  assert.equal(fs.existsSync(projectDir), false);
});

test("withFileContext returns the callback result and disposes afterwards", async () => {
  let projectDir;
  const result = await withFileContext("export const x = 1;\n", {}, (fixture) => {
    projectDir = fixture.projectDir;
    return fixture.fileContext.sourceFile.getFullText();
  });
  assert.equal(result, "export const x = 1;\n");
  assert.equal(fs.existsSync(projectDir), false);
});

test("throws and cleans up when the file is not part of the program", () => {
  assert.throws(
    () => createFileContext("# notes\n", { fileName: "README.md" }),
    /is not part of the program/,
  );
});
