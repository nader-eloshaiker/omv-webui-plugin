// SPDX-License-Identifier: GPL-3.0-or-later
// The disk or disks a file system is on (phase 5 file-systems design 1.3, column "On"): each a router
// link to the disk's page when it is in DiskMgmt.getList and its kernel name passes the address pattern,
// a RAID array as a link to its page (as text without the plugin), anything else as text. A missing file system: "Disk not connected".
// With `kinds` (the File systems list, redesign-add-storage 2), each device is led by its kind's icon:
// the kind as known (never guessed: a plain disk when it is not), a CD or DVD drive, a RAID array.
import type { DiskDevice } from "@atrium-ui/react-api-omv/generated";
import {
  Icon,
  Identifier,
  type DrivePictureKind,
  type IconName,
} from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { belongsTo, diskNames } from "../../disks/diskUse.ts";
import { placesOf, type Placed } from "../../filesystems/storageChoices.ts";
import { useRaidPlugin } from "../../hooks/useRaidReads.ts";
import { ArrayLink } from "../atoms/ArrayLink.tsx";
import { DiskLink } from "../atoms/DiskLink.tsx";

const KIND_ICON: Record<DrivePictureKind, IconName> = {
  hdd: "disk-hdd",
  ssd: "disk-ssd",
  nvme: "disk-nvme",
};

const ARRAY = /^\/dev\/md\d+$/;

function iconOf(
  device: string,
  disk: DiskDevice | undefined,
  kinds: ReadonlyMap<string, DrivePictureKind | null>,
): IconName {
  if (ARRAY.test(device)) {
    return "raid-array";
  }
  const kind = disk === undefined ? undefined : kinds.get(disk.devicename);
  if (kind !== undefined && kind !== null) {
    return KIND_ICON[kind];
  }
  return /^sr\d+$/.test(disk?.devicename ?? "") ? "disk-optical" : "disk";
}

export function FsOnDisks({
  fs,
  disks,
  perLine = false,
  kinds,
}: {
  fs: Placed;
  disks: readonly DiskDevice[] | undefined;
  /** One disk per line, on a file system's page. */
  perLine?: boolean;
  /** Each disk's kind by its kernel name: draws its icon before it. */
  kinds?: ReadonlyMap<string, DrivePictureKind | null>;
}) {
  const { t } = useTranslation();
  const raidPlugin = useRaidPlugin(true) === "installed";
  const places = placesOf(fs);
  if (fs.status === 3 || places.length === 0) {
    return (
      <span className="text-muted-foreground">{t("filesystems.diskGone")}</span>
    );
  }
  return (
    <span
      className={
        perLine
          ? "flex flex-col gap-0.5"
          : kinds === undefined
            ? "flex flex-wrap gap-x-2"
            : "flex flex-wrap gap-x-3 gap-y-1"
      }
    >
      {places.map((device) => {
        const disk = disks?.find((d) => belongsTo(device, diskNames(d)));
        return (
          // A device name never breaks inside itself: in a narrow table "/dev/sr0" would otherwise
          // stack one character per line. Several devices still wrap between names.
          <span
            key={device}
            className={
              kinds === undefined
                ? "whitespace-nowrap"
                : "inline-flex items-center gap-1.5 whitespace-nowrap"
            }
          >
            {kinds === undefined ? null : (
              <Icon
                name={iconOf(device, disk, kinds)}
                size={16}
                className="shrink-0 text-muted-foreground"
              />
            )}
            {disk !== undefined ? (
              <DiskLink
                devicename={disk.devicename}
                device={disk.canonicaldevicefile}
              />
            ) : ARRAY.test(device) ? (
              // The array's page when the plugin is known to be installed (RAID design 9.2).
              <ArrayLink devicefile={device} linked={raidPlugin} />
            ) : (
              <Identifier>{device}</Identifier>
            )}
          </span>
        );
      })}
    </span>
  );
}
