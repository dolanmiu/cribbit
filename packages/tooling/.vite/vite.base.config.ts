import dts, { type PluginOptions } from "vite-plugin-dts";
import { defineConfig } from "vite";

const dtsOptions: PluginOptions = {
  include: ["src"],
};

export const viteBaseConfig = defineConfig({
  plugins: [dts(dtsOptions)],
});
