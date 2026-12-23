import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { withFileContext } from "@wc-toolkit/cem-generator/testing";
import { pluginAuthoringFixture } from "./plugin-authoring/plugin.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureDir = path.join(__dirname, "plugin-authoring");

const source = `
const PAGE_SIZE = 10;

interface PagerEventMap {
  "page-change": CustomEvent<{ page: number }>;
  reset: CustomEvent<void>;
}

export class PagerElement extends HTMLElement {
  static readonly tagName = "my-pager";
  pageSize = PAGE_SIZE;
  label = "pages";
  static readonly events = {} as PagerEventMap;
}
`;

function listFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filePath = path.join(directory, entry.name);
    return entry.isDirectory() ? listFiles(filePath) : [filePath];
  });
}

test("fixture plugin reads tag name, literal defaults, and CustomEvent map through the public API", async () => {
  const fragments = await withFileContext(source, {}, ({ fileContext }) =>
    pluginAuthoringFixture.onFile(fileContext),
  );

  assert.deepEqual(fragments.PagerElement, {
    name: "PagerElement",
    tagName: "my-pager",
    members: [
      { name: "pageSize", default: "10" },
      { name: "label", default: "pages" },
    ],
    events: [
      { name: "page-change", type: "{ page: number; }" },
      { name: "reset", type: "void" },
    ],
  });
});

test("fixture plugin leaves unsupported initializers without a default", async () => {
  const fragments = await withFileContext(
    "export class Plain extends HTMLElement { count = 1; }\n",
    {},
    ({ fileContext }) => pluginAuthoringFixture.onFile(fileContext),
  );

  assert.deepEqual(fragments.Plain.members, [{ name: "count", default: undefined }]);
  assert.equal(fragments.Plain.tagName, undefined);
});

test("fixture plugin imports nothing from tsrs", () => {
  const specifier = /["'`]tsrs(\/[^"'`]*)?["'`]/;
  const offenders = listFiles(fixtureDir).filter((file) =>
    specifier.test(fs.readFileSync(file, "utf8")),
  );
  assert.deepEqual(offenders, []);
});
