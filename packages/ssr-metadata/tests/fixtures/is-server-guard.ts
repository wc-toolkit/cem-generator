import { isServer } from "lit";

export class ServerGuarded extends HTMLElement {
  connectedCallback() {
    if (isServer) return;
    this.observer = new ResizeObserver(() => {});
  }
}
customElements.define("server-guarded", ServerGuarded);

export class FeatureGuarded extends HTMLElement {
  connectedCallback() {
    this.observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => {}) : null;
  }
}
customElements.define("feature-guarded", FeatureGuarded);

export class PositiveServerGuard extends HTMLElement {
  connectedCallback() {
    if (!isServer) {
      this.observer = new ResizeObserver(() => {});
    }
  }
}
customElements.define("positive-server-guard", PositiveServerGuard);
