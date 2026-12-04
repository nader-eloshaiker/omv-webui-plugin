// SPDX-License-Identifier: GPL-3.0-or-later
// One disk or several side by side, for the choice of how many (redesign-add-storage 1.3). Plain
// disks: the choice is about how many, not which kind. Decorative.
import { DrivePicture } from "@omv-webui/react-ui-components";

export function CountGlyph({ several }: { several: boolean }) {
  return (
    <span className="inline-flex min-w-17 items-end justify-end gap-1 [&_svg]:h-7 [&_svg]:w-5">
      <DrivePicture kind="disk" size="tile" />
      {several ? (
        <>
          <DrivePicture kind="disk" size="tile" />
          <DrivePicture kind="disk" size="tile" />
        </>
      ) : null}
    </span>
  );
}
