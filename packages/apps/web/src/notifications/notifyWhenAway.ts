/** Where someone's choice to be told what critters wait on is kept, on this device. */
const settingKey = "punktown.notifyWhenAway";

/** Whether this browser, or the desktop app's window, can show notifications at all. */
export const canNotify = (): boolean => typeof Notification !== "undefined";

/**
 * Whether to tell of what critters wait on while the meadow is out of sight:
 * only once someone turned it on in Options, on this device, and their
 * browser still lets the meadow, since they can take that back in its
 * settings at any time.
 */
export const notifiesWhenAway = (): boolean =>
  canNotify() && Notification.permission === "granted" && localStorage.getItem(settingKey) === "on";

/**
 * Turns telling of waiting critters on or off on this device. Turning it on
 * asks the browser first, and says whether it's on, which it isn't if the
 * browser says no.
 */
export const setNotifiesWhenAway = async (on: boolean): Promise<boolean> => {
  if (!on || !canNotify()) {
    localStorage.removeItem(settingKey);
    return false;
  }

  if (Notification.permission !== "granted") {
    await Notification.requestPermission();
  }

  if (Notification.permission !== "granted") {
    return false;
  }

  localStorage.setItem(settingKey, "on");
  return true;
};
