// SPDX-License-Identifier: GPL-3.0-or-later
// "Who can sign in" on the SSH page (docs/design/redesign-services.md 6; phase 5 users design 13.2):
// the users in `_ssh` or `root` as rows, each with its initials, its name opening its page (the whole
// row) and its description; five, then how many more; then "Users with SSH sign-in", which opens the
// Users list with its SSH filter, handed over in memory (never in the address, UI-4). Nobody: a faint
// person, where to allow it, and "Choose users" to the whole Users list (the header says that nobody
// can). Names and descriptions are text (UI-2).
import type { UserAccount } from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  List,
  ListRow,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { Link, useNavigate } from "@tanstack/react-router";
import { Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { sshPeople } from "../../ssh/sshPeople.ts";
import { handOverUsersFilter } from "../../users/usersSession.ts";
import { PersonAvatar } from "../atoms/PersonAvatar.tsx";
import { PersonLink } from "../atoms/PersonLink.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceGoLine } from "../molecules/ServiceGoLine.tsx";
import { ServiceNothingYet } from "../molecules/ServiceNothingYet.tsx";

export function SshPeopleList({
  users,
  failed,
}: {
  /** UserMgmt.getUserList's rows; undefined while read. */
  users: readonly UserAccount[] | undefined;
  failed: { error: unknown; onRetry: () => void; retrying: boolean } | null;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  if (users === undefined) {
    if (failed !== null) {
      return (
        <ReadFailed
          error={failed.error}
          onRetry={failed.onRetry}
          retrying={failed.retrying}
        >
          {t("ssh.who.loadFailed")}
        </ReadFailed>
      );
    }
    return (
      <div role="status" aria-busy="true" className="flex flex-col gap-pair">
        <span className="sr-only">{t("app.loading")}</span>
        {[0, 1].map((i) => (
          <Skeleton
            key={i}
            aria-hidden="true"
            shape="block"
            className="h-10 w-full max-w-[44rem]"
          />
        ))}
      </div>
    );
  }
  const people = sshPeople(users);
  if (people.count === 0) {
    return (
      <ServiceNothingYet
        drawing="person"
        title={t("ssh.who.empty")}
        action={
          <Button
            variant="primary"
            onClick={() => void navigate({ to: "/usermgmt/users" })}
          >
            {t("ssh.who.choose")}
          </Button>
        }
      />
    );
  }
  return (
    <>
      <List aria-label={t("ssh.who.title")} className="max-w-[44rem]">
        {people.shown.map((user) => (
          <ListRow key={user.name}>
            <PersonAvatar name={user.name} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <PersonLink name={user.name} row />
              {user.comment === undefined || user.comment === "" ? null : (
                <span
                  dir="auto"
                  className="text-sm text-muted-foreground [overflow-wrap:anywhere]"
                >
                  {inertBidi(user.comment)}
                </span>
              )}
            </span>
          </ListRow>
        ))}
        {people.more > 0 ? (
          <ListRow className="text-muted-foreground">
            {t("ssh.who.more", { count: people.more })}
          </ListRow>
        ) : null}
      </List>
      <ServiceGoLine icon={<Users className="size-5" />}>
        <Link
          to="/usermgmt/users"
          className={routerLinkClass}
          onClick={() => handOverUsersFilter("ssh")}
        >
          {t("ssh.who.all")}
        </Link>
      </ServiceGoLine>
    </>
  );
}
