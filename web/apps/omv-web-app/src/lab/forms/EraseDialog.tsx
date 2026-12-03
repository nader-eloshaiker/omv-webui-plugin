// SPDX-License-Identifier: GPL-3.0-or-later
// The erase confirmation of Add storage (docs/design/redesign-add-storage.md 1.5, owner decision 6),
// development only (UI-11). The rail already says what will happen, so the dialog does one job:
// making sure it is the right disk. It names each disk exactly (device, kind, size, model, serial
// number), draws what is lost, and asks for every device name to be typed. It is the library's
// TypeToConfirmDialog (style guide 5.4, UI-8): focus starts on Cancel, Enter in the field does not
// confirm, and the destructive button is unavailable until the text matches.
import { TypeToConfirmDialog } from "@omv-webui/react-ui-components";
import type { ReactNode } from "react";
import { listWords } from "./model.ts";
import type { StorageDevice } from "./storageModel.ts";
import { confirmLabel, confirmText, deviceTitle } from "./storageModel.ts";
import { ErasePicture } from "./StoragePicture.tsx";

/** The second line that names it: its model and serial number, or the array's disks. */
function identity(device: StorageDevice): ReactNode {
  if (device.raid) {
    return `A ${device.raid.level.toLowerCase()} of ${listWords(device.raid.members)}`;
  }
  // The serial number is an identifier: it never breaks at its hyphens.
  return (
    <>
      {device.model ?? "Unknown model"}, serial number{" "}
      <span className="whitespace-nowrap">{device.serial ?? "unknown"}</span>
    </>
  );
}

function consequence(chosen: readonly StorageDevice[]): string {
  const first = chosen[0];
  if (chosen.length > 1) {
    const reused = chosen.filter((d) => d.holds);
    return `Everything on these disks is erased${
      reused.length > 0
        ? `, including ${reused.map((d) => `the file system ${d.holds?.name ?? ""} (${d.holds?.type ?? ""}) on ${d.id}`).join(" and ")}`
        : ""
    }. This cannot be undone.`;
  }
  if (first?.holds) {
    return `Everything on it is erased: the file system ${first.holds.name} (${first.holds.type}). This cannot be undone.`;
  }
  if (first?.raid) {
    return "Anything left on the array is overwritten; its disks stay in the array. This cannot be undone.";
  }
  return "Anything left on it is overwritten. This cannot be undone.";
}

export function EraseDialog({
  open,
  onOpenChange,
  chosen,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chosen: readonly StorageDevice[];
  onConfirm: () => void;
}) {
  const first = chosen[0];
  if (!first) {
    return null;
  }
  const several = chosen.length > 1;
  const text = confirmText(chosen);
  return (
    <TypeToConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        several ? `Erase ${String(chosen.length)} disks?` : `Erase ${first.id}?`
      }
      description={consequence(chosen)}
      confirmText={text}
      prompt={`Type ${text} to confirm.`}
      confirmLabel={confirmLabel(chosen)}
      cancelLabel="Cancel"
      onConfirm={onConfirm}
      className="lf-erase-dialog"
    >
      {several ? (
        <ul className="lf-erase-list" aria-label="The disks that are erased">
          {chosen.map((device) => (
            <li key={device.id} className="lf-erase-row">
              <ErasePicture device={device} small />
              <span className="lf-erase-words">
                <span className="lf-erase-title">{deviceTitle(device)}</span>
                <span className="lf-erase-model">{identity(device)}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="lf-erase-one">
          <ErasePicture device={first} />
          <p className="lf-erase-title">{deviceTitle(first)}</p>
          <p className="lf-erase-model">{identity(first)}</p>
        </div>
      )}
    </TypeToConfirmDialog>
  );
}
