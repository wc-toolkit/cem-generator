import * as ts from "tsrs/ast";
import {
  type API,
  type Checker,
  type CompilerOptions,
  type ParsedCommandLine,
  type Program,
} from "tsrs/sync";
import fs from "node:fs";
import path from "node:path";
import { createCompilerApi } from "@wc-toolkit/cem-generator-utils";

export interface ProgramResult {
  program: Program;
  checker: Checker;
  sourceFiles: ts.SourceFile[];
  dispose(): void;
}

export interface CreateProgramOptions {
  tsConfigPath?: string;
  /** Compiler server executable to spawn; overrides the default `tsrs` binary. */
  compilerPath?: string;
}

const DEFAULT_TS_CONFIG_PATH = "./tsconfig.json";

function resolveTsConfigPath(tsConfigPath: string | undefined): string {
  if (tsConfigPath) return tsConfigPath;
  return DEFAULT_TS_CONFIG_PATH;
}

export function readParsedConfig(api: API, configFilePath: string): ParsedCommandLine | undefined {
  const configFile = api.readConfigFile(configFilePath);
  if (configFile.error) return undefined;
  return api.parseJsonConfigFileContent(configFile.config, {
    configFileName: configFilePath,
  });
}

export function buildCompilerOptions(options: CompilerOptions): CompilerOptions {
  return {
    ...options,
    allowJs: true,
    checkJs: options.checkJs ?? false,
  };
}

export function createFallbackProgram(api: API, projectDir: string): Program {
  const parsed = readParsedConfig(api, path.join(projectDir, DEFAULT_TS_CONFIG_PATH));
  if (parsed) {
    return api.createProgram(parsed.fileNames, buildCompilerOptions(parsed.options));
  }
  return api.createProgram(discoverSourceFiles(projectDir), {
    allowJs: true,
    checkJs: false,
  });
}

function discoverSourceFiles(projectDir: string): string[] {
  const extensions = new Set([".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs"]);
  const files: string[] = [];

  function visit(directory: string): void {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (["node_modules", ".git", "dist", ".astro"].includes(entry.name)) continue;
      const filePath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        visit(filePath);
      } else if (entry.isFile() && extensions.has(path.extname(entry.name).toLowerCase())) {
        files.push(filePath);
      }
    }
  }

  visit(projectDir);
  return files;
}

export function wrapProgram(program: Program): ProgramResult {
  const checker = program.getProject().checker;
  const sourceFiles = getSourceFiles(program);
  return {
    program,
    checker,
    sourceFiles,
    dispose() {
      program.dispose();
    },
  };
}

const DECLARATION_FILE = /\.d\.([^/\\.]+\.)?[cm]?ts$/;

/**
 * Fetching a source file transfers its whole AST from the compiler process, so declaration
 * files (lib.dom.d.ts alone is ~8 MB) are excluded by name before anything is fetched.
 */
function getSourceFiles(program: Program): ts.SourceFile[] {
  const files: ts.SourceFile[] = [];
  for (const fileName of program.getSourceFileNames()) {
    if (DECLARATION_FILE.test(fileName) || fileName.includes("node_modules")) continue;
    const sourceFile = program.getSourceFile(fileName);
    if (!sourceFile || sourceFile.isDeclarationFile) continue;
    files.push(sourceFile);
  }
  return files;
}

/**
 * Builds a single shared program over the project, using its own
 * tsconfig.json for module resolution / path mappings / include-exclude.
 * Defaults to ./tsconfig.json if no path is supplied.
 * One Program is reused across every plugin's analysis for a run, rather
 * than each plugin (or each file) constructing its own — Program
 * construction is the expensive part of TS-based analysis, not walking
 * individual ASTs.
 *
 * The returned result owns a compiler API client; call `dispose()` when done.
 */
export function createProgramFromTsConfig(tsConfigPath?: string): ProgramResult;
export function createProgramFromTsConfig(options: CreateProgramOptions): ProgramResult;
export function createProgramFromTsConfig(
  tsConfigPathOrOptions: string | CreateProgramOptions = {},
): ProgramResult {
  const options =
    typeof tsConfigPathOrOptions === "string"
      ? { tsConfigPath: tsConfigPathOrOptions }
      : tsConfigPathOrOptions;
  const tsConfigPath = path.resolve(resolveTsConfigPath(options.tsConfigPath));
  const api = createCompilerApi(options.compilerPath);
  try {
    const parsed = readParsedConfig(api, tsConfigPath);
    const program = parsed
      ? api.createProgram(parsed.fileNames, buildCompilerOptions(parsed.options))
      : createFallbackProgram(api, path.dirname(tsConfigPath));
    const result = wrapProgram(program);
    return {
      ...result,
      dispose() {
        result.dispose();
        api.close();
      },
    };
  } catch (error) {
    api.close();
    throw error;
  }
}
