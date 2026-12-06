// SPDX-License-Identifier: GPL-3.0-or-later
// The choices that give more than shared folders (redesign-users 3.5, 4; phase 5 users design 3.2, 3.3;
// P3, P4, Q5), the same pieces on a person's page and in "Add a person":
// - `RoleCards`: two choice cards, "Uses shared folders" and "Administrator of this NAS" (the shield).
//   A card that cannot be chosen stays readable with its reason in place of its line: "Uses shared
//   folders" for the signed-in person (0.8), and for an administrator while the reader is not known
//   (fail closed); "Administrator" while the group is read, when the NAS has no such group, or when its
//   read failed (with the server's words and "Try again" under the cards). Choosing Administrator when
//   it was not chosen before shows its warning on the card.
// - `SshSetting`: "May sign in over SSH" as a settings row with a switch: its hint, the warning when
//   turned on, the switch unavailable with its reason when the `_ssh` group is missing or not read, and
//   under it how SSH stands on the NAS when that would stop the choice from working (0.3).
import { isRpcError } from "@omv-webui/react-api-omv/transport";
import {
  Button,
  ChoiceCard,
  ChoiceCards,
  ExternalLink,
  ServerMessage,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { ShieldUser } from "lucide-react";
import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { isolateName } from "../../format/isolate.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import type { GroupCheck, SshLine } from "../../users/personPage.ts";
import type { SelfReading } from "../../users/userModel.ts";
import { PersonNameText } from "../atoms/PersonNameText.tsx";
import { SettingSwitch } from "./SettingSwitch.tsx";

type Role = "user" | "admin";

function CheckFailed({ check }: { check: GroupCheck }) {
  const { t } = useTranslation();
  if (check.kind !== "failed") {
    return null;
  }
  return (
    <div className="flex flex-col items-start gap-1 text-sm">
      <span>{t("personCan.optionFailed")}</span>
      {isRpcError(check.error) ? (
        <ServerMessage label={t("app.serverMessage")}>
          {check.error.message}
        </ServerMessage>
      ) : null}
      <Button
        variant="neutral"
        size="sm"
        loading={check.retrying}
        onClick={check.retry}
      >
        {t("common.tryAgain")}
      </Button>
    </div>
  );
}

export function RoleCards({
  name,
  admin,
  initialAdmin,
  onChange,
  adminGroup,
  self,
  saving = false,
}: {
  /** The person's name for the sentences (in the add flow, as typed so far). */
  name: string;
  admin: boolean;
  /** As stored (a new person: false). The warning shows when Administrator is chosen and was not. */
  initialAdmin: boolean;
  onChange: (admin: boolean) => void;
  adminGroup: GroupCheck;
  /** Whether this person is the reader (0.8); "other" in the add flow. */
  self: SelfReading;
  /** True while a write runs (the rows say "Saving..."); a string is another reason they are read only. */
  saving?: boolean | string;
}) {
  const { t } = useTranslation();
  const shown = isolateName(name);
  const userReason: ReactNode =
    self === "self"
      ? t("personCan.adminSelf")
      : self === "unknown" && initialAdmin
        ? t("personCan.adminUnknownSelf")
        : undefined;
  const adminReason: ReactNode =
    adminGroup.kind === "missing"
      ? t("personCan.adminNoGroup")
      : adminGroup.kind === "loading"
        ? t("personPage.powers.adminLoading")
        : adminGroup.kind === "failed"
          ? t("personCan.optionFailed")
          : undefined;
  return (
    <div className="flex flex-col gap-pair">
      <ChoiceCards<Role>
        aria-label={t("personPage.jump.powers", { name: shown })}
        value={self === "self" || admin ? "admin" : "user"}
        onValueChange={(role) => {
          if (saving === false) {
            onChange(role === "admin");
          }
        }}
      >
        <ChoiceCard
          value="user"
          title={t("personPage.powers.user")}
          line={t("personPage.powers.userLine")}
          unavailable={userReason}
        />
        <ChoiceCard
          value="admin"
          title={t("personPage.powers.admin")}
          line={t("personPage.powers.adminLine")}
          glyph={<ShieldUser aria-hidden="true" className="size-6" />}
          unavailable={
            // An administrator stays chosen whatever the group's read says.
            admin && initialAdmin ? undefined : adminReason
          }
          warning={
            admin && !initialAdmin ? (
              <Trans
                i18nKey="personCan.adminWarn"
                components={{ name: <PersonNameText value={name} /> }}
              />
            ) : undefined
          }
        />
      </ChoiceCards>
      <CheckFailed check={adminGroup} />
    </div>
  );
}

export function SshSetting({
  name,
  ssh,
  initialSsh,
  onChange,
  sshGroup,
  sshLine,
  inRoot,
  saving = false,
}: {
  name: string;
  ssh: boolean;
  initialSsh: boolean;
  onChange: (ssh: boolean) => void;
  sshGroup: GroupCheck;
  sshLine: SshLine;
  /** In the system group `root`, which lets them in over SSH whatever this switch says. */
  inRoot: boolean;
  /** True while a write runs (the rows say "Saving..."); a string is another reason they are read only. */
  saving?: boolean | string;
}) {
  const { t } = useTranslation();
  const slot = { name: <PersonNameText value={name} /> };
  const unavailable: ReactNode =
    sshGroup.kind === "missing"
      ? t("personCan.sshNoGroup")
      : sshGroup.kind === "loading"
        ? t("personPage.powers.adminLoading")
        : sshGroup.kind === "failed"
          ? t("personCan.optionFailed")
          : saving === true
            ? t("access.saving")
            : saving === false
              ? undefined
              : saving;

  let line: ReactNode = null;
  switch (sshLine) {
    case "unread":
      line = t("personCan.sshUnread");
      break;
    case "off":
      line = (
        <>
          {t("personCan.sshOff")}{" "}
          <Link to="/services/ssh" className={routerLinkClass}>
            {t("personCan.sshOffLink")}
          </Link>
        </>
      );
      break;
    case "keysOnly":
      line = (
        <>
          <Trans i18nKey="personCan.sshKeysOnly" components={slot} />{" "}
          <ExternalLink href={CLASSIC.users} newTabLabel={t("app.newTab")}>
            {t("users.classicLink")}
          </ExternalLink>
        </>
      );
      break;
    case null:
      break;
  }

  return (
    <SettingSwitch
      label={t("personCan.ssh")}
      hint={<Trans i18nKey="personCan.sshHint" components={slot} />}
      warning={
        ssh && !initialSsh ? (
          <Trans i18nKey="personCan.sshWarn" components={slot} />
        ) : undefined
      }
      checked={ssh}
      onCheckedChange={onChange}
      unavailable={unavailable === undefined ? undefined : unavailable}
    >
      {line === null ? null : <p className="mt-1 text-sm">{line}</p>}
      {inRoot && !ssh ? (
        <p className="mt-1 text-sm">
          <Trans i18nKey="personCan.sshRoot" components={slot} />
        </p>
      ) : null}
      <CheckFailed check={sshGroup} />
    </SettingSwitch>
  );
}
