import * as ts from "tsrs/ast";
import { typeAtLocation } from "@wc-toolkit/cem-generator-utils";
import * as is from "tsrs/ast/is";
import { isStringLiteralType } from "tsrs/sync";
import type { Checker } from "tsrs/sync";

/**
 * Finds statically named custom-element registrations in a source file: a tag given as a string
 * literal, or, with a `checker`, as a constant whose type is one (`customElements.define(TAG, El)`).
 * FAST-style registrations (`El.define({ name: "tag" })`) count too.
 * Adds every registered class name to `registeredClasses`, including registrations with dynamic tags.
 */
export function detectCustomElementRegistrations(
  sourceFile: ts.SourceFile,
  checker?: Checker,
  registeredClasses?: Set<string>,
): Map<string, string> {
  const registrations = new Map<string, string>();

  sourceFile.forEachChild(function visit(node) {
    if (
      is.isCallExpression(node) &&
      is.isPropertyAccessExpression(node.expression) &&
      node.expression.expression.getText() === "customElements" &&
      node.expression.name.text === "define"
    ) {
      const [tagName, className] = node.arguments;
      if (className && is.isIdentifier(className)) {
        registeredClasses?.add(className.text);
        const tag = tagName && tagNameOf(tagName, checker);
        if (tag) registrations.set(className.text, tag);
      }
    }
    if (is.isCallExpression(node) && is.isPropertyAccessExpression(node.expression)) {
      const [options] = node.arguments;
      if (
        node.expression.name.text === "define" &&
        is.isIdentifier(node.expression.expression) &&
        options &&
        is.isObjectLiteralExpression(options)
      ) {
        const className = node.expression.expression.text;
        const nameProperty = options.properties.find(
          (property) => is.isPropertyAssignment(property) && property.name.getText() === "name",
        );
        const tag =
          nameProperty && is.isPropertyAssignment(nameProperty)
            ? tagNameOf(nameProperty.initializer, checker)
            : undefined;
        if (tag) {
          registeredClasses?.add(className);
          registrations.set(className, tag);
        }
      }
    }
    node.forEachChild(visit);
  });

  return registrations;
}

/** The tag of a registration: a string literal, or a constant whose type is a string literal. */
function tagNameOf(expression: ts.Expression, checker?: Checker): string | undefined {
  if (is.isStringLiteralLikeNode(expression)) return expression.text;
  if (!checker) return undefined;
  const type = typeAtLocation(expression, checker);
  return isStringLiteralType(type) ? type.value : undefined;
}
