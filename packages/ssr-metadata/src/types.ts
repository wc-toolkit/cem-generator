export type Framework = "lit" | "fast" | "stencil" | "vanilla";

export type DomComplexity = "minimal" | "full" | "client-only";

export interface SsrMetadata {
  framework: Framework;
  domComplexity: DomComplexity;
  dependencies: string[];
  needsLightDomChildren: boolean;
  needsAncestorStack: boolean;
  staticStyles?: string;
}
