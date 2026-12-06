// SPDX-License-Identifier: GPL-3.0-or-later
// The words of a shared folder's save bar (redesign-shares 3.7): every change on the page as one
// sentence ("Access for alex and sam; Windows and Mac sharing turned on."), with 3.4's own sentence
// for stopping the share, and the line of each write while it runs.
import { useTranslation } from "react-i18next";
import { isolateName } from "../format/isolate.ts";
import { classifyStored } from "../services/clientRules.ts";
import type {
  FolderChanges,
  NfsNewEntry,
  SaveStep,
  SmbChoice,
} from "../sharedFolders/folderDraft.ts";
import { useNfsWords } from "./useNfsWords.ts";

const list = (items: readonly string[]) =>
  new Intl.ListFormat(undefined, { style: "long", type: "conjunction" }).format(
    items,
  );

type SaveKey =
  | "description"
  | "smbOn"
  | "browseableOn"
  | "browseableOff"
  | "readonlyOn"
  | "readonlyOff"
  | "guestOn"
  | "guestOff"
  | "recycle"
  | "nfsSomeone"
  | "smbOnOwed"
  | "nfsOnOwed"
  | `step.${"description" | "access" | "smbNew" | "smbChange" | "smbStop" | "smbOn" | "nfsOn"}`;

/** The words of the bar: the changes as one sentence, each step's line. */
export function useFolderSaveWords(folder: string) {
  const { t } = useTranslation();
  const nfs = useNfsWords();
  const who = (client: string) => nfs.short(classifyStored(client));
  const s = (key: SaveKey) => t(`sharedFolder.page.save.${key}`);

  const sentence = (
    changes: FolderChanges,
    smb: SmbChoice | null,
    clientOf: (entry: NfsNewEntry) => string | null,
  ): string => {
    const parts: string[] = [];
    if (changes.description) {
      parts.push(s("description"));
    }
    if (changes.access.length > 0) {
      parts.push(
        t("sharedFolder.page.save.access", {
          names: list(changes.access.map((r) => isolateName(r.name))),
        }),
      );
    }
    let stop = "";
    if (changes.smb[0] === "stop") {
      stop = t("sharedFolder.page.save.smbStop", {
        folder: isolateName(folder),
      });
    } else if (changes.smb.length > 0) {
      parts.push(
        t("sharedFolder.page.save.smb", {
          list: list(
            changes.smb.map((c) =>
              c === "on"
                ? s("smbOn")
                : c === "recycle"
                  ? s("recycle")
                  : c === "browseable"
                    ? s(
                        smb?.browseable === true
                          ? "browseableOn"
                          : "browseableOff",
                      )
                    : c === "readonly"
                      ? s(smb?.readonly === true ? "readonlyOn" : "readonlyOff")
                      : c === "guest"
                        ? s(
                            smb !== null && smb.guest !== "no"
                              ? "guestOn"
                              : "guestOff",
                          )
                        : "",
            ),
          ),
        }),
      );
    }
    const linux = [
      ...changes.nfs.added.map((e) => {
        const client = clientOf(e);
        return t("sharedFolder.page.save.nfsAdd", {
          who: client === null ? s("nfsSomeone") : who(client),
        });
      }),
      ...changes.nfs.removed.map((e) =>
        t("sharedFolder.page.save.nfsRemove", { who: who(e.client) }),
      ),
      ...changes.nfs.access.map((c) =>
        t("sharedFolder.page.save.nfsAccess", {
          who: who(c.entry.client),
          access: t(`sharedFolder.page.nfs.${c.access}`).toLowerCase(),
        }),
      ),
    ];
    if (linux.length > 0) {
      parts.push(t("sharedFolder.page.save.nfs", { list: list(linux) }));
    }
    if (changes.smbOn) {
      parts.push(s("smbOnOwed"));
    }
    if (changes.nfsOn) {
      parts.push(s("nfsOnOwed"));
    }
    const first = parts.join("; ");
    const head =
      first === "" ? "" : `${first.charAt(0).toUpperCase()}${first.slice(1)}.`;
    return [head, stop].filter(Boolean).join(" ");
  };

  const step = (one: SaveStep): string => {
    switch (one.kind) {
      case "description":
      case "access":
      case "smbStop":
      case "smbOn":
      case "nfsOn":
        return s(`step.${one.kind}`);
      case "smbShare":
        return s(one.shareUuid === null ? "step.smbNew" : "step.smbChange");
      case "nfsRemove":
        return t("sharedFolder.page.save.step.nfsRemove", {
          who: who(one.client),
        });
      case "nfsAccess":
        return t("sharedFolder.page.save.step.nfsAccess", {
          who: who(one.client),
        });
      case "nfsAdd":
        return t("sharedFolder.page.save.step.nfsAdd", {
          who: who(one.client),
        });
    }
  };

  return { sentence, step };
}
