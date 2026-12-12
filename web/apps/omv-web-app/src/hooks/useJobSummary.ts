// SPDX-License-Identifier: GPL-3.0-or-later
// The add form's live summary (redesign-services 9; phase 5 services design 5.5's items): the
// direction with "from" and "to" (0.6), when it runs, with deletion the warning-shape item, for
// another computer how it signs in and, for its rsync server, the no-encryption line, email when on,
// and what "Save and try it" does. Plain text: every name is isolated, so a name written right to
// left cannot reorder a sentence (UI-2).
import type {
  SharedFolder,
  SshCertificateListDataItem,
} from "@atrium-ui/react-api-omv/generated";
import type { Consequence } from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { isolateName } from "../format/isolate.ts";
import {
  remoteOf,
  remoteWords,
  sidesOfChoices,
  type JobChoices,
  type JobSides,
} from "../services/jobModel.ts";
import { useJobScheduleField } from "./useJobScheduleField.ts";
import { useJobWords } from "./useJobWords.ts";

export function useJobSummary(nasZone: string | undefined) {
  const { t } = useTranslation();
  const words = useJobWords(nasZone);
  const schedule = useJobScheduleField(nasZone);

  /** 0.6's sentence as text: "Copies the files from Photos on this NAS to /srv/copies on backup." */
  const sentence = (
    sides: JobSides,
    folders: readonly SharedFolder[] | undefined,
  ): string => {
    const name = (side: JobSides["from"]) =>
      isolateName(words.sideText(side, folders));
    const remote = sides.direction === "push" ? sides.to : sides.from;
    const where = remote.kind === "remote" ? remoteWords(remote.uri) : null;
    return t(`addJob.direction.${sides.direction}`, {
      src: name(sides.from),
      dest: name(sides.to),
      path: isolateName(
        where?.path ?? (remote.kind === "remote" ? remote.uri : ""),
      ),
      host: isolateName(where?.host ?? ""),
    });
  };

  const items = (
    choices: JobChoices,
    folders: readonly SharedFolder[] | undefined,
    keys: readonly SshCertificateListDataItem[] | undefined,
  ): Consequence[] => {
    const sides = sidesOfChoices(choices);
    const list: Consequence[] = [
      {
        id: "direction",
        words:
          sides === null
            ? t("addJob.sentence.incomplete")
            : sentence(sides, folders),
      },
    ];
    if (sides !== null && choices.deletes) {
      list.push({
        id: "deletes",
        tone: "warning",
        words: t("addJob.summary.deletes", {
          src: isolateName(words.sideText(sides.from, folders)),
          dest: isolateName(words.sideText(sides.to, folders)),
        }),
      });
    }
    const remote = remoteOf(choices);
    if (remote !== undefined && remote.host !== "") {
      if (remote.via === "ssh") {
        const key = keys?.find((k) => k.uuid === remote.key);
        list.push({
          id: "signIn",
          words:
            remote.user === "" || remote.key === ""
              ? t("addJob.summary.sshHost", { host: isolateName(remote.host) })
              : t("addJob.summary.ssh", {
                  host: isolateName(remote.host),
                  user: isolateName(remote.user),
                  key: isolateName(
                    key === undefined || key.comment === ""
                      ? remote.key
                      : key.comment,
                  ),
                }),
        });
      } else {
        list.push({
          id: "signIn",
          words: t("addJob.summary.rsyncd", {
            host: isolateName(remote.host),
            asUser:
              remote.user === ""
                ? ""
                : t("addJob.summary.asUser", {
                    user: isolateName(remote.user),
                  }),
          }),
        });
        list.push({
          id: "noEncryption",
          tone: "warning",
          words: t("addJob.noEncryption"),
        });
      }
    }
    if (choices.sendemail) {
      list.push({ id: "email", words: t("addJob.summary.email") });
    }
    list.push({
      id: "when",
      words:
        choices.schedule.mode === "manual"
          ? t("addJob.summary.manual")
          : t("addJob.summary.when", {
              when: schedule.whenText(choices.schedule),
            }),
    });
    list.push({ id: "trial", words: t("addJob.summary.trialFirst") });
    return list;
  };

  return { sentence, items };
}
