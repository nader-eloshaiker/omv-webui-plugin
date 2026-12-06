// SPDX-License-Identifier: GPL-3.0-or-later
// Users > Settings, "Home folders" (redesign-users 8; phase 5 users design 12, D15; P12), for
// administrators, composed as a shared folder's page: the answer (off; on in a folder, on its drive;
// or the folder not OK, critical, with users 12.7's cases) with the home folders picture beside it on
// its plate, "Read at" with Refresh, and "What is a home folder?". Off: "Where should home folders be
// kept?", the shared folders that may hold them as choice cards grouped by drive (OK, mounted, not on
// the system drive, not a whole file system: settled on the test VM), and "Turn on home folders in
// Homes…". On: one row to turn them off, the move line and the Windows and Mac line. Both are plain
// confirmations (nothing is erased); each sends both fields of UserMgmt.setSettings, which works for
// every person inside the request and leaves Windows and Mac sharing pending (the band). Moving them to
// another shared folder stays in the classic interface. Fail closed: a read the offer rests on that
// failed leaves nothing offered, with its sentence and "Try again". A normal user who types the
// address gets the "only administrators" page, and nothing is called first.
import type {
  ConfiguredFilesystem,
  SharedFolder,
} from "@omv-webui/react-api-omv/generated";
import {
  ExternalLink,
  HelpDisclosure,
  HomesPicture,
  Icon,
  Page,
  PageHeader,
  PageSection,
  panelClass,
  Skeleton,
  StatusIcon,
  type HomesPictureProps,
} from "@omv-webui/react-ui-components";
import { useRef, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { naturalCompare } from "../../groups/groupsTable.ts";
import { homeState, type HomeState } from "../../homeFolders/homeModel.ts";
import { homePending, homeSession } from "../../homeFolders/homeSession.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { useHomeSettings } from "../../hooks/useGroupsApi.ts";
import {
  useSharedFoldersAll,
  useShareFileSystems,
  useSharesSystem,
  useSmbSettings,
  useUserAccounts,
} from "../../hooks/useSharesReads.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import { useSession } from "../../session/sessionContext.ts";
import { folderFs } from "../../sharedFolders/shareActions.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { FolderLink } from "../atoms/FolderLink.tsx";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { FolderStateView } from "../molecules/FolderStateView.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ZfsReadAt } from "../molecules/ZfsReadAt.tsx";
import { HomeFoldersTurnOff } from "../organisms/HomeFoldersTurnOff.tsx";
import { HomeFoldersTurnOn } from "../organisms/HomeFoldersTurnOn.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

/** The picture draws three people, then "and 3 more". */
const DRAWN_PEOPLE = 3;

export function HomeFoldersPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("homeFolders.title")} />;
  }
  return <HomeFolders />;
}

/** Why people cannot reach their home folders, when they are on (users 12.7). */
type Broken = "notMounted" | "missing" | "notOk";

function brokenOf(state: HomeState, fsKnown: boolean): Broken | null {
  if (state.kind !== "on" || !fsKnown || state.state.pill === "ok") {
    return null;
  }
  const s = state.state;
  if (s.pill === "critical" && s.reason === "fsNotMounted") {
    return "notMounted";
  }
  if (s.pill === "critical" && s.reason === "fsMissing") {
    return "missing";
  }
  return "notOk";
}

function HomeFolders() {
  const { t } = useTranslation();
  const fsWords = useFsWords();
  const settings = useHomeSettings({ focus: true });
  const folders = useSharedFoldersAll({ focus: true });
  const fileSystems = useShareFileSystems({ focus: true });
  const smb = useSmbSettings({ focus: true });
  const users = useUserAccounts({ focus: true });
  const system = useSharesSystem();
  const memory = useMemoryStore(homeSession);
  const stateRef = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState("");
  const pending = system.pending ?? [];

  const peopleCount = users.data?.data.length;
  const names = (users.data?.data ?? [])
    .map((u) => u.name)
    .sort(naturalCompare)
    .map(inertBidi);
  const smbOn = smb.data?.enable === true;
  const homesShared = smbOn && smb.data?.homesenable === true;
  const fsRows = fileSystems.data?.data;
  const fsFailed = fileSystems.isError && fsRows === undefined;
  const refreshing =
    settings.isFetching || folders.isFetching || fileSystems.isFetching;
  const refresh = () => {
    void settings.refetch();
    void folders.refetch();
    void fileSystems.refetch();
    void smb.refetch();
    void users.refetch();
  };

  const driveOf = (folder: SharedFolder): string | undefined => {
    const fs: ConfiguredFilesystem | undefined =
      fsRows === undefined ? undefined : folderFs(folder, fsRows);
    return fs === undefined ? undefined : fsWords.nameText(fs);
  };
  const pictureOf = (
    folder: SharedFolder | undefined,
    state: HomesPictureProps["state"],
    cut?: string,
  ): HomesPictureProps => {
    const drive = folder === undefined ? undefined : driveOf(folder);
    return {
      folder:
        folder === undefined
          ? { name: "", placeholder: t("homeFolders.picture.placeholder") }
          : {
              name: inertBidi(folder.name),
              ...(drive === undefined ? {} : { drive: inertBidi(drive) }),
            },
      people: names,
      ...(names.length > DRAWN_PEOPLE
        ? {
            more: t("homeFolders.picture.more", {
              count: names.length - DRAWN_PEOPLE,
            }),
          }
        : {}),
      state,
      offWords: t("homeFolders.picture.off"),
      ...(cut === undefined ? {} : { breakWords: [cut] }),
    };
  };

  const header = (aside?: ReactNode, answer?: ReactNode) => (
    <PageHeader
      title={
        <div className="flex min-w-0 items-center gap-3.5">
          <span
            aria-hidden="true"
            className="grid size-11 flex-none place-items-center rounded-md bg-muted-strong text-foreground"
          >
            <Icon name="home-folder" size={24} motion="none" />
          </span>
          <PageTitle>{t("homeFolders.title")}</PageTitle>
        </div>
      }
      subtitle={t("homeFolders.subtitle")}
      aside={aside}
    >
      {answer}
      <HelpDisclosure question={t("homeFolders.what")}>
        <p>{t("users.term.home")}</p>
      </HelpDisclosure>
    </PageHeader>
  );

  if (settings.data === undefined && settings.isError) {
    return (
      <Page>
        {header()}
        <PageSection>
          <ReadFailed
            error={settings.error}
            onRetry={() => void settings.refetch()}
            retrying={settings.isFetching}
          >
            {t("homeFolders.loadFailed")}
          </ReadFailed>
        </PageSection>
      </Page>
    );
  }
  if (
    settings.data === undefined ||
    (folders.data === undefined && !folders.isError)
  ) {
    return (
      <Page aria-busy="true">
        <p role="status" className="sr-only">
          {t("homeFolders.loading")}
        </p>
        <div className="flex flex-col gap-group lg:flex-row lg:justify-between">
          <div aria-hidden="true" className="flex flex-col gap-pair">
            <Skeleton shape="block" className="h-8 w-56" />
            <Skeleton className="w-40" />
            <Skeleton className="mt-4 h-6 w-80 max-w-full" />
          </div>
          <Skeleton shape="block" className="h-40 w-full max-w-md rounded-lg" />
        </div>
        <div aria-hidden="true" className="flex flex-col gap-pair">
          <Skeleton shape="block" className="h-6 w-64" />
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} shape="block" className="h-14 w-full max-w-xl" />
          ))}
        </div>
      </Page>
    );
  }
  if (folders.data === undefined) {
    return (
      <Page>
        {header()}
        <PageSection>
          <ReadFailed
            error={folders.error}
            onRetry={() => void folders.refetch()}
            retrying={folders.isFetching}
          >
            {t("sharedFolders.loadFailed")}
          </ReadFailed>
        </PageSection>
      </Page>
    );
  }

  const folderRows = folders.data.data;
  const state = homeState(settings.data, folderRows, fsRows ?? [], pending);
  const broken = brokenOf(state, fsRows !== undefined);
  const marked = homePending(memory, pending);
  const chosenFolder = folderRows.find((f) => f.uuid === chosen);

  let picture: HomesPictureProps;
  if (state.kind === "gone") {
    picture = pictureOf(undefined, "broken", t("homeFolders.picture.gone"));
  } else if (state.kind === "on") {
    picture =
      broken === null
        ? pictureOf(state.folder, "on")
        : pictureOf(state.folder, "broken", t(`homeFolders.picture.${broken}`));
  } else {
    picture = pictureOf(chosenFolder, "off");
  }

  const fsRead = (
    <ReadFailed
      error={fileSystems.error}
      onRetry={() => void fileSystems.refetch()}
      retrying={fileSystems.isFetching}
    >
      {t("filesystems.loadFailed")}
    </ReadFailed>
  );

  const aside = (
    <div
      className={panelClass({
        ground: "plate",
        className:
          "flex w-full max-w-full min-w-0 justify-center px-4 pt-5 pb-3 lg:w-[31rem]",
      })}
    >
      <HomesPicture {...picture} />
    </div>
  );

  const answer = (
    <div className="flex max-w-prose flex-col items-start gap-pair">
      <div
        ref={stateRef}
        tabIndex={-1}
        role="status"
        className="flex flex-col gap-1 outline-hidden"
      >
        <Answer state={state} broken={broken} drive={driveOf} />
        {marked ? (
          <p className="flex items-center gap-1.5 text-sm font-semibold text-pending-label">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full bg-pending"
            />
            {t("homeFolders.pending")}
          </p>
        ) : null}
      </div>
      <ZfsReadAt
        at={settings.dataUpdatedAt}
        pollFailed={false}
        polling={false}
        onRetry={refresh}
        onRefresh={refresh}
        refreshing={refreshing}
      />
    </div>
  );

  const smbLine = smbOn ? (
    <p className="max-w-prose text-sm text-muted-foreground">
      {homesShared ? t("homeFolders.smbYes") : t("homeFolders.smbNo")}
    </p>
  ) : null;

  return (
    <Page className="pb-section">
      {header(aside, answer)}
      {state.kind === "off" ? (
        <PageSection heading={t("homeFolders.where")}>
          {fsFailed ? (
            fsRead
          ) : fsRows === undefined ? (
            <div aria-hidden="true" className="flex flex-col gap-pair">
              {[0, 1, 2].map((i) => (
                <Skeleton
                  key={i}
                  shape="block"
                  className="h-14 w-full max-w-xl"
                />
              ))}
            </div>
          ) : (
            <HomeFoldersTurnOn
              folders={folderRows}
              fileSystems={fsRows}
              pending={pending}
              kept={settings.data.sharedfolderref}
              people={peopleCount}
              homesShared={homesShared}
              stateRef={stateRef}
              chosen={chosen}
              onChosenChange={setChosen}
              picture={(folder) => pictureOf(folder, "on")}
            />
          )}
          {smbLine}
        </PageSection>
      ) : (
        <PageSection
          heading={t("homeFolders.kept")}
          besideHeading={marked ? <PendingMark /> : undefined}
        >
          <div className="flex max-w-[44rem] flex-col gap-group">
            {state.kind === "on" && broken !== null ? (
              <div className="flex flex-col items-start gap-line">
                <FolderStateView
                  state={state.state}
                  fs={
                    fsRows === undefined
                      ? undefined
                      : folderFs(state.folder, fsRows)
                  }
                />
                <FolderLink uuid={state.folder.uuid} name={state.folder.name} />
              </div>
            ) : null}
            <HomeFoldersTurnOff
              folder={state.kind === "on" ? state.folder : undefined}
              homesShared={homesShared}
              stateRef={stateRef}
            />
            {state.kind === "on" ? (
              <>
                {fsFailed ? fsRead : null}
                <p className="max-w-prose text-sm text-muted-foreground">
                  {t("homeFolders.move")}{" "}
                  <ExternalLink
                    href={CLASSIC.userSettings}
                    newTabLabel={t("app.newTab")}
                  >
                    {t("homeFolders.classicLink")}
                  </ExternalLink>
                </p>
              </>
            ) : null}
            {smbLine}
          </div>
        </PageSection>
      )}
    </Page>
  );
}

/** The answer (8; 12.3 item 3, 12.7): off, on in a folder on its drive, not reachable, or gone. */
function Answer({
  state,
  broken,
  drive,
}: {
  state: HomeState;
  broken: Broken | null;
  drive: (folder: SharedFolder) => string | undefined;
}) {
  const { t } = useTranslation();
  if (state.kind === "off") {
    return (
      <p className="text-lg text-foreground">{t("homeFolders.state.off")}</p>
    );
  }
  if (state.kind === "gone") {
    return (
      <p className="text-lg text-foreground">
        <StatusWord status="unknown" word={t("health.unknown")} />{" "}
        {t("homeFolders.state.gone")}
      </p>
    );
  }
  const folder = (
    <FolderLink uuid={state.folder.uuid} name={state.folder.name} />
  );
  if (broken !== null) {
    return (
      <p className="text-lg text-foreground">
        <StatusWord status="critical" word={t("health.critical")} />{" "}
        <Trans
          i18nKey={`homeFolders.answer.${broken}`}
          components={{ folder }}
        />
      </p>
    );
  }
  const on = drive(state.folder);
  return (
    <p className="text-lg text-foreground">
      <Trans
        i18nKey={
          on === undefined
            ? "homeFolders.answer.onNoDrive"
            : "homeFolders.answer.on"
        }
        values={{ drive: on === undefined ? "" : inertBidi(on) }}
        components={{ folder }}
      />
    </p>
  );
}

const INK = {
  critical: "text-critical-label",
  unknown: "text-unknown-label",
} as const;

function StatusWord({
  status,
  word,
}: {
  status: "critical" | "unknown";
  word: string;
}) {
  return (
    <span
      className={`me-1 inline-flex items-center gap-1.5 align-top font-semibold ${INK[status]}`}
    >
      <StatusIcon status={status} className="size-5 self-center" />
      {word}
      <span className="sr-only">.</span>
    </span>
  );
}
