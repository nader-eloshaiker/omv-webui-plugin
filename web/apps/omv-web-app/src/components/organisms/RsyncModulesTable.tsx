// SPDX-License-Identifier: GPL-3.0-or-later
// The Rsync server page's folders offered (docs/design/redesign-services.md 2.2 and 5): one row per
// folder offered, problems first and then by name (rsyncdRows). The folder with its icon, its name as
// the row's link to its page with the pending mark while its change waits for Apply, and "Turned off
// for this folder" under it when so; its rsync address with its copy button (an identity value, shown
// at once: style guide 11.0); what other computers may do; the sign-in, a folder with no password in
// the warning shape with what that means; who may connect; and a menu (Change…, Stop offering…).
// Narrower than 40rem it stacks (style guide 5.2). Everything from the server is text (UI-2); an
// address is text to copy, never a link (UI-3).
import {
  Button,
  CopyButton,
  Icon,
  Identifier,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  RowControl,
  RowIcon,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@atrium-ui/react-ui-components";
import { Ellipsis, LockKeyhole, TriangleAlert } from "lucide-react";
import { useRef } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import {
  moduleMay,
  moduleSignIn,
  moduleWho,
  rsyncAddress,
} from "../../services/rsyncdModel.ts";
import type { RsyncdRow } from "../../services/rsyncdPage.ts";
import { FolderLink } from "../atoms/FolderLink.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { RsyncWhoText } from "../molecules/RsyncWhoText.tsx";

export function RsyncModulesTable({
  rows,
  hostname,
  port,
  pending,
  onChange,
  onStop,
}: {
  rows: readonly RsyncdRow[];
  /** The NAS's name as the shell shows it; undefined until read. */
  hostname: string | undefined;
  port: number;
  /** Whether a folder's own change waits for Apply (the pending mark). */
  pending: (folderUuid: string) => boolean;
  /** Change… and Stop offering…, with the menu's button to return focus to. */
  onChange: (row: RsyncdRow, opener: HTMLElement | null) => void;
  onStop: (row: RsyncdRow, opener: HTMLElement | null) => void;
}) {
  const { t } = useTranslation();
  return (
    <Table frameLabel={t("rsyncd.modules.title")}>
      <TableHeader>
        <TableRow>
          <TableHead>{t("rsyncd.modules.col.folder")}</TableHead>
          <TableHead>{t("rsyncd.modules.col.address")}</TableHead>
          <TableHead>{t("rsyncd.modules.col.may")}</TableHead>
          <TableHead>{t("rsyncd.modules.col.signIn")}</TableHead>
          <TableHead>{t("rsyncd.modules.col.who")}</TableHead>
          <TableHead>
            <span className="sr-only">{t("rsyncd.modules.col.actions")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <ModuleRow
            key={row.module.uuid}
            row={row}
            hostname={hostname}
            port={port}
            pending={pending(row.module.sharedfolderref)}
            onChange={onChange}
            onStop={onStop}
          />
        ))}
      </TableBody>
    </Table>
  );
}

function ModuleRow({
  row,
  hostname,
  port,
  pending,
  onChange,
  onStop,
}: {
  row: RsyncdRow;
  hostname: string | undefined;
  port: number;
  pending: boolean;
  onChange: (row: RsyncdRow, opener: HTMLElement | null) => void;
  onStop: (row: RsyncdRow, opener: HTMLElement | null) => void;
}) {
  const { t } = useTranslation();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { module, folder } = row;
  const name = inertBidi(row.name);
  const address =
    hostname === undefined ? null : rsyncAddress(hostname, module.name, port);
  const signIn = moduleSignIn(module);
  return (
    <TableRow>
      <TableCell narrow="title" className="@min-[40rem]:min-w-40">
        <span className="flex items-start gap-2.5">
          <RowIcon>
            <Icon name="shared-folder" size={24} motion="none" />
          </RowIcon>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {row.gone ? (
                <span className="font-medium text-foreground">
                  {t("rsyncd.modules.gone")}
                </span>
              ) : (
                <FolderLink
                  uuid={folder?.uuid ?? module.sharedfolderref}
                  name={row.name}
                  row
                  className="self-start [overflow-wrap:anywhere]"
                />
              )}
              {pending ? <PendingMark /> : null}
            </span>
            {module.enable ? null : (
              <span className="text-sm text-muted-foreground">
                {t("rsyncd.modules.off")}
              </span>
            )}
          </span>
        </span>
      </TableCell>
      <TableCell
        label={t("rsyncd.modules.col.address")}
        className="@min-[40rem]:max-w-72"
      >
        {address === null ? (
          <Identifier className="[overflow-wrap:anywhere]">
            {inertBidi(module.name)}
          </Identifier>
        ) : (
          <span className="flex min-w-0 items-center gap-1">
            <Identifier className="min-w-0 [overflow-wrap:anywhere] @min-[40rem]:whitespace-nowrap @min-[40rem]:[&_wbr]:hidden">
              <AddressText value={inertBidi(address)} />
            </Identifier>
            <RowControl className="inline-flex shrink-0">
              <CopyButton
                text={address}
                label={t("rsyncd.copyAddress", {
                  name: inertBidi(module.name),
                })}
                copiedLabel={t("common.copied")}
                selectedLabel={t("common.copySelected")}
                size="icon-sm"
              />
            </RowControl>
          </span>
        )}
      </TableCell>
      <TableCell
        label={t("rsyncd.modules.col.may")}
        className="@min-[40rem]:min-w-40"
      >
        {t(`rsyncd.may.${moduleMay(module)}`)}
      </TableCell>
      <TableCell
        label={t("rsyncd.modules.col.signIn")}
        className="@min-[40rem]:max-w-64"
      >
        {signIn.kind === "none" ? (
          <span className="flex flex-col gap-0.5">
            <span className="inline-flex items-start gap-1.5 font-medium text-warning-label">
              <TriangleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-warning-stroke"
              />
              {t("rsyncd.signIn.none")}
            </span>
            <span className="text-sm text-muted-foreground">
              {t("rsyncd.signIn.noneWarn")}
            </span>
          </span>
        ) : signIn.kind === "one" ? (
          <span className="inline-flex items-start gap-1.5 [overflow-wrap:anywhere]">
            <LockKeyhole
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            <span>
              <Trans
                i18nKey="rsyncd.signIn.one"
                components={{
                  name: <IdentifierText value={inertBidi(signIn.name)} />,
                }}
              />
            </span>
          </span>
        ) : (
          t("rsyncd.signIn.many", { count: signIn.count })
        )}
      </TableCell>
      <TableCell
        label={t("rsyncd.modules.col.who")}
        className="[overflow-wrap:anywhere] @min-[40rem]:max-w-64"
      >
        <RsyncWhoText who={moduleWho(module)} />
      </TableCell>
      <TableCell narrow="aside" className="text-end">
        <RowControl className="inline-flex">
          <Menu>
            <MenuTrigger
              ref={triggerRef}
              render={
                <Button
                  variant="plain"
                  size="icon-sm"
                  aria-label={t("rsyncd.actionsFor", { folder: name })}
                />
              }
            >
              <Ellipsis aria-hidden="true" />
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem onClick={() => onChange(row, triggerRef.current)}>
                {t("module.action.change")}
              </MenuItem>
              <MenuSeparator />
              <MenuItem onClick={() => onStop(row, triggerRef.current)}>
                {t("module.action.stop")}
              </MenuItem>
            </MenuContent>
          </Menu>
        </RowControl>
      </TableCell>
    </TableRow>
  );
}

/**
 * An rsync address that breaks after a slash where it must ("rsync://nas/" then "media/"), never in
 * the middle of the host or the name while a part fits. Text only; the break points carry no text.
 */
function AddressText({ value }: { value: string }) {
  const scheme = value.startsWith("rsync://") ? "rsync://" : "";
  const parts = value.slice(scheme.length).split("/");
  return (
    <>
      {scheme}
      {parts.map((part, i) => (
        // The parts of one address in their order: the place is the identity.
        <span key={`${String(i)}-${part}`}>
          {part}
          {i < parts.length - 1 ? (
            <>
              /<wbr />
            </>
          ) : null}
        </span>
      ))}
    </>
  );
}
