/**
 * Core's components bring their own stylesheets, which the Vite app that
 * renders them bundles. Core itself isn't built with Vite, so it says here
 * that importing one is fine.
 */
declare module "*.css";
