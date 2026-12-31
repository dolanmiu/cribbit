/** The icon sizes Chrome asks an extension for, each drawn from the frog's portrait. */
const iconSizes = [16, 32, 48, 128] as const;

const icons = Object.fromEntries(iconSizes.map((size) => [size, `icons/icon-${size}.png`]));

/**
 * The extension's manifest, written at build time because it names where the
 * web app lives: the connect page there is the only site allowed to message
 * the extension, and only to hand it a sign-in. Its permissions are only what
 * a feature needs: `storage` for the sign-in under way and the crib chosen,
 * `alarms` to check now and then whether a critter is waiting on someone, and
 * `notifications` to say so.
 */
export const manifestFor = (webUrl: string): chrome.runtime.ManifestV3 => {
  return {
    manifest_version: 3,
    name: "PunkTown",
    version: "0.1.0",
    description: "A calmer place to keep up with your agents.",
    icons,
    action: {
      default_popup: "index.html",
      default_title: "PunkTown",
      default_icon: icons,
    },
    background: {
      service_worker: "background.js",
      type: "module",
    },
    permissions: ["alarms", "notifications", "storage"],
    externally_connectable: {
      matches: [`${new URL(webUrl).origin}/*`],
    },
  };
};
