// SPDX-License-Identifier: GPL-3.0-or-later
// "What {{name}} can open" on a person's page (redesign-users 3.3): the heading with the pending mark
// when this session saved access that is not applied (0.4), one line of what the choices do, the count
// ("3 of 5 can be opened", from the route that decides each folder), then the folder rows
// (PersonFolderRows, the same rows as in "Add a person"), and "Why can alex still not open a folder?"
// with the file-permissions sentence and its classic link. Its states: the reads (loading, failed with
// the server's words and Try again), and no shared folders ("Add a shared folder"). The rows are the
// page's draft; the page's one save bar saves them.
import type { ConfiguredFilesystem } from "@omv-webui/react-api-omv/generated";
import {
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  ExternalLink,
  PageSection,
  Skeleton,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import { isolateName } from "../../format/isolate.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import type { Access } from "../../sharedFolders/accessModel.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import {
  opensOf,
  type AccessState,
  type PersonFolder,
} from "../../users/personAccess.ts";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { PersonFolderRows } from "./PersonFolderRows.tsx";

export function PersonAccessSection({
  id,
  name,
  folders,
  failed,
  fileSystems,
  state,
  initialOf,
  onChange,
  onChangeMany,
  flagged,
  pending,
  saving,
  listRef,
}: {
  id: string;
  name: string;
  /** The folder rows; undefined while the folders, people, groups and shares are read. */
  folders: readonly PersonFolder[] | undefined;
  failed: { error: unknown; onRetry: () => void; retrying: boolean } | null;
  fileSystems: readonly ConfiguredFilesystem[] | undefined;
  state: AccessState;
  initialOf: (folder: PersonFolder) => Access;
  onChange: (uuid: string, value: Access) => void;
  onChangeMany: (uuids: readonly string[], value: Access) => void;
  flagged: readonly string[];
  pending: boolean;
  saving: boolean;
  listRef: Ref<HTMLDivElement>;
}) {
  const { t } = useTranslation();
  const shown = isolateName(name);

  let body;
  if (folders === undefined) {
    body =
      failed === null ? (
        <div aria-busy="true" className="flex flex-col gap-2">
          <span className="sr-only">{t("personPage.open.loading")}</span>
          <Skeleton shape="block" className="h-14 w-full" />
          <Skeleton shape="block" className="h-14 w-full" />
          <Skeleton shape="block" className="h-14 w-full" />
        </div>
      ) : (
        <ReadFailed
          error={failed.error}
          retrying={failed.retrying}
          onRetry={failed.onRetry}
        >
          {t("personPage.open.loadFailed")}
        </ReadFailed>
      );
  } else if (folders.length === 0) {
    body = (
      <p className="max-w-prose">
        {t("personPage.open.empty")}{" "}
        <Link to="/storage/shared-folders/add" className={routerLinkClass}>
          {t("personPage.open.emptyLink")}
        </Link>
      </p>
    );
  } else {
    const opens = opensOf(folders, name, state);
    body = (
      <>
        <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="font-semibold text-foreground">
            {t("personPage.open.head")}
          </span>
          <span className="text-sm text-muted-foreground tabular-nums">
            {t("personPage.open.count", {
              count: opens.rw.length + opens.ro.length,
              total: folders.length,
            })}
          </span>
        </p>
        <PersonFolderRows
          name={name}
          folders={folders}
          fileSystems={fileSystems}
          state={state}
          initialOf={initialOf}
          onChange={onChange}
          onChangeMany={onChangeMany}
          flagged={flagged}
          saving={saving}
          listRef={listRef}
        />
        <Disclosure>
          <DisclosureTrigger>
            {t("personPage.open.why", { name: shown })}
          </DisclosureTrigger>
          <DisclosurePanel>
            <p className="max-w-prose text-sm text-muted-foreground">
              {t("access.network")}{" "}
              <ExternalLink
                href={CLASSIC.sharedFolders}
                newTabLabel={t("app.newTab")}
              >
                {t("access.networkLink")}
              </ExternalLink>
            </p>
          </DisclosurePanel>
        </Disclosure>
      </>
    );
  }

  return (
    <PageSection
      id={id}
      heading={t("personPage.open.title", { name: shown })}
      besideHeading={pending ? <PendingMark /> : undefined}
      lead={t("personPage.open.intro", { name: shown })}
    >
      <div className="flex max-w-[48rem] min-w-0 flex-col gap-pair">{body}</div>
    </PageSection>
  );
}
