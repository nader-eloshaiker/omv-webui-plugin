// SPDX-License-Identifier: GPL-3.0-or-later
// "What {{name}} may change" on a person's page (redesign-users 3.5; phase 5 users design 3; 0.5, 0.8;
// P3, P4, P5, D6): the add form's question with the same pieces: the two role cards, then "May sign in
// over SSH" as a settings row after a gap, then the other system groups the person is in (kept on
// every save, 3.4), with the warning when any gives control. The choices are the page's draft: the
// page's one save bar saves them, after the confirmation of users 3.5.
import type {
  UserAccount,
  UserGroup,
} from "@omv-webui/react-api-omv/generated";
import {
  ExternalLink,
  InlineAlert,
  PageSection,
  Skeleton,
} from "@omv-webui/react-ui-components";
import { ShieldCheck } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { isolateName } from "../../format/isolate.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import type { GroupCheck, SshLine } from "../../users/personPage.ts";
import {
  inRootGroup,
  otherSystemGroups,
  type SelfReading,
} from "../../users/userModel.ts";
import { PersonNameText } from "../atoms/PersonNameText.tsx";
import { RoleCards, SshSetting } from "../molecules/PersonPowerFields.tsx";

export function PersonPowersSection({
  id,
  person,
  groups,
  self,
  adminGroup,
  sshGroup,
  sshLine,
  admin,
  ssh,
  initial,
  onChange,
  saving,
}: {
  id: string;
  person: UserAccount;
  /** The OMV groups, so system groups can be told from them; undefined while read. */
  groups: readonly UserGroup[] | undefined;
  self: SelfReading;
  adminGroup: GroupCheck;
  sshGroup: GroupCheck;
  sshLine: SshLine;
  /** As the page shows them (the draft over what is stored). */
  admin: boolean;
  ssh: boolean;
  initial: { admin: boolean; ssh: boolean };
  onChange: (next: { admin?: boolean; ssh?: boolean }) => void;
  saving: boolean;
}) {
  const { t } = useTranslation();
  const name = person.name;
  const slot = { name: <PersonNameText value={name} /> };
  const others = groups === undefined ? [] : otherSystemGroups(person, groups);
  const warned = others.filter((g) => g.warned).map((g) => g.name);

  return (
    <PageSection
      id={id}
      heading={t("personPage.powers.title", { name: isolateName(name) })}
      icon={<ShieldCheck />}
      lead={t("personPage.powers.intro")}
    >
      {groups === undefined ? (
        <div aria-hidden="true" className="flex flex-col gap-3">
          <Skeleton shape="block" className="h-20 w-full max-w-xl" />
          <Skeleton className="w-64" />
        </div>
      ) : (
        <div className="flex max-w-3xl flex-col gap-group">
          <RoleCards
            name={name}
            admin={admin}
            initialAdmin={initial.admin}
            onChange={(next) => onChange({ admin: next })}
            adminGroup={adminGroup}
            self={self}
            saving={saving}
          />
          <SshSetting
            name={name}
            ssh={ssh}
            initialSsh={initial.ssh}
            onChange={(next) => onChange({ ssh: next })}
            sshGroup={sshGroup}
            sshLine={sshLine}
            inRoot={inRootGroup(person)}
            saving={saving}
          />
        </div>
      )}
      {others.length > 0 ? (
        <div className="flex max-w-prose flex-col gap-2">
          <h3 className="text-base font-semibold">
            {t("personCan.other.title")}
          </h3>
          <p className="text-sm text-muted-foreground">
            <Trans i18nKey="personCan.other.intro" components={slot} />
          </p>
          {warned.length > 0 ? (
            <InlineAlert tone="neutral" icon="warning">
              <Trans
                i18nKey="personCan.other.warn"
                values={{ groups: warned.map(isolateName).join(", ") }}
                components={slot}
              />{" "}
              <ExternalLink href={CLASSIC.users} newTabLabel={t("app.newTab")}>
                {t("users.classicLink")}
              </ExternalLink>
            </InlineAlert>
          ) : null}
          <ul className="flex flex-col gap-1 text-sm">
            {others.map((g) => (
              <li key={g.name}>
                <PersonNameText value={g.name} />
                {g.wordsKey === null ? null : (
                  <>: {t(g.wordsKey as "systemGroup.root")}</>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </PageSection>
  );
}
