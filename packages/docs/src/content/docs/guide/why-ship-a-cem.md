---
title: Why Ship a CEM?
description: Why a Custom Elements Manifest is one of the most useful things a web component library can publish alongside its components.
---

Besides your components, the **Custom Elements Manifest (CEM)** is the most important thing you can ship in a web component library. It is a standardized JSON file that describes every custom element in your package: tag names, attributes, properties, methods, events, slots, CSS parts, CSS custom properties, and more.

Shipping that file means your consumers, and the tools they use, no longer have to guess how your components work by reading source or trial and error.

## What a CEM contains

The [Custom Elements Manifest schema](https://github.com/webcomponents/custom-elements-manifest) serializes everything about your components into one `custom-elements.json` file:

- Tag names and the classes that define them
- Attributes, properties, and the types they accept
- Methods and their signatures
- Events, slots, CSS parts, CSS custom properties, and custom states
- Descriptions, deprecation notices, and other JSDoc metadata

Because the format is a shared standard, any tool that understands the schema can use your manifest without custom work on your end.

## Why your users need it

### Documentation

A CEM can power API reference pages that are always in sync with the code. Adobe's [Spectrum Web Components](https://opensource.adobe.com/spectrum-web-components/components/badge/api/) documentation is an example of API docs generated from component metadata rather than written by hand.

### Editor and IDE support

Editors can read the manifest to offer autocomplete, hover documentation, and attribute suggestions inside HTML and templates. Tooling such as VS Code and JetBrains IDE integrations can use the same file your docs use.

### Framework integrations

Teams rarely use a library in only one framework. Your React team, Vue team, and Svelte team may each need something different. When your library ships a CEM, those teams can generate their own framework wrappers or type definitions without waiting for you to build and publish them.

This matters in practice. A team that needed Shoelace components to render safely during server-side rendering in Next.js was able to generate SSR-safe React wrappers from the CEM that Shoelace ships, instead of waiting on a fix in the official wrappers.

### Stories

Storybook uses the manifest to build stories for your components, so controls, argument tables, and docs pages reflect the same metadata your consumers see.

### Custom tooling

Your consumers may have needs you did not anticipate: a linter rule, a code generator, an internal design-system audit, or a migration script. The CEM gives them a stable, documented input for building that tooling.

## Ship it with your package

A manifest is most useful when consumers can find it. Two practices help:

1. **Publish the file** in your npm package, not just in your repository.
2. **Reference it from `package.json`** with the `customElements` field so tools can locate it automatically:

   ```json
   {
     "name": "@acme/components",
     "customElements": "dist/custom-elements.json"
   }
   ```

Generate the manifest as part of your build so it never falls behind the source.

## What a CEM enables

Once your library ships a manifest, these capabilities become available. The [Web Components Toolkit](https://wc-toolkit.com) provides tools for each one:

- **Editor support:** autocomplete, hover documentation, and validation in [VS Code](https://wc-toolkit.com/integrations/vscode/), [JetBrains IDEs](https://wc-toolkit.com/integrations/jetbrains/), [Neovim](https://wc-toolkit.com/integrations/neovim/), and [Zed](https://wc-toolkit.com/integrations/zed/). The language server is currently in alpha.
- **Framework wrappers and types:** [React](https://wc-toolkit.com/integrations/react/) and [Vue.js](https://wc-toolkit.com/integrations/vuejs/) wrappers and types, [Svelte](https://wc-toolkit.com/integrations/svelte/) types, [JSX](https://wc-toolkit.com/integrations/jsx/) types, [Angular](https://wc-toolkit.com/integrations/angular/) wrappers, and [ASP.NET Tag Helpers and Blazor](https://wc-toolkit.com/integrations/dotnet/) wrappers.
- **Stories:** Storybook builds controls, argument tables, and docs pages from the manifest.
- **Documentation:** [CEM inheritance](https://wc-toolkit.com/documentation/cem-inheritance/) (inherited members, attributes, and events from parent classes), [JSDoc tags](https://wc-toolkit.com/documentation/jsdoc-tags/), [type parsing](https://wc-toolkit.com/documentation/type-parser/), and [module path resolution](https://wc-toolkit.com/documentation/module-path-resolver/).
- **Adoption:** a [changelog](https://wc-toolkit.com/adoption/changelog/) that detects added, removed, and breaking changes between versions, a [lazy loader](https://wc-toolkit.com/adoption/lazy-loader/) that generates one entry point for on-demand loading, and a [CEM validator](https://wc-toolkit.com/cem-utilities/cem-validator/) that checks your package is set up for consumers.
- **Custom tooling:** [CEM utilities](https://wc-toolkit.com/cem-utilities/overview/) for retrieving and transforming manifest data in your own linters, generators, and audits.

[cem-generator](/guide/why-cem-generator/) produces this file from your TypeScript source and JSDoc, and can run during your build. See [Using in Your Bundler](/guide/bundler/) or the [CLI](/guide/cli/) guide to get started.

## Choosing components with a CEM in mind

When you are choosing a library or framework for authoring custom elements, check whether it can generate a CEM. This is especially important if your components will be used by other teams. A library that cannot produce a manifest pushes that cost onto every consumer who needs one.

## Summary

A Custom Elements Manifest is a low-cost addition to your package that:

- Keeps documentation accurate and close to the code
- Gives editors and IDEs what they need for autocomplete
- Lets consumers generate framework wrappers and types on their own schedule
- Provides a stable input for stories and custom tooling

If other teams will use your components, ship a manifest with them.
