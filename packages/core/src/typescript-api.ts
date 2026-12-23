import * as ts from "tsrs/ast";
import * as is from "tsrs/ast/is";
import {
  isBigIntLiteralType,
  isBooleanLiteralType,
  isClassOrInterfaceType,
  isConditionalType,
  isErrorType,
  isIndexType,
  isIndexedAccessType,
  isIntersectionType,
  isIntrinsicType,
  isLiteralType,
  isNumberLiteralType,
  isObjectType,
  isStringLiteralType,
  isStringMappingType,
  isSubstitutionType,
  isTemplateLiteralType,
  isTupleType,
  isTupleTypeTarget,
  isTypeParameter,
  isTypeReference,
  isUnionType,
  isUniqueESSymbolType,
} from "tsrs/sync";
import { ObjectFlags, SymbolFlags, TypeFlags } from "tsrs/sync";
import type { TypeScriptApi } from "./types.js";

export { ObjectFlags, SymbolFlags, TypeFlags };

export {
  isBigIntLiteralType,
  isBooleanLiteralType,
  isClassOrInterfaceType,
  isConditionalType,
  isErrorType,
  isIndexType,
  isIndexedAccessType,
  isIntersectionType,
  isIntrinsicType,
  isLiteralType,
  isNumberLiteralType,
  isObjectType,
  isStringLiteralType,
  isStringMappingType,
  isSubstitutionType,
  isTemplateLiteralType,
  isTupleType,
  isTupleTypeTarget,
  isTypeParameter,
  isTypeReference,
  isUnionType,
  isUniqueESSymbolType,
};

/** Type guards from `tsrs/sync`, which test a `Type` (for example `checker.getTypeAtLocation`). */
export const typeGuards = {
  isBigIntLiteralType,
  isBooleanLiteralType,
  isClassOrInterfaceType,
  isConditionalType,
  isErrorType,
  isIndexType,
  isIndexedAccessType,
  isIntersectionType,
  isIntrinsicType,
  isLiteralType,
  isNumberLiteralType,
  isObjectType,
  isStringLiteralType,
  isStringMappingType,
  isSubstitutionType,
  isTemplateLiteralType,
  isTupleType,
  isTupleTypeTarget,
  isTypeParameter,
  isTypeReference,
  isUnionType,
  isUniqueESSymbolType,
};

/** Flag enums from `tsrs/sync`, for checks the type guards don't cover (for example `symbol.flags & SymbolFlags.Alias`). */
export const checkerFlags = { SymbolFlags, TypeFlags, ObjectFlags };

/**
 * The TypeScript API handed to plugins as `context.typescript`: AST node factories, AST
 * guards, type guards, and flag enums from the one `tsrs` copy that cem-generator uses.
 */
export const typescriptApi: TypeScriptApi = { ...ts, ...is, ...typeGuards, ...checkerFlags };
