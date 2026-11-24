import { BaseElement } from "./base";
declare const html: (strings: TemplateStringsArray, ...values: unknown[]) => unknown;

export class ChildElement extends BaseElement {
  render() {
    return html`<p>child</p>`;
  }
}
customElements.define("child-element", ChildElement);
