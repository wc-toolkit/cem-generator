import { Component, Prop, h } from "@stencil/core";

@Component({ tag: "stencil-counter", shadow: true, styles: `:host { display: flex; }` })
export class StencilCounter {
  @Prop() start: number = 0;
  render() {
    return <p>count: {this.start}</p>;
  }
}
