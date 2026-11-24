import * as ts from "typescript/ast";
import * as is from "typescript/ast/is";
import {
  detectCustomElementRegistrations,
  type ClassFragment,
  type FileContext,
  type ManifestFragment,
  type Plugin,
} from "@wc-toolkit/cem-generator";
import { inheritsFrom } from "@wc-toolkit/cem-generator-utils";
import { analyzeClass, isStencilComponent, stencilComponentTag } from "./analyze.js";
import type { SsrMetadata } from "./types.js";

export const PLUGIN_NAME = "ssr-metadata";

const ELEMENT_BASES = new Set(["HTMLElement", "LitElement", "FASTElement"]);

/** `declare class` declarations describe types from elsewhere and are not components. */
function isAmbient(node: ts.ClassDeclaration): boolean {
  return (node.modifiers ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.DeclareKeyword);
}

function baseName(expression: ts.Node): string | undefined {
  if (is.isIdentifier(expression)) return expression.text;
  if (is.isPropertyAccessExpression(expression)) return expression.name.text;
  return undefined;
}

/** Tags from `ClassName.define({ name: "tag" })` (FAST), keyed by class name. */
function fastDefinitions(sourceFile: ts.SourceFile): Map<string, string> {
  const tags = new Map<string, string>();
  sourceFile.forEachChild(function visit(node) {
    if (is.isExpressionStatement(node) && is.isCallExpression(node.expression)) {
      const call = node.expression;
      const callee = call.expression;
      const [options] = call.arguments;
      if (
        is.isPropertyAccessExpression(callee) &&
        callee.name.text === "define" &&
        is.isIdentifier(callee.expression) &&
        options &&
        is.isObjectLiteralExpression(options)
      ) {
        for (const property of options.properties) {
          if (
            is.isPropertyAssignment(property) &&
            is.isIdentifier(property.name) &&
            property.name.text === "name" &&
            is.isStringLiteral(property.initializer)
          ) {
            tags.set(callee.expression.text, property.initializer.text);
          }
        }
      }
    }
  });
  return tags;
}

export function ssrMetadataPlugin(): Plugin {
  return {
    name: PLUGIN_NAME,

    shouldAnalyze(sourceText: string) {
      return /extends\s+|@Component|\.define\s*\(|customElements\s*\./.test(sourceText);
    },

    onFile(context: FileContext): ManifestFragment {
      const fragment: ManifestFragment = {};
      const registered = detectCustomElementRegistrations(context.sourceFile);
      const fastTags = fastDefinitions(context.sourceFile);

      context.sourceFile.forEachChild((node) => {
        if (!is.isClassDeclaration(node) || !node.name || isAmbient(node)) return;
        const className = node.name.text;
        const isElement =
          registered.has(className) ||
          fastTags.has(className) ||
          isStencilComponent(node, context.sourceFile) ||
          inheritsFrom(node, context.checker, ({ expression }) => {
            const name = baseName(expression);
            return name !== undefined && ELEMENT_BASES.has(name);
          });
        if (!isElement) return;

        const metadata: SsrMetadata = analyzeClass(node, context.checker, context.sourceFile);
        const stencilTag = stencilComponentTag(node, context.sourceFile);
        const fields: Partial<ClassFragment> & Record<string, unknown> = {
          name: className,
          "x-ssr": metadata,
        };
        if (stencilTag) fields.tagName = stencilTag;
        else if (fastTags.has(className)) fields.tagName = fastTags.get(className);
        fragment[className] = fields as ClassFragment;
      });

      return fragment;
    },

    afterManifest(manifest) {
      const definedTags = new Set<string>();
      for (const module of manifest.modules) {
        for (const declaration of module.declarations) {
          if (declaration.tagName) definedTags.add(declaration.tagName);
        }
      }

      // x-ssr is already on each declaration from onFile; replace it once tags are known.
      const replaceByDeclaration: Record<string, Partial<ClassFragment>> = {};
      for (const module of manifest.modules) {
        for (const declaration of module.declarations) {
          const metadata = (declaration as Record<string, unknown>)["x-ssr"] as SsrMetadata | undefined;
          if (!metadata) continue;
          replaceByDeclaration[`${module.path}#${declaration.name}`] = {
            "x-ssr": {
              ...metadata,
              dependencies: metadata.dependencies.filter(
                (tag) => tag !== declaration.tagName && definedTags.has(tag),
              ),
              // A declared slot means the component may depend on its children, and it covers
              // library helpers that the source scan cannot see.
              needsLightDomChildren: metadata.needsLightDomChildren || (declaration.slots?.length ?? 0) > 0,
            },
          } as Partial<ClassFragment>;
        }
      }
      return { replaceByDeclaration };
    },
  };
}

export default ssrMetadataPlugin;
