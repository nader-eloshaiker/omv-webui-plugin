// SPDX-License-Identifier: GPL-3.0-or-later
// "What to do now" on an array's page (redesign-raid 3.2; phase 5 RAID design 2.4; Flow F, 8): only
// when the array is short of a disk, not running, rebuilding, or a working member's health check (the
// session's own, never started here) says Warning or Critical. It stands out on its status family's
// ground (NowNotice). The disk is named as a person finds it, its kind and size, model and serial
// number, with the drive drawn beside the words, so the label on the disk is what they match. The
// steps are numbered and each ends in its button. It never claims a disk is failing from anything but
// its role or the session's health check.
import type { DiskDevice, MdDisk } from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  buttonClass,
  Identifier,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { diskState } from "../../dashboard/dashboard.ts";
import { formatBytes } from "../../format/format.ts";
import { useDiskCheck } from "../../hooks/useDiskCheck.ts";
import type { ArrayView } from "../../hooks/useRaidView.ts";
import type { PictureMember } from "../../raid/arrayPicture.ts";
import { bytesOf, diskOf, smallestMember } from "../../raid/raidChoices.ts";
import { arrayAddress, type Member } from "../../raid/raidModel.ts";
import { shortDevice, type ShapeOf } from "../../raid/raidPages.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { Slotted } from "../atoms/Slotted.tsx";
import { MemberDrive } from "../molecules/ArrayPicture.tsx";
import { DiskReason } from "../molecules/DiskHealthStatus.tsx";
import { NowNotice, NowStep, NowSteps } from "../molecules/NowNotice.tsx";

/** A disk named as a person finds it, drawn small beside the words; the words flow round it. */
function NamedDisk({
  member,
  children,
}: {
  member: PictureMember;
  children: ReactNode;
}) {
  return (
    <div className="flow-root max-w-prose">
      <span className="float-start me-4 mb-1 flex rounded-md bg-surface p-1.5">
        <MemberDrive member={member} />
      </span>
      <p className="[&_strong]:font-bold [&_strong]:whitespace-nowrap [&_strong]:text-foreground">
        {children}
      </p>
    </div>
  );
}

export function ArrayNowCard({
  view,
  disks,
  slaves,
  shapeOf,
  addBlocked,
  onTakeOut,
  onRescan,
}: {
  view: ArrayView;
  disks: readonly DiskDevice[] | undefined;
  slaves: readonly MdDisk[] | undefined;
  shapeOf: ShapeOf;
  /** Adding a disk is refused now (the add section says why): no "Add" button here. */
  addBlocked: boolean;
  onTakeOut: (member: Member) => void;
  onRescan: () => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const check = useDiskCheck();
  const [rescanning, setRescanning] = useState(false);
  const { row, state, report } = view;
  const address = arrayAddress(row);
  const min = smallestMember(slaves);
  const known = report !== null && report.known ? report : null;

  /** What a person reads off a disk: model, serial number, size, and its kind as kept. */
  const named = (device: string) => {
    const disk = diskOf(device, disks);
    const slave = slaves?.find((s) => s.devicefile === device);
    const bytes = bytesOf(slave?.size ?? disk?.size ?? "");
    return {
      disk,
      model: disk?.model.trim() ?? "",
      serial: disk?.serialnumber.trim() ?? slave?.serialnumber.trim() ?? "",
      size: bytes > 0 ? formatBytes(bytes) : "",
      shape: shapeOf(device),
    };
  };

  /** "The 8.0 GiB hard disk sdb", then its model and serial number, as one sentence. */
  const diskSentence = (device: string, key: "failed" | "still") => {
    const who = named(device);
    const kind = t(`array.now.kind.${who.shape}`);
    const what =
      who.size === ""
        ? kind
        : t("array.now.sizedKind", { size: who.size, kind });
    const label =
      who.model !== "" && who.serial !== ""
        ? "full"
        : who.serial !== ""
          ? "serial"
          : who.model !== ""
            ? "model"
            : "none";
    return (
      <Slotted
        sentence={(tokens) =>
          t(`array.now.${key}Disk.${label}`, { ...tokens, what })
        }
        values={{
          device: <Identifier>{shortDevice(device)}</Identifier>,
          model: who.model,
          serial: (
            <strong>
              <Identifier>{who.serial}</Identifier>
            </strong>
          ),
        }}
      />
    );
  };

  const replaceWith =
    min === null
      ? t("array.now.replaceNoSize")
      : t("array.now.replaceSize", { size: formatBytes(min) });

  const addLink =
    address === null || addBlocked ? null : (
      <Link
        to="/storage/md/$array/add"
        params={{ array: address }}
        className={buttonClass({ variant: "primary" })}
      >
        {t("array.now.addNew")}
      </Link>
    );

  if (state.kind === "inactive" || state.kind === "failed") {
    return (
      <NowNotice tone="critical" heading={t("array.now.stoppedTitle")}>
        <p className="max-w-prose">{t("array.now.stoppedBody")}</p>
      </NowNotice>
    );
  }

  if (state.kind === "rebuilding") {
    return (
      <NowNotice tone="neutral" heading={t("array.now.rebuildingTitle")}>
        <p className="max-w-prose">
          <Slotted
            sentence={(tokens) => t("array.now.rebuildingBody", tokens)}
            values={{
              disk: (
                <Identifier>
                  {shortDevice(state.rebuildingOnto ?? "")}
                </Identifier>
              ),
            }}
          />
        </p>
      </NowNotice>
    );
  }

  if (state.kind === "degraded" && known !== null && known.failed > 0) {
    const failed = known.members.find((m) => m.role === "failed");
    return (
      <NowNotice tone="critical" heading={t("array.now.failedTitle")}>
        {failed === undefined ? null : (
          <NamedDisk
            member={{
              id: shortDevice(failed.device),
              role: "failed",
              shape: shapeOf(failed.device),
            }}
          >
            {diskSentence(failed.device, "failed")} {replaceWith}
          </NamedDisk>
        )}
        <NowSteps>
          <NowStep
            number={1}
            action={
              failed === undefined ? undefined : (
                <Button variant="neutral" onClick={() => onTakeOut(failed)}>
                  {t("array.now.takeOut", {
                    device: shortDevice(failed.device),
                  })}
                </Button>
              )
            }
          >
            {t("array.now.stepTakeOut")}
          </NowStep>
          <NowStep number={2}>{t("array.now.stepSwap")}</NowStep>
          <NowStep number={3} action={addLink ?? undefined}>
            {t("array.now.stepAdd")}
          </NowStep>
        </NowSteps>
        <p className="max-w-prose text-sm text-muted-foreground">
          {t("array.now.freePlace")}
        </p>
      </NowNotice>
    );
  }

  if (state.kind === "degraded") {
    const still = known?.members.filter((m) => m.role !== "failed") ?? [];
    const first = still[0];
    const body =
      still.length === 1 && first !== undefined ? (
        <>
          {t("array.now.missingLead")} {diskSentence(first.device, "still")}{" "}
          {t("array.now.missingOne")}
        </>
      ) : (
        <Slotted
          sentence={(tokens) => t("array.now.missingBody", tokens)}
          values={{
            list: (
              <>
                {still.map((m, i) => (
                  <span key={m.device}>
                    {i > 0 ? ", " : ""}
                    <Slotted
                      sentence={(tokens) => t("array.now.memberSerial", tokens)}
                      values={{
                        device: (
                          <Identifier>{shortDevice(m.device)}</Identifier>
                        ),
                        serial: (
                          <Identifier>{named(m.device).serial}</Identifier>
                        ),
                      }}
                    />
                  </span>
                ))}
              </>
            ),
          }}
        />
      );
    return (
      <NowNotice tone="critical" heading={t("array.now.missingTitle")}>
        {first === undefined ? (
          <p className="max-w-prose">{body}</p>
        ) : (
          <NamedDisk
            member={{
              id: shortDevice(first.device),
              role: "working",
              shape: shapeOf(first.device),
            }}
          >
            {body}
          </NamedDisk>
        )}
        <NowSteps>
          <NowStep
            number={1}
            action={
              <Button
                variant="neutral"
                loading={rescanning}
                onClick={
                  rescanning
                    ? undefined
                    : () => {
                        setRescanning(true);
                        void onRescan().finally(() => setRescanning(false));
                      }
                }
              >
                {rescanning ? t("array.now.rescanning") : t("array.now.rescan")}
              </Button>
            }
          >
            {min === null
              ? t("array.now.stepConnectNoSize")
              : t("array.now.stepConnect", { size: formatBytes(min) })}
          </NowStep>
          <NowStep number={2} action={addLink ?? undefined}>
            {t("array.now.stepAdd")}
          </NowStep>
        </NowSteps>
      </NowNotice>
    );
  }

  // A working member the session's health check warns about, on an OK array (2.4, last row).
  const failing = known?.members.find((m) => {
    if (m.role !== "working") {
      return false;
    }
    const reading = check.reading(
      named(m.device).disk?.canonicaldevicefile ?? m.device,
    );
    const status =
      reading === undefined ? "ok" : diskState(reading.overallstatus).status;
    return status === "warning" || status === "critical";
  });
  if (state.kind !== "ok" || failing === undefined || address === null) {
    return null;
  }
  const who = named(failing.device);
  const reading = check.reading(
    who.disk?.canonicaldevicefile ?? failing.device,
  );
  return (
    <NowNotice tone="warning" heading={t("array.now.failingTitle")}>
      <NamedDisk
        member={{
          id: shortDevice(failing.device),
          role: "working",
          shape: who.shape,
        }}
      >
        <Slotted
          sentence={(tokens) => t("array.now.failingBody", tokens)}
          values={{
            device: <Identifier>{shortDevice(failing.device)}</Identifier>,
            model: who.model,
            serial: (
              <strong>
                <Identifier>{who.serial}</Identifier>
              </strong>
            ),
            reason:
              reading === undefined ? null : (
                <DiskReason overallstatus={reading.overallstatus} />
              ),
          }}
        />
      </NamedDisk>
      <div className="flex flex-wrap items-center gap-3">
        {addBlocked ? null : (
          <Link
            to="/storage/md/$array/add"
            params={{ array: address }}
            className={buttonClass({ variant: "neutral" })}
          >
            {t("array.now.addSpare")}
          </Link>
        )}
        {who.disk === undefined ? null : (
          <Link
            to="/storage/disks/$disk"
            params={{ disk: who.disk.devicename }}
            className={routerLinkClass}
          >
            {t("array.now.openDisk", {
              device: shortDevice(who.disk.canonicaldevicefile),
            })}
          </Link>
        )}
      </div>
    </NowNotice>
  );
}
