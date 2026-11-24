/**
 * @slot footer - The panel footer.
 */
export class SlotHelper extends HTMLElement {
  render() {
    return this.hasDefaultSlot() ? "yes" : "no";
  }
}
customElements.define("slot-helper", SlotHelper);
