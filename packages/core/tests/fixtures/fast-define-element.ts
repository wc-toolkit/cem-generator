declare class FASTElement extends HTMLElement {
  static define(options: { name: string }): void;
}

const CONSTANT_TAG = "fast-constant";

export class FastCard extends FASTElement {}
export class FastConstant extends FASTElement {}

FastCard.define({ name: "fast-card" });
FastConstant.define({ name: CONSTANT_TAG });
