// SPDX-License-Identifier: GPL-3.0-or-later
// "Details" on a person's page (redesign-users 3.7; phase 5 users design 2.3, 0.2, 0.6, 0.11; P14,
// P15): the facts that were the summary card. The description and the email address are fields, part
// of the page's draft, counted and saved by the one save bar; a field the save refused says why under
// it. Then the facts: the home folder (its shared folder linked, or "Home folders are off." with the
// settings link), the SSH keys, whether they can change their own details, "Why can't I rename alex?",
// and "Technical details" as a disclosure. The email address is never a link (UI-3); everything from
// the server is text (UI-2).
import type {
  SharedFolder,
  UserAccount,
} from "@omv-webui/react-api-omv/generated";
import {
  CopyButton,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  FactList,
  FactListItem,
  FactListLabel,
  FactListValue,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  Identifier,
  PageSection,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { IdCard } from "lucide-react";
import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { isFolderAddress } from "../../sharedFolders/folderAddress.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { DETAILS_FIELDS } from "../../users/personPage.ts";
import { DEFAULT_GROUP } from "../../users/systemGroups.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { PersonNameText } from "../atoms/PersonNameText.tsx";

/** Where the person's home folder is (2.3), as the page read it. */
export type HomeFact =
  | { kind: "on"; folder: SharedFolder }
  | { kind: "off" }
  /** On, but the shared folder that holds them no longer exists (12.7). */
  | { kind: "gone" }
  | { kind: "unknown" };

const NO_HOME = "/nonexistent";

function None() {
  const { t } = useTranslation();
  return <span className="text-muted-foreground">{t("common.none")}</span>;
}

export function PersonDetails({
  id,
  person,
  home,
  description,
  email,
  onDescriptionChange,
  onEmailChange,
  descriptionChanged,
  emailChanged,
  problems,
  emailPending,
  saving,
}: {
  id: string;
  person: UserAccount;
  home: HomeFact;
  /** The fields as the page shows them (the draft over what is stored). */
  description: string;
  email: string;
  onDescriptionChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  descriptionChanged: boolean;
  emailChanged: boolean;
  /** What the save refused in these fields. */
  problems: { description: "tooLong" | "chars" | null; email: boolean };
  /** This session changed the email address and Email is still pending (0.4). */
  emailPending: boolean;
  saving: boolean;
}) {
  const { t } = useTranslation();
  const name = person.name;
  const slot = { name: <PersonNameText value={name} /> };
  const keys = (person.sshpubkeys ?? []).length;
  const dir = person.dir ?? "";

  let homeValue: ReactNode;
  if (home.kind === "on") {
    const value = (
      <Trans
        i18nKey="person.fact.homeValue"
        components={{
          folder: <FolderNameText value={home.folder.name} />,
          ...slot,
        }}
      />
    );
    homeValue = isFolderAddress(home.folder.uuid) ? (
      <Link
        to="/storage/shared-folders/$folder"
        params={{ folder: home.folder.uuid }}
        className={routerLinkClass}
      >
        {value}
      </Link>
    ) : (
      value
    );
  } else if (home.kind === "off" || home.kind === "gone") {
    homeValue = (
      <>
        {home.kind === "off"
          ? t("person.fact.homeOff")
          : t("homeFolders.state.gone")}{" "}
        <Link to="/usermgmt/settings" className={routerLinkClass}>
          {t("person.fact.homeLink")}
        </Link>
      </>
    );
  } else {
    homeValue = (
      <span className="text-muted-foreground">{t("users.notKnown")}</span>
    );
  }

  return (
    <PageSection
      id={id}
      heading={t("personPage.details.title")}
      icon={<IdCard />}
    >
      <div className="flex max-w-[40rem] flex-col gap-group">
        <div className="flex flex-col gap-4">
          <Field invalid={problems.description === null ? undefined : true}>
            <FieldLabel>
              {t("person.details.description")}
              {descriptionChanged ? (
                <span className="ms-2 text-sm font-normal text-pending-label">
                  {t("access.changed")}
                </span>
              ) : null}
            </FieldLabel>
            <FieldControl
              id={DETAILS_FIELDS.description}
              autoComplete="off"
              dir="auto"
              width="wide"
              readOnly={saving}
              value={description}
              onChange={(event) => onDescriptionChange(event.target.value)}
            />
            <FieldHint>{t("person.details.descriptionHint")}</FieldHint>
            {problems.description === null ? null : (
              <FieldError match>
                {problems.description === "tooLong"
                  ? t("person.details.descriptionTooLong")
                  : t("person.details.descriptionChars")}
              </FieldError>
            )}
          </Field>
          <Field invalid={problems.email ? true : undefined}>
            <FieldLabel>
              {t("person.details.email")}
              {emailChanged ? (
                <span className="ms-2 text-sm font-normal text-pending-label">
                  {t("access.changed")}
                </span>
              ) : null}
            </FieldLabel>
            <span className="flex flex-wrap items-center gap-2">
              <FieldControl
                id={DETAILS_FIELDS.email}
                type="email"
                autoComplete="off"
                spellCheck={false}
                width="wide"
                readOnly={saving}
                value={email}
                onChange={(event) => onEmailChange(event.target.value)}
              />
              {emailPending ? <PendingMark /> : null}
            </span>
            <FieldHint>{t("users.term.email")}</FieldHint>
            {problems.email ? (
              <FieldError match>{t("person.details.emailInvalid")}</FieldError>
            ) : null}
          </Field>
        </div>
        <FactList>
          <FactListItem>
            <FactListLabel>{t("person.fact.home")}</FactListLabel>
            <FactListValue>{homeValue}</FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>{t("person.fact.keys")}</FactListLabel>
            <FactListValue>
              {keys === 0 ? (
                <None />
              ) : (
                t("person.fact.keysCount", { count: keys })
              )}
            </FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>{t("person.fact.ownDetails")}</FactListLabel>
            <FactListValue>
              <span className="flex flex-col">
                <span>
                  {person.disallowusermod === true
                    ? t("users.no")
                    : t("users.yes")}
                </span>
                <span className="text-sm text-muted-foreground">
                  {t("person.fact.ownDetailsClassic")}
                </span>
              </span>
            </FactListValue>
          </FactListItem>
        </FactList>
        <div className="flex flex-col items-start gap-2">
          <Disclosure>
            <DisclosureTrigger>
              {t("person.rename.why", { name: isolateName(name) })}
            </DisclosureTrigger>
            <DisclosurePanel>
              <p className="max-w-prose text-sm text-muted-foreground">
                <Trans i18nKey="person.rename.body" components={slot} />
              </p>
            </DisclosurePanel>
          </Disclosure>
          <Disclosure>
            <DisclosureTrigger>{t("person.fact.technical")}</DisclosureTrigger>
            <DisclosurePanel>
              <FactList>
                <FactListItem>
                  <FactListLabel>{t("person.fact.uid")}</FactListLabel>
                  <FactListValue>
                    <span className="tabular-nums">
                      {person.uid === undefined ? "" : String(person.uid)}
                    </span>
                  </FactListValue>
                </FactListItem>
                <FactListItem>
                  <FactListLabel>{t("person.fact.gid")}</FactListLabel>
                  <FactListValue>
                    <Identifier>
                      {person.gid === 100 || person.gid === undefined
                        ? DEFAULT_GROUP
                        : String(person.gid)}
                    </Identifier>
                  </FactListValue>
                </FactListItem>
                <FactListItem>
                  <FactListLabel>{t("person.fact.shell")}</FactListLabel>
                  <FactListValue>
                    <Identifier>{inertBidi(person.shell ?? "")}</Identifier>
                  </FactListValue>
                </FactListItem>
                <FactListItem>
                  <FactListLabel>{t("person.fact.dir")}</FactListLabel>
                  <FactListValue>
                    {dir === "" || dir === NO_HOME ? (
                      <None />
                    ) : (
                      <span className="flex flex-wrap items-center gap-2">
                        <Identifier className="[overflow-wrap:anywhere]">
                          {inertBidi(dir)}
                        </Identifier>
                        <CopyButton
                          text={dir}
                          label={t("person.fact.dir")}
                          copiedLabel={t("common.copied")}
                          selectedLabel={t("common.copySelected")}
                          size="icon-sm"
                        />
                      </span>
                    )}
                  </FactListValue>
                </FactListItem>
              </FactList>
            </DisclosurePanel>
          </Disclosure>
        </div>
      </div>
    </PageSection>
  );
}
