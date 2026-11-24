export class SlotHelper extends HTMLElement {
  protected contentTemplate() {
    return this.hasDefaultSlot() ? "yes" : "no";
  }
  render() {
    return this.contentTemplate();
  }
}
customElements.define("slot-helper", SlotHelper);
