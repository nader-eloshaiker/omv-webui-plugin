// SPDX-License-Identifier: GPL-3.0-or-later
// "Who can open it" on a shared folder's page (redesign-shares 3.3; phase 5 shares design 3, 0.4): the
// page's section around the add form's question, ShareAccessChoice, so a folder is changed with what
// it was made with. The section adds what only a page has: its heading with the pending mark, the
// reads of the people and groups (loading, and their failure with the server's words), the guest
// line's link to the Windows and Mac section, and "Why can someone still not open it?".
//
// The rows are the page's draft: a change here is counted by the save bar, which saves it with the
// rest (3.7). When the save is refused because nobody may open a folder shared with Windows and Mac
// computers (7.3), the save bar marks this section as an error summary marks a field: the critical
// rule, one line, and the cards' and rows' rules in the critical stroke. Nothing is chosen for the
// reader.
import type { SharedFolder } from "@omv-webui/react-api-omv/generated";
import {
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  ExternalLink,
  Icon,
  PageSection,
  Skeleton,
} from "@omv-webui/react-ui-components";
import { CircleAlert } from "lucide-react";
import type { Ref } from "react";
import { Trans, useTranslation } from "react-i18next";
import { CLASSIC } from "../../navigation/navigation.ts";
import type {
  Access,
  AccessModel,
  Choices,
} from "../../sharedFolders/accessModel.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ShareAccessChoice } from "./ShareAccessChoice.tsx";

export function FolderAccessSection({
  id,
  folder,
  model,
  failed,
  choices,
  onChoicesChange,
  pending,
  flagged,
  guests,
  onGoToGuest,
  saving,
  focusRef,
}: {
  id: string;
  folder: SharedFolder;
  /** The access join on the stored entries the rows were changed on; undefined while read. */
  model: AccessModel | undefined;
  /** The people or the groups could not be read. */
  failed: { error: unknown; onRetry: () => void; retrying: boolean } | null;
  choices: Choices;
  onChoicesChange: (choices: Record<string, Access>) => void;
  /** This session saved access and it is not applied yet (0.8). */
  pending: boolean;
  /** The save was refused: nobody may open it while it is shared (7.3). */
  flagged: boolean;
  /** Guest access is on, as the page now has it. */
  guests: boolean;
  /** "Change it under Windows and Mac". */
  onGoToGuest: () => void;
  saving: boolean;
  /** Where focus goes when the page points here. */
  focusRef?: Ref<HTMLDivElement>;
}) {
  const { t } = useTranslation();

  let body;
  if (failed !== null) {
    body = (
      <ReadFailed
        error={failed.error}
        retrying={failed.retrying}
        onRetry={failed.onRetry}
      >
        {t("access.loadFailed")}
      </ReadFailed>
    );
  } else if (model === undefined) {
    body = (
      <div role="status" aria-busy="true" className="flex flex-col gap-pair">
        <span className="sr-only">{t("access.loading")}</span>
        <Skeleton shape="block" className="h-36 w-full max-w-[44rem]" />
        <Skeleton shape="block" className="h-40 w-full max-w-[44rem]" />
      </div>
    );
  } else {
    body = (
      <ShareAccessChoice
        model={model}
        choices={choices}
        onChoicesChange={onChoicesChange}
        invalid={flagged}
        guests={guests}
        onGoToGuest={onGoToGuest}
        saving={saving}
      />
    );
  }

  return (
    <PageSection
      id={id}
      heading={t("sharedFolder.page.who.title")}
      icon={<Icon name="group" size={20} />}
      besideHeading={pending ? <PendingMark /> : undefined}
    >
      <div
        ref={focusRef}
        tabIndex={-1}
        data-flagged={flagged || undefined}
        className={`flex max-w-[44rem] min-w-0 flex-col gap-group outline-hidden ${flagged ? "border-s-4 border-critical-stroke ps-4" : ""}`}
      >
        {flagged ? (
          <p className="flex items-start gap-2 font-medium text-critical-label">
            <CircleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-critical-stroke"
            />
            <span>
              <Trans
                i18nKey="sharedFolder.page.who.flag"
                components={{ folder: <FolderNameText value={folder.name} /> }}
              />
            </span>
          </p>
        ) : null}
        {body}
        <Disclosure>
          <DisclosureTrigger>
            {t("sharedFolder.page.who.why")}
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
      </div>
    </PageSection>
  );
}
