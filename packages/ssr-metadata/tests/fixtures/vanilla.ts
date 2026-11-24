export class MyCard extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `<my-child></my-child><x-unknown></x-unknown>`;
  }
}
customElements.define("my-card", MyCard);
