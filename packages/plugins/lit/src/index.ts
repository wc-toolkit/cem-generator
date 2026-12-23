import {
  symbolDeclarations,
  getModifiers,
  getDecorators,
  getJSDocInfo,
  getNodeTypeText,
  getParsedTypeText,
  inheritsFrom,
  resolveMeaningfulParsedTypeFromText,
  parseCemClassTags,
  parseCemMemberTags,
  type ParsedJSDocMemberInfo,
  areTypeTextsEquivalent,
  getLiteralDefaultText,
} from "@wc-toolkit/cem-generator-utils";
import {
  detectClassMembers,
  type DetectorPlugin,
  type FileContext,
  type ManifestFragment,
  type ClassFragment,
  mergeClassEvents,
  detectClassEvents,
  detectCustomElementRegistrations,
  discoverFrameworkApis,
  parseCssMetadata,
  type ts,
  typescriptApi as api,
  SymbolFlags,
  type Checker,
} from "@wc-toolkit/cem-generator";

const decoratorNameCache = new WeakMap<ts.SourceFile, Map<string, string | undefined>>();

export function litPlugin(): DetectorPlugin {
  const registeredTags = new Map<string, string>();
  const registeredClasses = new Set<string>();
  const mixinResults = new WeakMap<ts.Declaration, LitMixin | undefined>();
  const baseMemberResults = new WeakMap<ts.ClassDeclaration, ClassFragment["members"]>();

  return {
    name: "lit",

    shouldAnalyze(sourceText) {
      return (
        /from\s+['"]lit['"]/.test(sourceText) ||
        /extends\s+[A-Za-z_$][\w$]*/.test(sourceText) ||
        /customElements\.define\s*\(/.test(sourceText)
      );
    },

    onFile(context: FileContext): ManifestFragment {
      const fragment: ManifestFragment = {};
      const mixins = new Map<string, LitMixin>();
      const registrations = detectCustomElementRegistrations(
        context.sourceFile,
        undefined,
        registeredClasses,
      );
      for (const [className, tagName] of registrations) registeredTags.set(className, tagName);

      context.sourceFile.forEachChild(function visit(node) {
        if (api.isClassDeclaration(node) && node.name && extendsLitElement(node, context.checker)) {
          const className = node.name.text;
          const jsdoc = getJSDocInfo(node);
          const classDoc = parseCemClassTags(node);
          const discoveredApis = discoverFrameworkApis(node, context.sourceFile, context.checker);
          const mixinNames = getLitMixinNames(node);
          for (const name of mixinNames)
            resolveLitMixin(name, node, context, mixins, new Set(), mixinResults);
          addMixinFragments(fragment, mixins);
          const ownMembers = mergeLitMembers(
            filterLitMembers(detectClassMembers(node, context)),
            getDecoratedProperties(node, context),
            getStaticPropertyMetadata(node),
          );
          const baseMembers = getLitBaseClassMembers(
            node,
            context,
            mixins,
            baseMemberResults,
            mixinResults,
          );
          const members = mergeLitMembers(
            ...mixinNames.flatMap((name) => {
              const mixin = mixins.get(name);
              return mixin ? [mixin.members] : [];
            }),
            baseMembers,
            ownMembers,
            undefined,
          );

          fragment[className] = {
            name: className,
            exportName: getExportName(node),
            module: context.filePath,
            description: jsdoc.description || undefined,
            summary: classDoc.summary,
            deprecated: classDoc.deprecated,
            customElement:
              registeredClasses.has(className) || hasCustomElementDecorator(node)
                ? true
                : undefined,
            tagName:
              classDoc.tagName ?? getCustomElementTagName(node) ?? registrations.get(className),
            superclass: getLitSuperclass(node, context.checker),
            ...(mixinNames.length
              ? {
                  mixins: mixinNames.map((name) => ({
                    name,
                    module: context.filePath,
                  })),
                }
              : {}),
            members,
            slots: mergeSlots(discoveredApis.slots, classDoc.slots),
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
            cssParts: mergeCssParts(discoveredApis.cssParts, classDoc.cssParts),
            cssStates: classDoc.cssStates,
            cssProperties: mergeCssProperties(
              extractCssCustomProps(node, context.checker),
              classDoc.cssProperties,
            ),
            omitInherited: classDoc.omitInherited,
            attributes: classDoc.attributes,
            customJsDocTags: classDoc.customJsDocTags,
          };

          for (const attr of fragment[className].attributes ?? []) {
            attr.parsedType =
              context.typeParsing === "none"
                ? undefined
                : resolveMeaningfulParsedTypeFromText(
                    attr.type,
                    context.sourceFile,
                    context.checker,
                  );
          }

          applyMemberToAttributeLinks(fragment[className], classDoc);
        }
        node.forEachChild(visit);
      });

      return fragment;
    },

    afterAllFiles(manifest) {
      const byDeclaration: Record<string, Partial<ClassFragment>> = {};
      for (const module of manifest.modules) {
        for (const declaration of module.declarations) {
          const tagName = registeredTags.get(declaration.name);
          const patch: Partial<ClassFragment> = {};
          if (tagName && !declaration.tagName) patch.tagName = tagName;
          if (registeredClasses.has(declaration.name) && declaration.customElement === undefined) {
            patch.customElement = true;
          }
          if (Object.keys(patch).length > 0) {
            byDeclaration[`${module.path}#${declaration.name}`] = patch;
          }
        }
      }
      return { byDeclaration };
    },
  };
}

function getExportName(node: ts.ClassDeclaration): string | undefined {
  const modifiers = getModifiers(node);
  if (!modifiers?.some((m) => m.kind === api.SyntaxKind.ExportKeyword)) return undefined;
  if (modifiers.some((m) => m.kind === api.SyntaxKind.DefaultKeyword)) return "default";
  return node.name?.text;
}

type LitMixin = { members: ClassFragment["members"]; exportName?: string };

function addMixinFragments(fragment: ManifestFragment, mixins: Map<string, LitMixin>): void {
  for (const [name, mixin] of mixins) {
    if (fragment[name]) continue;
    fragment[name] = {
      name,
      kind: "mixin",
      customElement: false,
      exportName: mixin.exportName,
      members: mixin.members?.map(({ inheritedFrom: _inheritedFrom, ...member }) => member),
      parameters: [{ name: "superClass" }],
    };
  }
}

function resolveLitMixin(
  name: string,
  anchor: ts.ClassLikeDeclaration,
  context: FileContext,
  mixins: Map<string, LitMixin>,
  resolving: Set<string>,
  mixinResults: WeakMap<ts.Declaration, LitMixin | undefined>,
): LitMixin | undefined {
  const existing = mixins.get(name);
  if (existing) return existing;
  if (resolving.has(name)) return undefined;
  resolving.add(name);

  const identifier = findMixinIdentifier(anchor, name);
  const symbol = identifier ? context.checker.getSymbolAtLocation(identifier) : undefined;
  const resolvedSymbol =
    symbol && symbol.flags & SymbolFlags.Alias ? context.checker.getAliasedSymbol(symbol) : symbol;
  const declaration = symbolDeclarations(resolvedSymbol, [
    api.SyntaxKind.FunctionDeclaration,
    api.SyntaxKind.VariableDeclaration,
  ]).find(
    (candidate) => api.isFunctionDeclaration(candidate) || api.isVariableDeclaration(candidate),
  );
  if (declaration && mixinResults.has(declaration)) {
    const cached = mixinResults.get(declaration);
    if (cached) mixins.set(name, cached);
    resolving.delete(name);
    return cached;
  }
  const implementation = declaration ? findMixinImplementation(declaration) : undefined;
  if (!declaration || !implementation) {
    if (declaration) mixinResults.set(declaration, undefined);
    resolving.delete(name);
    return undefined;
  }

  const sourceFile = implementation.getSourceFile();
  const mixinContext: FileContext = {
    filePath: sourceFile.fileName,
    sourceText: sourceFile.getFullText(),
    sourceFile,
    checker: context.checker,
    typescript: context.typescript,
    typeParsing: context.typeParsing,
  };
  const nestedNames = getLitMixinNames(implementation);
  const nestedMembers = nestedNames.flatMap((nestedName) => {
    const nested = resolveLitMixin(
      nestedName,
      implementation,
      mixinContext,
      mixins,
      resolving,
      mixinResults,
    );
    return nested?.members ? [nested.members] : [];
  });
  const ownMembers = mergeLitMembers(
    filterLitMembers(detectClassMembers(implementation, mixinContext)),
    getDecoratedProperties(implementation, mixinContext),
    getStaticPropertyMetadata(implementation),
  );
  const members = mergeLitMembers(...nestedMembers, ownMembers)?.map((member) => ({
    ...member,
    inheritedFrom: member.inheritedFrom ?? {
      name,
      module: sourceFile.fileName,
    },
  }));
  if (!members?.length) {
    mixinResults.set(declaration, undefined);
    resolving.delete(name);
    return undefined;
  }

  const declarationModifiers =
    getModifiers(declaration) !== undefined ? getModifiers(declaration) : undefined;
  const result: LitMixin = {
    members,
    exportName: declarationModifiers?.some(
      (modifier) => modifier.kind === api.SyntaxKind.ExportKeyword,
    )
      ? name
      : undefined,
  };
  mixins.set(name, result);
  mixinResults.set(declaration, result);
  resolving.delete(name);
  return result;
}

function findMixinIdentifier(
  node: ts.ClassLikeDeclaration,
  name: string,
): ts.Identifier | undefined {
  const heritage = node.heritageClauses?.find(
    (clause) => clause.token === api.SyntaxKind.ExtendsKeyword,
  );
  let result: ts.Identifier | undefined;
  function visit(expression: ts.Expression) {
    if (result) return;
    if (api.isCallExpression(expression)) {
      if (api.isIdentifier(expression.expression) && expression.expression.text === name) {
        result = expression.expression;
        return;
      }
      for (const argument of expression.arguments) {
        if (api.isExpression(argument)) visit(argument);
      }
    }
  }
  const expression = (heritage?.types[0] as ts.ExpressionWithTypeArguments)?.expression;
  if (expression) visit(expression);
  return result;
}

function findMixinImplementation(
  declaration: ts.FunctionDeclaration | ts.VariableDeclaration,
): ts.ClassDeclaration | ts.ClassExpression | undefined {
  const callable = api.isFunctionDeclaration(declaration)
    ? declaration
    : declaration.initializer &&
        (api.isArrowFunction(declaration.initializer) ||
          api.isFunctionExpression(declaration.initializer))
      ? declaration.initializer
      : undefined;
  if (!callable || callable.parameters.length === 0) return undefined;
  const parameterName = callable.parameters[0].name.getText();
  let implementation: ts.ClassDeclaration | ts.ClassExpression | undefined;
  function visit(node: ts.Node) {
    if (implementation) return;
    if (api.isClassDeclaration(node) || api.isClassExpression(node)) {
      const heritage = node.heritageClauses?.find(
        (clause) => clause.token === api.SyntaxKind.ExtendsKeyword,
      );
      if (
        heritage?.types[0] &&
        expressionContainsIdentifier(
          (heritage.types[0] as ts.ExpressionWithTypeArguments).expression,
          parameterName,
        )
      ) {
        implementation = node;
        return;
      }
    }
    node.forEachChild(visit);
  }
  if (callable.body) callable.body.forEachChild(visit);
  return implementation;
}

function expressionContainsIdentifier(expression: ts.Expression, name: string): boolean {
  if (api.isIdentifier(expression)) return expression.text === name;
  let found = false;
  expression.forEachChild((child) => {
    if (!found && api.isExpression(child)) found = expressionContainsIdentifier(child, name);
  });
  return found;
}

function getLitMixinNames(node: ts.ClassLikeDeclaration, checker?: Checker): string[] {
  const names: string[] = [];
  const heritage = node.heritageClauses?.find(
    (clause) => clause.token === api.SyntaxKind.ExtendsKeyword,
  );
  const visit = (expression: ts.Expression) => {
    if (!api.isCallExpression(expression)) return;
    if (api.isIdentifier(expression.expression) && expression.expression.text !== "LitElement") {
      names.push(expression.expression.text);
    }
    for (const argument of expression.arguments) {
      if (api.isCallExpression(argument)) {
        visit(argument);
      } else if (checker && api.isIdentifier(argument) && argument.text !== "LitElement") {
        const symbol = checker.getSymbolAtLocation(argument);
        const resolved =
          symbol && symbol.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
        const declaration = symbolDeclarations(resolved, [api.SyntaxKind.ClassDeclaration]).find(
          api.isClassDeclaration,
        );
        if (declaration) {
          const base = declaration.heritageClauses?.find(
            (clause) => clause.token === api.SyntaxKind.ExtendsKeyword,
          );
          if (base?.types[0]) visit((base.types[0] as ts.ExpressionWithTypeArguments).expression);
        }
      }
    }
  };
  const expression = (heritage?.types[0] as ts.ExpressionWithTypeArguments)?.expression;
  if (expression) visit(expression);
  return [...new Set(names)];
}

function getLitBaseClassMembers(
  node: ts.ClassDeclaration,
  context: FileContext,
  mixins: Map<string, LitMixin>,
  baseMemberResults: WeakMap<ts.ClassDeclaration, ClassFragment["members"]>,
  mixinResults: WeakMap<ts.Declaration, LitMixin | undefined>,
): ClassFragment["members"] {
  if (baseMemberResults.has(node)) return baseMemberResults.get(node);

  const heritage = node.heritageClauses?.find(
    (clause) => clause.token === api.SyntaxKind.ExtendsKeyword,
  );
  const baseMembers: ClassFragment["members"][] = [];

  function visit(expression: ts.Expression) {
    if (api.isCallExpression(expression)) {
      for (const argument of expression.arguments) visit(argument);
      return;
    }
    if (!api.isIdentifier(expression) || expression.text === "LitElement") return;
    const symbol = context.checker.getSymbolAtLocation(expression);
    const resolved =
      symbol && symbol.flags & SymbolFlags.Alias
        ? context.checker.getAliasedSymbol(symbol)
        : symbol;
    const declaration = symbolDeclarations(resolved, [api.SyntaxKind.ClassDeclaration]).find(
      api.isClassDeclaration,
    );
    if (!declaration) return;

    const nestedMembers = getLitMixinNames(declaration, context.checker).flatMap((name) => {
      const mixin = resolveLitMixin(name, declaration, context, mixins, new Set(), mixinResults);
      return mixin?.members ? [mixin.members] : [];
    });
    const ownMembers = mergeLitMembers(
      filterLitMembers(detectClassMembers(declaration, context)),
      getDecoratedProperties(declaration, context),
      getStaticPropertyMetadata(declaration),
    );
    const members = mergeLitMembers(...nestedMembers, ownMembers);
    if (members) {
      const baseName = declaration.name?.text ?? expression.getText();
      baseMembers.push(
        members.map((member) => ({
          ...member,
          inheritedFrom: member.inheritedFrom ?? {
            name: baseName,
            module: declaration.getSourceFile().fileName,
          },
        })),
      );
    }
  }

  const expression = (heritage?.types[0] as ts.ExpressionWithTypeArguments)?.expression;
  if (expression) visit(expression);
  const result = mergeLitMembers(...baseMembers);
  baseMemberResults.set(node, result);
  return result;
}

function getLitSuperclass(
  node: ts.ClassDeclaration,
  checker: Checker,
): { name: string; module?: string } {
  const heritage = node.heritageClauses?.find(
    (clause) => clause.token === api.SyntaxKind.ExtendsKeyword,
  );
  const expression = (heritage?.types[0] as ts.ExpressionWithTypeArguments)?.expression;

  if (!expression || api.isCallExpression(expression)) {
    return { name: "LitElement", module: "lit" };
  }

  const name = expression.getText();
  if (name === "LitElement") return { name, module: "lit" };
  if (!api.isIdentifier(expression)) return { name, module: "lit" };

  const symbol = checker.getSymbolAtLocation(expression);
  const resolved =
    symbol && symbol.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  const declaration = symbolDeclarations(resolved, [api.SyntaxKind.ClassDeclaration]).find(
    api.isClassDeclaration,
  );
  if (!declaration?.name) return { name, module: "lit" };

  return {
    name: declaration.name.text,
    module: declaration.getSourceFile().fileName,
  };
}

function extendsLitElement(node: ts.ClassDeclaration, checker: Checker): boolean {
  return inheritsFrom(
    node,
    checker,
    ({ expression }) => api.isIdentifier(expression) && expression.text === "LitElement",
  );
}

/** Detects `@property({...})` and `@state()` fields and accessors. */
function getDecoratedProperties(
  node: ts.ClassLikeDeclaration,
  context: FileContext,
): ClassFragment["members"] {
  const members: NonNullable<ClassFragment["members"]> = [];

  for (const member of node.members) {
    if (
      !api.isPropertyDeclaration(member) &&
      !api.isGetAccessorDeclaration(member) &&
      !api.isSetAccessorDeclaration(member)
    )
      continue;
    const decorators = getDecorators(member) ?? [];

    const propertyDecorator = decorators.find((d) => {
      const name = getDecoratorName(d, node.getSourceFile());
      return [
        "property",
        "state",
        "internalProperty",
        "query",
        "queryAll",
        "queryAsync",
        "queryAssignedElements",
        "queryAssignedNodes",
      ].includes(name ?? "");
    });
    if (!propertyDecorator) continue;

    const decoratorName = getDecoratorName(propertyDecorator, node.getSourceFile());
    const isInternal = [
      "state",
      "internalProperty",
      "query",
      "queryAll",
      "queryAsync",
      "queryAssignedElements",
      "queryAssignedNodes",
    ].includes(decoratorName ?? "");
    const options = getDecoratorOptions(propertyDecorator);
    const nameText = member.name.getText();
    const { description, doc: memberDoc } = getDecoratedPropertyDocumentation(member, node);
    if (memberDoc.internal) continue;
    const modifiers = getModifiers(member);
    const typeNode = getDecoratedPropertyTypeNode(member, node);
    const typeSource = api.isPropertyDeclaration(member) ? member : typeNode;
    const typeText = getNodeTypeText(typeSource, context.checker);
    const parsedTypeText = shouldParseDecoratedType(member, modifiers, context.typeParsing)
      ? getParsedTypeText(typeSource, context.checker)
      : undefined;
    const readonly = api.isGetAccessorDeclaration(member)
      ? !hasMatchingSetter(member, node) || undefined
      : modifiers?.some((mod) => mod.kind === api.SyntaxKind.ReadonlyKeyword) || undefined;

    members.push({
      name: nameText,
      kind: "field",
      type: typeText,
      parsedType:
        parsedTypeText &&
        !areTypeTextsEquivalent(parsedTypeText, typeText, {
          ignoreUndefined: true,
        })
          ? parsedTypeText
          : undefined,
      description,
      summary: memberDoc.summary,
      deprecated: memberDoc.deprecated,
      privacy: getPrivacy(modifiers),
      static: modifiers?.some((mod) => mod.kind === api.SyntaxKind.StaticKeyword) || undefined,
      readonly,
      internal: isInternal || memberDoc.internal || undefined,
      attribute:
        isInternal || options.noAttribute
          ? undefined
          : (options.attribute ?? memberDoc.attribute ?? nameText),
      reflects: options.reflect ?? memberDoc.reflects,
      default:
        memberDoc.default ??
        (api.isPropertyDeclaration(member)
          ? getLiteralDefaultText(member.initializer, context.checker)
          : undefined),
    });
  }

  return members;
}

function shouldParseDecoratedType(
  member: ts.PropertyDeclaration | ts.GetAccessorDeclaration | ts.SetAccessorDeclaration,
  modifiers: readonly ts.Modifier[] | undefined,
  mode: FileContext["typeParsing"],
): boolean {
  if (mode === "none") return false;
  if (mode === "all") return true;
  return !modifiers?.some(
    (modifier) =>
      modifier.kind === api.SyntaxKind.PrivateKeyword ||
      modifier.kind === api.SyntaxKind.ProtectedKeyword ||
      modifier.kind === api.SyntaxKind.StaticKeyword,
  );
}

type DecoratedMemberDeclaration =
  | ts.PropertyDeclaration
  | ts.GetAccessorDeclaration
  | ts.SetAccessorDeclaration;

/** Finds the other half of a get/set pair declared in the same class. */
function getAccessorPair(
  member: DecoratedMemberDeclaration,
  owner: ts.ClassLikeDeclaration,
): { getter?: ts.GetAccessorDeclaration; setter?: ts.SetAccessorDeclaration } | undefined {
  if (api.isPropertyDeclaration(member)) return undefined;

  const memberName = member.name.getText();
  const isStatic = hasStaticModifier(member);
  let getter: ts.GetAccessorDeclaration | undefined = api.isGetAccessorDeclaration(member)
    ? member
    : undefined;
  let setter: ts.SetAccessorDeclaration | undefined = api.isSetAccessorDeclaration(member)
    ? member
    : undefined;

  for (const candidate of owner.members) {
    if (!api.isGetAccessorDeclaration(candidate) && !api.isSetAccessorDeclaration(candidate))
      continue;
    if (candidate.name.getText() !== memberName || hasStaticModifier(candidate) !== isStatic)
      continue;
    if (api.isGetAccessorDeclaration(candidate)) getter ??= candidate;
    else setter ??= candidate;
  }

  return { getter, setter };
}

function hasStaticModifier(node: ts.Node): boolean {
  return !!getModifiers(node)?.some((modifier) => modifier.kind === api.SyntaxKind.StaticKeyword);
}

function getDecoratedPropertyTypeNode(
  member: DecoratedMemberDeclaration,
  owner: ts.ClassLikeDeclaration,
): ts.Node {
  if (api.isPropertyDeclaration(member)) return member;

  const pair = getAccessorPair(member, owner);
  if (pair?.getter?.type) return pair.getter.type;

  const parameter = pair?.setter?.parameters[0];
  if (parameter?.type) return parameter.type;

  return pair?.getter ?? parameter ?? member;
}

function hasMatchingSetter(
  getter: ts.GetAccessorDeclaration,
  owner: ts.ClassLikeDeclaration,
): boolean {
  return !!getAccessorPair(getter, owner)?.setter;
}

/**
 * Lit properties are often documented on the getter while the decorator sits
 * on the setter (or the reverse). Merge both declarations so descriptions and
 * `@attr` / `@default` tags survive regardless of which side carries them.
 */
function getDecoratedPropertyDocumentation(
  member: DecoratedMemberDeclaration,
  owner: ts.ClassLikeDeclaration,
): { description?: string; doc: ParsedJSDocMemberInfo } {
  const ownDoc = parseCemMemberTags(member);
  const ownDescription = getJSDocInfo(member).description;
  const pair = getAccessorPair(member, owner);
  const counterpart = pair && (pair.getter === member ? pair.setter : pair.getter);
  if (!counterpart) return { description: ownDescription || undefined, doc: ownDoc };

  const counterpartDoc = parseCemMemberTags(counterpart);
  return {
    description: ownDescription || getJSDocInfo(counterpart).description || undefined,
    doc: {
      attribute: ownDoc.attribute ?? counterpartDoc.attribute,
      attributeFromFieldName:
        ownDoc.attributeFromFieldName ?? counterpartDoc.attributeFromFieldName,
      reflects: ownDoc.reflects ?? counterpartDoc.reflects,
      internal: ownDoc.internal || counterpartDoc.internal,
      default: ownDoc.default ?? counterpartDoc.default,
      summary: ownDoc.summary ?? counterpartDoc.summary,
      deprecated: ownDoc.deprecated ?? counterpartDoc.deprecated,
      customJsDocTags: ownDoc.customJsDocTags?.length
        ? ownDoc.customJsDocTags
        : counterpartDoc.customJsDocTags,
    },
  };
}

function mergeLitMembers(...sources: ClassFragment["members"][]): ClassFragment["members"] {
  const byName = new Map<string, NonNullable<ClassFragment["members"]>[number]>();
  for (const source of sources) {
    for (const member of source ?? [])
      byName.set(member.name, { ...byName.get(member.name), ...member });
  }
  return byName.size ? [...byName.values()] : undefined;
}

type LitPropertyOptions = {
  attribute?: string;
  noAttribute?: boolean;
  reflect?: boolean;
  type?: string;
};

function getDecoratorName(decorator: ts.Decorator, sourceFile: ts.SourceFile): string | undefined {
  const expression = api.isCallExpression(decorator.expression)
    ? decorator.expression.expression
    : decorator.expression;
  if (!api.isIdentifier(expression)) return undefined;

  const names = decoratorNameCache.get(sourceFile) ?? new Map<string, string | undefined>();
  if (names.has(expression.text)) return names.get(expression.text);

  for (const statement of sourceFile.statements) {
    if (!api.isImportDeclaration(statement) || !api.isStringLiteral(statement.moduleSpecifier))
      continue;
    const moduleName = statement.moduleSpecifier.text;
    if (moduleName !== "lit" && moduleName !== "lit/decorators.js") continue;
    const named = statement.importClause?.namedBindings;
    if (!named || !api.isNamedImports(named)) continue;
    const imported = named.elements.find((element) => element.name.text === expression.text);
    if (imported) {
      const name = imported.propertyName?.text ?? imported.name.text;
      names.set(expression.text, name);
      decoratorNameCache.set(sourceFile, names);
      return name;
    }
  }

  names.set(expression.text, expression.text);
  decoratorNameCache.set(sourceFile, names);
  return expression.text;
}

function getDecoratorOptions(decorator: ts.Decorator): LitPropertyOptions {
  if (!api.isCallExpression(decorator.expression)) return {};
  const options = decorator.expression.arguments[0];
  if (!options || !api.isObjectLiteralExpression(options)) return {};

  const result: LitPropertyOptions = {};
  for (const property of options.properties) {
    if (!api.isPropertyAssignment(property) || !api.isIdentifier(property.name)) continue;
    const name = property.name.text;
    if (name === "attribute") {
      if (property.initializer.kind === api.SyntaxKind.FalseKeyword) {
        result.noAttribute = true;
        continue;
      }
      if (api.isStringLiteralLikeNode(property.initializer))
        result.attribute = property.initializer.text;
    } else if (name === "reflect" && property.initializer.kind === api.SyntaxKind.TrueKeyword) {
      result.reflect = true;
    } else if (name === "type") {
      result.type = getLitTypeText(property.initializer);
    }
  }
  return result;
}

function getStaticPropertyMetadata(node: ts.ClassLikeDeclaration): ClassFragment["members"] {
  const properties = node.members.find(
    (member): member is ts.PropertyDeclaration | ts.GetAccessorDeclaration =>
      (api.isPropertyDeclaration(member) || api.isGetAccessorDeclaration(member)) &&
      member.name.getText() === "properties" &&
      !!getModifiers(member)?.some((modifier) => modifier.kind === api.SyntaxKind.StaticKeyword),
  );
  if (!properties) return undefined;
  const initializer = api.isPropertyDeclaration(properties)
    ? properties.initializer
    : properties?.body?.statements.find(api.isReturnStatement)?.expression;
  if (!initializer || !api.isObjectLiteralExpression(initializer)) return undefined;
  const constructorDefaults = getConstructorPropertyDefaults(node);

  const members: NonNullable<ClassFragment["members"]> = [];
  for (const property of initializer.properties) {
    if (!api.isPropertyAssignment(property) || !property.name) continue;
    const name = property.name.getText().replace(/^['"]|['"]$/g, "");
    if (!api.isObjectLiteralExpression(property.initializer)) continue;

    const options = getObjectOptions(property.initializer);
    members.push({
      name,
      kind: "field",
      type: options.type,
      attribute: options.noAttribute ? undefined : (options.attribute ?? name),
      reflects: options.reflect,
      default: options.default ?? constructorDefaults.get(name),
    });
  }
  return members;
}

function getConstructorPropertyDefaults(node: ts.ClassLikeDeclaration): Map<string, string> {
  const defaults = new Map<string, string>();
  const constructor = node.members.find(api.isConstructorDeclaration);
  for (const statement of constructor?.body?.statements ?? []) {
    if (!api.isExpressionStatement(statement) || !api.isBinaryExpression(statement.expression))
      continue;
    const assignment = statement.expression;
    if (assignment.operatorToken.kind !== api.SyntaxKind.EqualsToken) continue;
    if (
      !api.isPropertyAccessExpression(assignment.left) ||
      assignment.left.expression.kind !== api.SyntaxKind.ThisKeyword
    )
      continue;
    defaults.set(assignment.left.name.text, assignment.right.getText());
  }
  return defaults;
}

function getObjectOptions(
  object: ts.ObjectLiteralExpression,
): LitPropertyOptions & { default?: string } {
  const result: LitPropertyOptions & { default?: string } = {};
  for (const property of object.properties) {
    if (!api.isPropertyAssignment(property) || !api.isIdentifier(property.name)) continue;
    const name = property.name.text;
    if (name === "attribute") {
      if (property.initializer.kind === api.SyntaxKind.FalseKeyword) {
        result.noAttribute = true;
        continue;
      }
      if (api.isStringLiteralLikeNode(property.initializer))
        result.attribute = property.initializer.text;
    } else if (name === "reflect" && property.initializer.kind === api.SyntaxKind.TrueKeyword) {
      result.reflect = true;
    } else if (name === "type") {
      result.type = getLitTypeText(property.initializer);
    }
  }
  return result;
}

function getLitTypeText(node: ts.Expression): string | undefined {
  const name = node.getText();
  return (
    (
      {
        String: "string",
        Number: "number",
        Boolean: "boolean",
        Object: "object",
        Array: "array",
      } as Record<string, string>
    )[name] ?? name
  );
}

function getCustomElementTagName(node: ts.ClassDeclaration): string | undefined {
  for (const decorator of getDecorators(node) ?? []) {
    if (
      getDecoratorName(decorator, node.getSourceFile()) !== "customElement" ||
      !api.isCallExpression(decorator.expression)
    )
      continue;
    const tag = decorator.expression.arguments[0];
    if (tag && api.isStringLiteralLikeNode(tag)) return tag.text;
  }
  return undefined;
}

function hasCustomElementDecorator(node: ts.ClassDeclaration): boolean {
  return (getDecorators(node) ?? []).some(
    (decorator) => getDecoratorName(decorator, node.getSourceFile()) === "customElement",
  );
}

function filterLitMembers(members: ClassFragment["members"]): ClassFragment["members"] {
  const frameworkMembers = new Set([
    "properties",
    "styles",
    "render",
    "connectedCallback",
    "disconnectedCallback",
    "attributeChangedCallback",
    "adoptedCallback",
    "shouldUpdate",
    "willUpdate",
    "update",
    "updated",
    "firstUpdated",
    "performUpdate",
    "getUpdateComplete",
    "requestUpdate",
    "scheduleUpdate",
    "createRenderRoot",
    "controllers",
    "addController",
    "removeController",
    "hostConnected",
    "hostDisconnected",
  ]);
  const filtered = members?.filter((member) => !frameworkMembers.has(member.name));
  return filtered?.length ? filtered : undefined;
}

function getPrivacy(
  modifiers: readonly ts.Modifier[] | undefined,
): "public" | "private" | "protected" | undefined {
  if (!modifiers) return undefined;
  if (modifiers.some((m) => m.kind === api.SyntaxKind.PrivateKeyword)) return "private";
  if (modifiers.some((m) => m.kind === api.SyntaxKind.ProtectedKeyword)) return "protected";
  if (modifiers.some((m) => m.kind === api.SyntaxKind.PublicKeyword)) return "public";
  return undefined;
}

function applyMemberToAttributeLinks(
  classFragment: ManifestFragment[string],
  classDoc: {
    properties?: Array<{ name: string; description?: string; type?: string }>;
  },
) {
  if (!classFragment.members) return;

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
    const m = member as Record<string, unknown>;
    const attr = typeof m.attribute === "string" ? m.attribute : undefined;
    if (!attr) continue;
    const attrs = (classFragment.attributes ??= []);
    let existingAttr = attrs.find((a) => a.name === attr);
    if (!existingAttr) {
      existingAttr = { name: attr };
      attrs.push(existingAttr);
    }
    existingAttr.type = existingAttr.type ?? (typeof m.type === "string" ? m.type : undefined);
    (existingAttr as Record<string, unknown>).parsedType =
      (existingAttr as Record<string, unknown>).parsedType ??
      (typeof m.parsedType === "string" ? m.parsedType : undefined);
    existingAttr.description = existingAttr.description ?? member.description;
    (existingAttr as Record<string, unknown>).default =
      (existingAttr as Record<string, unknown>).default ??
      (typeof m.default === "string" ? m.default : undefined);
    (existingAttr as Record<string, unknown>).fieldName =
      (existingAttr as Record<string, unknown>).fieldName ?? member.name;
  }
}

function mergeCssProperties(
  a: ClassFragment["cssProperties"],
  b: ClassFragment["cssProperties"],
): ClassFragment["cssProperties"] {
  const merged = new Map<string, NonNullable<ClassFragment["cssProperties"]>[number]>();
  for (const item of a ?? []) merged.set(item.name, item);
  for (const item of b ?? []) merged.set(item.name, { ...merged.get(item.name), ...item });
  return merged.size ? [...merged.values()] : undefined;
}

function mergeCssParts(
  a: ClassFragment["cssParts"],
  b: ClassFragment["cssParts"],
): ClassFragment["cssParts"] {
  const merged = new Map<string, NonNullable<ClassFragment["cssParts"]>[number]>();
  for (const item of a ?? []) merged.set(item.name, item);
  for (const item of b ?? []) merged.set(item.name, { ...merged.get(item.name), ...item });
  return merged.size ? [...merged.values()] : undefined;
}

function mergeSlots(
  discovered: ClassFragment["slots"],
  jsdoc: ClassFragment["slots"],
): ClassFragment["slots"] {
  const merged = new Map<string, NonNullable<ClassFragment["slots"]>[number]>();
  for (const slot of discovered ?? []) merged.set(slot.name, slot);
  for (const slot of jsdoc ?? []) merged.set(slot.name, { ...merged.get(slot.name), ...slot });
  return merged.size ? [...merged.values()] : undefined;
}

function extractCssCustomProps(
  node: ts.ClassDeclaration,
  checker: Checker,
): ClassFragment["cssProperties"] {
  const stylesMember = node.members.find((m): m is ts.PropertyDeclaration => {
    if (!api.isPropertyDeclaration(m) || m.name.getText() !== "styles") return false;
    const modifiers = getModifiers(m);
    return modifiers?.some((mod) => mod.kind === api.SyntaxKind.StaticKeyword) ?? false;
  });
  if (!stylesMember) return undefined;

  const properties = parseCssMetadata(stylesMember.getText()) ?? [];
  const initializer = stylesMember.initializer;
  if (!initializer) return properties.length ? properties : undefined;

  const symbol = api.isIdentifier(initializer)
    ? checker.getSymbolAtLocation(initializer)
    : undefined;
  const resolvedSymbol =
    symbol && symbol.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;

  for (const declaration of symbolDeclarations(resolvedSymbol, [
    api.SyntaxKind.VariableDeclaration,
  ])) {
    if (!api.isVariableDeclaration(declaration) || !declaration.initializer) continue;
    properties.push(...(parseCssMetadata(declaration.initializer.getText()) ?? []));
  }

  const byName = new Map(properties.map((property) => [property.name, property]));
  return byName.size ? [...byName.values()] : undefined;
}
