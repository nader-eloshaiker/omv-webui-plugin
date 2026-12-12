// SPDX-License-Identifier: GPL-3.0-or-later
// "Stop offering…" on the Rsync server page (phase 5 services design 10.4; docs/design/
// redesign-services.md 5): a plain confirmation that names the folder and its rsync address, says what
// rsync clients lose and that the files stay, and with a sign-in that its name and password go with
// it. Cancel is focused. On confirm, Rsyncd.deleteModule, to the band. It writes when pressed, as the
// dialog that offers a folder does: the page's save bar counts the server's switch only.
import type { RsyncdModuleRow } from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import { ConfirmDialog, useToast } from "@atrium-ui/react-ui-components";
import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { useRsyncdApi } from "../../hooks/useRsyncdApi.ts";
import { rsyncAddress } from "../../services/rsyncdModel.ts";
import {
  beginRsyncdAction,
  endRsyncdAction,
} from "../../services/rsyncdSession.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";

export function RsyncStopOffering({
  row,
  folder,
  hostname,
  port,
  onClose,
  onStopped,
}: {
  /** The folder offered to stop; null while the dialog is closed. */
  row: RsyncdModuleRow | null;
  /** The folder's name as the page shows it. */
  folder: string;
  hostname: string | undefined;
  port: number;
  onClose: () => void;
  onStopped: () => void;
}) {
  const { t } = useTranslation();
  const api = useRsyncdApi();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const address =
    row === null
      ? ""
      : hostname === undefined
        ? row.name
        : rsyncAddress(hostname, row.name, port);

  const stop = async () => {
    if (row === null || busy) {
      return;
    }
    if (!beginRsyncdAction(row.sharedfolderref, "stop")) {
      setError(t("module.refused.running", { folder: isolateName(folder) }));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.deleteModule(row.uuid);
      await api.modules().catch(() => undefined);
      toast.show({
        title: t("module.stopped", { folder: isolateName(folder) }),
      });
      onStopped();
    } catch (failure) {
      setError(
        isRpcError(failure)
          ? `${t("module.stopFailed")} ${failure.message}`
          : t("module.stopFailed"),
      );
    } finally {
      setBusy(false);
      endRsyncdAction(row.sharedfolderref);
    }
  };

  return (
    <ConfirmDialog
      open={row !== null}
      onOpenChange={(open) => {
        if (!open && !busy) {
          setError(null);
          onClose();
        }
      }}
      title={t("module.stop.title", { folder: isolateName(folder) })}
      description={
        <>
          <Trans
            i18nKey="module.stop.body"
            components={{
              address: <IdentifierText value={inertBidi(address)} />,
            }}
          />
          {row !== null && row.authusers && row.users.length > 0 ? (
            <> {t("module.stop.signIn")}</>
          ) : null}
        </>
      }
      cancelLabel={t("module.stop.cancel")}
      confirmLabel={t("module.stop.confirm")}
      pending={busy}
      error={error ?? undefined}
      onConfirm={() => void stop()}
    />
  );
}
