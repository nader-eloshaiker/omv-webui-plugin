// SPDX-License-Identifier: GPL-3.0-or-later
// The erase confirmation as a person meets it (style guide 5.4): focus starts on Cancel, Enter in the
// field does not confirm, and the act stays unavailable until every device name is typed. Lab
// fixtures only; nothing here reaches the network.
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EraseDialog } from "./EraseDialog.tsx";
import { OFFERED } from "./storageModel.ts";

const three = OFFERED.filter((d) => ["sdb", "sdc", "sdd"].includes(d.id));
const prompt = "Type /dev/sdb /dev/sdc /dev/sdd to confirm.";

function renderDialog(onConfirm = vi.fn()) {
  render(
    <EraseDialog
      open
      onOpenChange={vi.fn()}
      chosen={three}
      onConfirm={onConfirm}
    />,
  );
  return onConfirm;
}

describe("erasing three disks", () => {
  it("names the loss and starts on Cancel", async () => {
    renderDialog();
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveAccessibleName("Erase 3 disks?");
    expect(dialog).toHaveAccessibleDescription(
      /including the file system old-pc \(NTFS\) on sdd\. This cannot be undone\./u,
    );
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    });
  });

  it("keeps the act unavailable until every device name is typed", async () => {
    const user = userEvent.setup();
    const onConfirm = renderDialog();
    const act = await screen.findByRole("button", {
      name: "Erase 3 disks and combine",
    });
    const field = screen.getByRole("textbox", { name: prompt });

    await user.type(field, "/dev/sdb /dev/sdc");
    expect(act).toHaveAttribute("aria-disabled", "true");
    await user.click(act);
    expect(onConfirm).not.toHaveBeenCalled();

    await user.type(field, " /dev/sdd");
    expect(act).not.toHaveAttribute("aria-disabled", "true");
    await user.click(act);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("does not confirm on Enter in the field", async () => {
    const user = userEvent.setup();
    const onConfirm = renderDialog();
    const field = await screen.findByRole("textbox", { name: prompt });
    await user.type(field, "/dev/sdb /dev/sdc /dev/sdd{Enter}");
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
