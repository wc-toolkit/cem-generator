import { LitElement } from "lit";
import { MixinOnly } from "./mixin-only-module.js";

/** @tag mixin-only-consumer */
export class MixinOnlyConsumer extends MixinOnly(LitElement) {}
