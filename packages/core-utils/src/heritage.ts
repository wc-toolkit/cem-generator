import * as ts from "tsrs/ast";
import { symbolDeclarations } from "./node-utils.js";
import { SymbolFlags } from "tsrs/sync";
import * as is from "tsrs/ast/is";
import type { Checker, Symbol as TsSymbol } from "tsrs/sync";

/** What an `extends` clause expression resolves to, for a matcher to inspect. */
export interface HeritageMatch {
  /** The expression in the `extends` clause, as written. */
  expression: ts.Expression;
  /** The expression's symbol, resolved through an import alias when it is one. */
  symbol: TsSymbol | undefined;
  /** The class the symbol declares, when it declares one. */
  declaration: ts.ClassDeclaration | ts.ClassExpression | undefined;
  checker: Checker;
}

export type HeritageMatcher = (match: HeritageMatch) => boolean;

/**
 * Whether a class extends a base class matching `matches`, at any depth and
 * across files.
 *
 * The traversal follows identifiers and property accesses to their declarations
 * by the type checker, so a custom base class declared in another module is
 * found without knowing that module. A mixin call, as
 * `extends WithTheme(CardBase)`, is followed through its arguments. A base held
 * in a variable, as `const Base = WithTheme(CardBase) as typeof CardBase`, is
 * followed through its initializer. Type assertions and parentheses are ignored.
 * A cycle of classes extending each other stops at the first base it has already
 * seen.
 *
 * The walk is syntactic rather than based on `checker.getBaseTypes()` because
 * matchers rely on the expression as written and its import-resolved symbol.
 */
export function inheritsFrom(
  node: ts.ClassLikeDeclaration,
  checker: Checker,
  matches: HeritageMatcher,
): boolean {
  const heritage = node.heritageClauses?.find(
    (clause) => clause.token === ts.SyntaxKind.ExtendsKeyword,
  );
  if (!heritage) return false;

  const seen = new Set<ts.Node>();
  const visit = (wrapped: ts.Expression): boolean => {
    const expression = unwrapExpression(wrapped);
    if (seen.has(expression)) return false;
    seen.add(expression);

    if (is.isCallExpression(expression)) return expression.arguments.some(visit);
    if (!is.isIdentifier(expression) && !is.isPropertyAccessExpression(expression)) return false;

    const symbol = checker.getSymbolAtLocation(expression);
    const resolved =
      symbol && symbol.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    const declaration = symbolDeclarations(resolved, [
      ts.SyntaxKind.ClassDeclaration,
      ts.SyntaxKind.ClassExpression,
    ]).find(
      (item): item is ts.ClassDeclaration | ts.ClassExpression =>
        is.isClassDeclaration(item) || is.isClassExpression(item),
    );

    if (matches({ expression, symbol: resolved, declaration, checker })) return true;

    if (!declaration) {
      const variable = symbolDeclarations(resolved, [ts.SyntaxKind.VariableDeclaration]).find(
        is.isVariableDeclaration,
      );
      return !!variable?.initializer && visit(variable.initializer);
    }

    const base = declaration.heritageClauses?.find(
      (clause) => clause.token === ts.SyntaxKind.ExtendsKeyword,
    );
    return !!base?.types[0] && visit((base.types[0] as ts.ExpressionWithTypeArguments).expression);
  };

  return heritage.types.some((type) => visit((type as ts.ExpressionWithTypeArguments).expression));
}

/** Strips the parentheses and type-only syntax around an expression. */
function unwrapExpression(expression: ts.Expression): ts.Expression {
  let current = expression;
  while (
    is.isParenthesizedExpression(current) ||
    is.isAsExpression(current) ||
    is.isSatisfiesExpression(current) ||
    is.isTypeAssertion(current) ||
    is.isNonNullExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}
