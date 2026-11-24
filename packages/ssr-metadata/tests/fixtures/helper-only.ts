export class HelperOnly extends HTMLElement {
  render() {
    return this.hasDefaultSlot() ? "yes" : "no";
  }
}
customElements.define("helper-only", HelperOnly);
