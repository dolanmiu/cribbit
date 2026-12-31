import { invoke } from "@tauri-apps/api/core";

import { agentKeyFrom, type KeyStore } from "@punktown/crib/keys";

/**
 * The API keys added on this computer, kept by the Rust side in the file its
 * terminals share. A new key passes through the window once, as its person
 * adds it, and never comes back: the Rust side gives it to the agent itself.
 */
export const desktopKeys = (call: typeof invoke = invoke): KeyStore => ({
  list: async () => (await call<unknown[]>("list_agent_keys")).map(agentKeyFrom),
  save: (keys, secrets = {}) => call("save_agent_keys", { keys, secrets }),
});
