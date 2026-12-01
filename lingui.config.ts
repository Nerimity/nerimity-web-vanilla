import { defineConfig } from "@lingui/conf";

export default defineConfig({
  sourceLocale: "en-US",
  locales: ["en-US", "en-GB"],
  compileNamespace: "json",
  orderBy: "origin",
  macro: {
    jsxPackage: ["@lingui/react/macro", "@trans"],
  },
  runtimeConfigModule: {
    i18n: ["@lingui/core", "i18n"],
    Trans: ["@trans-runtime", "Trans"],
  },
  catalogs: [
    {
      path: "src/locales/{locale}/messages",
      include: ["src"],
    },
  ],
});
