import type { LitElement } from "lit";

type Constructor<T> = new (...args: any[]) => T;

export function MixinOnly<T extends Constructor<LitElement>>(superClass: T) {
  class MixinOnlyImplementation extends superClass {
    mixinOnlyValue = "mixin-only";
  }
  return MixinOnlyImplementation;
}
