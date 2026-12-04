// SPDX-License-Identifier: GPL-3.0-or-later
// The erase confirmation as a person meets it (redesign-add-storage 1.5, style guide 5.4, UI-8):
// `TypeToConfirmDialog` with `ErasedDisks` as its body. Focus starts on Cancel, Enter in the field
// does not confirm, and the act stays unavailable until every device name is typed.
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TypeToConfirmDialog } from "../confirm-dialog/confirm-dialog";
import { ErasedDisks, type ErasedDisk } from "./erase-picture";

const THREE: readonly ErasedDisk[] = [
  {
    id: "sdb",
    kind: "hdd",
    holds: false,
    what: "Nothing found on it",
    title: "sdb, an 8.0 GiB hard disk",
    detail: "VMware Virtual SATA Hard Drive, serial number EXAMPLE-SERIAL-0002",
  },
  {
    id: "sdc",
    kind: "ssd",
    holds: false,
    what: "Nothing found on it",
    title: "sdc, an 8.0 GiB SSD",
    detail: "VMware Virtual SATA Hard Drive, serial number EXAMPLE-SERIAL-0003",
  },
  {
    id: "sdd",
    kind: "hdd",
    holds: true,
    what: "old-pc, NTFS",
    title: "sdd, an 8.0 GiB hard disk",
    detail: "VMware Virtual SATA Hard Drive, serial number EXAMPLE-SERIAL-0005",
  },
];
const typed = "/dev/sdb /dev/sdc /dev/sdd";

function Confirm({
  onConfirm,
  disks = THREE,
}: {
  onConfirm: () => void;
  disks?: readonly ErasedDisk[];
}) {
  return (
    <TypeToConfirmDialog
      open
      onOpenChange={vi.fn()}
      title="Erase 3 disks?"
      description="Everything on these disks is erased, including the file system old-pc (NTFS) on sdd. This cannot be undone."
      confirmText={typed}
      prompt={`Type ${typed} to confirm.`}
      confirmLabel="Erase 3 disks and combine"
      cancelLabel="Cancel"
      onConfirm={onConfirm}
    >
      <ErasedDisks disks={disks} listLabel="The disks that are erased" />
    </TypeToConfirmDialog>
  );
}

describe("erasing three disks", () => {
  it("names each disk and starts on Cancel", async () => {
    render(<Confirm onConfirm={vi.fn()} />);
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveAccessibleName("Erase 3 disks?");
    const list = within(dialog).getByRole("list", {
      name: "The disks that are erased",
    });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(list).toHaveTextContent("sdd, an 8.0 GiB hard disk");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    });
  });

  it("keeps the act unavailable until every device name is typed", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Confirm onConfirm={onConfirm} />);
    const act = await screen.findByRole("button", {
      name: "Erase 3 disks and combine",
    });
    const field = screen.getByRole("textbox", {
      name: `Type ${typed} to confirm.`,
    });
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
    const onConfirm = vi.fn();
    render(<Confirm onConfirm={onConfirm} />);
    const field = await screen.findByRole("textbox", {
      name: `Type ${typed} to confirm.`,
    });
    await user.type(field, `${typed}{Enter}`);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe("erasing one disk", () => {
  it("draws what is lost struck through, and an empty disk as holding nothing", async () => {
    render(<Confirm onConfirm={vi.fn()} disks={[THREE[2] as ErasedDisk]} />);
    const dialog = await screen.findByRole("alertdialog");
    const picture = dialog.querySelector("[data-slot=erase-picture]");
    expect(picture).toHaveAttribute("data-holds");
    expect(picture).toHaveAttribute("aria-hidden", "true");
    expect(picture).toHaveTextContent("old-pc, NTFS");
    expect(within(dialog).queryByRole("list")).toBeNull();
  });
});
