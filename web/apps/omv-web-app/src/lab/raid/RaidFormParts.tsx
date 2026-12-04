// SPDX-License-Identifier: GPL-3.0-or-later
// The pieces the two RAID form prototypes share (docs/design/redesign-raid.md 4, 5): the disks that
// cannot be used, the form's header, and Add storage's erase confirmation (redesign-add-storage 1.5)
// for the chosen disks. Development only (UI-11). Every value is drawn as text (UI-2).
import type { ErasedDisk } from "@omv-webui/react-ui-components";
import {
  BreadcrumbItem,
  Breadcrumbs,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  ErasedDisks,
  FormHeader,
  Icon,
  Identifier,
  TypeToConfirmDialog,
} from "@omv-webui/react-ui-components";
import type { ReactNode } from "react";
import {
  listWords,
  size,
  type LabBlocked,
  type LabDisk,
} from "./raidFormModel.tsx";

/** "Disks that cannot be used (2)": each with why, as Add storage's list (CannotUseList's look). */
export function CannotUse({ devices }: { devices: readonly LabBlocked[] }) {
  return (
    <Disclosure>
      <DisclosureTrigger>
        Disks that cannot be used ({devices.length})
      </DisclosureTrigger>
      <DisclosurePanel>
        <ul className="m-0 flex list-none flex-col gap-3 py-1 ps-6">
          {devices.map((d) => (
            <li
              key={d.id}
              className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-2.5"
            >
              <span
                aria-hidden="true"
                className="flex pt-0.5 text-muted-foreground"
              >
                <Icon name={d.kind} size={20} motion="none" />
              </span>
              <div className="flex min-w-0 max-w-[60ch] flex-col gap-0.5">
                <span className="font-medium">
                  <Identifier>/dev/{d.id}</Identifier>, {size(d.sizeGiB)} hard
                  disk
                </span>
                <p className="text-sm text-muted-foreground">{d.reason}</p>
              </div>
            </li>
          ))}
        </ul>
      </DisclosurePanel>
    </Disclosure>
  );
}

// ─── The page's top ───────────────────────────────────────────────────────────────────────────────

/** The form's header: the way back, the task as the title on the RAID icon's plate, one line. */
export function RaidFormHeader({
  crumbs,
  title,
  line,
  icon,
  onNote,
}: {
  crumbs: readonly string[];
  title: string;
  line: string;
  icon: ReactNode;
  onNote: (text: string) => void;
}) {
  return (
    <FormHeader
      parent={
        <Breadcrumbs aria-label="Breadcrumb">
          {crumbs.map((crumb) => (
            <BreadcrumbItem
              key={crumb}
              href="#"
              onClick={(event) => {
                event.preventDefault();
                onNote(`${crumb} would open its page.`);
              }}
            >
              {crumb}
            </BreadcrumbItem>
          ))}
        </Breadcrumbs>
      }
      title={title}
      line={line}
      icon={icon}
    />
  );
}

// ─── The erase confirmation (redesign-add-storage 1.5) ────────────────────────────────────────────

function erased(disk: LabDisk): ErasedDisk {
  return {
    id: disk.id,
    kind: "hdd",
    holds: Boolean(disk.holds),
    what: disk.holds
      ? `${disk.holds.name}, ${disk.holds.type}`
      : "Nothing found on it",
    title: `${disk.id}, ${size(disk.sizeGiB)} hard disk`,
    detail: (
      <>
        {disk.model}, serial number{" "}
        <span className="whitespace-nowrap">{disk.serial}</span>
      </>
    ),
  };
}

function consequence(chosen: readonly LabDisk[]): string {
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
 * Add storage's erase dialog for the chosen disks: each named exactly and drawn with what is lost,
 * every device name typed (UI-8, style guide 5.4). Focus starts on Cancel; Enter does nothing.
 */
export function RaidEraseDialog({
  open,
  onOpenChange,
  chosen,
  confirmLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chosen: readonly LabDisk[];
  confirmLabel: string;
  onConfirm: () => void;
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
    </TypeToConfirmDialog>
  );
}
