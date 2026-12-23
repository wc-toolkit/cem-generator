import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createProgramFromTsConfig, type ProgramResult } from "./program.js";
import { typescriptApi } from "./typescript-api.js";
import type { FileContext, ProgramContext, TypeParsingMode } from "./types.js";

export interface CreateFileContextOptions {
  /** Source file name inside the temporary project. Defaults to `index.ts`. */
  fileName?: string;
  /** Extra project files keyed by path relative to the project root, such as `"lib/base.ts"`. */
  files?: Record<string, string>;
  /** Compiler options merged over the defaults and written to the temporary `tsconfig.json`. */
  compilerOptions?: Record<string, unknown>;
  /** Forwarded to `FileContext.typeParsing`. Defaults to `"public"`, as `generateCem` does. */
  typeParsing?: TypeParsingMode;
  /** Compiler server executable. Defaults to the `tsrs` binary installed with cem-generator. */
  compilerPath?: string;
}

export interface FileContextFixture {
  fileContext: FileContext;
  programContext: ProgramContext;
  /** Root of the temporary project. Removed by `dispose()`. */
  projectDir: string;
  /** Shuts down the compiler server and removes the temporary project. Safe to call twice. */
  dispose(): void;
}

const DEFAULT_COMPILER_OPTIONS = {
  target: "ES2022",
  module: "ESNext",
  strict: true,
  experimentalDecorators: true,
  useDefineForClassFields: false,
};

/**
 * Writes `source` into a temporary project, creates its program, and returns the
 * `FileContext` and `ProgramContext` a plugin receives during generation.
 *
 * Each call starts a compiler server, so call `dispose()` when the test is done, or use
 * `withFileContext`, which disposes for you.
 */
export function createFileContext(
  source: string,
  options: CreateFileContextOptions = {},
): FileContextFixture {
  const projectDir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "cem-testing-")));
  const fileName = options.fileName ?? "index.ts";
  let program: ProgramResult | undefined;
  let disposed = false;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    try {
      program?.dispose();
    } finally {
      fs.rmSync(projectDir, { recursive: true, force: true });
    }
  };

  try {
    const compilerOptions = { ...DEFAULT_COMPILER_OPTIONS, ...options.compilerOptions };
    writeProjectFile(projectDir, "tsconfig.json", JSON.stringify({ compilerOptions }, null, 2));
    for (const [relativePath, text] of Object.entries(options.files ?? {})) {
      writeProjectFile(projectDir, relativePath, text);
    }
    writeProjectFile(projectDir, fileName, source);

    program = createProgramFromTsConfig({
      tsConfigPath: path.join(projectDir, "tsconfig.json"),
      compilerPath: options.compilerPath,
    });

    const filePath = path.join(projectDir, fileName);
    const sourceFile = program.sourceFiles.find((file) => path.resolve(file.fileName) === filePath);
    if (!sourceFile) {
      throw new Error(`createFileContext: ${fileName} is not part of the program`);
    }

    const { checker } = program;
    return {
      fileContext: {
        filePath: sourceFile.fileName,
        sourceText: sourceFile.getFullText(),
        sourceFile,
        checker,
        typescript: typescriptApi,
        typeParsing: options.typeParsing ?? "public",
      },
      programContext: {
        typescript: typescriptApi,
        program: program.program,
        checker,
      },
      projectDir,
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

/**
 * Runs `run` with a fixture from `createFileContext` and disposes it afterwards, even when
 * `run` throws. Prefer this over calling `createFileContext` directly in tests.
 */
export async function withFileContext<T>(
  source: string,
  options: CreateFileContextOptions,
  run: (fixture: FileContextFixture) => T | Promise<T>,
): Promise<T> {
  const fixture = createFileContext(source, options);
  try {
    return await run(fixture);
  } finally {
    fixture.dispose();
  }
}

function writeProjectFile(projectDir: string, relativePath: string, text: string): void {
  const filePath = path.join(projectDir, relativePath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, text);
}
