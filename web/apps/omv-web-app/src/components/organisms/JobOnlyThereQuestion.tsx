// SPDX-License-Identifier: GPL-3.0-or-later
// What happens to files that are only at a copy job's destination (redesign-services 9 question 3,
// 8.4; phase 5 services design 0.6, 5.4), shared by Add a job and a job's page: two cards, "Keep them"
// (the default, never "Delete" preselected) and "Delete them to make Backup an exact copy" in the
// warning shape with 5.4's three lines, part of the card so they are heard when it is reached. 0.6's
// line on what each run replaces holds whichever is chosen: the page puts it behind the question's (i).
import { ChoiceCard, ChoiceCards } from "@atrium-ui/react-ui-components";
import type { ReactElement } from "react";
import { Trans, useTranslation } from "react-i18next";

export function JobOnlyThereQuestion({
  deletes,
  src,
  dest,
  busy = false,
  labelledBy,
  onChange,
}: {
  deletes: boolean;
  /** The source and the destination as the sentences name them (Trans slots). */
  src: ReactElement;
  dest: ReactElement;
  busy?: boolean;
  /** The id of the question's heading. */
  labelledBy?: string;
  onChange: (deletes: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <ChoiceCards<"keep" | "delete">
        {...(labelledBy === undefined
          ? { "aria-label": t("addJob.onlyThere.label") }
          : { "aria-labelledby": labelledBy })}
        name="job-only-there"
        value={deletes ? "delete" : "keep"}
        onValueChange={(choice) => {
          if (!busy) {
            onChange(choice === "delete");
          }
        }}
      >
        <ChoiceCard value="keep" title={t("addJob.onlyThere.keep")} />
        <ChoiceCard
          value="delete"
          title={
            <Trans i18nKey="addJob.onlyThere.delete" components={{ dest }} />
          }
          warning={
            <span className="flex flex-col gap-1">
              <span>
                <Trans
                  i18nKey="addJob.deleteWarn1"
                  components={{ src, dest }}
                />
              </span>
              <span>
                <Trans
                  i18nKey="addJob.deleteWarn2"
                  components={{ src, dest }}
                />
              </span>
              <span>
                <Trans i18nKey="addJob.deleteWarn3" />
              </span>
            </span>
          }
        />
      </ChoiceCards>
    </div>
  );
}
