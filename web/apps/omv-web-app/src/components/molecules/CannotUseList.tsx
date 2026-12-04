// SPDX-License-Identifier: GPL-3.0-or-later
// The devices Add storage does not offer, each with why (phase 5 file-systems design 6.3, "Cannot be
// used"), so the reader learns where a disk went: a disk with the disks slice's blocker sentences, an
// array with its state's reason and its page, and a device this page cannot place. Behind a
// disclosure, open by itself when nothing can be used.
import type { MdArray } from "@omv-webui/react-api-omv/generated";
import {
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Icon,
  Identifier,
  type DrivePictureKind,
  type IconName,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Unusable } from "../../filesystems/storageChoices.ts";
import { useRaidWords } from "../../hooks/useRaidWords.tsx";
import { arrayAddress, type ArrayState } from "../../raid/raidModel.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { WipeBlockers } from "./WipeBlockers.tsx";

const KIND_ICON: Record<DrivePictureKind | "disk", IconName> = {
  hdd: "disk-hdd",
  ssd: "disk-ssd",
  nvme: "disk-nvme",
  disk: "disk",
};

const keyOf = (u: Unusable): string =>
  u.kind === "disk"
    ? u.disk.devicefile
    : u.kind === "array"
      ? u.array.devicefile
      : u.device;

/** An array that cannot hold new storage now (RAID design 9.3): its state's reason, and its page. */
function ArrayCannot({ array, state }: { array: MdArray; state: ArrayState }) {
  const { t } = useTranslation();
  const raidWords = useRaidWords();
  const address = arrayAddress(array);
  return (
    <>
      <span className="font-medium">
        {raidWords.arrayName(array.devicefile)}
      </span>
      <span className="text-sm text-muted-foreground">
        {raidWords.stateReason(array, state)}
      </span>
      {address === null ? null : (
        <span className="text-sm">
          <Link
            to="/storage/md/$array"
            params={{ array: address }}
            className={routerLinkClass}
          >
            {t("addStorage.raidCannotOpen", { device: array.devicefile })}
          </Link>
        </span>
      )}
    </>
  );
}

export function CannotUseList({
  unusable,
  kinds,
  defaultOpen,
}: {
  unusable: readonly Unusable[];
  /** The disks' kinds as kept or read this session, by device name; a plain disk when not known. */
  kinds: ReadonlyMap<string, DrivePictureKind | null>;
  defaultOpen: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(defaultOpen);
  if (unusable.length === 0) {
    return null;
  }
  return (
    <Disclosure open={open} onOpenChange={setOpen}>
      <DisclosureTrigger>
        {t("addStorage.cannotUse", { count: unusable.length })}
      </DisclosureTrigger>
      <DisclosurePanel>
        <ul className="m-0 flex list-none flex-col gap-3 py-1 ps-6">
          {unusable.map((u) => (
            <li
              key={keyOf(u)}
              className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-2.5"
            >
              <span
                aria-hidden="true"
                className="flex pt-0.5 text-muted-foreground"
              >
                <Icon
                  name={
                    u.kind === "array"
                      ? "raid-array"
                      : u.kind === "disk"
                        ? KIND_ICON[kinds.get(u.disk.devicename) ?? "disk"]
                        : "disk"
                  }
                  size={20}
                  motion="none"
                />
              </span>
              <div className="flex min-w-0 max-w-[60ch] flex-col gap-0.5">
                {u.kind === "array" ? (
                  <ArrayCannot array={u.array} state={u.state} />
                ) : (
                  <>
                    <span className="font-medium">
                      <Identifier>
                        {u.kind === "disk"
                          ? u.disk.canonicaldevicefile
                          : u.device}
                      </Identifier>
                      {u.kind === "disk" && u.disk.model.trim() !== "" ? (
                        <span dir="auto">, {u.disk.model.trim()}</span>
                      ) : null}
                    </span>
                    {u.kind === "disk" ? (
                      <div className="text-sm text-muted-foreground">
                        <WipeBlockers blockers={u.blockers} />
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {t("addStorage.cannotPlace")}
                      </p>
                    )}
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </DisclosurePanel>
    </Disclosure>
  );
}
