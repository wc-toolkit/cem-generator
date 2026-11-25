import * as ts from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker } from "typescript/sync";
import { getDecorators, inheritsFrom } from "@wc-toolkit/cem-generator-utils";
import type { DomComplexity, Framework, SsrMetadata } from "./types.js";

type Ancestors = readonly ts.Node[];
type Visitor = (node: ts.Node, ancestors: Ancestors) => void;

const LIFECYCLE_METHODS = new Set(["connectedCallback", "willUpdate", "render"]);

const CLIENT_ONLY_APIS = new Set([
  "getContext",
  "IntersectionObserver",
  "ResizeObserver",
  "localStorage",
  "sessionStorage",
  "requestAnimationFrame",
]);

const FULL_DOM_APIS = new Set([
  "createElement",
  "querySelector",
  "querySelectorAll",
  "appendChild",
  "insertBefore",
  "closest",
]);

const LIGHT_DOM_ON_THIS = new Set(["children", "childNodes", "querySelector"]);
const LIGHT_DOM_ANYWHERE = new Set(["assignedElements", "assignedNodes"]);
const ANCESTOR_ON_THIS = new Set(["closest", "parentElement", "parentNode"]);

const CUSTOM_ELEMENT_TAG = /<([a-z][a-z0-9]*-[a-z0-9-]*)/g;
const CUSTOM_ELEMENT_NAME = /^[a-z][a-z0-9]*-[a-z0-9-]*$/;
const WINDOW_DEFINED = /typeof\s+window\s*(!==|!=)\s*["']undefined["']/;
const WINDOW_UNDEFINED = /typeof\s+window\s*(===|==)\s*["']undefined["']/;

/** Methods whose bodies are inspected, following the wc-ssr rules. */
function scannedMembers(cls: ts.ClassDeclaration): ts.Node[] {
  return cls.members.filter((member) => {
    if (is.isConstructorDeclaration(member)) return true;
    return is.isMethodDeclaration(member) && LIFECYCLE_METHODS.has(propertyName(member.name) ?? "");
  });
}

function propertyName(name: ts.PropertyName | undefined): string | undefined {
  if (!name) return undefined;
  if (is.isIdentifier(name) || is.isStringLiteral(name) || is.isNoSubstitutionTemplateLiteral(name)) {
    return name.text;
  }
  return undefined;
}

/** The rightmost name of an identifier or property access (`a.b.c` -> `c`). */
function nameOf(expression: ts.Node): string | undefined {
  if (is.isIdentifier(expression)) return expression.text;
  if (is.isPropertyAccessExpression(expression)) return expression.name.text;
  return undefined;
}

function walk(root: ts.Node, visit: Visitor, ancestors: Ancestors = []): void {
  visit(root, ancestors);
  const next = [...ancestors, root];
  root.forEachChild((child) => {
    walk(child, visit, next);
  });
}

function isThis(node: ts.Node): boolean {
  return node.kind === ts.SyntaxKind.ThisKeyword;
}

export function detectFramework(cls: ts.ClassDeclaration, checker: Checker, sourceFile: ts.SourceFile): Framework {
  if (inheritsFrom(cls, checker, ({ expression }) => nameOf(expression) === "LitElement")) return "lit";
  if (inheritsFrom(cls, checker, ({ expression }) => nameOf(expression) === "FASTElement")) return "fast";
  if (stencilComponentDecorator(cls, sourceFile)) return "stencil";
  return "vanilla";
}

function stencilComponentNames(sourceFile: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  for (const statement of sourceFile.statements) {
    if (!is.isImportDeclaration(statement)) continue;
    if (!is.isStringLiteral(statement.moduleSpecifier) || statement.moduleSpecifier.text !== "@stencil/core") continue;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !is.isNamedImports(bindings)) continue;
    for (const element of bindings.elements) {
      if ((element.propertyName ?? element.name).text === "Component") names.add(element.name.text);
    }
  }
  return names;
}

function stencilComponentDecorator(cls: ts.ClassDeclaration, sourceFile: ts.SourceFile): ts.CallExpression | undefined {
  const names = stencilComponentNames(sourceFile);
  for (const decorator of getDecorators(cls) ?? []) {
    const expression = decorator.expression;
    if (is.isCallExpression(expression) && is.isIdentifier(expression.expression) && names.has(expression.expression.text)) {
      return expression;
    }
  }
  return undefined;
}

export function isStencilComponent(cls: ts.ClassDeclaration, sourceFile: ts.SourceFile): boolean {
  return stencilComponentDecorator(cls, sourceFile) !== undefined;
}

/** The tag from a Stencil `@Component({ tag: "..." })` decorator, if present. */
export function stencilComponentTag(cls: ts.ClassDeclaration, sourceFile: ts.SourceFile): string | undefined {
  const options = stencilComponentDecorator(cls, sourceFile)?.arguments[0];
  if (!options || !is.isObjectLiteralExpression(options)) return undefined;
  for (const property of options.properties) {
    if (is.isPropertyAssignment(property) && propertyName(property.name) === "tag") {
      return stringValues(property.initializer)?.join("");
    }
  }
  return undefined;
}

function endsWithReturn(statement: ts.Statement): boolean {
  if (is.isReturnStatement(statement)) return true;
  if (is.isBlock(statement)) {
    const last = statement.statements[statement.statements.length - 1];
    return last !== undefined && is.isReturnStatement(last);
  }
  return false;
}

/**
 * A browser API use is guarded by an enclosing `if`, ternary, or `&&` testing
 * `typeof window !== 'undefined'`, or by an earlier early return on
 * `typeof window === 'undefined'` in the same block.
 */
function isGuarded(node: ts.Node, ancestors: Ancestors, boundary: ts.Node, api: string): boolean {
  const chain = [...ancestors, node];
  const boundaryIndex = chain.indexOf(boundary);
  for (let i = chain.length - 2; i >= Math.max(boundaryIndex, 0); i--) {
    const parent = chain[i];
    const child = chain[i + 1];
    if (is.isIfStatement(parent) && child === parent.thenStatement && isFeatureGuard(text(parent.expression), api)) {
      return true;
    }
    if (is.isConditionalExpression(parent) && child === parent.whenTrue && isFeatureGuard(text(parent.condition), api)) {
      return true;
    }
    if (
      is.isBinaryExpression(parent) &&
      parent.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken &&
      child === parent.right &&
      isFeatureGuard(text(parent.left), api)
    ) {
      return true;
    }
    if ((is.isBlock(parent) || is.isSourceFile(parent)) && earlyReturnBefore(parent, child)) {
      return true;
    }
  }
  return false;
}

/**
 * A positive guard: `typeof window !== 'undefined'`, a feature test for the API itself
 * (`typeof ResizeObserver !== 'undefined'`), or the Lit `!isServer` check.
 */
function isFeatureGuard(expression: string, api: string): boolean {
  const apiTest = new RegExp(`typeof\\s+${api}\\s*(!==|!=)\\s*["']undefined["']`);
  return WINDOW_DEFINED.test(expression) || apiTest.test(expression) || expression.trim() === "!isServer";
}

/** `typeof window === 'undefined'`, or Lit's `isServer` flag, which is true only in a server build. */
function isServerGuard(expression: string): boolean {
  return WINDOW_UNDEFINED.test(expression) || expression.trim() === "isServer";
}

function earlyReturnBefore(container: ts.Block | ts.SourceFile, child: ts.Node): boolean {
  const index = container.statements.indexOf(child as ts.Statement);
  for (let i = 0; i < index; i++) {
    const statement = container.statements[i];
    if (
      is.isIfStatement(statement) &&
      isServerGuard(text(statement.expression)) &&
      endsWithReturn(statement.thenStatement)
    ) {
      return true;
    }
  }
  return false;
}

function text(node: ts.Node): string {
  return node.getText();
}

export function classifyComplexity(
  cls: ts.ClassDeclaration,
  framework: Framework,
  needsAncestors: boolean,
): DomComplexity {
  let clientOnly = false;
  let fullDom = false;

  for (const member of scannedMembers(cls)) {
    walk(member, (node, ancestors) => {
      // The operand of `typeof` is a feature test, not a use of the API.
      if (ancestors.length > 0 && is.isTypeOfExpression(ancestors[ancestors.length - 1])) return;
      if (is.isIdentifier(node) && CLIENT_ONLY_APIS.has(node.text) && !isGuarded(node, ancestors, member, node.text)) {
        clientOnly = true;
      }
      if (is.isPropertyAccessExpression(node) && FULL_DOM_APIS.has(node.name.text)) {
        fullDom = true;
      }
    });
  }

  if (clientOnly) return "client-only";
  // The minimal shim has no DOM tree, and the lit, fast, and stencil runtimes need one
  // to render at all (verified: Lit throws "document is not defined" on the minimal tier).
  // Ancestor chains are built in the DOM, so components that read them need the full tier.
  if (fullDom || needsAncestors || framework !== "vanilla") return "full";
  return "minimal";
}

function templateText(template: ts.TemplateLiteral): string[] {
  if (is.isNoSubstitutionTemplateLiteral(template)) return [template.text];
  return [template.head.text, ...template.templateSpans.map((span) => span.literal.text)];
}

function stringValues(expression: ts.Node): string[] | undefined {
  if (is.isStringLiteral(expression)) return [expression.text];
  if (is.isNoSubstitutionTemplateLiteral(expression)) return [expression.text];
  if (is.isTemplateExpression(expression)) return templateText(expression);
  return undefined;
}

export function collectDependencies(cls: ts.ClassDeclaration): string[] {
  const tags = new Set<string>();
  const addMarkup = (texts: string[]) => {
    for (const value of texts) {
      for (const match of value.matchAll(CUSTOM_ELEMENT_TAG)) tags.add(match[1]);
    }
  };

  walk(cls, (node) => {
    if (is.isTaggedTemplateExpression(node) && nameOf(node.tag) === "html") {
      addMarkup(templateText(node.template));
    }
    if (is.isCallExpression(node) && nameOf(node.expression) === "createElement") {
      const [first] = node.arguments;
      const values = first ? stringValues(first) : undefined;
      for (const value of values ?? []) {
        if (CUSTOM_ELEMENT_NAME.test(value)) tags.add(value);
      }
    }
    if (
      is.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      is.isPropertyAccessExpression(node.left) &&
      node.left.name.text === "innerHTML"
    ) {
      const values = stringValues(node.right);
      if (values) addMarkup(values);
    }
  });

  return [...tags].sort();
}

// Standard DOM reads of the host's children. Scans the whole class, since reads often sit in
// template helpers or class fields. Library helpers that wrap these reads are not recognized
// here; declared slots (see plugin.ts) cover those.
export function needsLightDomChildren(cls: ts.ClassDeclaration): boolean {
  let found = false;
  walk(cls, (node) => {
    if (!is.isPropertyAccessExpression(node)) return;
    const name = node.name.text;
    if (LIGHT_DOM_ANYWHERE.has(name)) found = true;
    if (LIGHT_DOM_ON_THIS.has(name) && isThis(node.expression)) found = true;
  });
  return found;
}

function hasDecorator(node: ts.Node, name: string): boolean {
  return (getDecorators(node) ?? []).some((decorator) => {
    const expression = decorator.expression;
    const target = is.isCallExpression(expression) ? expression.expression : expression;
    return nameOf(target) === name;
  });
}

export function needsAncestorStack(cls: ts.ClassDeclaration): boolean {
  if (hasDecorator(cls, "consume")) return true;
  if (cls.members.some((member) => hasDecorator(member, "consume"))) return true;

  let found = false;
  for (const member of scannedMembers(cls)) {
    walk(member, (node) => {
      if (is.isPropertyAccessExpression(node) && isThis(node.expression) && ANCESTOR_ON_THIS.has(node.name.text)) {
        found = true;
      }
    });
  }
  return found;
}

function cssText(expression: ts.Node): string | undefined {
  if (is.isTaggedTemplateExpression(expression)) {
    if (nameOf(expression.tag) !== "css") return undefined;
    return is.isNoSubstitutionTemplateLiteral(expression.template) ? expression.template.text : undefined;
  }
  if (is.isStringLiteral(expression) || is.isNoSubstitutionTemplateLiteral(expression)) return expression.text;
  if (is.isArrayLiteralExpression(expression)) {
    const parts = expression.elements.map((element) => cssText(element));
    return parts.every((part): part is string => part !== undefined) ? parts.join("\n") : undefined;
  }
  return undefined;
}

export function extractStaticStyles(cls: ts.ClassDeclaration, framework: Framework, sourceFile: ts.SourceFile): string | undefined {
  if (framework === "stencil") {
    const options = stencilComponentDecorator(cls, sourceFile)?.arguments[0];
    if (!options || !is.isObjectLiteralExpression(options)) return undefined;
    for (const property of options.properties) {
      if (is.isPropertyAssignment(property) && propertyName(property.name) === "styles") {
        return stringValues(property.initializer)?.join("").trim();
      }
    }
    return undefined;
  }

  for (const member of cls.members) {
    if (!is.isPropertyDeclaration(member) || propertyName(member.name) !== "styles") continue;
    const isStatic = member.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.StaticKeyword);
    if (!isStatic || !member.initializer) continue;
    return cssText(member.initializer)?.trim();
  }
  return undefined;
}

export function analyzeClass(cls: ts.ClassDeclaration, checker: Checker, sourceFile: ts.SourceFile): SsrMetadata {
  const framework = detectFramework(cls, checker, sourceFile);
  const staticStyles = extractStaticStyles(cls, framework, sourceFile);
  const ancestors = needsAncestorStack(cls);
  return {
    framework,
    domComplexity: classifyComplexity(cls, framework, ancestors),
    dependencies: collectDependencies(cls),
    needsLightDomChildren: needsLightDomChildren(cls),
    needsAncestorStack: ancestors,
    ...(staticStyles !== undefined ? { staticStyles } : {}),
  };
}
