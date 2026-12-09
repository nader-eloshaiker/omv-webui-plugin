// SPDX-License-Identifier: GPL-3.0-or-later
// An array's technical details (redesign-raid 3.3; phase 5 RAID design 2.3, 2.7), behind one
// disclosure: its names (device name, its own name when it has one, never the host part, and the RAID
// UUID with a copy button, which is what a support forum asks for) and mdadm's report, already read for
// the roles, as text on the terminal pair with a copy button. The host part of the array's name is
// taken out before the report is shown or copied (journal 2026-11-21); the report stays in the
// session's memory only (UI-13).
import type { MdArray } from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  CopyButton,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  FactList,
  FactListItem,
  FactListLabel,
  FactListValue,
  Identifier,
  InlineAlert,
  PageSection,
  ServerMessage,
  TaskLog,
} from "@atrium-ui/react-ui-components";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { taskLines } from "../../filesystems/terminal.ts";
import { ownName, withoutHost } from "../../raid/raidModel.ts";

export function ArrayDetails({
  row,
  detail,
  failed,
  error,
  retrying,
  onRetry,
}: {
  row: Pick<MdArray, "devicefile" | "name" | "uuid">;
  detail: string | null;
  failed: boolean;
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const name = ownName(row.name);
  return (
    <PageSection
      id="array-details"
      heading={t("array.details.title")}
      lead={t("array.details.intro")}
    >
      <Disclosure open={open} onOpenChange={setOpen}>
        <DisclosureTrigger>
          {open ? t("array.details.hide") : t("array.details.show")}
        </DisclosureTrigger>
        <DisclosurePanel className="gap-group">
          <FactList>
            <FactListItem>
              <FactListLabel>{t("array.details.device")}</FactListLabel>
              <FactListValue variant="identifier">
                {row.devicefile}
              </FactListValue>
            </FactListItem>
            {name === "" ? null : (
              <FactListItem>
                <FactListLabel>{t("array.details.name")}</FactListLabel>
                <FactListValue>
                  <span dir="auto">{name}</span>
                </FactListValue>
              </FactListItem>
            )}
            <FactListItem>
              <FactListLabel>{t("array.details.uuid")}</FactListLabel>
              <FactListValue>
                <span className="flex flex-wrap items-center gap-2">
                  <Identifier>{row.uuid}</Identifier>
                  <CopyButton
                    text={row.uuid}
                    label={t("array.details.copyUuid")}
                    copiedLabel={t("common.copied")}
                    selectedLabel={t("common.copySelected")}
                    size="icon-sm"
                  />
                </span>
              </FactListValue>
            </FactListItem>
          </FactList>
          {failed ? (
            <InlineAlert tone="critical" title={t("array.details.failed")}>
              {isRpcError(error) ? (
                <ServerMessage label={t("app.serverMessage")}>
                  {error.message}
                </ServerMessage>
              ) : null}
              <p>
                <Button
                  variant="neutral"
                  size="sm"
                  loading={retrying}
                  onClick={onRetry}
                >
                  {t("common.tryAgain")}
                </Button>
              </p>
            </InlineAlert>
          ) : (
            <TaskLog
              lines={taskLines(withoutHost(detail ?? ""))}
              label={t("array.details.label", { device: row.devicefile })}
              copyLabel={t("array.details.copy")}
              copiedLabel={t("tasks.copied")}
              selectedLabel={t("tasks.selected")}
              size="page"
              wrap={false}
            />
          )}
        </DisclosurePanel>
      </Disclosure>
    </PageSection>
  );
}
