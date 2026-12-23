import {
  symbolDeclarations,
  primaryDeclaration,
  getModifiers,
  getJSDocInfo,
  getNodeTypeText,
  getParsedTypeText,
  parseCemClassTags,
  typeAtLocation,
} from "@wc-toolkit/cem-generator-utils";
import {
  type ClassFragment,
  type DetectorPlugin,
  type FileContext,
  type ManifestFragment,
  discoverFrameworkApis,
  type ts,
  typescriptApi as api,
  SymbolFlags,
  type TsSymbol,
} from "@wc-toolkit/cem-generator";

/** Detects components registered with preact-custom-element. */
export function preactPlugin(): DetectorPlugin {
  return {
    name: "preact",

    shouldAnalyze(sourceText) {
      return (
        /from\s+["']preact-custom-element["']/.test(sourceText) ||
        /\bregister\s*\(/.test(sourceText)
      );
    },

    onFile(context: FileContext): ManifestFragment {
      const fragment: ManifestFragment = {};
      const registerNames = getRegisterNames(context.sourceFile);

      context.sourceFile.forEachChild(function visit(node) {
        if (api.isCallExpression(node) && isRegisterCall(node, registerNames)) {
          const component = node.arguments[0];
          const tagName =
            getStringArgument(node.arguments[1]) ?? getStaticTagName(component, context);
          if (!component || !tagName || !api.isIdentifier(component)) {
            node.forEachChild(visit);
            return;
          }

          const declaration = resolveComponent(component, context);
          if (!declaration) {
            node.forEachChild(visit);
            return;
          }

          const name = component.text;
          const classDoc = parseCemClassTags(declaration);
          const members = getComponentMembers(declaration, context);
          const discovered = discoverFrameworkApis(
            declaration,
            context.sourceFile,
            context.checker,
          );
          const observed =
            getObservedAttributes(node) ?? getStaticObservedAttributes(component, context);
          const attributes = observed?.map((attribute) => {
            const member = members?.find((candidate) => candidate.name === attribute);
            if (member) member.attribute = attribute;
            return {
              name: attribute,
              type: member?.type,
              parsedType: member?.parsedType,
              description: member?.description,
              fieldName: member?.name,
            };
          });

          fragment[name] = {
            name,
            exportName: getExportName(declaration),
            module: context.filePath,
            description: getJSDocInfo(declaration).description || undefined,
            summary: classDoc.summary,
            deprecated: classDoc.deprecated,
            tagName: classDoc.tagName ?? tagName,
            members,
            attributes: attributes?.length ? attributes : undefined,
            slots: mergeNamed(discovered.slots, classDoc.slots),
            events: mergeNamed(discovered.events, classDoc.events),
            cssParts: mergeNamed(discovered.cssParts, classDoc.cssParts),
            cssProperties: mergeNamed(discovered.cssProperties, classDoc.cssProperties),
            cssStates: mergeNamed(discovered.cssStates, classDoc.cssStates),
            omitInherited: classDoc.omitInherited,
            customJsDocTags: classDoc.customJsDocTags,
          } satisfies ClassFragment;
        }
        node.forEachChild(visit);
      });

      return fragment;
    },
  };
}

function mergeNamed<T extends { name: string }>(
  discovered: T[] | undefined,
  documented: T[] | undefined,
): T[] | undefined {
  const values = new Map<string, T>();
  for (const item of discovered ?? []) values.set(item.name, item);
  for (const item of documented ?? []) values.set(item.name, { ...values.get(item.name), ...item });
  return values.size ? [...values.values()] : undefined;
}

function getRegisterNames(sourceFile: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  for (const statement of sourceFile.statements) {
    if (!api.isImportDeclaration(statement) || !api.isStringLiteral(statement.moduleSpecifier))
      continue;
    if (statement.moduleSpecifier.text !== "preact-custom-element") continue;
    const clause = statement.importClause;
    if (clause?.name) names.add(clause.name.text);
    if (clause?.namedBindings && api.isNamedImports(clause.namedBindings)) {
      for (const element of clause.namedBindings.elements) names.add(element.name.text);
    }
  }
  return names;
}

function isRegisterCall(node: ts.CallExpression, names: Set<string>): boolean {
  return api.isIdentifier(node.expression) && names.has(node.expression.text);
}

function getStringArgument(argument: ts.Expression | undefined): string | undefined {
  return argument && api.isStringLiteralLikeNode(argument) ? argument.text : undefined;
}

function resolveComponent(
  identifier: ts.Identifier,
  context: FileContext,
): ts.FunctionDeclaration | ts.VariableDeclaration | ts.ClassDeclaration | undefined {
  const symbol = context.checker.getSymbolAtLocation(identifier);
  const resolved =
    symbol && symbol.flags & SymbolFlags.Alias ? context.checker.getAliasedSymbol(symbol) : symbol;
  return symbolDeclarations(resolved, [
    api.SyntaxKind.FunctionDeclaration,
    api.SyntaxKind.VariableDeclaration,
    api.SyntaxKind.ClassDeclaration,
  ]).find(
    (
      declaration,
    ): declaration is ts.FunctionDeclaration | ts.VariableDeclaration | ts.ClassDeclaration =>
      api.isFunctionDeclaration(declaration) ||
      api.isVariableDeclaration(declaration) ||
      api.isClassDeclaration(declaration),
  );
}

function getComponentMembers(
  declaration: ts.FunctionDeclaration | ts.VariableDeclaration | ts.ClassDeclaration,
  context: FileContext,
): ClassFragment["members"] {
  if (api.isClassDeclaration(declaration)) return undefined;
  const functionNode = api.isFunctionDeclaration(declaration)
    ? declaration
    : declaration.initializer &&
        (api.isArrowFunction(declaration.initializer) ||
          api.isFunctionExpression(declaration.initializer))
      ? declaration.initializer
      : undefined;
  const parameter = functionNode?.parameters[0];
  if (!parameter) return undefined;

  const type = typeAtLocation(parameter, context.checker);
  const members: NonNullable<ClassFragment["members"]> = [];
  for (const property of type.getProperties()) {
    const propertyType = context.checker.getTypeOfSymbolAtLocation(property, parameter);
    members.push({
      name: property.name,
      kind: "field",
      type: context.checker.typeToString(propertyType),
      parsedType: getParsedTypeTextFromSymbol(property, parameter, context),
      description: property.getDocumentationComment(context.checker) || undefined,
    });
  }
  return members.length ? members : undefined;
}

function getParsedTypeTextFromSymbol(
  symbol: TsSymbol,
  location: ts.Node,
  context: FileContext,
): string | undefined {
  const declaration = primaryDeclaration(symbol);
  if (!declaration) return undefined;
  const type = getParsedTypeText(declaration, context.checker);
  return type || getNodeTypeText(declaration, context.checker);
}

function getObservedAttributes(call: ts.CallExpression): string[] | undefined {
  const argument = call.arguments[2];
  if (!argument || !api.isArrayLiteralExpression(argument)) return undefined;
  const values = argument.elements
    .map(getStringArgument)
    .filter((value): value is string => !!value);
  return values.length ? values : undefined;
}

function getStaticTagName(component: ts.Expression, context: FileContext): string | undefined {
  const declaration = api.isIdentifier(component)
    ? resolveComponent(component, context)
    : undefined;
  if (!declaration || !api.isClassDeclaration(declaration)) return undefined;
  const property = declaration.members.find(
    (member) => api.isPropertyDeclaration(member) && member.name?.getText() === "tagName",
  );
  if (!property || !api.isPropertyDeclaration(property)) return undefined;
  const modifiers = getModifiers(property);
  if (!modifiers?.some((modifier) => modifier.kind === api.SyntaxKind.StaticKeyword))
    return undefined;
  return getStringArgument(property.initializer);
}

function getStaticObservedAttributes(
  component: ts.Expression,
  context: FileContext,
): string[] | undefined {
  const identifier = api.isIdentifier(component) ? component : undefined;
  const declaration = identifier && resolveComponent(identifier, context);
  if (!declaration || !api.isClassDeclaration(declaration)) return undefined;
  const property = declaration.members.find(
    (member) =>
      (api.isPropertyDeclaration(member) || api.isGetAccessorDeclaration(member)) &&
      member.name?.getText() === "observedAttributes",
  );
  const initializer =
    property && api.isPropertyDeclaration(property)
      ? property.initializer
      : property && api.isGetAccessorDeclaration(property)
        ? property.body?.statements.find(api.isReturnStatement)?.expression
        : undefined;
  if (!initializer || !api.isArrayLiteralExpression(initializer)) return undefined;
  return initializer.elements.map(getStringArgument).filter((value): value is string => !!value);
}

function getExportName(node: ts.Declaration): string | undefined {
  if (!api.isClassDeclaration(node) && !api.isFunctionDeclaration(node)) return undefined;
  const modifiers = getModifiers(node);
  if ((api.getCombinedModifierFlags(node) & api.ModifierFlags.Export) === 0) return undefined;
  return modifiers?.some((modifier) => modifier.kind === api.SyntaxKind.DefaultKeyword)
    ? "default"
    : node.name?.text;
}
