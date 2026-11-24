export class AncestorReader extends HTMLElement {
  connectedCallback() {
    const theme = this.closest("[data-theme]");
    this.dataset.theme = theme ? "found" : "none";
  }
}
customElements.define("ancestor-reader", AncestorReader);
