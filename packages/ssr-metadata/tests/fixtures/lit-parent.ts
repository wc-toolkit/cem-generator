declare class LitElement extends HTMLElement {}
declare const css: (strings: TemplateStringsArray) => unknown;
declare const html: (strings: TemplateStringsArray, ...values: unknown[]) => unknown;

export class MyParent extends LitElement {
  static styles = css`:host { display: block; }`;
  render() {
    return html`<my-child></my-child><sl-button>ok</sl-button><my-parent></my-parent>`;
  }
}
customElements.define("my-parent", MyParent);
