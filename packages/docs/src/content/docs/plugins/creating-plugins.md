---
title: Creating Plugins
description: Guide to authoring custom detector and annotator plugins for cem-generator.
---

This guide walks through building a detector plugin from scratch. The same principles apply to annotator plugins.

A plugin is a plain object with a `name` and one or more lifecycle hooks. Detector
plugins find components in source files and return their metadata, while annotator
plugins add metadata to a manifest that has already been assembled.

## Pipeline lifecycle

Plugins run inside a fixed sequence. Knowing the order tells you which hook can
see which data, and where your output can be changed later.

`generateCem()` processes a project in this order:

1. Build a shared TypeScript program from `tsconfig.json`.
2. Run the built-in vanilla detector and user-supplied detectors per file.
3. Merge detector fragments using `conflictPolicy` (`last-wins` by default, or
   `throw`).
4. Run detector `afterAllFiles` hooks for cross-file detector work.
5. Materialize built-in inheritance.
6. Run annotators with the complete manifest.
7. Convert the internal manifest to CEM 2.1.0 output.
8. Validate the generated CEM and run completion hooks.

Detector plugins should stay isolated and return fragments for the classes they
detect. Use `afterAllFiles` for cross-file detection that still belongs to the
detector. Use an annotator for independent enrichment after all detectors have
finished.

Detector patches can add fields with `byDeclaration` or `byClassName`. The
`replaceByDeclaration` and `replaceByClassName` forms are reserved for replacing
inheritable collections. Annotator patches are additive-only and cannot
overwrite fields already produced by a detector.

## Plugin Interface

Every plugin implements the same `Plugin` interface. Implement only the lifecycle
hooks that apply to your plugin; the others can be omitted.

```ts
/** Implement only the lifecycle hooks a plugin needs. */
interface Plugin {
  /** Unique plugin name, used in diagnostics and conflict reports. */
  name: string;

  /** Cheap, text-level opt-in check. Runs before any AST work; return false to skip the file. */
  shouldAnalyze?(sourceText: string, filePath: string): boolean;

  /** Per-file analysis. Return only the classes this plugin found or enriched. */
  onFile?(context: FileContext): ManifestFragment;

  /**
   * Whole-manifest detector hook, run after every file has been analyzed.
   *
   * Use it for cross-file detection that still belongs to detector logic, such as
   * registration discovered in a different module. Patches are additive-only,
   * matching annotators.
   */
  afterAllFiles?(manifest: Readonly<InternalManifest>, context: ProgramContext): ManifestPatch;

  /** Runs after detection and inheritance, for cross-cutting enrichment of the assembled manifest. */
  afterManifest?(manifest: Readonly<InternalManifest>, context: ProgramContext): ManifestPatch;

  /** Runs after the internal manifest has been converted to CEM output and validated. Use for side effects only. */
  afterGenerate?(manifest: Package, context: ProgramContext): void;
}
```

Every hook after `onFile` receives a `ProgramContext` as its second argument. It is shared by the whole run:

```ts
/** Run-wide services shared by every hook after `onFile`. */
interface ProgramContext {
  /** The same TypeScript API that `FileContext.typescript` exposes. */
  typescript: TypeScriptApi;

  /** The run's TypeScript program (the `Program` type from `@wc-toolkit/cem-generator`). */
  program: Program;

  /** The same type checker as `FileContext.checker`. */
  checker: Checker;
}
```

Use it for cross-file questions, such as resolving a symbol declared in another module. `onFile` gets the same API as `context.typescript` and the same checker, through `FileContext`.

`onFile` and `afterAllFiles` are detector hooks. `afterManifest` is the
final-manifest enrichment hook and runs after detection and inheritance. A
plugin that only enriches the assembled manifest can omit `onFile` entirely:

```ts
/** Adds metadata to every class in the assembled manifest. */
const metadataPlugin: Plugin = {
  name: "metadata",
  afterManifest(manifest) {
    return { byClassName: buildMetadataPatch(manifest) };
  },
};
```

`afterGenerate` receives the finalized CEM package after conversion and
validation. Use it for side effects such as generating framework integration
files. It does not patch the manifest.

The exported `DetectorPlugin` and `AnnotatorPlugin` types remain available as
specialized compatibility types for plugins that implement those roles.

## Minimal Detector Plugin

A detector needs two things: a cheap text check that decides whether a file is
worth parsing, and an `onFile` hook that returns fragments for the components it
finds. The example below shows that shape. The helper functions it calls are
built up in the next section.

```ts
import type {
  DetectorPlugin,
  FileContext,
  ClassFragment,
  ManifestFragment,
} from "@wc-toolkit/cem-generator";

/** Creates a detector for components built on `MyBaseClass` or `@MyDecorator`. */
export const myFrameworkPlugin = (): DetectorPlugin => ({
  name: "my-framework",

  // Fast opt-in: check if file might contain your framework's components
  /** Returns true when the file text mentions the framework, so it is worth parsing. */
  shouldAnalyze(sourceText: string, filePath: string): boolean {
    return sourceText.includes("@MyDecorator") || sourceText.includes("MyBaseClass");
  },

  // Core analysis: extract fragments from a claimed file
  /** Returns a fragment for each matching class in the file. */
  onFile(context: FileContext): ManifestFragment {
    const { sourceFile, checker, sourceText, filePath, typescript } = context;
    const fragments: ManifestFragment = {};

    // Visit all class declarations in the file
    sourceFile.forEachChild((node) => {
      if (!typescript.isClassDeclaration(node) || !node.name) return;

      // Check if class matches your framework (extends base, has decorator, etc.)
      if (!isMyFrameworkComponent(node, checker)) return;

      const className = node.name.text;
      fragments[className] = extractClassFragment(node, checker, sourceFile, filePath);
    });

    return fragments;
  },
});
```

## TypeScript AST Analysis

The helpers below walk the TypeScript syntax tree and the type checker to decide
whether a class is a component and to collect its metadata.

Plugins depend only on `@wc-toolkit/cem-generator`. Never import `tsrs` directly. The package exports everything a plugin needs:

- **Types:** the `ts` namespace (AST node types such as `ts.ClassDeclaration`), plus `Checker`, `Program`, `Type`, and `TsSymbol`. `TsSymbol` is the checker's `Symbol` type, renamed so it does not shadow the global `Symbol`.
- **Runtime:** `context.typescript` is the same API the generator uses. It holds the AST factories and enums (`context.typescript.SyntaxKind`), the AST guards (`context.typescript.isClassDeclaration`), the type guards (`context.typescript.isStringLiteralType`), and the flag enums (`context.typescript.SymbolFlags`). These are also exported from the package entry, which is what the effect-ui plugin does with `typescriptApi`.

Always test nodes and types with `context.typescript` guards. Do not compare raw `SyntaxKind` or `TypeFlags` numbers. A second copy of `tsrs` would number them differently, so a guard from that copy would stop matching silently. `context.typescript` always comes from the copy the generator uses.

Use the `checker` from `FileContext` rather than creating your own program:

```ts
import type { Checker, ts } from "@wc-toolkit/cem-generator";
import { getDecorators } from "@wc-toolkit/cem-generator-utils";

/**
 * Returns true when the class extends `MyBaseClass` or has a `@MyDecorator`.
 * Resolves the base class type through the checker.
 */
function isMyFrameworkComponent(node: ts.ClassDeclaration, checker: Checker): boolean {
  // Check for base class
  const heritage = node.heritageClauses?.[0]?.types;
  if (heritage) {
    for (const h of heritage) {
      const type = checker.getTypeAtLocation(h);
      const symbol = type.getSymbol();
      if (symbol?.name === "MyBaseClass") return true;
    }
  }

  // Check for decorator
  const decorators = getDecorators(node);
  if (decorators?.some((d) => d.expression.getText().includes("MyDecorator"))) return true;

  return false;
}

/**
 * Builds the metadata fragment for one component class.
 * Each `extract*` helper reads one part of the manifest from the class's JSDoc or members.
 */
function extractClassFragment(
  node: ts.ClassDeclaration,
  checker: Checker,
  sourceFile: ts.SourceFile,
  filePath: string,
): ClassFragment {
  const fragment: ClassFragment = { name: node.name!.text };

  // Tag name from JSDoc or decorator
  fragment.tagName = getTagName(node);

  // Description from JSDoc
  fragment.description = getJSDocDescription(node);

  // Extract members (fields, methods)
  fragment.members = extractMembers(node, checker);

  // Extract attributes, events, slots, CSS props from JSDoc
  fragment.attributes = extractAttributes(node);
  fragment.events = extractEvents(node);
  fragment.slots = extractSlots(node);
  fragment.cssProperties = extractCssProperties(node);

  return fragment;
}
```

## Using JSDoc Tags

Most components document their API with JSDoc tags, such as `@attribute`. Core
utilities parse those tags so you don't have to write a parser for each one.
`getJSDocTagsNamed` returns every tag with a given name, and `getJSDocInfo`
returns the parsed comment for a node.

```ts
import { getJSDocTagsNamed, getJSDocInfo } from "@wc-toolkit/cem-generator-utils";

/** Maps each `@attribute` tag on the class to an attribute entry. */
function extractAttributes(node: ts.ClassDeclaration): ClassFragment["attributes"] {
  const tags = getJSDocTagsNamed(node, "attribute");
  return tags.map((tag) => ({
    name: tag.name,
    type: tag.type,
    description: tag.description,
    default: tag.default,
  }));
}
```

## Complete Example: Simple Detector

This example puts the pieces together in one file. It detects classes decorated
with `@SimpleComponent`, builds a fragment for each one, and reads their fields.

```ts
// my-plugin.ts
import type { Checker, ts } from "@wc-toolkit/cem-generator";
import { getDecorators } from "@wc-toolkit/cem-generator-utils";
import type {
  DetectorPlugin,
  FileContext,
  ClassFragment,
  ManifestFragment,
  TypeScriptApi,
} from "@wc-toolkit/cem-generator";

/** A detector for classes decorated with `@SimpleComponent`. */
export const mySimplePlugin = (): DetectorPlugin => ({
  name: "my-simple-plugin",

  /** Skips files that never mention the decorator, so the AST is only parsed when needed. */
  shouldAnalyze(sourceText) {
    return sourceText.includes("SimpleComponent");
  },

  /** Returns one fragment per decorated class in the file. */
  onFile(context) {
    const { sourceFile, checker, typescript } = context;
    const fragments: ManifestFragment = {};

    sourceFile.forEachChild((node) => {
      if (!typescript.isClassDeclaration(node) || !node.name) return;
      if (!getDecorators(node)?.some((d) => d.expression.getText().includes("SimpleComponent")))
        return;

      const className = node.name.text;
      fragments[className] = {
        name: className,
        tagName: className.toLowerCase().replace(/component$/, ""),
        description: "A simple component",
        members: extractMembers(node, checker, typescript),
      };
    });

    return fragments;
  },
});

/**
 * Reads the public and private fields of a class.
 * Returns `undefined` when the class has no fields, so the manifest omits the key.
 */
function extractMembers(
  node: ts.ClassDeclaration,
  checker: Checker,
  typescript: TypeScriptApi,
): ClassFragment["members"] {
  const members: ClassFragment["members"] = [];

  for (const member of node.members) {
    if (!typescript.isPropertyDeclaration(member) || !member.name) continue;
    if (!typescript.isIdentifier(member.name)) continue;

    const propName = member.name.text;
    const type = member.type
      ? checker.typeToString(checker.getTypeAtLocation(member.type))
      : undefined;

    members.push({
      name: propName,
      kind: "field",
      type,
      privacy: member.modifiers?.some((m) => m.kind === typescript.SyntaxKind.PrivateKeyword)
        ? "private"
        : "public",
      static:
        member.modifiers?.some((m) => m.kind === typescript.SyntaxKind.StaticKeyword) ?? false,
    });
  }

  return members.length ? members : undefined;
}
```

## Using the Plugin

Pass the plugin in the `plugins` array. The vanilla detector always runs, so your
plugin only needs to report what the built-in detector cannot see.

```ts
import { generateCem } from "@wc-toolkit/cem-generator";
import { mySimplePlugin } from "./my-plugin.js";

const manifest = generateCem({
  plugins: [mySimplePlugin()],
});
```

## Annotator Plugin Example

An annotator runs after the manifest is complete. It reads the assembled
modules and returns patches that add fields to existing declarations. Use
`byDeclaration` keys in the form `modulePath#className` so each patch targets a
single declaration.

```ts
import type { AnnotatorPlugin, InternalManifest, ManifestPatch } from "@wc-toolkit/cem-generator";

/** Adds generation metadata to every declaration in the manifest. */
export const myAnnotatorPlugin = (): AnnotatorPlugin => ({
  name: "my-annotator",

  /** Returns one `byDeclaration` patch per component. */
  afterManifest(manifest): ManifestPatch {
    const patches: ManifestPatch = { byDeclaration: {} };

    for (const mod of manifest.modules) {
      for (const decl of mod.declarations) {
        // Add custom metadata to every component
        patches.byDeclaration[`${mod.path}#${decl.name}`] = {
          myCustomMetadata: {
            generatedAt: new Date().toISOString(),
            customField: "custom-value",
          },
        };
      }
    }

    return patches;
  },
});
```

## Literal Types and Type Guards

Narrow a node with an AST guard, then ask the checker for its type. Use the type guards on `context.typescript` (also exported from the package) to test the result. The example below resolves `pageSize = PAGE_SIZE` to `10`, and reads the entries of a `CustomEvent<T>` map:

```ts
import type { ClassFragment, FileContext, ts } from "@wc-toolkit/cem-generator";

function readDefault(initializer: ts.Expression, context: FileContext): string | undefined {
  const { typescript, checker } = context;
  if (typescript.isStringLiteral(initializer)) return initializer.text;
  if (!typescript.isIdentifier(initializer)) return undefined;

  const type = checker.getTypeAtLocation(initializer);
  if (typescript.isNumberLiteralType(type)) return String(type.value);
  if (typescript.isStringLiteralType(type)) return type.value;
  return undefined;
}

function readEventMap(typeNode: ts.TypeNode, context: FileContext): ClassFragment["events"] {
  const { typescript, checker } = context;
  const entries = checker.getPropertiesOfType(checker.getTypeAtLocation(typeNode));
  return entries.flatMap((entry) => {
    const entryType = checker.getTypeOfSymbol(entry);
    if (!typescript.isTypeReference(entryType)) return [];
    const [detail] = checker.getTypeArguments(entryType);
    return [{ name: entry.name, type: detail ? checker.typeToString(detail) : "unknown" }];
  });
}
```

## Testing Plugins

`@wc-toolkit/cem-generator/testing` builds the same `FileContext` and `ProgramContext` a plugin receives during generation, without a project of your own. It writes the source to a temporary project, creates the program, and returns the contexts. Each program starts a compiler server, so use `withFileContext`, which disposes the fixture even when the test throws:

```ts
import { withFileContext } from "@wc-toolkit/cem-generator/testing";

const fragments = await withFileContext(
  `export class PagerElement extends HTMLElement { pageSize = 10; }`,
  { files: { "lib/base.ts": "export class Base {}" } },
  ({ fileContext }) => myPlugin.onFile(fileContext),
);
```

Options:

- `fileName`: source file name inside the project (default `index.ts`).
- `files`: extra project files, keyed by relative path.
- `compilerOptions`: merged over the defaults written to the temporary `tsconfig.json`.
- `typeParsing`: forwarded to `FileContext.typeParsing` (default `"public"`).

When you need the fixture across several tests, call `createFileContext` and call `dispose()` in an `afterEach` hook.

## Tips

These rules keep plugins fast, predictable, and compatible with other plugins.

1. **Keep `shouldAnalyze` fast** — only text search, no AST parsing. The hook is
   optional and defaults to `true` when omitted.
2. **Use core utilities** — `getJSDocInfo` and `getJSDocTagsNamed` from `@wc-toolkit/cem-generator-utils` handle standard JSDoc.
3. **Return partial fragments** — core merges fragments from multiple detectors.
4. **Use `byDeclaration` patches** — unambiguous targeting via `modulePath#className`.
5. **Additive only** — annotator patches must not overwrite existing fields.
