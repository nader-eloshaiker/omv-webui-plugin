// SPDX-License-Identifier: GPL-3.0-or-later
// "What to do now" on a shared folder's page (redesign-shares 3.2; phase 5 shares design 2.4), as the
// array's and the pool's: the critical or warning family's ground with its icon and an h2, the plain
// reason, and numbered steps that end in their buttons. Only for the first case that applies
// (shareActions.folderTodo). Windows and Mac sharing off for the NAS or not running are said by the
// answer and the Windows and Mac section, so they have no card here. Repairing where it points
// (section 7) is offered only for a folder that cannot be reached; a file system that is not mounted is
// mended on its own page. Names are isolated in sentences (0.2).
import type {
  ConfiguredFilesystem,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import { Button, buttonClass } from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import type { Ref } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { fsPage } from "../../sharedFolders/folderPage.ts";
import { displayPath, isWholeFs } from "../../sharedFolders/nameRules.ts";
import type { FolderTodo } from "../../sharedFolders/shareActions.ts";
import { shownFsName } from "../../sharedFolders/shownNames.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { FsNameSlot } from "../atoms/FsNameSlot.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { NowNotice, NowStep, NowSteps } from "../molecules/NowNotice.tsx";

/** "the whole file system", as a slot: a component, so the sentence's empty tag cannot replace it. */
function WholeFsWords() {
  const { t } = useTranslation();
  return <span>{t("sharedFolder.fact.wholeFs")}</span>;
}

/** The file system's own page, as a button-shaped link; the list when it has none. */
function OpenFs({ fs }: { fs: ConfiguredFilesystem | undefined }) {
  const { t } = useTranslation();
  const words = useFsWords();
  const page = fs === undefined ? null : fsPage(fs);
  const look = buttonClass({ variant: "primary" });
  if (fs === undefined || page === null) {
    return (
      <Link to="/storage/filesystems" className={look}>
        {t("sharedFolder.todo.openFsList")}
      </Link>
    );
  }
  const label = t("sharedFolder.todo.openFs", {
    fs: words.nameOf(shownFsName(fs)),
  });
  return page.kind === "zfs" ? (
    <Link
      to="/storage/zfs/fs/$"
      params={{ _splat: page.name }}
      className={look}
    >
      {label}
    </Link>
  ) : (
    <Link
      to="/storage/filesystems/$fs"
      params={{ fs: page.address }}
      className={look}
    >
      {label}
    </Link>
  );
}

export function FolderTodoCard({
  todo,
  folder,
  fs,
  onRepoint,
  repointRef,
  onChooseWho,
}: {
  todo: FolderTodo;
  folder: SharedFolder;
  fs: ConfiguredFilesystem | undefined;
  /** Opens "Point it somewhere else" (section 7). */
  onRepoint: () => void;
  repointRef?: Ref<HTMLButtonElement>;
  /** Moves to "Who can open it". */
  onChooseWho: () => void;
}) {
  const { t } = useTranslation();
  const slots = {
    folder: <FolderNameText value={folder.name} />,
    fs: <FsNameSlot fs={fs} fallback={folder.device} />,
    path: isWholeFs(folder.reldirpath) ? (
      <WholeFsWords />
    ) : (
      <IdentifierText value={inertBidi(displayPath(folder.reldirpath))} />
    ),
  };
  const repoint = (
    <Button ref={repointRef} variant="primary" onClick={onRepoint}>
      {t("sharedFolder.todo.repoint")}
    </Button>
  );
  const why = (
    key: "notMounted" | "fsGone" | "missing" | "notDir" | "nobody",
  ) => (
    <p className="max-w-prose">
      <Trans i18nKey={`sharedFolder.page.now.${key}.why`} components={slots} />
    </p>
  );
  const step = (
    key:
      | "notMounted.step1"
      | "notMounted.step2"
      | "fsGone.step1"
      | "fsGone.step2"
      | "missing.step1"
      | "notDir.step1"
      | "nobody.step1",
  ) => <Trans i18nKey={`sharedFolder.page.now.${key}`} components={slots} />;

  switch (todo) {
    case "notMounted":
      return (
        <NowNotice
          tone="critical"
          heading={t("sharedFolder.todo.notMounted.title")}
        >
          {why("notMounted")}
          <NowSteps>
            <NowStep number={1}>{step("notMounted.step1")}</NowStep>
            <NowStep number={2} action={<OpenFs fs={fs} />}>
              {step("notMounted.step2")}
            </NowStep>
          </NowSteps>
        </NowNotice>
      );
    case "fsGone":
      return (
        <NowNotice
          tone="critical"
          heading={t("sharedFolder.todo.fsGone.title")}
        >
          {why("fsGone")}
          <NowSteps>
            <NowStep number={1} action={<OpenFs fs={undefined} />}>
              {step("fsGone.step1")}
            </NowStep>
            <NowStep number={2} action={repoint}>
              {step("fsGone.step2")}
            </NowStep>
          </NowSteps>
        </NowNotice>
      );
    case "missing":
    case "notDir":
      return (
        <NowNotice
          tone="critical"
          heading={t(`sharedFolder.todo.${todo}.title`)}
        >
          {why(todo)}
          <NowSteps>
            <NowStep number={1} action={repoint}>
              {step(todo === "missing" ? "missing.step1" : "notDir.step1")}
            </NowStep>
          </NowSteps>
        </NowNotice>
      );
    case "nobody":
      return (
        <NowNotice tone="warning" heading={t("sharedFolder.todo.nobody.title")}>
          {why("nobody")}
          <NowSteps>
            <NowStep
              number={1}
              action={
                <Button variant="primary" onClick={onChooseWho}>
                  {t("sharedFolder.page.now.nobody.go")}
                </Button>
              }
            >
              {step("nobody.step1")}
            </NowStep>
          </NowSteps>
        </NowNotice>
      );
    case "smbOff":
    case "smbDown":
      return null;
  }
}
