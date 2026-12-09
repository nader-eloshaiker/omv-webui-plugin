// SPDX-License-Identifier: GPL-3.0-or-later
// "What to do now" on a pool's page (phase 5 ZFS design 2.4, 8; redesign-zfs 3.2): the start of Flow F,
// on its status family's ground (NowNotice), the disk drawn small beside the sentence that names it, and
// a replacement's steps numbered, each ending in its button. Each case says
// only what applies: a failed, missing or offline disk and how to replace it (the disk named by model
// and serial number, so the right one is pulled), a rebuild under way, a pool that cannot be used,
// damaged files, a disk's error counts (with "Clear the error counts…", 7.8), or a working disk the
// session's health check warns about. It never claims a disk is failing from anything else. A pool whose
// disks ZFS names by changeable names says so, and offers no change to its disks (fail closed, item 9).
import type { DiskDevice } from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import { Button, ServerMessage } from "@atrium-ui/react-ui-components";
import { Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState, type ReactNode, type RefObject } from "react";
import { Trans, useTranslation } from "react-i18next";
import { diskState } from "../../dashboard/dashboard.ts";
import { formatBytes } from "../../format/format.ts";
import { useDiskCheck } from "../../hooks/useDiskCheck.ts";
import { useZfsApi } from "../../hooks/useZfsApi.ts";
import { shortDevice } from "../../hooks/useZfsPoolPicture.ts";
import type { PoolView } from "../../hooks/useZfsView.ts";
import { diskOf } from "../../raid/raidChoices.ts";
import type { ShapeOf } from "../../raid/raidPages.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { deviceOf, minSizeFor } from "../../zfs/zfsChoices.ts";
import {
  findPool,
  isBroken,
  isWorking,
  onlineDecision,
  replaceDecision,
  type PoolDisk,
  type PoolDisks,
} from "../../zfs/zfsModel.ts";
import { handOffReplace } from "../../zfs/zfsSession.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import {
  CheckedDialog,
  type CheckedPhase,
} from "../molecules/CheckedDialog.tsx";
import { DiskReason } from "../molecules/DiskHealthStatus.tsx";
import { NowNotice, NowStep, NowSteps } from "../molecules/NowNotice.tsx";
import { PoolDrive, type PoolMember } from "../molecules/PoolPicture.tsx";
import type { ZfsCheckHandle } from "./ZfsCheckSection.tsx";
import type { ZfsDisksHandle } from "./ZfsPoolDisks.tsx";

/** A disk named as a person finds it, drawn small beside the words; the words flow round it. */
function NamedDisk({
  member,
  children,
}: {
  member: PoolMember;
  children: ReactNode;
}) {
  return (
    <div className="flow-root max-w-prose">
      <span className="float-start me-4 mb-1 flex rounded-md bg-surface p-1.5">
        <PoolDrive member={member} />
      </span>
      <p>{children}</p>
    </div>
  );
}

export function ZfsNowCard({
  view,
  disks: poolDisks,
  omvDisks,
  shapeOf,
  changing,
  disksRef,
  checkRef,
  detailsId,
  onRescan,
  onChanged,
}: {
  view: PoolView;
  disks: PoolDisks;
  omvDisks: readonly DiskDevice[] | undefined;
  /** Each drive's kind, from OMV's per-user store. */
  shapeOf: ShapeOf;
  changing: boolean;
  disksRef: RefObject<ZfsDisksHandle | null>;
  checkRef: RefObject<ZfsCheckHandle | null>;
  /** The technical details' heading, for "Show technical details". */
  detailsId: string;
  onRescan: () => Promise<void>;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const api = useZfsApi();
  const navigate = useNavigate();
  const check = useDiskCheck();
  const pool = view.row.path;
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const [rescanning, setRescanning] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [phase, setPhase] = useState<CheckedPhase>({ kind: "confirm" });
  const [error, setError] = useState<unknown>(null);
  const { state } = view;
  const all = poolDisks.known ? poolDisks.disks : [];

  const replaceButton = (d: PoolDisk) =>
    replaceDecision(d, state, poolDisks, changing).allowed ? (
      <Button
        onClick={() => {
          handOffReplace(pool, d.path);
          void navigate({
            to: "/storage/zfs/pools/$pool/replace",
            params: { pool },
          });
        }}
      >
        {t("zfsPool.todo.replace")}
      </Button>
    ) : null;
  const named = (d: PoolDisk) => {
    const disk = diskOf(d.path, omvDisks);
    return {
      device: <IdentifierText value={deviceOf(d, omvDisks)} />,
      serial: <IdentifierText value={disk?.serialnumber.trim() ?? ""} />,
      serialText: disk?.serialnumber.trim() ?? "",
      model: disk?.model.trim() ?? "",
    };
  };
  const sizeOf = (d: PoolDisk) => {
    const min = minSizeFor(d, all, omvDisks);
    return min === null ? "" : formatBytes(min);
  };

  const broken = all.find(
    (d) =>
      d.group.class === "data" &&
      d.pair === null &&
      isBroken(d.role) &&
      d.role !== "missing",
  );
  const missing = all.find(
    (d) => d.group.class === "data" && d.role === "missing",
  );
  const offline = all.find((d) => d.role === "offline" && d.pair === null);
  const withErrors = all.find(
    (d) => d.group.class === "data" && d.role === "workingErrors",
  );
  const warned = all.find((d) => {
    if (!isWorking(d.role)) {
      return false;
    }
    const disk = diskOf(d.path, omvDisks);
    const reading =
      disk === undefined ? undefined : check.reading(disk.canonicaldevicefile);
    const s = reading === undefined ? null : diskState(reading.overallstatus);
    return s?.status === "warning" || s?.status === "critical";
  });
  const notById =
    poolDisks.known && !poolDisks.byId ? (
      <p className="max-w-prose">{t("zfsPool.todo.notById")}</p>
    ) : null;

  const rescanButton = (
    <Button
      variant="neutral"
      loading={rescanning}
      onClick={async () => {
        if (rescanning) {
          return;
        }
        setRescanning(true);
        try {
          await onRescan();
        } finally {
          setRescanning(false);
        }
      }}
    >
      {rescanning ? t("zfsPool.todo.rescanning") : t("zfsPool.todo.rescan")}
    </Button>
  );
  const drawn = (d: PoolDisk): PoolMember => ({
    id: d.role === "missing" ? "" : shortDevice(deviceOf(d, omvDisks)),
    role: d.role,
    shape: d.role === "missing" ? "disk" : shapeOf(d.path),
  });
  /** Step 1 of a replacement: connect a disk at least this large. */
  const connectStep = (d: PoolDisk) => {
    const size = sizeOf(d);
    return size === ""
      ? t("zfs.pages.pool.now.stepConnectNoSize")
      : t("zfs.pages.pool.now.stepConnect", { size });
  };

  let notice: ReactNode = null;
  if (state.kind === "unusable" || state.kind === "suspended") {
    notice = (
      <NowNotice tone="critical" heading={t("zfsPool.todo.unusableTitle")}>
        <p className="max-w-prose">{t("zfsPool.todo.unusableBody")}</p>
      </NowNotice>
    );
  } else if (state.kind === "dataErrors") {
    notice = (
      <NowNotice tone="critical" heading={t("zfsPool.todo.damagedTitle")}>
        <p className="max-w-prose">{t("zfsPool.todo.damagedBody")}</p>
        <p>
          <a href={`#${detailsId}`} className={routerLinkClass}>
            {t("zfsPool.details.show")}
          </a>
        </p>
      </NowNotice>
    );
  } else if (state.kind === "degradedRebuilding" || state.kind === "copying") {
    notice = (
      <NowNotice tone="neutral" heading={t("zfsPool.todo.rebuildingTitle")}>
        <p className="max-w-prose">
          <Trans
            i18nKey="zfsPool.todo.rebuildingBody"
            components={{ disk: <IdentifierText value={state.disk ?? ""} /> }}
          />
        </p>
      </NowNotice>
    );
  } else if (broken !== undefined) {
    const n = named(broken);
    const which =
      n.model !== "" && n.serialText !== ""
        ? "full"
        : n.serialText !== ""
          ? "serial"
          : n.model !== ""
            ? "model"
            : "none";
    notice = (
      <NowNotice tone="critical" heading={t("zfsPool.todo.failedTitle")}>
        <NamedDisk member={drawn(broken)}>
          <Trans
            i18nKey={`zfs.pages.pool.now.failed.${which}`}
            values={{ model: n.model }}
            components={{ device: n.device, serial: n.serial }}
          />
        </NamedDisk>
        <NowSteps>
          <NowStep number={1}>{connectStep(broken)}</NowStep>
          <NowStep number={2} action={replaceButton(broken) ?? undefined}>
            {t("zfs.pages.pool.now.stepReplaceFailed")}
          </NowStep>
        </NowSteps>
        {notById}
      </NowNotice>
    );
  } else if (missing !== undefined) {
    const left = all.filter(
      (d) => d.group === missing.group && d !== missing && isWorking(d.role),
    );
    notice = (
      <NowNotice tone="critical" heading={t("zfsPool.todo.missingTitle")}>
        <NamedDisk member={drawn(missing)}>
          <Trans
            i18nKey="zfsPool.todo.missingBody"
            values={{
              list: left
                .map((d) => {
                  const disk = diskOf(d.path, omvDisks);
                  return disk === undefined
                    ? deviceOf(d, omvDisks)
                    : `${disk.canonicaldevicefile} (${disk.serialnumber.trim()})`;
                })
                .join(", "),
            }}
            components={{
              path: <IdentifierText value={missing.disk.was ?? missing.path} />,
            }}
          />
        </NamedDisk>
        <NowSteps>
          <NowStep number={1} action={rescanButton}>
            {connectStep(missing)}
          </NowStep>
          <NowStep number={2} action={replaceButton(missing) ?? undefined}>
            {t("zfs.pages.pool.now.stepReplaceMissing")}
          </NowStep>
        </NowSteps>
        {notById}
      </NowNotice>
    );
  } else if (offline !== undefined) {
    const bringBack = onlineDecision(offline, state, poolDisks, changing)
      .allowed ? (
      <Button
        variant="neutral"
        onClick={(e) =>
          disksRef.current?.open("online", offline, e.currentTarget)
        }
      >
        {t("zfsPool.todo.bringBack")}
      </Button>
    ) : null;
    const replace = replaceButton(offline);
    notice = (
      <NowNotice
        tone={state.status === "critical" ? "critical" : "warning"}
        heading={t("zfsPool.todo.offlineTitle")}
      >
        <NamedDisk member={drawn(offline)}>
          <Trans
            i18nKey="zfsPool.todo.offlineBody"
            components={{ device: named(offline).device }}
          />
        </NamedDisk>
        {replace === null && bringBack === null ? null : (
          <div className="flex flex-wrap items-center gap-3">
            {replace}
            {bringBack}
          </div>
        )}
        {notById}
      </NowNotice>
    );
  } else if (withErrors !== undefined) {
    const n = named(withErrors);
    notice = (
      <NowNotice tone="warning" heading={t("zfsPool.todo.errorsTitle")}>
        <NamedDisk member={drawn(withErrors)}>
          <Trans
            i18nKey="zfs.pages.pool.now.errorsBody"
            values={{ model: n.model }}
            components={{ device: n.device, serial: n.serial }}
          />
        </NamedDisk>
        <NowSteps>
          <NowStep
            number={1}
            action={
              <Button
                variant="neutral"
                onClick={(e) => checkRef.current?.start(e.currentTarget)}
              >
                {t("zfsCheck.start")}
              </Button>
            }
          >
            {t("zfs.pages.pool.now.stepCheck")}
          </NowStep>
          <NowStep
            number={2}
            action={
              <Button
                variant="neutral"
                onClick={(e) => {
                  openerRef.current = e.currentTarget;
                  setError(null);
                  setPhase({ kind: "confirm" });
                  setClearing(true);
                }}
              >
                {t("zfsClear.button")}
              </Button>
            }
          >
            {t("zfs.pages.pool.now.stepClear")}
          </NowStep>
        </NowSteps>
        <p className="max-w-prose text-sm text-muted-foreground">
          <Trans
            i18nKey="zfs.pages.pool.now.errorsAfter"
            components={{ device: n.device }}
          />
        </p>
      </NowNotice>
    );
  } else if (warned !== undefined) {
    const n = named(warned);
    const disk = diskOf(warned.path, omvDisks);
    const reading =
      disk === undefined ? undefined : check.reading(disk.canonicaldevicefile);
    notice = (
      <NowNotice tone="warning" heading={t("zfsPool.todo.healthTitle")}>
        <NamedDisk member={drawn(warned)}>
          <Trans
            i18nKey="zfsPool.todo.healthBody"
            values={{ model: n.model }}
            components={{
              device: n.device,
              serial: n.serial,
              reason:
                reading === undefined ? (
                  <span />
                ) : (
                  <DiskReason overallstatus={reading.overallstatus} />
                ),
            }}
          />
        </NamedDisk>
        <div className="flex flex-wrap items-center gap-3">
          {replaceButton(warned)}
          {disk === undefined ? null : (
            <Link
              to="/storage/disks/$disk"
              params={{ disk: disk.devicename }}
              className={routerLinkClass}
            >
              {t("zfsPool.todo.openDisk", { device: disk.canonicaldevicefile })}
            </Link>
          )}
        </div>
      </NowNotice>
    );
  }

  const clear = async () => {
    setPhase({ kind: "confirm", rechecking: true });
    try {
      const rows = await api.list();
      if (findPool(rows, pool) === undefined) {
        setPhase({ kind: "confirm" });
        setError(new Error("gone"));
        return;
      }
      setPhase({ kind: "confirm", running: true });
      await api.clear(pool);
      setClearing(false);
      onChanged();
    } catch (cause) {
      setPhase({ kind: "confirm" });
      setError(cause);
    }
  };

  if (notice === null) {
    return null;
  }
  return (
    <>
      {notice}
      <CheckedDialog
        open={clearing}
        onClose={() => setClearing(false)}
        phase={phase}
        checkingTitle=""
        checkingLabel=""
        title={t("zfsClear.title", { pool })}
        description={t("zfsClear.body")}
        confirmLabel={t("zfsClear.confirm")}
        recheckingLabel={t("zfsDevice.checkingAgain")}
        runningLabel={t("zfsClear.running")}
        cancelLabel={t("zfsDevice.cancel")}
        closeLabel={t("zfsDevice.close")}
        error={
          error === null ? undefined : (
            <>
              <p className="text-critical-label">{t("zfsDevice.failed")}</p>
              {isRpcError(error) ? (
                <ServerMessage label={t("app.serverMessage")}>
                  {error.message}
                </ServerMessage>
              ) : null}
            </>
          )
        }
        onConfirm={() => void clear()}
        openerRef={openerRef}
      />
    </>
  );
}
