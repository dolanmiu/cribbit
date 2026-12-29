import type * as Preset from "@docusaurus/preset-classic";
import type { Config } from "@docusaurus/types";
import { themes as prismThemes } from "prism-react-renderer";

const repositoryUrl = "https://github.com/dolanmiu/cribbit";

const config: Config = {
  title: "Cribbit",
  tagline: "Your agents, at home.",
  favicon: "img/favicon.svg",

  future: {
    v4: true,
  },

  url: "https://dolanmiu.github.io",
  baseUrl: "/cribbit/",
  organizationName: "dolanmiu",
  projectName: "cribbit",
  trailingSlash: false,

  onBrokenLinks: "throw",

  i18n: {
    defaultLocale: "en-GB",
    locales: ["en-GB"],
  },

  headTags: [
    {
      tagName: "link",
      attributes: { rel: "preconnect", href: "https://fonts.googleapis.com" },
    },
    {
      tagName: "link",
      attributes: {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossorigin: "anonymous",
      },
    },
  ],
  stylesheets: [
    "https://fonts.googleapis.com/css2?family=Libre+Franklin:ital,wght@0,400..700;1,400..700&display=swap",
  ],

  presets: [
    [
      "classic",
      {
        docs: {
          sidebarPath: "./sidebars.ts",
          editUrl: `${repositoryUrl}/tree/master/packages/docs/`,
        },
        // The blog's feeds read pages with cheerio, which can't use the domutils that the root
        // package.json overrides for security. Check it can before turning the blog on.
        blog: false,
        theme: {
          customCss: "./src/css/custom.css",
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    colorMode: {
      respectPrefersColorScheme: true,
    },
    navbar: {
      title: "Cribbit",
      logo: {
        alt: "Cribbit logo",
        src: "img/logo.svg",
      },
      items: [
        {
          type: "docSidebar",
          sidebarId: "docsSidebar",
          position: "left",
          label: "Docs",
        },
        {
          href: "https://www.npmjs.com/package/cribbit",
          label: "npm",
          position: "right",
        },
        {
          href: repositoryUrl,
          label: "GitHub",
          position: "right",
        },
      ],
    },
    footer: {
      style: "dark",
      links: [
        {
          title: "Docs",
          items: [
            { label: "Introduction", to: "/docs/intro" },
            { label: "Getting started", to: "/docs/getting-started" },
            { label: "CLI", to: "/docs/cli" },
          ],
        },
        {
          title: "Project",
          items: [
            { label: "GitHub", href: repositoryUrl },
            { label: "Issues", href: `${repositoryUrl}/issues` },
            { label: "npm", href: "https://www.npmjs.com/package/cribbit" },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} Dolan Miu. MIT licensed. Built with Docusaurus.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
