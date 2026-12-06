// SPDX-License-Identifier: GPL-3.0-or-later
// "Linux and media players" on a shared folder's page (redesign-shares 3.5; phase 5 services design 2;
// 0.4, 0.5; P10 to P12), as settings rows: "Share with Linux computers and media players" is a switch;
// while on, one row per entry with the NFS reach glyph, its words, "Read and change" or "Read only" and
// "Remove"; under them "Let in more computers…" and the address for every computer let in.
//
// Turning the switch on with no entry opens the question in place: "Which computers?" as three cards,
// "Computers on my home network (192.0.2.0/24)" chosen (7.4: the NAS's own interface's network, said
// in the card), "One computer" with its field, "Any computer" with 0.5's warning; then the access.
// Every change is the page's draft (folderDraft.NfsDraft); the save bar saves it (3.7). A value or
// options set in the classic interface are shown as stored and never offered (no_root_squash warned).
import type {
  NfsShareRow,
  SharedFolder,
} from "@omv-webui/react-api-omv/generated";
import {
  Button,
  ChoiceCard,
  ChoiceCards,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  Identifier,
  InlineAlert,
  PageSection,
  SegmentedChoice,
  Skeleton,
} from "@omv-webui/react-ui-components";
import { TriangleAlert } from "lucide-react";
import type { ReactElement, Ref } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useNfsWords } from "../../hooks/useNfsWords.ts";
import { classifyStored } from "../../services/clientRules.ts";
import {
  entryAccess,
  entryClient,
  folderRefusal,
  givesRoot,
  otherOptionsDiffer,
  type AccessChoice,
} from "../../services/nfsModel.ts";
import {
  newNfsEntry,
  type DraftProblem,
  type NfsDraft,
  type NfsNewEntry,
  type NfsReach,
} from "../../sharedFolders/folderDraft.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { NfsAddressList } from "../molecules/NfsAddressList.tsx";
import { NfsClientWords } from "../molecules/NfsClientWords.tsx";
import {
  NfsReachGlyph,
  type NfsGlyphReach,
} from "../molecules/NfsReachGlyph.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { SettingSwitch } from "../molecules/SettingSwitch.tsx";

const glyphOf = (client: string): NfsGlyphReach => {
  const kind = classifyStored(client).kind;
  return kind === "any" || kind === "anyWithPassword"
    ? "any"
    : kind === "network"
      ? "home"
      : "one";
};

export function FolderNfsSection({
  id,
  folder,
  folderOk,
  entries,
  failed,
  nfsOn,
  versions,
  hostname,
  draft,
  onDraftChange,
  homeNetwork,
  problems,
  pending,
  saving,
  switchRef,
  nasOnChosen,
  onTurnOnForNas,
}: {
  id: string;
  folder: SharedFolder;
  folderOk: boolean;
  /** The folder's entries as stored; undefined while read. */
  entries: readonly NfsShareRow[] | undefined;
  failed: { error: unknown; onRetry: () => void; retrying: boolean } | null;
  /** Whether Linux sharing is on for the NAS; undefined while not known. */
  nfsOn: boolean | undefined;
  versions: readonly string[];
  hostname: string | undefined;
  draft: NfsDraft;
  onDraftChange: (draft: NfsDraft) => void;
  /** The NAS's own network, "192.0.2.0/24", or null when this page cannot tell. */
  homeNetwork: string | null;
  /** The save bar's problems, shown at the new entry they are about. */
  problems: readonly DraftProblem[];
  pending: boolean;
  saving: boolean;
  switchRef?: Ref<HTMLElement>;
  /** Turning Linux sharing on for the whole NAS is in the draft. */
  nasOnChosen: boolean;
  /** Puts turning it on for the whole NAS in the draft, for entries already set up. */
  onTurnOnForNas: () => void;
}) {
  const { t } = useTranslation();
  const words = useNfsWords();
  const folderSlot = { folder: <FolderNameText value={folder.name} /> };
  const accessOptions = [
    { value: "rw" as const, label: t("sharedFolder.page.nfs.rw") },
    { value: "ro" as const, label: t("sharedFolder.page.nfs.ro") },
  ];
  let nextKey = 1;
  while (draft.added.some((e) => e.key === `new-${String(nextKey)}`)) {
    nextKey += 1;
  }
  const addEntry = () =>
    onDraftChange({
      ...draft,
      added: [
        ...draft.added,
        newNfsEntry(`new-${String(nextKey)}`, homeNetwork),
      ],
    });
  const setAdded = (key: string, patch: Partial<NfsNewEntry>) =>
    onDraftChange({
      ...draft,
      added: draft.added.map((e) => (e.key === key ? { ...e, ...patch } : e)),
    });

  let body;
  if (failed !== null) {
    body = (
      <ReadFailed
        error={failed.error}
        retrying={failed.retrying}
        onRetry={failed.onRetry}
      >
        {t("folderNfs.loadFailed")}
      </ReadFailed>
    );
  } else if (entries === undefined || nfsOn === undefined) {
    body = (
      <div role="status" aria-busy="true">
        <span className="sr-only">{t("app.loading")}</span>
        <Skeleton shape="block" className="h-14 w-full max-w-[44rem]" />
      </div>
    );
  } else {
    const kept = entries.filter((e) => !draft.removed.includes(e.uuid));
    const on = kept.length + draft.added.length > 0;
    const refused =
      entries.length === 0 ? folderRefusal(folder, folderOk) : null;
    const unavailable =
      refused === "nameSpace" || refused === "pathSpace"
        ? t("folderNfs.cannot")
        : undefined;
    // Entries set up while NFS is off for the NAS: nothing on this page turns it on unless asked.
    const nasOffAsk =
      !nfsOn && kept.length > 0 && draft.added.length === 0 && !nasOnChosen;
    body = (
      <div className="flex max-w-[44rem] flex-col">
        <SettingSwitch
          switchRef={switchRef}
          label={t("sharedFolder.page.nfs.share")}
          hint={
            on || entries.length > 0
              ? nfsOn
                ? t("sharedFolder.page.nfs.shareHint")
                : nasOffAsk
                  ? t("sharedFolder.page.nfs.nasOff")
                  : t("sharedFolder.page.nfs.shareHintOff")
              : `${t("sharedFolder.page.nfs.notShared")} ${t("sharedFolder.page.nfs.shareHint")}`
          }
          unavailable={on ? undefined : unavailable}
          checked={on}
          onCheckedChange={(next) =>
            onDraftChange(
              next
                ? {
                    removed: [],
                    access: draft.access,
                    added:
                      entries.length > 0
                        ? []
                        : [newNfsEntry("new-1", homeNetwork)],
                  }
                : {
                    removed: entries.map((e) => e.uuid),
                    access: {},
                    added: [],
                  },
            )
          }
        >
          {nasOffAsk ? (
            <Button
              variant="neutral"
              size="sm"
              className="mt-2 self-start"
              onClick={onTurnOnForNas}
            >
              {t("sharedFolder.page.nfs.turnOnNas")}
            </Button>
          ) : null}
        </SettingSwitch>
        {entries.length > 0 ? (
          <ul className="flex flex-col">
            {entries.map((entry) => (
              <StoredEntry
                key={entry.uuid}
                entry={entry}
                folder={folder}
                removed={draft.removed.includes(entry.uuid)}
                access={draft.access[entry.uuid]}
                accessOptions={accessOptions}
                saving={saving}
                onAccess={(access) =>
                  onDraftChange({
                    ...draft,
                    access: { ...draft.access, [entry.uuid]: access },
                  })
                }
                onRemove={(remove) =>
                  onDraftChange({
                    ...draft,
                    removed: remove
                      ? [...draft.removed, entry.uuid]
                      : draft.removed.filter((u) => u !== entry.uuid),
                  })
                }
                clientWords={words.short(entryClient(entry))}
              />
            ))}
          </ul>
        ) : null}
        {draft.added.map((entry) => (
          <NewEntry
            key={entry.key}
            entry={entry}
            folderSlot={folderSlot}
            homeNetwork={homeNetwork}
            accessOptions={accessOptions}
            problem={problems.find(
              (p) =>
                (p.kind === "nfsAddress" ||
                  p.kind === "nfsHome" ||
                  p.kind === "nfsDuplicate") &&
                p.key === entry.key,
            )}
            onChange={(patch) => setAdded(entry.key, patch)}
            onDrop={() =>
              onDraftChange({
                ...draft,
                added: draft.added.filter((e) => e.key !== entry.key),
              })
            }
          />
        ))}
        {on ? (
          <div className="border-t border-border py-3.5">
            <Button variant="neutral" size="sm" onClick={addEntry}>
              {t("sharedFolder.page.nfs.more")}
            </Button>
          </div>
        ) : null}
        {entries.length > 0 && hostname !== undefined ? (
          <div className="flex flex-col gap-1 border-t border-border pt-3.5">
            <span className="text-sm text-muted-foreground">
              {entries.length > 1
                ? t("folderNfs.fact.addressAll")
                : t("folderNfs.fact.address")}
            </span>
            <NfsAddressList
              hostname={hostname}
              folder={folder.name}
              versions={versions}
            />
          </div>
        ) : null}
        {on ? (
          <div className="mt-3 flex max-w-prose flex-col gap-1 text-sm text-muted-foreground">
            <p>{t("folderNfs.noPassword")}</p>
            <p>{t("sharedFolder.page.nfs.accessNotUsed")}</p>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <PageSection
      id={id}
      heading={t("sharedFolder.page.nfs.title")}
      besideHeading={pending ? <PendingMark /> : undefined}
    >
      {body}
    </PageSection>
  );
}

function StoredEntry({
  entry,
  folder,
  removed,
  access,
  accessOptions,
  saving,
  onAccess,
  onRemove,
  clientWords,
}: {
  entry: NfsShareRow;
  folder: SharedFolder;
  removed: boolean;
  access: AccessChoice | undefined;
  accessOptions: readonly { value: AccessChoice; label: string }[];
  saving: boolean;
  onAccess: (access: AccessChoice) => void;
  onRemove: (remove: boolean) => void;
  clientWords: string;
}) {
  const { t } = useTranslation();
  const client = entryClient(entry);
  const stored = entryAccess(entry);
  const value = access ?? (stored.kind === "classic" ? null : stored.kind);
  const glyph = glyphOf(entry.client);
  return (
    <li className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2 border-t border-border py-3 sm:grid-cols-[44px_minmax(0,1fr)_auto]">
      <NfsReachGlyph reach={glyph} />
      <span className={`flex min-w-0 flex-col ${removed ? "opacity-60" : ""}`}>
        <span
          className={`font-medium [overflow-wrap:anywhere] ${glyph === "any" ? "text-warning-label" : "text-foreground"} ${removed ? "line-through" : ""}`}
        >
          <NfsClientWords client={client} />
        </span>
        {removed ? (
          <span className="text-sm text-muted-foreground">
            {t("sharedFolder.page.nfs.removed")}
          </span>
        ) : null}
        {!removed && stored.kind === "classic" && access === undefined ? (
          <span className="text-sm text-muted-foreground">
            {t("sharedFolder.page.nfs.classicAccess")}
          </span>
        ) : null}
        {!removed && otherOptionsDiffer(entry) ? (
          <span className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <Identifier dir="ltr" className="[overflow-wrap:anywhere]">
              {inertBidi(entry.extraoptions ?? "")}
            </Identifier>
            {t("folderNfs.optionsClassic")}
          </span>
        ) : null}
      </span>
      <span className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:justify-end">
        {removed ? null : (
          <SegmentedChoice<AccessChoice>
            size="sm"
            aria-label={t("sharedFolder.page.nfs.accessFor", {
              who: clientWords,
            })}
            options={accessOptions}
            value={value}
            disabled={saving}
            onValueChange={onAccess}
          />
        )}
        <Button
          variant="neutral"
          size="sm"
          disabled={saving}
          onClick={() => onRemove(!removed)}
        >
          {removed
            ? t("sharedFolder.page.nfs.keep")
            : t("sharedFolder.page.nfs.remove")}
        </Button>
      </span>
      {!removed && givesRoot(entry) ? (
        <div className="col-span-2 sm:col-span-3">
          <InlineAlert tone="neutral" icon="warning" role="note">
            <span>
              <Trans
                i18nKey="folderNfs.rootWarn"
                components={{ folder: <FolderNameText value={folder.name} /> }}
              />
            </span>
          </InlineAlert>
        </div>
      ) : null}
    </li>
  );
}

function NewEntry({
  entry,
  folderSlot,
  homeNetwork,
  accessOptions,
  problem,
  onChange,
  onDrop,
}: {
  entry: NfsNewEntry;
  folderSlot: { folder: ReactElement };
  homeNetwork: string | null;
  accessOptions: readonly { value: AccessChoice; label: string }[];
  problem: DraftProblem | undefined;
  onChange: (patch: Partial<NfsNewEntry>) => void;
  onDrop: () => void;
}) {
  const { t } = useTranslation();
  const fieldError =
    problem?.kind === "nfsAddress" ? (
      t("folderNfs.err.address")
    ) : problem?.kind === "nfsDuplicate" ? (
      <Trans
        i18nKey="folderNfs.err.duplicate"
        components={{
          client: <IdentifierText value={inertBidi(problem.client)} />,
          ...folderSlot,
        }}
      />
    ) : problem?.kind === "nfsHome" ? (
      t("sharedFolder.page.nfs.homeUnknown")
    ) : undefined;
  return (
    <div
      id={`nfs-${entry.key}`}
      className="flex flex-col gap-group border-t border-border py-4"
    >
      <p className="font-semibold text-foreground">
        {t("sharedFolder.page.nfs.question")}
      </p>
      <ChoiceCards<NfsReach>
        aria-label={t("sharedFolder.page.nfs.cards")}
        value={entry.reach}
        invalid={problem !== undefined && entry.reach !== "one"}
        onValueChange={(reach) => onChange({ reach })}
      >
        <ChoiceCard
          value="home"
          title={
            homeNetwork === null
              ? t("sharedFolder.page.nfs.homeNoNetwork")
              : t("sharedFolder.page.nfs.home", { network: homeNetwork })
          }
          line={
            homeNetwork === null
              ? undefined
              : t("sharedFolder.page.nfs.homeLine", { network: homeNetwork })
          }
          unavailable={
            homeNetwork === null
              ? t("sharedFolder.page.nfs.homeUnknown")
              : undefined
          }
          glyph={<NfsReachGlyph reach="home" />}
        />
        <ChoiceCard
          value="one"
          title={t("sharedFolder.page.nfs.one")}
          line={t("sharedFolder.page.nfs.oneLine")}
          glyph={<NfsReachGlyph reach="one" />}
        />
        <ChoiceCard
          value="any"
          title={t("sharedFolder.page.nfs.any")}
          line={t("sharedFolder.page.nfs.anyLine")}
          warning={
            entry.reach === "any" ? (
              <Trans i18nKey="folderNfs.form.anyWarn" components={folderSlot} />
            ) : undefined
          }
          glyph={<NfsReachGlyph reach="any" />}
        />
      </ChoiceCards>
      {entry.reach === "one" ? (
        <Field
          invalid={fieldError === undefined ? undefined : true}
          className="max-w-sm"
        >
          <FieldLabel>{t("folderNfs.form.oneField")}</FieldLabel>
          <FieldControl
            data-field={`nfs-${entry.key}`}
            value={entry.text}
            onValueChange={(text) => onChange({ text })}
            placeholder="192.0.2.10"
            dir="ltr"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="font-mono"
          />
          {fieldError === undefined ? null : (
            <FieldError match>{fieldError}</FieldError>
          )}
        </Field>
      ) : fieldError === undefined ? null : (
        <p className="flex items-start gap-2 text-sm text-critical-label">
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-critical-stroke"
          />
          <span>{fieldError}</span>
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-foreground">
          {t("sharedFolder.page.nfs.access")}
        </span>
        <SegmentedChoice<AccessChoice>
          size="sm"
          aria-label={t("sharedFolder.page.nfs.access")}
          options={accessOptions}
          value={entry.access}
          onValueChange={(access) => onChange({ access })}
        />
        <span className="text-sm text-muted-foreground">
          {t("folderNfs.form.accessHint")}
        </span>
      </div>
      <div>
        <Button variant="neutral" size="sm" onClick={onDrop}>
          {t("sharedFolder.page.nfs.notAdd")}
        </Button>
      </div>
    </div>
  );
}
