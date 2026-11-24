declare class FASTElement extends HTMLElement {
  static define(options: { name: string }): void;
}

export class FastCounter extends FASTElement {
  start = 0;
}
FastCounter.define({ name: "fast-counter" });
