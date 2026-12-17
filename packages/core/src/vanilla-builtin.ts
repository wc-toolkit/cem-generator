import * as ts from "tsrs/ast";
import { SymbolFlags } from "tsrs/sync";
import {
  getModifiers,
  getJSDocInfo,
  inheritsFrom,
  resolveMeaningfulParsedTypeFromText,
  parseCemClassTags,
} from "@wc-toolkit/cem-generator-utils";
import * as is from "tsrs/ast/is";
import type { Checker } from "tsrs/sync";
import type { DetectorPlugin, FileContext, ManifestFragment, ClassFragment } from "./types.js";
import { detectClassMembers } from "./api-members.js";
import { detectClassEvents, mergeClassEvents } from "./api-events.js";
import { detectCustomElementRegistrations } from "./registrations.js";
import { parseCssMetadata } from "./css-metadata.js";

export function vanillaBuiltin(): DetectorPlugin {
  return {
    name: "vanilla",

    shouldAnalyze(sourceText) {
      return sourceText.includes("HTMLElement") || sourceText.includes("customElements.define");
    },

    onFile(context: FileContext): ManifestFragment {
      const fragment: ManifestFragment = {};
      const registeredClasses = new Set<string>();
      const tagNamesByClass = detectCustomElementRegistrations(
        context.sourceFile,
        context.checker,
        registeredClasses,
      );

      context.sourceFile.forEachChild(function visit(node) {
        if (is.isClassDeclaration(node) && node.name) {
          const className = node.name.text;
          const shouldInclude =
            tagNamesByClass.has(className) || inheritsHTMLElement(node, context.checker);
          if (!shouldInclude) {
            node.forEachChild(visit);
            return;
          }
          const jsdoc = getJSDocInfo(node);
          const classDoc = parseCemClassTags(node);

          const classFragment: ClassFragment = {
            name: className,
            exportName: getExportName(node),
            module: context.filePath,
            description: jsdoc.description || undefined,
            summary: classDoc.summary,
            deprecated: classDoc.deprecated,
            customElement: registeredClasses.has(className) ? true : undefined,
            tagName: classDoc.tagName ?? tagNamesByClass.get(className),
            superclass: getSuperclassRef(node),
            attributes: mergeByName(
              getObservedAttributes(node).map((name) => ({ name })),
              classDoc.attributes,
            ),
            members: detectClassMembers(node, context),
            slots: mergeSlots(discoverSlotsFromNode(context.sourceFile, node), classDoc.slots),
            cssProperties: mergeCssProperties(
              discoverCssPropertiesFromNode(context.sourceFile, node),
              classDoc.cssProperties,
            ),
            cssParts: mergeCssParts(
              discoverCssPartsFromNode(context.sourceFile, node),
              classDoc.cssParts,
            ),
            cssStates: mergeCssStates(discoverCssStatesFromClass(node), classDoc.cssStates),
            omitInherited: classDoc.omitInherited,
            customJsDocTags: classDoc.customJsDocTags,
            events: mergeClassEvents(
              detectClassEvents(node, context),
              classDoc.events?.map((event) => ({
                ...event,
                parsedType:
                  context.typeParsing === "none"
                    ? undefined
                    : resolveMeaningfulParsedTypeFromText(
                        event.type,
                        context.sourceFile,
                        context.checker,
                      ),
              })),
            ),
          };

          for (const attr of classFragment.attributes ?? []) {
            attr.parsedType =
              context.typeParsing === "none"
                ? undefined
                : resolveMeaningfulParsedTypeFromText(
                    attr.type,
                    context.sourceFile,
                    context.checker,
                  );
          }

          applyMemberToAttributeLinks(classFragment, classDoc, context);

          fragment[className] = classFragment;
        }
        node.forEachChild(visit);
      });

      return fragment;
    },
  };
}

function getExportName(node: ts.ClassDeclaration): string | undefined {
  const modifiers = getModifiers(node);
  if (!modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return undefined;
  if (modifiers.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) return "default";
  return node.name?.text;
}

/**
 * Whether a base class of `node`, at any depth, is the global `HTMLElement` of the DOM lib, by the
 * type checker: a subclass of a custom base class, as `class Card extends CardBase`, is an element
 * too, and a class of the user's own named `HTMLElement` is not.
 */
function inheritsHTMLElement(node: ts.ClassDeclaration, checker: Checker): boolean {
  if (!node.heritageClauses || !node.name) return false;

  // Without the DOM lib, `HTMLElement` resolves to nothing: the name in the extends clause is all
  // there is to go by, when it names no class of the user's own.
  const htmlElement = checker.resolveName("HTMLElement", SymbolFlags.Type, undefined, false);
  return inheritsFrom(node, checker, ({ expression, symbol }) =>
    htmlElement
      ? symbol === htmlElement
      : expression.getText().endsWith("HTMLElement") && !checker.getSymbolAtLocation(expression),
  );
}

function getSuperclassRef(node: ts.ClassDeclaration): ClassFragment["superclass"] {
  const clause = node.heritageClauses?.find((c) => c.token === ts.SyntaxKind.ExtendsKeyword);
  const heritageType = clause?.types[0] as ts.ExpressionWithTypeArguments | undefined;
  const expr = heritageType?.expression.getText();
  if (!expr || expr === "HTMLElement") return undefined;

  const className = extractSuperclassName(heritageType?.expression);
  if (!className) return { name: expr };

  const module = extractImportModuleForIdentifier(node.getSourceFile(), className);
  return { name: className, module };
}

function extractSuperclassName(expression: ts.Expression | undefined): string | undefined {
  if (!expression) return undefined;
  if (is.isIdentifier(expression)) return expression.text;
  if (is.isPropertyAccessExpression(expression)) return expression.name.text;
  return expression.getText();
}

function extractImportModuleForIdentifier(
  sourceFile: ts.SourceFile,
  identifier: string,
): string | undefined {
  for (const stmt of sourceFile.statements) {
    if (!is.isImportDeclaration(stmt)) continue;
    const module = is.isStringLiteral(stmt.moduleSpecifier) ? stmt.moduleSpecifier.text : undefined;
    if (!module) continue;

    const clause = stmt.importClause;
    if (!clause) continue;

    if (clause.name?.text === identifier) return module;

    const named = clause.namedBindings;
    if (
      named &&
      is.isNamedImports(named) &&
      named.elements.some((el) => el.name.text === identifier)
    ) {
      return module;
    }
  }
  return undefined;
}

function getObservedAttributes(node: ts.ClassDeclaration): string[] {
  for (const member of node.members) {
    const modifiers = getModifiers(member);
    const isObservedAttrs =
      (is.isGetAccessorDeclaration(member) || is.isPropertyDeclaration(member)) &&
      member.name.getText() === "observedAttributes" &&
      modifiers?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword);

    if (!isObservedAttrs) continue;

    let arrayLiteral: ts.ArrayLiteralExpression | undefined;
    if (is.isGetAccessorDeclaration(member) && member.body) {
      const returnStmt = member.body.statements.find(is.isReturnStatement);
      if (returnStmt?.expression && is.isArrayLiteralExpression(returnStmt.expression)) {
        arrayLiteral = returnStmt.expression;
      }
    } else if (is.isPropertyDeclaration(member) && member.initializer) {
      if (is.isArrayLiteralExpression(member.initializer)) {
        arrayLiteral = member.initializer;
      }
    }

    if (arrayLiteral) {
      return arrayLiteral.elements.filter(is.isStringLiteralLikeNode).map((el) => el.text);
    }
  }
  return [];
}

function applyMemberToAttributeLinks(
  classFragment: ClassFragment,
  classDoc: { properties?: Array<{ name: string; description?: string; type?: string }> },
  context: FileContext,
) {
  if (!classFragment.members?.length) return;

  const byName = new Map(classFragment.members.map((m) => [m.name, m]));

  for (const prop of classDoc.properties ?? []) {
    const existing = byName.get(prop.name);
    if (existing) {
      existing.description = existing.description ?? prop.description;
      existing.type = existing.type ?? prop.type;
      continue;
    }

    classFragment.members.push({
      name: prop.name,
      kind: "field",
      description: prop.description,
      type: prop.type,
    });
  }

  for (const member of classFragment.members) {
    const memberAny = member as Record<string, unknown>;
    const attribute = typeof memberAny.attribute === "string" ? memberAny.attribute : undefined;
    if (!attribute) continue;

    const attrName = attribute === "" ? normalizeAttributeName(member.name) : attribute;
    const attrs = (classFragment.attributes ??= []);
    let attr = attrs.find((a) => a.name === attrName);
    if (!attr) {
      attr = { name: attrName };
      attrs.push(attr);
    }
    attr.type = attr.type ?? (typeof memberAny.type === "string" ? memberAny.type : undefined);
    (attr as Record<string, unknown>).parsedType =
      (attr as Record<string, unknown>).parsedType ??
      (typeof memberAny.parsedType === "string" ? memberAny.parsedType : undefined);
    attr.description = attr.description ?? member.description;
    (attr as Record<string, unknown>).default =
      (attr as Record<string, unknown>).default ??
      (typeof memberAny.default === "string" ? memberAny.default : undefined);
    (attr as Record<string, unknown>).fieldName =
      (attr as Record<string, unknown>).fieldName ?? member.name;
  }

  for (const attr of classFragment.attributes ?? []) {
    const rec = attr as Record<string, unknown>;
    rec.parsedType =
      (typeof rec.parsedType === "string" ? rec.parsedType : undefined) ??
      resolveMeaningfulParsedTypeFromText(
        typeof rec.type === "string" ? rec.type : undefined,
        context.sourceFile,
        context.checker,
      );
  }
}

function normalizeAttributeName(name: string): string {
  return name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
}

function discoverSlotsFromNode(
  root: ts.Node,
  ownerClass?: ts.ClassDeclaration,
): ClassFragment["slots"] {
  const slots: Array<{ name: string; description?: string }> = [];
  const seenNames = new Set<string>();

  function visit(n: ts.Node) {
    if (is.isClassDeclaration(n) && ownerClass && n !== ownerClass) {
      return;
    }

    if (is.isTemplateExpression(n) || is.isNoSubstitutionTemplateLiteral(n)) {
      const text = n.getText();
      const tokens = [
        ...text.matchAll(/<slot\b[^>]*>|<!--[\s\S]*?-->|<\/?[a-zA-Z][a-zA-Z0-9-]*[^>]*>/g),
      ]
        .map((m) => ({
          index: m.index,
          value: m[0],
          isSlot: m[0].startsWith("<slot"),
          isComment: m[0].startsWith("<!--"),
        }))
        .sort((a, b) => a.index - b.index);

      let pendingDescription: string | undefined;
      for (const token of tokens) {
        if (token.isSlot) {
          const fullTag = token.value;
          const attrs = fullTag.replace(/^<slot\b/, "").replace(/>$/, "");

          const nameMatch = attrs.match(/\bname="([^"]*)"/i) ?? attrs.match(/\bname='([^']*)'/i);
          const slotName = nameMatch?.[1] ?? "";

          if (!slotName.includes("${") && !seenNames.has(slotName)) {
            seenNames.add(slotName);
            slots.push({ name: slotName, description: pendingDescription });
          }
          pendingDescription = undefined;
        } else if (token.isComment) {
          pendingDescription =
            token.value.replace(/^<!--/, "").replace(/-->$/, "").trim() || undefined;
        } else {
          pendingDescription = undefined;
        }
      }
    }

    n.forEachChild(visit);
  }

  root.forEachChild(visit);
  return slots.length ? slots : undefined;
}

function mergeSlots(
  discovered: ClassFragment["slots"],
  jsdoc: ClassFragment["slots"],
): ClassFragment["slots"] {
  if (!discovered && !jsdoc) return undefined;
  if (!jsdoc) return discovered;
  if (!discovered) return jsdoc;

  const byName = new Map(discovered.map((s) => [s.name, { ...s }]));
  for (const slot of jsdoc) {
    byName.set(slot.name, slot);
  }
  return [...byName.values()];
}

function mergeByName<T extends { name: string }>(
  first: T[] | undefined,
  second: T[] | undefined,
): T[] | undefined {
  const merged = new Map<string, T>();
  for (const item of first ?? []) merged.set(item.name, item);
  for (const item of second ?? []) merged.set(item.name, item);
  return merged.size ? [...merged.values()] : undefined;
}

function discoverCssPropertiesFromNode(
  root: ts.Node,
  ownerClass?: ts.ClassDeclaration,
): ClassFragment["cssProperties"] {
  const byName = new Map<string, NonNullable<ClassFragment["cssProperties"]>[number]>();

  function visit(n: ts.Node) {
    if (is.isClassDeclaration(n) && ownerClass && n !== ownerClass) {
      return;
    }

    if (is.isTemplateExpression(n) || is.isNoSubstitutionTemplateLiteral(n)) {
      for (const property of parseCssMetadata(n.getText()) ?? []) {
        byName.set(property.name, { ...byName.get(property.name), ...property });
      }
    }

    n.forEachChild(visit);
  }

  root.forEachChild(visit);
  return byName.size ? [...byName.values()] : undefined;
}

function mergeCssProperties(
  discovered: ClassFragment["cssProperties"],
  jsdoc: ClassFragment["cssProperties"],
): ClassFragment["cssProperties"] {
  if (!discovered && !jsdoc) return undefined;
  if (!jsdoc) return discovered;
  if (!discovered) return jsdoc;

  const byName = new Map(discovered.map((p) => [p.name, { ...p }]));
  for (const prop of jsdoc) {
    byName.set(prop.name, { ...byName.get(prop.name), ...prop });
  }
  return [...byName.values()];
}

function discoverCssPartsFromNode(
  root: ts.Node,
  ownerClass?: ts.ClassDeclaration,
): ClassFragment["cssParts"] {
  const byName = new Map<string, NonNullable<ClassFragment["cssParts"]>[number]>();

  function visit(n: ts.Node) {
    if (is.isClassDeclaration(n) && ownerClass && n !== ownerClass) {
      return;
    }

    if (is.isTemplateExpression(n) || is.isNoSubstitutionTemplateLiteral(n)) {
      const text = n.getText();

      const attrMatches = [...text.matchAll(/\bpart\s*=\s*(["'])([^"']+)\1/g)];
      for (const [, , rawValue] of attrMatches) {
        for (const token of rawValue
          .split(/\s+/)
          .map((v) => v.trim())
          .filter(Boolean)) {
          if (!token.includes("${") && !byName.has(token)) byName.set(token, { name: token });
        }
      }

      const commentedParts = [
        ...text.matchAll(/<!--([^<]*?)-->\s*<[^>]*\bpart\s*=\s*(["'])([^"']+)\2[^>]*>/g),
      ];
      for (const [, rawComment, , rawValue] of commentedParts) {
        const description = parseTemplateComment(rawComment);
        if (!description) continue;
        for (const token of rawValue
          .split(/\s+/)
          .map((v) => v.trim())
          .filter(Boolean)) {
          if (token.includes("${")) continue;
          const existing = byName.get(token);
          if (!existing) continue;
          if (!existing.description) existing.description = description;
        }
      }
    }

    n.forEachChild(visit);
  }

  root.forEachChild(visit);
  return byName.size ? [...byName.values()] : undefined;
}

function parseTemplateComment(rawComment: string | undefined): string | undefined {
  if (!rawComment) return undefined;
  const text = rawComment
    .split("\n")
    .map((line) => line.replace(/^\s*\*\s?/, ""))
    .join("\n")
    .trim();
  return text || undefined;
}

function mergeCssParts(
  discovered: ClassFragment["cssParts"],
  jsdoc: ClassFragment["cssParts"],
): ClassFragment["cssParts"] {
  if (!discovered && !jsdoc) return undefined;
  if (!jsdoc) return discovered;
  if (!discovered) return jsdoc;

  const byName = new Map(discovered.map((p) => [p.name, { ...p }]));
  for (const part of jsdoc) {
    byName.set(part.name, { ...byName.get(part.name), ...part });
  }
  return [...byName.values()];
}

function discoverCssStatesFromClass(node: ts.ClassDeclaration): ClassFragment["cssStates"] {
  const byName = new Map<string, NonNullable<ClassFragment["cssStates"]>[number]>();

  function visit(n: ts.Node) {
    if (
      is.isCallExpression(n) &&
      is.isPropertyAccessExpression(n.expression) &&
      n.expression.name.text === "add" &&
      is.isPropertyAccessExpression(n.expression.expression) &&
      n.expression.expression.name.text === "states"
    ) {
      const arg = n.arguments[0];
      if (arg && is.isStringLiteralLikeNode(arg) && !byName.has(arg.text)) {
        byName.set(arg.text, { name: arg.text });
      }
    }

    n.forEachChild(visit);
  }

  node.forEachChild(visit);
  return byName.size ? [...byName.values()] : undefined;
}

function mergeCssStates(
  discovered: ClassFragment["cssStates"],
  jsdoc: ClassFragment["cssStates"],
): ClassFragment["cssStates"] {
  if (!discovered && !jsdoc) return undefined;
  if (!jsdoc) return discovered;
  if (!discovered) return jsdoc;

  const byName = new Map(discovered.map((s) => [s.name, { ...s }]));
  for (const state of jsdoc) {
    byName.set(state.name, { ...byName.get(state.name), ...state });
  }
  return [...byName.values()];
}
