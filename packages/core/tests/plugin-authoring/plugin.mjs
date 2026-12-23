// @ts-check
/** @import { ClassFragment, DetectorPlugin, FileContext, TypeScriptApi, ts } from "@wc-toolkit/cem-generator" */
import {
  isNumberLiteralType,
  isStringLiteralType,
  isTypeReference,
} from "@wc-toolkit/cem-generator";

/**
 * Reference plugin for plugin authors. It reads the TypeScript AST, the type checker, and the
 * type guards only through the generator package, never through the compiler package directly.
 *
 * - `static readonly tagName = "..."` is narrowed with `context.typescript.isStringLiteral`.
 * - A field initialized with an identifier, such as `pageSize = PAGE_SIZE`, resolves to the
 *   identifier's literal type through `checker.getTypeAtLocation` and the literal guards.
 * - `static readonly events = {} as SomeEventMap` lists each `CustomEvent<T>` entry of the map
 *   through `checker.getPropertiesOfType`, reading `T` from the entry's type arguments.
 *
 * @type {DetectorPlugin}
 */
export const pluginAuthoringFixture = {
  name: "plugin-authoring-fixture",

  /** @param {FileContext} context */
  onFile(context) {
    /** @type {Record<string, ClassFragment>} */
    const fragments = {};
    context.sourceFile.forEachChild((node) => {
      if (!context.typescript.isClassDeclaration(node) || !node.name) return;
      fragments[node.name.text] = readClass(node, context);
    });
    return fragments;
  },
};

/**
 * @param {ts.ClassDeclaration} node
 * @param {FileContext} context
 * @returns {ClassFragment}
 */
function readClass(node, context) {
  const api = context.typescript;
  /** @type {NonNullable<ClassFragment["members"]>} */
  const members = [];
  /** @type {ClassFragment} */
  const fragment = { name: /** @type {ts.Identifier} */ (node.name).text, members };

  for (const member of node.members) {
    if (!api.isPropertyDeclaration(member) || !member.initializer) continue;
    if (!api.isIdentifier(member.name)) continue;
    const name = member.name.text;
    const isStatic = member.modifiers?.some(
      (modifier) => modifier.kind === api.SyntaxKind.StaticKeyword,
    );

    if (isStatic && name === "tagName") {
      fragment.tagName = readStringInitializer(member.initializer, api);
    } else if (isStatic && name === "events" && api.isAsExpression(member.initializer)) {
      fragment.events = readEventMap(member.initializer.type, context);
    } else {
      members.push({ name, default: readDefault(member.initializer, context) });
    }
  }

  return fragment;
}

/**
 * @param {ts.Expression} initializer
 * @param {TypeScriptApi} api
 * @returns {string | undefined}
 */
function readStringInitializer(initializer, api) {
  return api.isStringLiteral(initializer) ? initializer.text : undefined;
}

/**
 * @param {ts.Expression} initializer
 * @param {FileContext} context
 * @returns {string | undefined}
 */
function readDefault(initializer, context) {
  const literal = readStringInitializer(initializer, context.typescript);
  if (literal !== undefined) return literal;
  if (!context.typescript.isIdentifier(initializer)) return undefined;

  const type = context.checker.getTypeAtLocation(initializer);
  if (isNumberLiteralType(type)) return String(type.value);
  if (isStringLiteralType(type)) return type.value;
  return undefined;
}

/**
 * @param {ts.TypeNode} typeNode
 * @param {FileContext} context
 * @returns {NonNullable<ClassFragment["events"]>}
 */
function readEventMap(typeNode, context) {
  const { checker } = context;
  /** @type {NonNullable<ClassFragment["events"]>} */
  const events = [];
  for (const entry of checker.getPropertiesOfType(checker.getTypeAtLocation(typeNode))) {
    const entryType = checker.getTypeOfSymbol(entry);
    if (!isTypeReference(entryType)) continue;
    const [detail] = checker.getTypeArguments(entryType);
    events.push({
      name: entry.name,
      type: detail ? checker.typeToString(detail) : "unknown",
    });
  }
  return events;
}
