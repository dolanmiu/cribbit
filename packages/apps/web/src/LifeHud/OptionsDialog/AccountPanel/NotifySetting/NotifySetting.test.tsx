import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NotifySetting } from "./NotifySetting";

const choice = "Tell me when a critter needs me, while PunkTown is in the background";

/** A browser whose notifications stand at `permission`, answering `answer` when asked. */
const browserNotifications = (
  permission: NotificationPermission,
  answer: NotificationPermission = permission,
) => {
  const Notification = {
    permission,
    requestPermission: vi.fn(async () => {
      Notification.permission = answer;
      return answer;
    }),
  };

  vi.stubGlobal("Notification", Notification);
  return Notification;
};

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("NotifySetting", () => {
  it("asks the browser before it's on, and stays on for this device", async () => {
    const user = userEvent.setup();
    const notifications = browserNotifications("default", "granted");
    const { unmount } = render(<NotifySetting />);

    await user.click(screen.getByRole("checkbox", { name: choice }));

    expect(notifications.requestPermission).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.getByRole("checkbox", { name: choice })).toBeChecked());

    unmount();
    render(<NotifySetting />);

    expect(screen.getByRole("checkbox", { name: choice })).toBeChecked();

    await user.click(screen.getByRole("checkbox", { name: choice }));

    await waitFor(() => expect(screen.getByRole("checkbox", { name: choice })).not.toBeChecked());
    expect(localStorage.length).toBe(0);
  });

  it("says when the browser won't, and stays off", async () => {
    const user = userEvent.setup();
    browserNotifications("default", "denied");
    render(<NotifySetting />);

    await user.click(screen.getByRole("checkbox", { name: choice }));

    expect(
      await screen.findByText(
        "Notifications are turned off for PunkTown in your browser's settings.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: choice })).not.toBeChecked();
  });

  it("can't be turned on where there are no notifications", () => {
    vi.stubGlobal("Notification", undefined);
    render(<NotifySetting />);

    expect(screen.getByRole("checkbox", { name: choice })).toBeDisabled();
    expect(screen.getByText("This browser can't show notifications.")).toBeInTheDocument();
  });
});
