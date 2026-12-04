// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { Button } from "../button/button";
import { TypeToConfirmDialog } from "../confirm-dialog/confirm-dialog";
import { ErasedDisks, ErasePicture, type ErasedDisk } from "./erase-picture";

const meta = {
  title: "Components/Form/Erase picture",
  component: ErasePicture,
  args: { kind: "hdd", what: "old-pc, NTFS", holds: true },
} satisfies Meta<typeof ErasePicture>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A disk that holds a file system: the block struck through, its cells left blank. */
export const Holds: Story = {};

/** An empty disk: its blank block, with the words that say so. */
export const NothingFound: Story = {
  args: { kind: "ssd", what: "Nothing found on it", holds: false },
};

/** Each kind as it is drawn, large and small. */
export const Kinds: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      {(["hdd", "ssd", "nvme", "disk", "array"] as const).map((kind) => (
        <div key={kind} className="flex flex-wrap items-center gap-6">
          <ErasePicture
            kind={kind}
            what={
              kind === "array" ? "Nothing found on the array" : "backup, EXT4"
            }
            holds={kind !== "array"}
          />
          <ErasePicture
            kind={kind}
            size="small"
            what={
              kind === "array" ? "Nothing found on the array" : "backup, EXT4"
            }
            holds={kind !== "array"}
          />
        </div>
      ))}
    </div>
  ),
};

/** A long file system name is cut in the drawing; the dialog's words say it in full. */
export const LongName: Story = {
  args: { what: "family-archive-2019-to-2026, BTRFS" },
};

const SDD: ErasedDisk = {
  id: "sdd",
  kind: "hdd",
  holds: true,
  what: "old-pc, NTFS",
  title: "sdd, an 8.0 GiB hard disk",
  detail: (
    <>
      VMware Virtual SATA Hard Drive, serial number{" "}
      <span className="whitespace-nowrap">EXAMPLE-SERIAL-0005</span>
    </>
  ),
};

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
  SDD,
];

/** The body of the confirmation for one disk. */
export const OneDisk: Story = {
  render: () => (
    <div className="max-w-120">
      <ErasedDisks disks={[SDD]} listLabel="The disks that are erased" />
    </div>
  ),
};

/** Several disks: a row each, drawn small. */
export const ThreeDisks: Story = {
  render: () => (
    <div className="max-w-120">
      <ErasedDisks disks={THREE} listLabel="The disks that are erased" />
    </div>
  ),
};

function Confirm({ disks }: { disks: readonly ErasedDisk[] }) {
  const [open, setOpen] = React.useState(true);
  const several = disks.length > 1;
  const text = disks.map((d) => `/dev/${d.id}`).join(" ");
  return (
    <div className="p-6">
      <Button
        variant="primary"
        onClick={() => {
          setOpen(true);
        }}
      >
        {several ? "Erase 3 disks and combine" : "Erase sdd and add storage"}
      </Button>
      <TypeToConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={several ? "Erase 3 disks?" : "Erase sdd?"}
        description={
          several
            ? "Everything on these disks is erased, including the file system old-pc (NTFS) on sdd. This cannot be undone."
            : "Everything on it is erased: the file system old-pc (NTFS). This cannot be undone."
        }
        confirmText={text}
        prompt={`Type ${text} to confirm.`}
        confirmLabel={
          several ? "Erase 3 disks and combine" : "Erase sdd and add storage"
        }
        cancelLabel="Cancel"
        onConfirm={() => {
          setOpen(false);
        }}
      >
        <ErasedDisks disks={disks} listLabel="The disks that are erased" />
      </TypeToConfirmDialog>
    </div>
  );
}

/** The confirmation, composed: focus on Cancel, Enter does nothing, the act waits for the name. */
export const ConfirmOne: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <Confirm disks={[SDD]} />,
};

/** Every device name is typed, in order. */
export const ConfirmThree: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <Confirm disks={THREE} />,
};
