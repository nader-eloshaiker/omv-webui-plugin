// SPDX-License-Identifier: GPL-3.0-or-later
// The top of a person's page (redesign-users 3.1), composed as the shared folder's: the title with the
// initials avatar on its plate before the name; the secondary line, the description and the email
// address with its copy button; the answer at the answer size with no status icon (a person has no
// state, users 0.3): what they can open, from the route that decides each folder, then whether they
// can change the NAS's settings and whether they may sign in over SSH, each with its glyph; the pending
// line when this session saved access that is not applied; "Read at" with Refresh; the jump links.
// Beside it at 1024px and wider (under it below that), the access picture on its plate. The answer
// follows what is stored; the picture also marks what the draft would change (1.1). The picture
// claims nothing the sentences do not say, so it is hidden from assistive technology. Server text as
// text (UI-2); the email address is never a link (UI-3).
import type { UserAccount } from "@omv-webui/react-api-omv/generated";
import {
  AccessPicture,
  CopyButton,
  Identifier,
  panelClass,
  Skeleton,
  type AccessPictureRoute,
} from "@omv-webui/react-ui-components";
import { ShieldUser, SquareTerminal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { useAccessPictureWords } from "../../hooks/useAccessPictureWords.ts";
import { initials } from "../../sharedFolders/folderReach.ts";
import { listWords } from "../../users/personAccess.ts";
import { PERSON_SECTIONS } from "../../users/personPage.ts";
import { ZfsReadAt } from "../molecules/ZfsReadAt.tsx";
import { OnThisPage } from "./ZfsPoolTop.tsx";

/** Up to this many folders, the answer names them; more, it counts them (3.1). */
const NAMED_UP_TO = 4;

/** The title: the initials avatar on its plate, then the name. */
export function PersonTitle({ name }: { name: string }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span
        aria-hidden="true"
        className="grid size-12 flex-none place-items-center rounded-full border border-border bg-surface-raised shadow-raised"
      >
        <span className="grid size-9 place-items-center rounded-full bg-muted-strong text-sm font-semibold text-foreground">
          {initials(inertBidi(name))}
        </span>
      </span>
      <bdi dir="auto" className="min-w-0 [overflow-wrap:anywhere]">
        {inertBidi(name)}
      </bdi>
    </span>
  );
}

/** The secondary line: the description and the email address, when set. */
export function PersonSubtitle({ person }: { person: UserAccount }) {
  const { t } = useTranslation();
  const comment = person.comment ?? "";
  const email = person.email ?? "";
  if (comment === "" && email === "") {
    return <p>{t("person.subtitleNone")}</p>;
  }
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {comment === "" ? null : (
        <bdi dir="auto" className="[overflow-wrap:anywhere]">
          {inertBidi(comment)}
        </bdi>
      )}
      {email === "" ? null : (
        <span className="flex min-w-0 items-center gap-1">
          <Identifier className="[overflow-wrap:anywhere]">
            {inertBidi(email)}
          </Identifier>
          <CopyButton
            text={email}
            label={t("person.copyEmail", { name: isolateName(person.name) })}
            copiedLabel={t("common.copied")}
            selectedLabel={t("common.copySelected")}
            size="icon-sm"
          />
        </span>
      )}
    </p>
  );
}

function OpensSentence({
  name,
  opens,
}: {
  name: string;
  /** The folders they can open, by level; null when the reads failed; undefined while read. */
  opens: { rw: readonly string[]; ro: readonly string[] } | null | undefined;
}) {
  const { t } = useTranslation();
  const shown = isolateName(name);
  if (opens === undefined) {
    return <Skeleton className="inline-block w-64 align-middle" />;
  }
  if (opens === null) {
    return <>{t("personPage.answer.unread", { name: shown })}</>;
  }
  const count = opens.rw.length + opens.ro.length;
  if (count === 0) {
    return <>{t("personPage.answer.none", { name: shown })}</>;
  }
  if (count > NAMED_UP_TO) {
    if (opens.ro.length === 0) {
      return <>{t("personPage.answer.manyRw", { name: shown, count })}</>;
    }
    if (opens.rw.length === 0) {
      return <>{t("personPage.answer.manyRo", { name: shown, count })}</>;
    }
    return (
      <>
        {t("personPage.answer.manyMixed", {
          name: shown,
          count,
          rw: opens.rw.length,
          ro: opens.ro.length,
        })}
      </>
    );
  }
  const parts = [
    ...(opens.rw.length === 0
      ? []
      : [
          t("personPage.answer.partRw", {
            list: listWords(opens.rw.map(isolateName)),
          }),
        ]),
    ...(opens.ro.length === 0
      ? []
      : [
          t("personPage.answer.partRo", {
            list: listWords(opens.ro.map(isolateName)),
          }),
        ]),
  ];
  return (
    <>
      {t("personPage.answer.opens", {
        name: shown,
        count,
        parts: parts.join(", "),
      })}
    </>
  );
}

export function PersonAnswer({
  name,
  opens,
  admin,
  ssh,
  pending,
  readAt,
  onRefresh,
  refreshing,
}: {
  name: string;
  opens: { rw: readonly string[]; ro: readonly string[] } | null | undefined;
  /** As stored. */
  admin: boolean;
  ssh: boolean;
  /** This session saved access that is not applied yet. */
  pending: boolean;
  readAt: number;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex max-w-prose flex-col items-start gap-pair">
      {/* Polite: a Refresh that changes the answer is heard once. */}
      <div role="status" className="flex flex-col gap-1">
        <p className="text-lg text-foreground">
          <OpensSentence name={name} opens={opens} />{" "}
          {admin ? (
            <span>
              <ShieldUser
                aria-hidden="true"
                className="me-1 inline size-5 align-[-0.2em] text-foreground"
              />
              {t("personPage.answer.admin")}
            </span>
          ) : (
            t("personPage.answer.noAdmin")
          )}
          {ssh ? (
            <>
              {" "}
              <span>
                <SquareTerminal
                  aria-hidden="true"
                  className="me-1 inline size-5 align-[-0.2em] text-foreground"
                />
                {t("personPage.answer.ssh")}
              </span>
            </>
          ) : null}
        </p>
        {pending ? (
          <p className="flex items-center gap-1.5 text-sm font-semibold text-pending-label">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full bg-pending"
            />
            {t("personPage.answer.pending")}
          </p>
        ) : null}
      </div>
      <ZfsReadAt
        at={readAt}
        pollFailed={false}
        polling={false}
        onRetry={onRefresh}
        onRefresh={onRefresh}
        refreshing={refreshing}
      />
    </div>
  );
}

/** The jump links to the page's sections. */
export function PersonOnThisPage({ name }: { name: string }) {
  const { t } = useTranslation();
  const shown = isolateName(name);
  const items = [
    [PERSON_SECTIONS.open, t("personPage.jump.open", { name: shown })],
    [PERSON_SECTIONS.groups, t("personPage.jump.groups")],
    [PERSON_SECTIONS.powers, t("personPage.jump.powers", { name: shown })],
    [PERSON_SECTIONS.password, t("personPage.jump.password")],
    [PERSON_SECTIONS.details, t("personPage.jump.details")],
    [PERSON_SECTIONS.delete, t("personPage.jump.delete")],
  ] as const;
  return <OnThisPage items={items} />;
}

/** The access picture, large, on its plate beside the answer. */
export function PersonAside({
  name,
  admin,
  ssh,
  adminPending,
  sshPending,
  routes,
  routesRead,
  state = "present",
}: {
  name: string;
  admin: boolean;
  ssh: boolean;
  adminPending?: boolean;
  sshPending?: boolean;
  routes: readonly AccessPictureRoute[];
  routesRead: boolean;
  state?: "present" | "new";
}) {
  const words = useAccessPictureWords();
  return (
    <div
      className={panelClass({
        ground: "plate",
        className:
          "flex w-full max-w-full min-w-0 justify-center px-4 pt-5 pb-3 lg:w-[31rem]",
      })}
    >
      <AccessPicture
        person={{
          name: inertBidi(name),
          initials: initials(inertBidi(name)),
          admin,
          ssh,
          adminPending,
          sshPending,
          state,
        }}
        routes={routes}
        routesRead={routesRead}
        words={words}
      />
    </div>
  );
}
