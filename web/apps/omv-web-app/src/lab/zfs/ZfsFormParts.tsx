// SPDX-License-Identifier: GPL-3.0-or-later
// The pieces the ZFS form prototypes share (docs/design/redesign-zfs.md 4, 7): the disks that cannot
// be used, and Add storage's erase confirmation (redesign-add-storage 1.5) for the chosen disks, with
// old 3.3's "This pool has no protection" standing above the typed field when the pool is a stripe.
// Development only (UI-11). Every value is drawn as text (UI-2).
import type { ErasedDisk } from "@atrium-ui/react-ui-components";
import {
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  ErasedDisks,
  Icon,
  Identifier,
  InlineAlert,
  TypeToConfirmDialog,
} from "@atrium-ui/react-ui-components";
import {
  diskTitle,
  listWords,
  type ZfsLabBlocked,
  type ZfsLabDisk,
} from "./formData.tsx";
import { bytes } from "./words.tsx";

/** "Disks that cannot be used (3)": each with why, as Add storage's list. */
export function ZfsCannotUse({
  devices,
}: {
  devices: readonly ZfsLabBlocked[];
}) {
  return (
    <Disclosure>
      <DisclosureTrigger>
        Disks that cannot be used ({devices.length})
      </DisclosureTrigger>
      <DisclosurePanel>
        <ul className="lz-cannot">
          {devices.map((d) => (
            <li key={d.id}>
              <span aria-hidden="true" className="lz-cannot-icon">
                <Icon name={d.kind} size={20} motion="none" />
              </span>
              <div className="lz-cannot-words">
                <span className="lz-cannot-name">
                  <Identifier>/dev/{d.id}</Identifier>, {bytes(d.size)}{" "}
                  {d.kindWord}
                </span>
                <p>{d.reason}</p>
              </div>
            </li>
          ))}
        </ul>
      </DisclosurePanel>
    </Disclosure>
  );
}

// ─── The erase confirmation (redesign-add-storage 1.5; redesign-zfs 4.2, 7) ───────────────────────

function erased(disk: ZfsLabDisk): ErasedDisk {
  return {
    id: disk.id,
    kind: "hdd",
    holds: Boolean(disk.holds),
    what: disk.holds
      ? `${disk.holds.name}, ${disk.holds.type}`
      : "Nothing found on it",
    title: diskTitle(disk),
    detail: (
      <>
        {disk.model}, serial number{" "}
        <span className="lz-nowrap">{disk.serial}</span>
      </>
    ),
  };
}

function consequence(chosen: readonly ZfsLabDisk[]): string {
  const holding = chosen.filter((d) => d.holds);
  if (chosen.length > 1) {
    return holding.length > 0
      ? `Everything on these disks is erased, including ${listWords(
          holding.map(
            (d) =>
              `the file system ${d.holds?.name ?? ""} (${d.holds?.type ?? ""}) on ${d.id}`,
          ),
        )}. This cannot be undone.`
      : "Everything on these disks is erased. This cannot be undone.";
  }
  const [one] = chosen;
  return one?.holds
    ? `Everything on it is erased: the file system ${one.holds.name} (${one.holds.type}). This cannot be undone.`
    : "Anything left on it is overwritten. This cannot be undone.";
}

/**
 * The erase dialog for the chosen disks: each named exactly and drawn with what is lost, every device
 * name typed (UI-8, style guide 5.4). Focus starts on Cancel; Enter does nothing (the library
 * dialog's behaviour). `unprotected` puts old 3.3's warning above the typed field: the warning shape
 * on the neutral surface, since nothing has failed.
 */
export function ZfsEraseDialog({
  open,
  onOpenChange,
  chosen,
  confirmLabel,
  onConfirm,
  unprotected = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chosen: readonly ZfsLabDisk[];
  confirmLabel: string;
  onConfirm: () => void;
  unprotected?: boolean;
}) {
  const [first] = chosen;
  if (first === undefined) {
    return null;
  }
  const text = chosen.map((d) => `/dev/${d.id}`).join(" ");
  return (
    <TypeToConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        chosen.length > 1
          ? `Erase ${String(chosen.length)} disks?`
          : `Erase ${first.id}?`
      }
      description={consequence(chosen)}
      confirmText={text}
      prompt={`Type ${text} to confirm.`}
      confirmLabel={confirmLabel}
      cancelLabel="Cancel"
      onConfirm={onConfirm}
    >
      <ErasedDisks
        disks={chosen.map(erased)}
        listLabel="The disks that are erased"
      />
      {unprotected ? (
        <InlineAlert
          tone="neutral"
          icon="warning"
          role="note"
          title="This pool has no protection"
        >
          {chosen.length > 1
            ? `If one disk fails, everything on all ${String(chosen.length)} disks is lost: every file on the pool, not only the files on that disk. Keep a backup of anything you store on it.`
            : "If the disk fails, everything on the pool is lost. Keep a backup of anything you store on it."}
        </InlineAlert>
      ) : null}
    </TypeToConfirmDialog>
  );
}
