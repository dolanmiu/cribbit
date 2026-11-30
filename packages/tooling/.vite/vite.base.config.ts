import { defineConfig } from "vite";
import dts, { type PluginOptions } from "vite-plugin-dts";

const dtsOptions: PluginOptions = {
  include: ["src"],
};

export const viteBaseConfig = defineConfig({
  plugins: [dts(dtsOptions)],
});
