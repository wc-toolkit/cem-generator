export class MyChart extends HTMLElement {
  connectedCallback() {
    const observer = new ResizeObserver(() => {});
    observer.observe(this);
  }
}
customElements.define("my-chart", MyChart);
