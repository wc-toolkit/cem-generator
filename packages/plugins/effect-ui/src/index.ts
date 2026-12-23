import {
  type Checker,
  type ClassFragment,
  type DetectorPlugin,
  type FileContext,
  type ManifestFragment,
  type ts,
  SymbolFlags,
  typescriptApi as api,
} from "@wc-toolkit/cem-generator";
import { getJSDocInfo, symbolDeclarations } from "@wc-toolkit/cem-generator-utils";

type Members = NonNullable<ClassFragment["members"]>;
type Attributes = NonNullable<ClassFragment["attributes"]>;
type Events = NonNullable<ClassFragment["events"]>;
type Fields = Map<string, ts.Expression>;
type EventShape = { tag: string; fields: Fields };

const PRIMITIVE_TYPES: Record<string, string> = {
  String: "string",
  Number: "number",
  Boolean: "boolean",
  BigInt: "bigint",
  Null: "null",
  Undefined: "undefined",
  Unknown: "unknown",
};

/** Detects web components published with Effect UI's `BrowserHost.defineElement`. */
export function effectUiPlugin(): DetectorPlugin {
  return {
    name: "effect-ui",

    shouldAnalyze(sourceText) {
      return /\bdefineElement\s*\(/.test(sourceText) && /["']effect\/ui/.test(sourceText);
    },

    onFile(context: FileContext): ManifestFragment {
      const fragment: ManifestFragment = {};

      context.sourceFile.forEachChild(function visit(node) {
        if (api.isCallExpression(node) && isDefineElementCall(node)) {
          const declaration = describeElement(node, context);
          if (declaration) fragment[declaration.name] = declaration;
        }
        node.forEachChild(visit);
      });

      return fragment;
    },
  };
}

function isDefineElementCall(node: ts.CallExpression): boolean {
  return calleeName(node) === "defineElement";
}

function describeElement(node: ts.CallExpression, context: FileContext): ClassFragment | undefined {
  const [tagArgument, componentArgument, optionsArgument] = node.arguments;
  const tagName =
    tagArgument && api.isStringLiteralLikeNode(tagArgument) ? tagArgument.text : undefined;
  if (!tagName?.includes("-") || !componentArgument || !api.isIdentifier(componentArgument)) {
    return undefined;
  }

  const variable = resolveVariable(componentArgument, context.checker);
  if (!variable?.initializer || !api.isIdentifier(variable.name)) return undefined;

  const definition = resolveDefinitionOptions(variable.initializer, context.checker);
  const name = definition && getStringProperty(definition, "name");
  if (!definition || !name) return undefined;

  const elementOptions =
    optionsArgument && api.isObjectLiteralExpression(optionsArgument) ? optionsArgument : undefined;
  const propsSchema = getStructFields(getProperty(definition, "props"), context.checker);
  const elementProps = elementOptions && getObjectProperties(elementOptions, "props");
  const attributeSchemas = elementOptions && getObjectProperties(elementOptions, "attributes");

  const memberNames = new Set<string>([
    ...(elementProps ? [...elementProps.keys()] : []),
    ...(attributeSchemas ? [...attributeSchemas.keys()] : []),
    ...(elementProps ? [] : propsSchema ? [...propsSchema.keys()] : []),
  ]);

  const members: Members = [];
  const attributes: Attributes = [];
  for (const memberName of memberNames) {
    const attributeSchema = attributeSchemas?.get(memberName);
    const attributeName = attributeSchema ? toKebabCase(memberName) : undefined;
    const type =
      schemaToType(propsSchema?.get(memberName), context.checker) ??
      schemaToType(attributeSchema, context.checker) ??
      literalType(elementProps?.get(memberName));

    members.push({ name: memberName, type, attribute: attributeName });
    if (attributeName) {
      attributes.push({ name: attributeName, type, fieldName: memberName });
    }
  }

  const statement = variable.parent?.parent;
  const description =
    statement && api.isVariableStatement(statement)
      ? getJSDocInfo(statement).description || undefined
      : undefined;

  return {
    name,
    exportName: variable.name.text,
    module: context.filePath,
    tagName,
    description,
    members: members.length ? members : undefined,
    attributes: attributes.length ? attributes : undefined,
    events: getEvents(getProperty(definition, "events"), context.checker),
  } satisfies ClassFragment;
}

function resolveVariable(
  identifier: ts.Identifier,
  checker: Checker,
): ts.VariableDeclaration | undefined {
  const symbol = checker.getSymbolAtLocation(identifier);
  const resolved =
    symbol && symbol.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  return symbolDeclarations(resolved, [api.SyntaxKind.VariableDeclaration]).find(
    api.isVariableDeclaration,
  );
}

/** Follows `Html.component({...}).make({...})` and `Def.make({...})` back to the definition options. */
function resolveDefinitionOptions(
  expression: ts.Expression,
  checker: Checker,
  depth = 0,
): ts.ObjectLiteralExpression | undefined {
  if (depth > 8) return undefined;

  if (api.isIdentifier(expression)) {
    const variable = resolveVariable(expression, checker);
    return variable?.initializer
      ? resolveDefinitionOptions(variable.initializer, checker, depth + 1)
      : undefined;
  }

  if (!api.isCallExpression(expression)) return undefined;

  const callee = expression.expression;
  if (api.isPropertyAccessExpression(callee) && callee.name.text === "make") {
    return resolveDefinitionOptions(callee.expression, checker, depth + 1);
  }

  const name = calleeName(expression);
  const [options] = expression.arguments;
  if ((name === "component" || name === "define") && options) {
    return api.isObjectLiteralExpression(options) ? options : undefined;
  }
  return undefined;
}

function getEvents(expression: ts.Expression | undefined, checker: Checker): Events | undefined {
  const shapes = resolveEventShapes(expression, checker);
  if (!shapes?.length) return undefined;

  return shapes.map(({ tag, fields }) => {
    const payload = formatFields(fields, checker);
    return {
      name: tag.toLowerCase(),
      type: payload ? `{ _tag: "${tag}"; ${payload} }` : `{ _tag: "${tag}" }`,
    };
  });
}

/** Reads the events of `UiSchema.TaggedEnum`, `Schema.Union([...])`, or a single tagged Schema. */
function resolveEventShapes(
  expression: ts.Expression | undefined,
  checker: Checker,
  depth = 0,
): EventShape[] | undefined {
  if (!expression || depth > 8) return undefined;

  if (api.isIdentifier(expression)) {
    const variable = resolveVariable(expression, checker);
    return variable?.initializer
      ? resolveEventShapes(variable.initializer, checker, depth + 1)
      : undefined;
  }
  if (!api.isCallExpression(expression)) return undefined;

  const name = calleeName(expression);
  const [argument] = expression.arguments;

  if (name === "TaggedEnum") {
    if (!argument || !api.isObjectLiteralExpression(argument)) return undefined;
    const shapes: EventShape[] = [];
    for (const property of argument.properties) {
      if (
        !api.isPropertyAssignment(property) ||
        !api.isObjectLiteralExpression(property.initializer)
      ) {
        continue;
      }
      const tag = getPropertyName(property.name);
      if (tag) shapes.push({ tag, fields: getObjectFields(property.initializer) });
    }
    return shapes;
  }

  if (name === "Union") {
    if (!argument || !api.isArrayLiteralExpression(argument)) return undefined;
    const shapes = argument.elements.map((element) => eventShape(element, checker, depth + 1));
    return shapes.every((shape) => shape !== undefined) ? shapes : undefined;
  }

  const shape = eventShape(expression, checker, depth + 1);
  return shape ? [shape] : undefined;
}

/** Reads `Schema.TaggedStruct("Tag", fields)` or `Schema.Struct({ _tag: Schema.tag("Tag"), ...fields })`. */
function eventShape(
  expression: ts.Expression,
  checker: Checker,
  depth = 0,
): EventShape | undefined {
  if (depth > 8) return undefined;

  if (api.isIdentifier(expression)) {
    const variable = resolveVariable(expression, checker);
    return variable?.initializer ? eventShape(variable.initializer, checker, depth + 1) : undefined;
  }
  if (!api.isCallExpression(expression)) return undefined;

  const name = calleeName(expression);
  const [first, second] = expression.arguments;

  if (name === "TaggedStruct") {
    const tag = first && api.isStringLiteralLikeNode(first) ? first.text : undefined;
    return tag && second && api.isObjectLiteralExpression(second)
      ? { tag, fields: getObjectFields(second) }
      : undefined;
  }

  if (name === "Struct" && first && api.isObjectLiteralExpression(first)) {
    const fields = getObjectFields(first);
    const tag = literalTag(fields.get("_tag"));
    if (!tag) return undefined;
    fields.delete("_tag");
    return { tag, fields };
  }
  return undefined;
}

function literalTag(expression: ts.Expression | undefined): string | undefined {
  if (!expression || !api.isCallExpression(expression)) return undefined;
  const [argument] = expression.arguments;
  const name = calleeName(expression);
  return (name === "Literal" || name === "tag") && argument && api.isStringLiteralLikeNode(argument)
    ? argument.text
    : undefined;
}

/** Reads the fields of `Schema.Struct({...})`, following an identifier to its declaration. */
function getStructFields(
  expression: ts.Expression | undefined,
  checker: Checker,
): Fields | undefined {
  if (!expression) return undefined;
  if (api.isIdentifier(expression)) {
    const variable = resolveVariable(expression, checker);
    return variable?.initializer ? getStructFields(variable.initializer, checker) : undefined;
  }
  if (!api.isCallExpression(expression) || calleeName(expression) !== "Struct") return undefined;
  const [fields] = expression.arguments;
  return fields && api.isObjectLiteralExpression(fields) ? getObjectFields(fields) : undefined;
}

function getObjectFields(object: ts.ObjectLiteralExpression): Fields {
  const fields: Fields = new Map();
  for (const property of object.properties) {
    if (!api.isPropertyAssignment(property)) continue;
    const name = getPropertyName(property.name);
    if (name) fields.set(name, property.initializer);
  }
  return fields;
}

function getObjectProperties(object: ts.ObjectLiteralExpression, name: string): Fields | undefined {
  const value = getProperty(object, name);
  return value && api.isObjectLiteralExpression(value) ? getObjectFields(value) : undefined;
}

function getProperty(object: ts.ObjectLiteralExpression, name: string): ts.Expression | undefined {
  for (const property of object.properties) {
    if (api.isPropertyAssignment(property) && getPropertyName(property.name) === name) {
      return property.initializer;
    }
  }
  return undefined;
}

function getStringProperty(object: ts.ObjectLiteralExpression, name: string): string | undefined {
  const value = getProperty(object, name);
  return value && api.isStringLiteralLikeNode(value) ? value.text : undefined;
}

function getPropertyName(name: ts.PropertyName): string | undefined {
  return api.isIdentifier(name) || api.isStringLiteralLikeNode(name) ? name.text : undefined;
}

function calleeName(call: ts.CallExpression): string | undefined {
  const callee = call.expression;
  if (api.isPropertyAccessExpression(callee)) return callee.name.text;
  return api.isIdentifier(callee) ? callee.text : undefined;
}

/** Maps an Effect Schema expression to TypeScript type text, or `undefined` when it isn't understood. */
function schemaToType(
  expression: ts.Expression | undefined,
  checker: Checker,
  depth = 0,
): string | undefined {
  if (!expression || depth > 8) return undefined;

  if (api.isIdentifier(expression)) {
    const variable = resolveVariable(expression, checker);
    return variable?.initializer
      ? schemaToType(variable.initializer, checker, depth + 1)
      : undefined;
  }

  if (api.isPropertyAccessExpression(expression) && isSchemaNamespace(expression.expression)) {
    return PRIMITIVE_TYPES[expression.name.text];
  }

  if (!api.isCallExpression(expression) || !isSchemaCall(expression)) return undefined;
  const name = calleeName(expression);
  const args = expression.arguments;
  const inner = (index = 0) => schemaToType(args[index], checker, depth + 1);

  switch (name) {
    case "Literal":
      return args[0] ? literalTypeText(args[0]) : undefined;
    case "Literals": {
      const [list] = args;
      if (!list || !api.isArrayLiteralExpression(list)) return undefined;
      const literals = list.elements.map(literalTypeText);
      return literals.every((text) => text !== undefined) ? literals.join(" | ") : undefined;
    }
    case "NullOr":
      return withSuffix(inner(), " | null");
    case "UndefinedOr":
    case "optional":
      return withSuffix(inner(), " | undefined");
    case "optionalKey":
      return inner();
    case "Array": {
      const item = inner();
      return item ? `${/[|&]/.test(item) ? `(${item})` : item}[]` : undefined;
    }
    case "Union": {
      const [list] = args;
      if (!list || !api.isArrayLiteralExpression(list)) return undefined;
      const members = list.elements.map((element) => schemaToType(element, checker, depth + 1));
      return members.every((text) => text !== undefined) ? members.join(" | ") : undefined;
    }
    case "Struct": {
      const fields =
        args[0] && api.isObjectLiteralExpression(args[0]) ? getObjectFields(args[0]) : undefined;
      if (!fields) return undefined;
      const body = formatFields(fields, checker, depth + 1);
      return body ? `{ ${body} }` : "{}";
    }
    case "TaggedStruct": {
      const tag = args[0] && api.isStringLiteralLikeNode(args[0]) ? args[0].text : undefined;
      const fields =
        args[1] && api.isObjectLiteralExpression(args[1]) ? getObjectFields(args[1]) : undefined;
      if (!tag || !fields) return undefined;
      const body = formatFields(fields, checker, depth + 1);
      return `{ _tag: "${tag}"${body ? `; ${body}` : ""} }`;
    }
    default:
      return undefined;
  }
}

function formatFields(fields: Fields, checker: Checker, depth = 0): string {
  return [...fields].map(([key, schema]) => formatField(key, schema, checker, depth)).join("; ");
}

/** A struct field, written optional (`key?:`) for `Schema.optionalKey` and `Schema.optional`. */
function formatField(key: string, schema: ts.Expression, checker: Checker, depth: number): string {
  const optional =
    api.isCallExpression(schema) && isSchemaCall(schema) && calleeName(schema) === "optionalKey"
      ? "?"
      : "";
  return `${key}${optional}: ${schemaToType(schema, checker, depth + 1) ?? "unknown"}`;
}

function withSuffix(type: string | undefined, suffix: string): string | undefined {
  return type ? `${type}${suffix}` : undefined;
}

function isSchemaNamespace(expression: ts.Expression): boolean {
  return api.isIdentifier(expression) && expression.text === "Schema";
}

function isSchemaCall(call: ts.CallExpression): boolean {
  const callee = call.expression;
  return (
    (api.isPropertyAccessExpression(callee) && isSchemaNamespace(callee.expression)) ||
    api.isIdentifier(callee)
  );
}

function literalTypeText(expression: ts.Expression): string | undefined {
  if (api.isStringLiteralLikeNode(expression)) return JSON.stringify(expression.text);
  if (api.isNumericLiteral(expression)) return expression.text;
  if (expression.kind === api.SyntaxKind.TrueKeyword) return "true";
  if (expression.kind === api.SyntaxKind.FalseKeyword) return "false";
  if (expression.kind === api.SyntaxKind.NullKeyword) return "null";
  return undefined;
}

/** Type of a default value written in `defineElement`'s `props` object. */
function literalType(expression: ts.Expression | undefined): string | undefined {
  if (!expression) return undefined;
  if (api.isStringLiteralLikeNode(expression)) return "string";
  if (api.isNumericLiteral(expression)) return "number";
  if (
    expression.kind === api.SyntaxKind.TrueKeyword ||
    expression.kind === api.SyntaxKind.FalseKeyword
  ) {
    return "boolean";
  }
  return undefined;
}

function toKebabCase(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}
