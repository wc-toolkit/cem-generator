declare class SomeOtherBase {}
export class NotAnElement extends SomeOtherBase {
  connectedCallback() {
    document.createElement("div");
  }
}
