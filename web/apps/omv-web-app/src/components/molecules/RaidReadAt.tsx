// SPDX-License-Identifier: GPL-3.0-or-later
// When the RAID pages read the arrays (phase 5 RAID design 1.7, 2.2): "Read at …", or after a failed
// poll "Could not update since …" with Try again; while an array is busy, the poll's sentence under it.
// With `onRefresh`, Refresh beside it, as the file systems list has. Not a live region: a poll moves
// the time every 30 seconds and must not be heard (1.7); the page announces its own Refresh.
import { Button } from "@omv-webui/react-ui-components";
import { useTranslation } from "react-i18next";
import { useFormat } from "../../format/useFormat.ts";

export function RaidReadAt({
  at,
  pollFailed,
  polling,
  pollingText,
  onRetry,
  onRefresh,
  refreshing = false,
}: {
  at: number;
  pollFailed: boolean;
  polling: boolean;
  /** The poll's sentence; the list's by default. */
  pollingText?: string;
  onRetry: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  if (at === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-line text-sm text-muted-foreground tabular-nums">
      {pollFailed ? (
        <p className="flex flex-wrap items-center gap-2">
          <span>{t("raid.pollFailed", { time: format.clock(at) })}</span>
          <Button variant="neutral" size="sm" onClick={onRetry}>
            {t("common.tryAgain")}
          </Button>
        </p>
      ) : (
        <p className="flex flex-wrap items-center gap-2">
          <span>{t("raid.readAt", { time: format.clock(at) })}</span>
          {onRefresh === undefined ? null : (
            <Button
              variant="ghost"
              size="sm"
              loading={refreshing}
              onClick={refreshing ? undefined : onRefresh}
            >
              {refreshing ? t("raid.refreshing") : t("raid.refresh")}
            </Button>
          )}
        </p>
      )}
      {polling ? <p>{pollingText ?? t("raid.polling")}</p> : null}
    </div>
  );
}
