// SPDX-License-Identifier: GPL-3.0-or-later
// "Windows and Mac" on a shared folder's page (redesign-shares 3.4; phase 5 shares design 4; P9 to
// P11): settings rows, not a form that opens. "Share with Windows and Mac computers" is a switch; while
// it is on, "Show it in the network list", "Read only for everyone", and after a gap "Let in anyone on
// your network, without a password" with its warning lines when on; the recycle bin (phase 5 services
// design 11.3) with its days; and "Set in the classic interface" when other options apply.
//
// Every row changes the page's draft (folderDraft.SmbChoice); the save bar saves it (3.7, 7.1).
// Turning the share off is "Stop sharing" (7.5): the switch goes off as a change and its warning says
// what saving does. No dialog: nothing on the disk changes, it reaches nobody until Apply, and Undo
// takes it back. With Windows and Mac sharing off for the NAS the switch's line says saving turns it
// on; with a NAS name over 15 characters it cannot be turned on, with 4.4's sentence and link.
//
// When the share list or the SMB settings could not be read, the section says so with the server's
// words and offers nothing to change (4.6).
import type {
  SharedFolder,
  SmbShareRow,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  ExternalLink,
  Icon,
  NumberField,
  PageSection,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useState, type Ref } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import type { SmbChoice } from "../../sharedFolders/folderDraft.ts";
import {
  hostRule,
  otherOptionsDiffer,
  recycleDaysOf,
  smbOn,
  type SmbState,
} from "../../sharedFolders/smbModel.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { SettingSwitch } from "../molecules/SettingSwitch.tsx";
import { RecycleBinEmpty } from "./RecycleBinEmpty.tsx";

export function FolderSmbSection({
  id,
  folder,
  share,
  failed,
  ready,
  smb,
  hostname,
  choice,
  changed,
  onChoiceChange,
  pending,
  pendingModules,
  shareRef,
  guestRef,
  nasOnChosen,
  onTurnOnForNas,
}: {
  id: string;
  folder: SharedFolder;
  /** The folder's share as stored; undefined when it has none. */
  share: SmbShareRow | undefined;
  /** The share list or the SMB settings could not be read. */
  failed: { error: unknown; onRetry: () => void; retrying: boolean } | null;
  /** Both are read. */
  ready: boolean;
  smb: SmbState;
  hostname: string | undefined;
  /** The rows as the page has them: the draft, or the share as stored. */
  choice: SmbChoice;
  /** The rows differ from what is stored. */
  changed: boolean;
  onChoiceChange: (choice: SmbChoice) => void;
  /** This session saved how it is shared and it is not applied yet (0.8). */
  pending: boolean;
  /** The pending modules; undefined while not read (emptying the recycle bin waits for `samba`). */
  pendingModules?: readonly string[];
  shareRef?: Ref<HTMLElement>;
  guestRef?: Ref<HTMLElement>;
  /** Turning Windows and Mac sharing on for the whole NAS is in the draft. */
  nasOnChosen: boolean;
  /** Puts turning it on for the whole NAS in the draft, for a share already set up. */
  onTurnOnForNas: () => void;
}) {
  const { t } = useTranslation();
  const [daysShown, setDaysShown] = useState(false);
  const folderSlot = { folder: <FolderNameText value={folder.name} /> };
  const shared = choice.shared && !choice.forget;
  const storedShared = share?.enable === true;
  const smbOff = smb.kind === "off";

  let body;
  if (failed !== null) {
    body = (
      <ReadFailed
        error={failed.error}
        retrying={failed.retrying}
        onRetry={failed.onRetry}
      >
        {t("folderSmb.loadFailed")}
      </ReadFailed>
    );
  } else if (!ready) {
    body = (
      <div role="status" aria-busy="true">
        <span className="sr-only">{t("app.loading")}</span>
        <Skeleton shape="block" className="h-14 w-full max-w-[44rem]" />
      </div>
    );
  } else {
    const rule = hostname === undefined ? null : hostRule(hostname);
    // Turning it on would turn Windows and Mac sharing on for the NAS, which its name refuses (4.4).
    const cannotTurnOn = !shared && smbOff && rule !== null && !rule.ok;
    const line = cannotTurnOn ? (
      <span className="flex flex-col items-start gap-1">
        <span>
          <Trans
            i18nKey="folderSmb.form.hostTooLong"
            values={{ count: rule.length }}
            components={{
              host: <IdentifierText value={inertBidi(rule.host)} />,
            }}
          />
        </span>
        <ExternalLink
          href={CLASSIC.networkGeneral}
          newTabLabel={t("app.newTab")}
        >
          {t("folderSmb.form.hostLink")}
        </ExternalLink>
      </span>
    ) : share !== undefined && !share.enable && !changed ? (
      t("sharedFolder.page.smb.disabled")
    ) : smbOff && storedShared && shared && !nasOnChosen ? (
      t("sharedFolder.page.smb.nasOff")
    ) : smbOff ? (
      t("sharedFolder.page.smb.shareHintOff")
    ) : (
      t("sharedFolder.page.smb.shareHint")
    );
    const stopping =
      share !== undefined && !shared && (storedShared || choice.forget);
    const recycle = choice.recycle;
    body = (
      <div className="flex max-w-[44rem] flex-col">
        <SettingSwitch
          switchRef={shareRef}
          label={t("sharedFolder.page.smb.share")}
          hint={cannotTurnOn ? undefined : line}
          unavailable={cannotTurnOn ? line : undefined}
          checked={shared}
          onCheckedChange={(on) =>
            onChoiceChange({ ...choice, shared: on, forget: false })
          }
          warning={
            stopping ? (
              <span className="flex flex-col gap-1">
                <span>
                  <Trans
                    i18nKey="sharedFolder.page.smb.stopWarn"
                    components={folderSlot}
                  />
                </span>
                {otherOptionsDiffer(share) ? (
                  <span>{t("folderSmb.stop.options")}</span>
                ) : null}
              </span>
            ) : undefined
          }
        >
          {smbOff && storedShared && shared && !nasOnChosen ? (
            <Button
              variant="neutral"
              size="sm"
              className="mt-2 self-start"
              onClick={onTurnOnForNas}
            >
              {t("sharedFolder.page.smb.turnOnNas")}
            </Button>
          ) : null}
          {smb.kind === "down" && storedShared ? (
            <p className="mt-1 flex flex-col items-start gap-1 text-sm">
              <span>{t("sharedFolder.page.smb.notRunning")}</span>
              <Link to="/diagnostics/services/smb" className={routerLinkClass}>
                {t("smb.state.downLink")}
              </Link>
            </p>
          ) : null}
        </SettingSwitch>
        {shared ? (
          <div className="border-s-2 border-border ps-4">
            <SettingSwitch
              label={t("folderSmb.form.browseable")}
              hint={t("folderSmb.form.browseableHint")}
              checked={choice.browseable}
              onCheckedChange={(browseable) =>
                onChoiceChange({ ...choice, browseable })
              }
            />
            <SettingSwitch
              label={t("folderSmb.form.readonly")}
              hint={t("sharedFolder.page.smb.readonlyHint")}
              checked={choice.readonly}
              onCheckedChange={(readonly) =>
                onChoiceChange({ ...choice, readonly })
              }
            />
            <div className="mt-4 border-t border-border">
              <SettingSwitch
                switchRef={guestRef}
                label={t("sharedFolder.page.smb.guest")}
                hint={t("sharedFolder.page.smb.guestHint")}
                checked={choice.guest !== "no"}
                onCheckedChange={(on) =>
                  onChoiceChange({
                    ...choice,
                    guest: on
                      ? share !== undefined && share.guest === "only"
                        ? "only"
                        : "allow"
                      : "no",
                  })
                }
                warning={
                  choice.guest === "no" ? undefined : (
                    <span className="flex flex-col gap-1">
                      <span>
                        <Trans
                          i18nKey="folderSmb.form.guestWarn"
                          components={folderSlot}
                        />
                      </span>
                      <span>{t("folderSmb.form.guestMode")}</span>
                      {choice.guest === "only" ? (
                        <span>{t("folderSmb.form.guestOnly")}</span>
                      ) : null}
                    </span>
                  )
                }
              />
            </div>
            <SettingSwitch
              label={t("folderSmb.form.recycle")}
              hint={
                <Trans
                  i18nKey="folderSmb.form.recycleHint"
                  components={folderSlot}
                />
              }
              checked={recycle.on}
              onCheckedChange={(on) =>
                onChoiceChange({ ...choice, recycle: { ...recycle, on } })
              }
              warning={
                share?.recyclebin === true && !recycle.on ? (
                  <Trans
                    i18nKey="folderSmb.form.recycleOffWarn"
                    components={folderSlot}
                  />
                ) : undefined
              }
            >
              {recycle.on ? (
                <NumberField
                  className="mt-2"
                  label={t("folderSmb.form.recycleDays")}
                  unit={t("folderSmb.form.recycleDaysUnit")}
                  hint={
                    <Trans
                      i18nKey="folderSmb.form.recycleDaysHint"
                      components={folderSlot}
                    />
                  }
                  error={
                    daysShown && recycleDaysOf(recycle.days) === null
                      ? t("folderSmb.form.recycleDaysErr")
                      : undefined
                  }
                  value={recycle.days}
                  onValueChange={(days) =>
                    onChoiceChange({ ...choice, recycle: { ...recycle, days } })
                  }
                  onBlur={() => setDaysShown(true)}
                />
              ) : null}
            </SettingSwitch>
            {share?.recyclebin === true && !changed ? (
              <div className="pb-3.5">
                <RecycleBinEmpty
                  shareUuid={share.uuid}
                  folder={folder.name}
                  pending={pendingModules}
                  smbOn={smbOn(smb)}
                  savedHere={pending}
                />
              </div>
            ) : null}
            {share !== undefined && otherOptionsDiffer(share) ? (
              <div className="flex flex-col gap-0.5 border-t border-border py-3.5">
                <span className="font-medium text-foreground">
                  {t("folderSmb.fact.other")}
                </span>
                <span className="text-sm text-muted-foreground">
                  {t("folderSmb.otherOptions")}
                </span>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <PageSection
      id={id}
      heading={t("sharedFolder.page.smb.title")}
      icon={<Icon name="service-smb" size={20} />}
      besideHeading={pending ? <PendingMark /> : undefined}
    >
      {body}
    </PageSection>
  );
}
