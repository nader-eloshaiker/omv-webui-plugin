// SPDX-License-Identifier: GPL-3.0-or-later
// The SMB page's shared folders (docs/design/redesign-services.md 2.2 and 3): one row per SMB share,
// problems first and then by name. The folder with its icon, its name as the link to its page and its
// description or storage under it (or "Off for this folder"); who can open it (shares 7.2), guests in
// the warning label; both addresses with their copy buttons (identity values, shown at once: style
// guide 11.0); and the recycle bin when it is on. Narrower than 40rem it stacks (style guide 5.2).
// Everything from the server is text (UI-2); an address is text to copy, never a link (UI-3).
import type {
  ConfiguredFilesystem,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import {
  CopyButton,
  Icon,
  Identifier,
  RowControl,
  RowIcon,
  RowLink,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import type { SmbRow } from "../../services/smbPage.ts";
import { isFolderAddress } from "../../sharedFolders/folderAddress.ts";
import { recycleView, shareAddresses } from "../../sharedFolders/smbModel.ts";
import type { WhoCanOpen } from "../../sharedFolders/table.ts";
import { FsNameSlot } from "../atoms/FsNameSlot.tsx";

export function SmbSharesTable({
  rows,
  hostname,
  fsOf,
  whoOf,
}: {
  rows: readonly SmbRow[];
  /** The NAS's name as the shell shows it; undefined until read. */
  hostname: string | undefined;
  fsOf: (folder: SharedFolder) => ConfiguredFilesystem | undefined;
  whoOf: (folder: SharedFolder) => WhoCanOpen;
}) {
  const { t } = useTranslation();
  return (
    <Table frameLabel={t("smb.shared.title")}>
      <TableHeader>
        <TableRow>
          <TableHead>{t("smb.shared.col.folder")}</TableHead>
          <TableHead>{t("smb.shared.col.who")}</TableHead>
          <TableHead>{t("smb.shared.col.address")}</TableHead>
          <TableHead>{t("smb.shared.col.recycle")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <ShareRow
            key={row.share.uuid}
            row={row}
            hostname={hostname}
            fs={row.folder === undefined ? undefined : fsOf(row.folder)}
            who={row.folder === undefined ? null : whoOf(row.folder)}
          />
        ))}
      </TableBody>
    </Table>
  );
}

function ShareRow({
  row,
  hostname,
  fs,
  who,
}: {
  row: SmbRow;
  hostname: string | undefined;
  fs: ConfiguredFilesystem | undefined;
  who: WhoCanOpen | null;
}) {
  const { t } = useTranslation();
  const { share, folder } = row;
  const name = inertBidi(row.name);
  const addresses =
    hostname === undefined || folder === undefined || !share.enable
      ? null
      : shareAddresses(hostname, folder.name);
  const recycle = recycleView(share);
  return (
    <TableRow>
      <TableCell narrow="title" className="@min-[40rem]:min-w-40">
        <span className="flex items-start gap-2.5">
          <RowIcon>
            <Icon name="shared-folder" size={24} motion="none" />
          </RowIcon>
          <span className="flex min-w-0 flex-col gap-0.5">
            {row.gone ? (
              <span className="font-medium text-foreground">
                {t("smb.shared.gone")}
              </span>
            ) : folder !== undefined && isFolderAddress(folder.uuid) ? (
              <RowLink
                render={
                  <Link
                    to="/storage/shared-folders/$folder"
                    params={{ folder: folder.uuid }}
                  />
                }
                aria-label={t("sharedFolders.open", { folder: name })}
                dir="auto"
                className="self-start"
              >
                {name}
              </RowLink>
            ) : (
              <span dir="auto" className="font-medium [overflow-wrap:anywhere]">
                {name}
              </span>
            )}
            <span className="max-w-[22rem] text-sm text-muted-foreground [overflow-wrap:anywhere]">
              {!share.enable ? (
                t("smb.shared.off")
              ) : folder === undefined ? null : folder.comment === "" ? (
                <Trans
                  i18nKey="sharedFolders.onDrive"
                  components={{
                    fs: <FsNameSlot fs={fs} fallback={folder.device} />,
                  }}
                />
              ) : (
                <span dir="auto">{inertBidi(folder.comment)}</span>
              )}
            </span>
          </span>
        </span>
      </TableCell>
      <TableCell label={t("smb.shared.col.who")}>
        {who === null ? null : <Who who={who} />}
      </TableCell>
      <TableCell
        label={t("smb.shared.col.address")}
        narrow={addresses === null ? "hidden" : "line"}
      >
        {addresses === null ? null : (
          <span className="flex min-w-0 flex-col gap-0.5">
            <Address
              text={addresses.windows}
              label={t("smb.shared.copyWindows", { folder: name })}
            />
            <Address
              text={addresses.mac}
              label={t("smb.shared.copyMac", { folder: name })}
              muted
            />
          </span>
        )}
      </TableCell>
      <TableCell
        label={t("smb.shared.col.recycle")}
        narrow={recycle.kind === "off" ? "hidden" : "line"}
      >
        {recycle.kind === "off" ? (
          <span className="sr-only">{t("smb.shared.recycleOff")}</span>
        ) : recycle.kind === "forever" ? (
          t("smb.shared.recycleForever")
        ) : (
          t("smb.shared.recycleDays", { count: recycle.days })
        )}
      </TableCell>
    </TableRow>
  );
}

/** An address in code type with its copy button. */
function Address({
  text,
  label,
  muted = false,
}: {
  text: string;
  label: string;
  muted?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <span className="flex min-w-0 items-center gap-1">
      <Identifier
        className={`min-w-0 [overflow-wrap:anywhere] ${muted ? "text-muted-foreground" : ""}`}
      >
        {inertBidi(text)}
      </Identifier>
      <RowControl className="inline-flex shrink-0">
        <CopyButton
          text={text}
          label={label}
          copiedLabel={t("common.copied")}
          selectedLabel={t("common.copySelected")}
          size="icon-sm"
        />
      </RowControl>
    </span>
  );
}

/** Who can open it (shares 7.2): anyone on the network in the warning label. */
function Who({ who }: { who: WhoCanOpen }) {
  const { t } = useTranslation();
  switch (who.kind) {
    case "loading":
      return <Skeleton className="h-4 w-20" />;
    case "unknown":
    case "nobody":
      return (
        <span className="text-muted-foreground">
          {t(`sharedFolders.who.${who.kind}`)}
        </span>
      );
    case "network":
      return (
        <span className="font-medium text-warning-label">
          {t("sharedFolders.who.network")}
        </span>
      );
    case "everyone":
    case "people":
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <Icon
            name={who.kind === "people" ? "person" : "group"}
            size={16}
            motion="none"
            className="shrink-0 text-muted-foreground"
          />
          {who.kind === "people"
            ? t("sharedFolders.who.people", { count: who.count })
            : t("sharedFolders.who.everyone")}
        </span>
      );
  }
}
