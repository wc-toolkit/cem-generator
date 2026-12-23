import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as sync from "tsrs/sync";
import * as ast from "tsrs/ast";
import * as is from "tsrs/ast/is";
import * as pkg from "@wc-toolkit/cem-generator";
import { generateCem } from "../dist/pipeline.js";
import { typescriptApi } from "../dist/typescript-api.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesTsConfig = path.resolve(__dirname, "fixtures/tsconfig.json");

const TYPE_GUARDS = [
  "isBigIntLiteralType",
  "isBooleanLiteralType",
  "isClassOrInterfaceType",
  "isConditionalType",
  "isErrorType",
  "isIndexType",
  "isIndexedAccessType",
  "isIntersectionType",
  "isIntrinsicType",
  "isLiteralType",
  "isNumberLiteralType",
  "isObjectType",
  "isStringLiteralType",
  "isStringMappingType",
  "isSubstitutionType",
  "isTemplateLiteralType",
  "isTupleType",
  "isTupleTypeTarget",
  "isTypeParameter",
  "isTypeReference",
  "isUnionType",
  "isUniqueESSymbolType",
];

test("typescriptApi carries the AST, AST guards, and type guards from one tsrs copy", () => {
  assert.equal(typescriptApi.SyntaxKind, ast.SyntaxKind);
  assert.equal(typescriptApi.isStringLiteral, is.isStringLiteral);
  for (const name of TYPE_GUARDS) {
    assert.equal(typeof typescriptApi[name], "function", name);
    assert.equal(typescriptApi[name], sync[name], name);
  }
});

test("typescriptApi carries the flag enums from the same tsrs copy", () => {
  for (const name of ["SymbolFlags", "TypeFlags", "ObjectFlags"]) {
    assert.equal(typescriptApi[name], sync[name], name);
    assert.equal(pkg[name], sync[name], name);
  }
  assert.equal(typescriptApi.SymbolFlags.Alias, sync.SymbolFlags.Alias);
});

test("the package entry exports the API object and the type guards", () => {
  assert.equal(pkg.typescriptApi, typescriptApi);
  assert.equal(pkg.typeGuards.isStringLiteralType, sync.isStringLiteralType);
  for (const name of TYPE_GUARDS) {
    assert.equal(pkg[name], sync[name], name);
  }
});

test("the pipeline hands plugins the exported typescriptApi instance", () => {
  let received;
  generateCem({
    tsConfigPath: fixturesTsConfig,
    include: ["inheritance-fixture.ts"],
    plugins: [
      {
        name: "capture-typescript-api",
        onFile(context) {
          received ??= context.typescript;
          return {};
        },
        afterAllFiles(_manifest, context) {
          assert.equal(context.typescript, typescriptApi);
          return {};
        },
      },
    ],
  });
  assert.equal(received, typescriptApi);
});
