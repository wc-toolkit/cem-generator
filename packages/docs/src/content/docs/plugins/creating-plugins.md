---
title: Creating Plugins
description: Guide to authoring custom detector and annotator plugins for cem-generator.
---

# Creating Custom Plugins

This guide walks through building a detector plugin from scratch. The same principles apply to annotator plugins.

## Pipeline lifecycle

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

Plugins use one interface. Implement only the lifecycle hooks that apply to
your plugin:

```ts
interface Plugin {
  name: string;
  shouldAnalyze?(sourceText: string, filePath: string): boolean;
  onFile?(context: FileContext): ManifestFragment;
  afterAllFiles?(manifest: Readonly<InternalManifest>, context: ProgramContext): ManifestPatch;
  afterManifest?(manifest: Readonly<InternalManifest>, context: ProgramContext): ManifestPatch;
  afterGenerate?(manifest: Package, context: ProgramContext): void;
}
```

Every hook after `onFile` receives a `ProgramContext` as its second argument. It is shared by the whole run:

```ts
interface ProgramContext {
  typescript: TypeScriptApi; // the same API as FileContext.typescript
  program: Program;          // the run's TypeScript program, from typescript/sync
  checker: Checker;          // the same checker as FileContext.checker
}
```

Use it for cross-file questions, such as resolving a symbol declared in another module. `onFile` gets the same API as `context.typescript` and the same checker, through `FileContext`.

`onFile` and `afterAllFiles` are detector hooks. `afterManifest` is the
final-manifest enrichment hook and runs after detection and inheritance. A
plugin that only enriches the assembled manifest can omit `onFile` entirely:

```ts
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

```ts
import type {
  DetectorPlugin,
  FileContext,
  ClassFragment,
  ManifestFragment,
} from "@wc-toolkit/cem-generator";

export const myFrameworkPlugin = (): DetectorPlugin => ({
  name: "my-framework",

  // Fast opt-in: check if file might contain your framework's components
  shouldAnalyze(sourceText: string, filePath: string): boolean {
    return sourceText.includes("@MyDecorator") || sourceText.includes("MyBaseClass");
  },

  // Core analysis: extract fragments from a claimed file
  onFile(context: FileContext): ManifestFragment {
    const { sourceFile, checker, sourceText, filePath } = context;
    const fragments: ManifestFragment = {};

    // Visit all class declarations in the file
    sourceFile.forEachChild((node) => {
      if (!is.isClassDeclaration(node) || !node.name) return;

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

Analyze classes with the TypeScript 7.1 client API. AST node types and enums come from `typescript/ast`, type guards from `typescript/ast/is`, and checker types from `typescript/sync`. Use the `checker` from `FileContext` rather than creating your own program. Inside a plugin, `context.typescript` gives you the same API the generator uses, so you can skip importing `typescript/ast` yourself. A separate import works only when it resolves to the same TypeScript copy as cem-generator, so prefer `context.typescript`:

```ts
import * as ts from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker } from "typescript/sync";
import { getDecorators } from "@wc-toolkit/cem-generator-utils";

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

Reuse core utilities for standard JSDoc parsing:

```ts
import { getJSDocTagsNamed, getJSDocInfo } from "@wc-toolkit/cem-generator-utils";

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

```ts
// my-plugin.ts
import * as ts from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker } from "typescript/sync";
import { getDecorators } from "@wc-toolkit/cem-generator-utils";
import type {
  DetectorPlugin,
  FileContext,
  ClassFragment,
  ManifestFragment,
} from "@wc-toolkit/cem-generator";

export const mySimplePlugin = (): DetectorPlugin => ({
  name: "my-simple-plugin",

  shouldAnalyze(sourceText) {
    return sourceText.includes("SimpleComponent");
  },

  onFile(context) {
    const { sourceFile, checker, filePath } = context;
    const fragments: ManifestFragment = {};

    sourceFile.forEachChild((node) => {
      if (!is.isClassDeclaration(node) || !node.name) return;
      if (!getDecorators(node)?.some((d) => d.expression.getText().includes("SimpleComponent")))
        return;

      const className = node.name.text;
      fragments[className] = {
        name: className,
        tagName: className.toLowerCase().replace(/component$/, ""),
        description: "A simple component",
        members: extractMembers(node, checker),
      };
    });

    return fragments;
  },
});

function extractMembers(node: ts.ClassDeclaration, checker: Checker): ClassFragment["members"] {
  const members: ClassFragment["members"] = [];

  for (const member of node.members) {
    if (!is.isPropertyDeclaration(member) || !member.name) continue;
    if (!is.isIdentifier(member.name)) continue;

    const propName = member.name.text;
    const type = member.type
      ? checker.typeToString(checker.getTypeAtLocation(member.type))
      : undefined;

    members.push({
      name: propName,
      kind: "field",
      type,
      privacy: member.modifiers?.some((m) => m.kind === ts.SyntaxKind.PrivateKeyword)
        ? "private"
        : "public",
      static: member.modifiers?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword) ?? false,
    });
  }

  return members.length ? members : undefined;
}
```

## Using the Plugin

```ts
import { generateCem } from "@wc-toolkit/cem-generator";
import { mySimplePlugin } from "./my-plugin.js";

const manifest = generateCem({
  plugins: [mySimplePlugin()],
});
```

## Annotator Plugin Example

```ts
import type { AnnotatorPlugin, InternalManifest, ManifestPatch } from "@wc-toolkit/cem-generator";

export const myAnnotatorPlugin = (): AnnotatorPlugin => ({
  name: "my-annotator",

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

## Tips

1. **Keep `shouldAnalyze` fast** — only text search, no AST parsing. The hook is
   optional and defaults to `true` when omitted.
2. **Use core utilities** — `getJSDocInfo`, `getJSDocTagsNamed`, `getJSDocDescription` for standard JSDoc
3. **Return partial fragments** — core merges fragments from multiple detectors
4. **Use `byDeclaration` patches** — unambiguous targeting via `modulePath#className`
5. **Additive only** — annotator patches must not overwrite existing fields
