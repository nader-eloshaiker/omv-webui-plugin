// SPDX-License-Identifier: GPL-3.0-or-later
// One stored NFS entry as a row (redesign-shares 3.5; redesign-services 4), the same on a shared
// folder's page and on the NFS page: the NFS reach glyph, who it lets in ("Any computer" in the warning
// label), "Read/write" or "Read-only" as a segmented control, and Remove. Both are changes in the
// page's save bar: a removed entry stays as a struck-through row with Keep until the save. A value or
// options set in the classic interface are shown as stored and never offered; an entry that hands
// the other computer's administrator this NAS's administrator power (no_root_squash) is warned in view.
// Everything from the server is text (UI-2).
import type { NfsShareRow } from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  Identifier,
  InlineAlert,
  SegmentedChoice,
} from "@atrium-ui/react-ui-components";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { classifyStored } from "../../services/clientRules.ts";
import {
  entryAccess,
  entryClient,
  givesRoot,
  otherOptionsDiffer,
  type AccessChoice,
} from "../../services/nfsModel.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { NfsClientWords } from "./NfsClientWords.tsx";
import { NfsReachGlyph, type NfsGlyphReach } from "./NfsReachGlyph.tsx";

/** The glyph for who an entry lets in: one computer, a network, or any computer. */
const glyphOf = (client: string): NfsGlyphReach => {
  const kind = classifyStored(client).kind;
  return kind === "any" || kind === "anyWithPassword"
    ? "any"
    : kind === "network"
      ? "home"
      : "one";
};

export function NfsEntryRow({
  entry,
  folderName,
  removed,
  access,
  saving,
  onAccess,
  onRemove,
  clientWords,
  ruled = true,
  className = "",
}: {
  entry: NfsShareRow;
  /** The shared folder's name, as the root warning names it. */
  folderName: string;
  removed: boolean;
  /** The access chosen on this page; undefined while it is as stored. */
  access: AccessChoice | undefined;
  saving: boolean;
  onAccess: (access: AccessChoice) => void;
  onRemove: (remove: boolean) => void;
  /** Who it lets in, short, for the access control's name: "192.0.2.10", "any computer". */
  clientWords: string;
  /** A hairline above the row; off where the row belongs to the folder row above it. */
  ruled?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const client = entryClient(entry);
  const stored = entryAccess(entry);
  const value = access ?? (stored.kind === "classic" ? null : stored.kind);
  const glyph = glyphOf(entry.client);
  const accessOptions = [
    { value: "rw" as const, label: t("nfsReach.rw") },
    { value: "ro" as const, label: t("nfsReach.ro") },
  ];
  return (
    <li
      className={`grid grid-cols-[44px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2 py-3 sm:grid-cols-[44px_minmax(0,1fr)_auto] ${ruled ? "border-t border-border" : ""} ${className}`}
    >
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
                components={{ folder: <FolderNameText value={folderName} /> }}
              />
            </span>
          </InlineAlert>
        </div>
      ) : null}
    </li>
  );
}
