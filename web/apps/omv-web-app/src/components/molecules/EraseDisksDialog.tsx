// SPDX-License-Identifier: GPL-3.0-or-later
// The erase confirmation of the storage forms (docs/design/redesign-add-storage.md 1.5; RAID design
// redesign-raid.md 4.2, 5): one row per disk, each drawn small with what it loses struck through, and
// every device name typed before the button is available (UI-8, style guide 5.4). Focus starts on
// Cancel and Enter does nothing; that is the library dialog's behaviour. The words are given
// translated; every value in them is text (UI-2).
import {
  ErasedDisks,
  TypeToConfirmDialog,
  type ErasedDisk,
} from "@omv-webui/react-ui-components";

export interface EraseDisksWords {
  /** "Erase 3 disks?", "Erase sdd?". */
  title: string;
  /** What is lost, in one sentence that ends "This cannot be undone." */
  description: string;
  disks: ErasedDisk[];
  /** Every device name, separated by single spaces, in the order listed. */
  confirmText: string;
  /** "Type /dev/sdb /dev/sdc to confirm." */
  prompt: string;
  confirmLabel: string;
}

export function EraseDisksDialog({
  open,
  onOpenChange,
  words,
  cancelLabel,
  listLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  words: EraseDisksWords;
  cancelLabel: string;
  /** Names the list of disks: "The disks that are erased". */
  listLabel: string;
  onConfirm: () => void;
}) {
  return (
    <TypeToConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={words.title}
      description={words.description}
      confirmText={words.confirmText}
      prompt={words.prompt}
      confirmLabel={words.confirmLabel}
      cancelLabel={cancelLabel}
      onConfirm={onConfirm}
    >
      <ErasedDisks disks={words.disks} listLabel={listLabel} />
    </TypeToConfirmDialog>
  );
}
