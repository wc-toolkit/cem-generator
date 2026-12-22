import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import logo from "./src/assets/cem-generator-icon.png";

export default defineConfig({
  base: "/",
  integrations: [
    starlight({
      title: "CEM Generator",
      description: "Documentation for the wc-toolkit CEM generator monorepo.",
      head: [
        {
          tag: "meta",
          attrs: {
            name: "twitter:card",
            content: "summary_large_image",
          },
        },
        {
          tag: "meta",
          attrs: {
            property: "og:image",
            content: "https://cem-generator.wc-toolkit.com/cem_generator_banner.png",
          },
        },
        {
          tag: "meta",
          attrs: {
            property: "og:image:alt",
            content: "CEM Generator logo and wordmark",
          },
        },
        {
          tag: "meta",
          attrs: {
            name: "twitter:image",
            content: "https://cem-generator.wc-toolkit.com/cem_generator_banner.png",
          },
        },
        {
          tag: "meta",
          attrs: {
            name: "twitter:image:alt",
            content: "CEM Generator logo and wordmark",
          },
        },
      ],
      logo: {
        src: logo,
        alt: "cem-generator logo",
      },
      favicon: "/cem-generator-icon.png",
      customCss: ["./src/styles/custom.css"],
      sidebar: [
        {
          label: "Guide",
          items: [
            { label: "Overview", link: "/" },
            { label: "Why Ship a CEM?", link: "/guide/why-ship-a-cem/" },
            { label: "Why cem-generator?", link: "/guide/why-cem-generator/" },
            { label: "Documenting Components", link: "/guide/documenting/" },
            { label: "Configuration", link: "/guide/configuration/" },
            { label: "CLI", link: "/guide/cli/" },
            { label: "Programmatic API", link: "/guide/programmatic-api/" },
            { label: "Using in Your Bundler", link: "/guide/bundler/" },
          ],
        },
        {
          label: "Features",
          items: [
            { label: "Vanilla Detection", link: "/guide/features/vanilla-detection/" },
            { label: "JSDoc Tags", link: "/guide/features/jsdoc-tags/" },
            { label: "Sorting", link: "/guide/features/sorting/" },
            { label: "Type Parsing", link: "/guide/features/type-parsing/" },
            { label: "Inheritance", link: "/guide/features/inheritance/" },
            { label: "Module Paths", link: "/guide/features/module-paths/" },
            { label: "Generation Validation", link: "/guide/features/validation/" },
            { label: "CSS-Only Elements", link: "/guide/features/css-only-elements/" },
          ],
        },
        {
          label: "Plugins",
          items: [
            { label: "Overview", link: "/plugins/" },
            { label: "Creating Plugins", link: "/plugins/creating-plugins/" },
            { label: "Lit Plugin", link: "/plugins/lit/" },
            { label: "FAST Plugin", link: "/plugins/fast/" },
            { label: "Preact Plugin", link: "/plugins/preact/" },
            { label: "Vue Plugin", link: "/plugins/vue/" },
            { label: "Solid Plugin", link: "/plugins/solid/" },
            { label: "Svelte Plugin", link: "/plugins/svelte/" },
            { label: "LWC Plugin", link: "/plugins/lwc/" },
            { label: "Stencil Plugin", link: "/plugins/stencil/" },
            { label: "Effect UI Plugin", link: "/plugins/effect-ui/" },
          ],
        },
        {
          label: "Migration",
          items: [
            { label: "Overview", link: "/migration/" },
            { label: "Migrating to 1.0", link: "/migration/v1/" },
          ],
        },
      ],
      social: {
        github: "https://github.com/wc-toolkit",
      },
    }),
  ],
});
