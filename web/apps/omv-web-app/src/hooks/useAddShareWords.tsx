// SPDX-License-Identifier: GPL-3.0-or-later
// The words of "Add a shared folder" (redesign-shares 4): the primary's label, the live summary in its
// order (what is made, who may open it, how computers reach it, what changes for the whole NAS, the
// guests warning, and when it takes effect, always last), the rail's picture, each problem's words
// and the run's step labels. Every name from the NAS is set in its own isolated slot (Slotted), so
// nothing of it is read as markup or reorders the sentence (UI-2).
import type { ReachPictureProps } from "@atrium-ui/react-ui-components";
import {
  CopyButton,
  Icon,
  type Consequence,
} from "@atrium-ui/react-ui-components";
import { Globe, Info, Users } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Slotted } from "../components/atoms/Slotted.tsx";
import { formatBytes, parseByteCount } from "../format/format.ts";
import { inertBidi } from "../format/isolate.ts";
import { peopleRows } from "../sharedFolders/accessChoice.ts";
import {
  effectiveAccess,
  type AccessModel,
} from "../sharedFolders/accessModel.ts";
import type { AddChoices, AddStep } from "../sharedFolders/addFlow.ts";
import {
  relDirPath,
  type AddShareForm,
  type AddShareProblem,
} from "../sharedFolders/addForm.ts";
import { displayPath, isWholeFs } from "../sharedFolders/nameRules.ts";
import type { FsOffered } from "../sharedFolders/shareActions.ts";
import { shownFsName } from "../sharedFolders/shownNames.ts";
import { shareAddresses } from "../sharedFolders/smbModel.ts";
import { useFsWords } from "./useFsWords.ts";

interface Part {
  text: string;
  node?: ReactNode;
}

const ICON_16 = "size-4";

const listOf = (items: readonly string[]): string =>
  new Intl.ListFormat(undefined, { type: "conjunction" }).format(items);

/** What the form knows besides its answers. */
export interface AddShareFacts {
  chosen: FsOffered | undefined;
  model: AccessModel;
  hostname: string;
  smbEnabled: boolean;
  nfsEnabled: boolean;
  /** The NAS's own network, "192.0.2.0/24", or null. */
  home: string | null;
}

export function useAddShareWords() {
  const { t } = useTranslation();
  const fsWords = useFsWords();

  const sentence = <K extends string>(
    build: (values: Record<K, string>) => string,
    parts: Record<K, Part>,
  ): { words: string; content: ReactNode } => {
    const entries = Object.entries(parts) as [K, Part][];
    const plain = Object.fromEntries(
      entries.map(([k, v]) => [k, v.text]),
    ) as Record<K, string>;
    const nodes = Object.fromEntries(
      entries.map(([k, v]) => [k, v.node ?? v.text]),
    ) as Record<K, ReactNode>;
    return {
      words: build(plain),
      content: <Slotted sentence={build} values={nodes} />,
    };
  };
  const bold = (text: string): Part => ({
    text,
    node: <strong>{text}</strong>,
  });

  const fsNameOf = (fs: FsOffered["fs"]): string =>
    inertBidi(fsWords.nameOf(shownFsName(fs)));
  const freeOf = (fs: FsOffered["fs"]): string | null => {
    const free = parseByteCount(fs.available);
    return free === null ? null : formatBytes(free);
  };

  const primaryLabel = (form: Pick<AddShareForm, "name">): string =>
    form.name.trim() === ""
      ? t("addShare.createNoName")
      : t("addShare.create", { name: inertBidi(form.name) });

  /** The people who can open it, with their effective access (0.4), in row order. */
  const openers = (form: AddShareForm, model: AccessModel) => {
    const choices = form.access;
    const rw: string[] = [];
    const ro: string[] = [];
    for (const row of peopleRows(model)) {
      const access = effectiveAccess(row, model, choices);
      if (access === "rw") {
        rw.push(row.name);
      } else if (access === "ro") {
        ro.push(row.name);
      }
    }
    return { rw, ro };
  };

  const whoPart = (names: readonly string[]): Part =>
    bold(
      names.length > 3
        ? t("addShare.sum.people", { count: names.length })
        : listOf(names.map(inertBidi)),
    );

  const consequences = (
    form: AddShareForm,
    facts: AddShareFacts,
  ): Consequence[] => {
    const out: Consequence[] = [];
    const name = form.name.trim() === "" ? null : bold(inertBidi(form.name));
    const fs = facts.chosen?.fs;
    const made = (
      <Icon name="shared-folder" mark="create" size={16} motion="none" />
    );
    if (fs === undefined) {
      out.push({
        id: "made",
        icon: made,
        ...(name === null
          ? { words: t("addShare.sum.madeNothing") }
          : sentence((v) => t("addShare.sum.madeNoFs", v), { name })),
      });
    } else {
      const free = freeOf(fs);
      const fsPart = bold(fsNameOf(fs));
      const key =
        name === null
          ? free === null
            ? "addShare.sum.madeNoNameNoFree"
            : "addShare.sum.madeNoName"
          : free === null
            ? "addShare.sum.madeNoFree"
            : "addShare.sum.made";
      out.push({
        id: "made",
        icon: made,
        // Every key takes the slots it names; the others are not used.
        ...sentence((v) => t(key, v), {
          name: name ?? { text: "" },
          fs: fsPart,
          free: { text: free ?? "" },
        }),
      });
      const path = relDirPath(form);
      if (isWholeFs(path)) {
        out.push({
          id: "folder",
          icon: <Info aria-hidden="true" className={ICON_16} />,
          ...sentence((v) => t("addShare.sum.whole", v), { fs: fsPart }),
        });
      } else if (form.path.trim() !== "" && path !== form.name) {
        out.push({
          id: "folder",
          icon: <Info aria-hidden="true" className={ICON_16} />,
          ...sentence((v) => t("addShare.sum.inFolder", v), {
            path: bold(`${inertBidi(displayPath(path))}/`),
          }),
        });
      }
    }

    const { rw, ro } = openers(form, facts.model);
    const people = <Users aria-hidden="true" className={ICON_16} />;
    if (rw.length > 0 && ro.length > 0) {
      out.push({
        id: "people",
        icon: people,
        ...sentence((v) => t("addShare.sum.rwRo", v), {
          rw: whoPart(rw),
          ro: whoPart(ro),
        }),
      });
    } else if (rw.length > 0 || ro.length > 0) {
      out.push({
        id: "people",
        icon: people,
        ...sentence(
          (v) => t(rw.length > 0 ? "addShare.sum.rw" : "addShare.sum.ro", v),
          { who: whoPart(rw.length > 0 ? rw : ro) },
        ),
      });
    } else if (!(form.smb && form.guest)) {
      out.push({ id: "people", icon: people, words: t("addShare.sum.nobody") });
    }

    const folderName = form.name.trim() === "" ? null : form.name;
    if (form.smb) {
      const smbIcon = <Icon name="service-smb" size={16} motion="none" />;
      if (folderName === null) {
        out.push({
          id: "smb",
          icon: smbIcon,
          words: t("addShare.sum.smbNoName"),
        });
      } else {
        const addresses = shareAddresses(facts.hostname, folderName);
        out.push({
          id: "smb",
          icon: smbIcon,
          ...sentence((v) => t("addShare.sum.smb", v), {
            windows: bold(inertBidi(addresses.windows)),
            mac: bold(inertBidi(addresses.mac)),
          }),
          action: (
            <CopyButton
              text={addresses.windows}
              label={t("addShare.sum.copyWindows", {
                folder: inertBidi(folderName),
              })}
              copiedLabel={t("common.copied")}
              selectedLabel={t("common.copySelected")}
              size="icon-sm"
            />
          ),
        });
      }
    }
    if (form.nfs) {
      const nfsIcon = <Icon name="service-nfs" size={16} motion="none" />;
      if (form.linux.reach === "any") {
        out.push({
          id: "nfs",
          tone: "warning",
          words: t("addShare.sum.nfsAny"),
        });
      } else if (form.linux.reach === "home" && facts.home !== null) {
        out.push({
          id: "nfs",
          icon: nfsIcon,
          ...sentence((v) => t("addShare.sum.nfsHome", v), {
            range: bold(facts.home),
          }),
        });
      } else if (form.linux.text.trim() !== "") {
        out.push({
          id: "nfs",
          icon: nfsIcon,
          ...sentence((v) => t("addShare.sum.nfsOne", v), {
            client: bold(inertBidi(form.linux.text.trim())),
          }),
        });
      } else {
        out.push({
          id: "nfs",
          icon: nfsIcon,
          words: t("addShare.sum.nfsOneEmpty"),
        });
      }
      if (form.linux.access === "ro") {
        out.push({
          id: "nfsRo",
          icon: <Info aria-hidden="true" className={ICON_16} />,
          words: t("addShare.sum.nfsReadOnly"),
        });
      }
    }
    if (!form.smb && !form.nfs) {
      out.push({
        id: "notShared",
        icon: <Info aria-hidden="true" className={ICON_16} />,
        words: t("addShare.sum.notShared"),
      });
    }
    if (form.smb && !facts.smbEnabled) {
      out.push({
        id: "smbOn",
        icon: <Globe aria-hidden="true" className={ICON_16} />,
        words: t("addShare.sum.smbOn"),
      });
    }
    if (form.nfs && !facts.nfsEnabled) {
      out.push({
        id: "nfsOn",
        icon: <Globe aria-hidden="true" className={ICON_16} />,
        words: t("addShare.sum.nfsOn"),
      });
    }
    if (form.smb && form.guest) {
      out.push({
        id: "guest",
        tone: "warning",
        words: t("addShare.sum.guest"),
      });
    }
    out.push({
      id: "when",
      icon: <Info aria-hidden="true" className={ICON_16} />,
      ...sentence((v) => t("addShare.sum.when", v), {
        button: bold(primaryLabel(form)),
      }),
    });
    return out;
  };

  /** The rail's picture (spec 1, size small): what the answers make, drawn as the path to the people. */
  const picture = (
    form: AddShareForm,
    facts: AddShareFacts,
    live: boolean,
  ): ReachPictureProps => {
    const fs = facts.chosen?.fs;
    const free = fs === undefined ? null : freeOf(fs);
    const { rw, ro } = openers(form, facts.model);
    const names = [...rw, ...ro];
    const guest = form.smb && form.guest;
    const count = names.length;
    return {
      size: "small",
      storage:
        fs === undefined
          ? { name: t("addShare.pic.storageNew"), state: "new" }
          : {
              name: fsNameOf(fs),
              line:
                free === null ? undefined : t("addShare.pic.free", { free }),
            },
      folder:
        form.name.trim() === ""
          ? { name: t("addShare.pic.folderNew"), state: "new" }
          : { name: inertBidi(form.name) },
      smb: {
        label: t("addShare.pic.smb"),
        state: form.smb ? "used" : "notUsed",
      },
      nfs: {
        label: t("addShare.pic.nfs"),
        state: form.nfs ? "used" : "notUsed",
      },
      people: {
        avatars: names.slice(0, 3).map((n) => ({
          id: n,
          initials: n.slice(0, 2),
        })),
        label:
          count === 0
            ? guest
              ? t("addShare.pic.anyone")
              : t("addShare.pic.nobody")
            : t("addShare.pic.people", { count }),
        line: guest ? t("addShare.pic.guests") : undefined,
        guest,
        nobody: form.smb && count === 0 && !guest,
      },
      // The form is drawn once the people and groups are read: every avatar is the person's choice,
      // and pops in, the first one too.
      peopleRead: true,
      live,
    };
  };

  const problemText = (p: AddShareProblem, name: string): string => {
    switch (p.field) {
      case "name":
        return name === ""
          ? t("addShare.name.empty")
          : t(p.problem.key, p.problem);
      case "fs":
        return t("addShare.where.choose");
      case "path":
        return t(p.problem.key, p.problem);
      case "comment":
        return t("sharedFolder.description.tooLong");
      case "who":
        return t("addShare.who.nobody");
      case "nfsSpace":
        return t("addShare.nfs.space");
      case "nfsComputer":
        return t("folderNfs.err.address");
      case "nfsVersions":
        return t("addShare.how.nfsVersions");
    }
  };

  const stepLabel = (step: AddStep, choices: AddChoices): string => {
    const name = inertBidi(choices.name);
    switch (step) {
      case "make":
        return t("addShare.step.make", { name, fs: fsNameOf(choices.fs) });
      case "share":
      case "nfs":
        return t(`addShare.step.${step}`, { name });
      default:
        return t(`addShare.step.${step}`);
    }
  };

  return {
    consequences,
    picture,
    primaryLabel,
    problemText,
    stepLabel,
    fsNameOf,
  };
}
