// SPDX-License-Identifier: GPL-3.0-or-later
// Turning home folders on (redesign-users 8; phase 5 users design 12.3 items 4 and 7, 12.4, 12.5):
// "Where should home folders be kept?" as choice cards, one per shared folder that may hold them, none
// chosen, grouped by the drive they are on (each drive's free space and bar said once, the most free
// first, the drive and folder kept from last time first); the ones that cannot, with their reasons,
// under "Cannot hold home folders (2)"; and "Turn on home folders in Homes…", naming the folder chosen,
// which opens a plain confirmation (nothing is erased; focus on Cancel) with the home folders picture.
// No folder can: "Add a shared folder for home folders" (accent). Confirming reads the setting, the shared
// folders and the file systems again and applies 12.4's rules to them before UserMgmt.setSettings
// with `enable` true and the folder's `uuid`; the request does the work for every person, so a step
// line says so while it runs. A failure keeps the dialog with the server's words; a cut request is
// "Could not tell…" with "Check again", which reads the setting. Nothing retries by itself (UI-14).
import type {
  ConfiguredFilesystem,
  SharedFolder,
} from "@omv-webui/react-api-omv/generated";
import { isRpcError } from "@omv-webui/react-api-omv/transport";
import {
  Button,
  buttonClass,
  ChoiceCard,
  ChoiceCardGroup,
  ChoiceCards,
  ConfirmDialog,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  HomesPicture,
  Icon,
  ServerMessage,
  useToast,
  type HomesPictureProps,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { CircleAlert } from "lucide-react";
import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { Trans, useTranslation } from "react-i18next";
import { isCut } from "../../filesystems/fsTasks.ts";
import { formatBytes, parseByteCount } from "../../format/format.ts";
import { isolateName } from "../../format/isolate.ts";
import {
  homeChoices,
  offeredByDrive,
  turnOnCheck,
  type HomeDrive,
  type HomeReason,
} from "../../homeFolders/homeModel.ts";
import { recordHomeSaved } from "../../homeFolders/homeSession.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { useGroupsApi } from "../../hooks/useGroupsApi.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { FsNameSlot } from "../atoms/FsNameSlot.tsx";

/**
 * A drive's heading in the choice: its name, its free space and one bar, said once (redesign-users 8).
 * The heading is phrasing content (a `ChoiceCardGroup` heading is a paragraph), so the bar is drawn as
 * the choice card's own usage bar is, in spans, filled and never outlined (style guide 5.6); the
 * figures beside it say what it shows, so it is hidden from assistive technology.
 */
function DriveHeading({ drive }: { drive: HomeDrive }) {
  const { t } = useTranslation();
  const fsWords = useFsWords();
  const fs = drive.fs;
  const name =
    fs === undefined ? (drive.folders[0]?.device ?? "") : fsWords.nameText(fs);
  const free = fs === undefined ? null : parseByteCount(fs.available);
  const size = fs === undefined ? null : parseByteCount(fs.size);
  const known = fs !== undefined && free !== null && size !== null && size > 0;
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
      <span className="font-semibold text-foreground [overflow-wrap:anywhere]">
        {name}
      </span>
      {known ? (
        <>
          <span className="sr-only">, </span>
          <span className="text-sm text-muted-foreground tabular-nums">
            {t("homeFolders.drive.free", {
              free: formatBytes(free),
              size: formatBytes(size),
            })}
          </span>
          <span
            aria-hidden="true"
            className="block h-1.5 w-40 overflow-hidden rounded-full bg-usage-empty"
          >
            <span
              className="block h-full w-[calc(var(--v,0)*100%)] rounded-[inherit] bg-usage"
              style={
                {
                  "--v": Math.min(1, Math.max(0, (size - free) / size)),
                } as CSSProperties
              }
            />
          </span>
        </>
      ) : null}
    </span>
  );
}

export function HomeFoldersTurnOn({
  folders,
  fileSystems,
  pending,
  kept,
  people,
  homesShared,
  stateRef,
  chosen,
  onChosenChange,
  picture,
}: {
  folders: readonly SharedFolder[];
  fileSystems: readonly ConfiguredFilesystem[];
  pending: readonly string[];
  /** The folder OMV keeps from last time (12.6), offered first. */
  kept: string;
  /** How many people are on the NAS; undefined when the list was not read. */
  people: number | undefined;
  /** Windows and Mac sharing shares home folders (`homesenable`, SMB on). */
  homesShared: boolean;
  stateRef: RefObject<HTMLElement | null>;
  /** The folder chosen, by UUID ("" before one): the page's picture follows it. */
  chosen: string;
  onChosenChange: (uuid: string) => void;
  /** The home folders picture for a folder, as it will be once they are on (the dialog's). */
  picture: (folder: SharedFolder) => HomesPictureProps;
}) {
  const { t } = useTranslation();
  const api = useGroupsApi();
  const toast = useToast();
  const openerRef = useRef<HTMLButtonElement>(null);
  const errorId = useId();
  const [chooseError, setChooseError] = useState(false);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [error, setError] = useState<ReactNode>(null);

  const { offered, cannot } = homeChoices(folders, fileSystems, pending);
  const drives = offeredByDrive(offered, fileSystems, kept);
  const folder = offered.find((f) => f.uuid === chosen);

  const reasonText = (
    reason: HomeReason,
    fs: ConfiguredFilesystem | undefined,
    device: string,
  ) =>
    reason === "whole" ? (
      <Trans
        i18nKey="homeFolders.reason.whole"
        components={{ fs: <FsNameSlot fs={fs} fallback={device} /> }}
      />
    ) : (
      t(`homeFolders.reason.${reason}`)
    );

  const serverWords = (failure: unknown) =>
    isRpcError(failure) ? (
      <ServerMessage label={t("app.serverMessage")}>
        {failure.message}
      </ServerMessage>
    ) : null;

  const finish = (name: string) => {
    recordHomeSaved();
    // Read again (the setting, and the folder now "in use"), so the page says what is stored now.
    void Promise.allSettled([api.homeSettings(), api.folders()]);
    setOpen(false);
    setUnknown(false);
    toast.show({
      title: t("homeFolders.on.done", { folder: isolateName(name) }),
    });
    stateRef.current?.focus();
  };

  const confirm = async () => {
    if (folder === undefined || saving) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      let check;
      try {
        const [settingsNow, foldersNow, fsNow, pendingNow] = await Promise.all([
          api.homeSettings(),
          api.folders(),
          api.fileSystems(),
          api.pending().catch(() => [] as string[]),
        ]);
        check = turnOnCheck(
          folder.uuid,
          settingsNow,
          foldersNow,
          fsNow,
          pendingNow,
        );
      } catch (failure) {
        setError(
          <span className="flex flex-col gap-2">
            <span>{t("homeFolders.recheckFailed")}</span>
            {serverWords(failure)}
          </span>,
        );
        return;
      }
      if (check.kind === "changed") {
        // The fresh read shows the page the setting as it is now, in place of this form.
        setOpen(false);
        toast.show({ title: t("homeFolders.changedElsewhere") });
        stateRef.current?.focus();
        return;
      }
      if (check.kind === "gone") {
        setError(
          t("sharedFolder.notFound", { folder: isolateName(folder.name) }),
        );
        return;
      }
      if (check.kind === "refused") {
        setError(
          <span>
            <Trans
              i18nKey="homeFolders.refused"
              components={{
                folder: <FolderNameText value={check.folder.name} />,
              }}
            />{" "}
            {reasonText(check.reason, check.fs, check.folder.device)}
          </span>,
        );
        return;
      }
      try {
        await api.setHomeSettings({
          enable: true,
          sharedfolderref: check.folder.uuid,
        });
      } catch (failure) {
        if (isCut(failure)) {
          setUnknown(true);
          return;
        }
        setError(
          <span className="flex flex-col gap-2">
            <span>{t("homeFolders.saveFailed")}</span>
            {serverWords(failure)}
            <span>{t("homeFolders.on.partly")}</span>
          </span>,
        );
        return;
      }
      finish(check.folder.name);
    } finally {
      setSaving(false);
    }
  };

  /** "Check again" after a cut request: the setting says whether they were turned on. */
  const checkAgain = async () => {
    if (folder === undefined || saving) {
      return;
    }
    setSaving(true);
    try {
      const now = await api.homeSettings();
      if (now.enable && now.sharedfolderref === folder.uuid) {
        finish(folder.name);
      } else {
        setUnknown(false);
        setError(t("homeFolders.on.partly"));
      }
    } catch {
      // Still not known: the reader may check again.
    } finally {
      setSaving(false);
    }
  };

  const disclosure =
    cannot.length === 0 ? null : (
      <Disclosure>
        <DisclosureTrigger>
          {t("homeFolders.cannotHold", { count: cannot.length })}
        </DisclosureTrigger>
        <DisclosurePanel>
          <ul className="flex flex-col gap-2">
            {cannot.map((c) => (
              <li key={c.folder.uuid} className="flex flex-col">
                <FolderNameText value={c.folder.name} />
                <span className="text-sm text-muted-foreground">
                  {reasonText(c.reason, c.fs, c.folder.device)}
                </span>
              </li>
            ))}
          </ul>
        </DisclosurePanel>
      </Disclosure>
    );

  if (offered.length === 0) {
    return (
      <div className="flex max-w-[44rem] flex-col gap-group">
        <p className="max-w-prose">{t("homeFolders.none")}</p>
        <div>
          <Link
            to="/storage/shared-folders/add"
            className={buttonClass({ variant: "primary" })}
          >
            <Icon name="home-folder" size={16} motion="none" />
            {t("homeFolders.addFolder")}
          </Link>
        </div>
        {disclosure}
      </div>
    );
  }

  const peopleCount = people;
  const progress =
    peopleCount === undefined
      ? t("homeFolders.saving")
      : t("homeFolders.on.progress", { count: peopleCount });

  return (
    <>
      <form
        noValidate
        className="flex max-w-[44rem] flex-col gap-group"
        onSubmit={(event) => {
          event.preventDefault();
          if (folder === undefined) {
            setChooseError(true);
            return;
          }
          setError(null);
          setUnknown(false);
          setOpen(true);
        }}
      >
        <p className="max-w-prose">{t("homeFolders.whereLine")}</p>
        <ChoiceCards<string>
          aria-label={t("homeFolders.choose")}
          aria-describedby={chooseError ? errorId : undefined}
          invalid={chooseError}
          name="sharedfolderref"
          value={chosen === "" ? null : chosen}
          onValueChange={(value) => {
            onChosenChange(value);
            setChooseError(false);
          }}
        >
          {drives.map((drive) => (
            <ChoiceCardGroup
              key={drive.key}
              heading={<DriveHeading drive={drive} />}
            >
              {drive.folders.map((f) => (
                <ChoiceCard
                  key={f.uuid}
                  value={f.uuid}
                  title={<FolderNameText value={f.name} />}
                  {...(f.comment === "" ? {} : { line: f.comment })}
                />
              ))}
            </ChoiceCardGroup>
          ))}
        </ChoiceCards>
        {disclosure}
        {chooseError ? (
          <p
            id={errorId}
            className="flex items-start gap-2 font-medium text-critical-label"
          >
            <CircleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-critical-stroke"
            />
            {t("homeFolders.chooseRequired")}
          </p>
        ) : null}
        <div>
          <Button ref={openerRef} type="submit" variant="primary">
            <Icon name="home-folder" size={16} motion="none" />
            {folder === undefined
              ? t("homeFolders.turnOn")
              : t("homeFolders.turnOnIn", { folder: isolateName(folder.name) })}
          </Button>
        </div>
      </form>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!next && !saving) {
            setOpen(false);
            setUnknown(false);
            openerRef.current?.focus();
          }
        }}
        title={t("homeFolders.on.title", {
          folder: isolateName(folder?.name ?? ""),
        })}
        description={
          <Trans
            i18nKey={
              peopleCount === undefined
                ? "homeFolders.on.bodyNoCount"
                : "homeFolders.on.body"
            }
            count={peopleCount}
            components={{
              folder: <FolderNameText value={folder?.name ?? ""} />,
            }}
          />
        }
        confirmLabel={
          saving
            ? t("homeFolders.saving")
            : unknown
              ? t("homeFolders.checkAgain")
              : t("homeFolders.on.confirm")
        }
        cancelLabel={t("homeFolders.cancel")}
        pending={saving}
        error={unknown ? t("homeFolders.on.unknown") : (error ?? undefined)}
        onConfirm={() => void (unknown ? checkAgain() : confirm())}
      >
        {folder === undefined ? null : (
          <div className="rounded-md bg-muted px-3 pt-4 pb-2">
            <HomesPicture {...picture(folder)} />
          </div>
        )}
        <p>{t("homeFolders.on.move")}</p>
        <p>{t("homeFolders.on.wait")}</p>
        {homesShared ? <p>{t("homeFolders.on.smb")}</p> : null}
        <p role="status" className="text-sm">
          {saving && !unknown ? progress : ""}
        </p>
      </ConfirmDialog>
    </>
  );
}
