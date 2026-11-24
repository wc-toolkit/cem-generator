export class MyList extends HTMLElement {
  connectedCallback() {
    const item = document.createElement("li");
    this.shadowRoot!.querySelector("ul")!.appendChild(item);
  }
}
customElements.define("my-list", MyList);
