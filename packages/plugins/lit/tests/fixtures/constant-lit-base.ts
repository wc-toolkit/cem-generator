import { CustomLitBase } from "./custom-lit-base.js";

type Constructor<T> = new (...args: any[]) => T;

function withSignals<T extends Constructor<object>>(superClass: T): T {
  return superClass;
}

const SignalBase = withSignals(
  CustomLitBase as unknown as Constructor<CustomLitBase>,
) as unknown as typeof CustomLitBase;

/** @tag constant-base-element */
export class ConstantBaseElement extends SignalBase {}

// Refers to itself to exercise the cycle guard in `inheritsFrom()`.
const SelfReferencingBase: any = (SelfReferencingBase as any)!;

/** @tag self-referencing-base-element */
export class SelfReferencingBaseElement extends SelfReferencingBase {}
