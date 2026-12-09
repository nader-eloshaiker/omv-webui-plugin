// SPDX-License-Identifier: GPL-3.0-or-later
// A disk's device, as a router link to its page (phase 5 disks design 0.5, 8): "Open disk /dev/sdb".
// The address takes the disk's kernel name from a reply only when it passes the address pattern;
// otherwise (a hardware RAID name such as "cciss!c0d0") the device stays text, with no link. With
// `row`, it is its row's link (RowLink): the whole table row opens the disk.
import { Identifier, RowLink } from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { isDiskName } from "../../disks/diskWords.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";

export function DiskLink({
  devicename,
  device,
  row = false,
}: {
  /** The kernel name, such as "sdb". */
  devicename: string;
  /** What the link shows: the canonical device file, such as "/dev/sdb". */
  device: string;
  /** The row's own link, stretched over its row; otherwise a link in running text. */
  row?: boolean;
}) {
  const { t } = useTranslation();
  if (!isDiskName(devicename)) {
    return <Identifier>{device}</Identifier>;
  }
  if (row) {
    return (
      <RowLink
        render={
          <Link to="/storage/disks/$disk" params={{ disk: devicename }} />
        }
        aria-label={t("disks.openDisk", { device })}
      >
        <Identifier>{device}</Identifier>
      </RowLink>
    );
  }
  return (
    <Link
      to="/storage/disks/$disk"
      params={{ disk: devicename }}
      aria-label={t("disks.openDisk", { device })}
      className={routerLinkClass}
    >
      <Identifier>{device}</Identifier>
    </Link>
  );
}
