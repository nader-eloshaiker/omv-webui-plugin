// SPDX-License-Identifier: GPL-3.0-or-later
// The RAID forms' words (docs/design/redesign-raid.md 4, 5): the drive cards and the erase
// confirmation as Add storage says them (its words, for a disk the RAID choices offer), the levels as
// choice cards (0.4 in a card's words), the summary in 4.1's and 5's order with the loss first, the
// primary that names the loss and the outcome, and the problems a press can find. A server value sits
// in our sentence as text, each isolated (Slotted, UI-2).
import type { MdArray } from "@atrium-ui/react-api-omv/generated";
import type {
  Consequence,
  DrivePictureKind,
} from "@atrium-ui/react-ui-components";
import { Icon, Identifier } from "@atrium-ui/react-ui-components";
import { Gauge, Info, RefreshCw, ShieldCheck, Tag } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Slotted } from "../components/atoms/Slotted.tsx";
import type { DriveGroup } from "../components/molecules/DriveCards.tsx";
import type { EraseDisksWords } from "../components/molecules/EraseDisksDialog.tsx";
import type { PictureDevice } from "../components/molecules/StoragePicture.tsx";
import { splitTags } from "../filesystems/fsModel.ts";
import type { DiskChoice } from "../filesystems/storageChoices.ts";
import { formatBytes } from "../format/format.ts";
import {
  bytesOf,
  type RaidChoices,
  type RaidDiskChoice,
} from "../raid/raidChoices.ts";
import {
  enoughFor,
  levelOf,
  protectionAfter,
  shortName,
  sizesOf,
  survives,
  usableOf,
  type CreateForm,
  type FormProblem,
} from "../raid/raidForm.ts";
import type { CreateLevel } from "../raid/raidModel.ts";
import type { AddChoices, AddPurpose } from "../raid/raidRun.ts";
import { shapeOf, useAddStorageWords } from "./useAddStorageWords.tsx";
import { useFsWords } from "./useFsWords.ts";
import { useRaidWords } from "./useRaidWords.tsx";

const ICON_16 = "size-4";

/** A disk the RAID choices offer, as Add storage's words take it. */
export const asStorage = (choice: RaidDiskChoice): DiskChoice => ({
  kind: "disk",
  group: choice.group,
  disk: choice.disk,
  holds: choice.holds,
});

type Kinds = ReadonlyMap<string, DrivePictureKind | null>;

export function useRaidFormWords() {
  const { t } = useTranslation();
  const add = useAddStorageWords();
  const fsWords = useFsWords();
  const raidWords = useRaidWords();
  const { sentence, bold } = add;
  const size = (bytes: number) => formatBytes(bytes);
  const nameOf = (choice: RaidDiskChoice) =>
    shortName(choice.disk.canonicaldevicefile);

  // ---- Disks ------------------------------------------------------------------------------------

  /** 0.7's groups as drive cards: empty first, then those that hold something. */
  const driveGroups = (
    choices: Extract<RaidChoices, { state: "known" }>,
    kinds: Kinds,
  ): DriveGroup[] => {
    const option = (c: RaidDiskChoice) => add.driveOption(asStorage(c), kinds);
    const groups: DriveGroup[] = [
      {
        id: "empty",
        heading: t("addStorage.drives.empty"),
        options: choices.empty.map(option),
      },
      {
        id: "reuse",
        heading: t("addStorage.drives.reuse"),
        options: choices.reuse.map(option),
      },
    ];
    return groups.filter((g) => g.options.length > 0);
  };

  const pictureDevices = (
    chosen: readonly RaidDiskChoice[],
    kinds: Kinds,
  ): PictureDevice[] =>
    chosen.map((c) => ({
      id: nameOf(c),
      shape: shapeOf(asStorage(c), kinds),
    }));

  const problemText = (problem: FormProblem): string => {
    switch (problem.kind) {
      case "min":
        return t("raidCreate.min");
      case "minFor":
        return t("raidCreate.minFor", {
          count: problem.need ?? 2,
          level: raidWords.levelWord(problem.level ?? ""),
        });
      case "chooseLevel":
        return t("raidCreate.chooseLevel");
      case "choosePurpose":
        return t("raidAdd.purposeChoose");
      case "chooseDisk":
        return t("raidAdd.chooseDisk");
      case "chooseDisks":
        return t("raidAdd.chooseDisks");
      case "tagsTooLong":
        return t("filesystem.settings.tagsTooLong");
    }
  };

  /** "1 disk", "2 disks". */
  const disksWord = (count: number) => t("raidProtect.disks", { count });

  // ---- The levels (4, question 2) ---------------------------------------------------------------

  const levelTitle = (level: CreateLevel) =>
    t(`raidCreate.levels.${level}.title`);
  const levelTerm = (level: CreateLevel) =>
    t(`raidCreate.levels.${level}.term`);
  const levelNoun = (level: CreateLevel) =>
    t(`raidCreate.levels.${level}.noun`);
  const levelBand = (level: CreateLevel) =>
    t(`raidCreate.levels.${level}.band`);

  /** What failing disks do, for the chosen count (0.4), as a card says it. */
  const levelFails = (level: CreateLevel, count: number): string => {
    if (level === "stripe") {
      return t("raidProtect.losesAll");
    }
    const n = survives(level, count);
    const disks = disksWord(n);
    return level === "raid10"
      ? t("raidProtect.keepsMore", { disks })
      : t("raidProtect.keeps", { count: n, disks });
  };

  // ---- Create: the primary, the summary (4.1) ---------------------------------------------------

  const createPrimary = (level: CreateLevel | null, count: number): string =>
    level !== null && enoughFor(level, count)
      ? t("raidCreate.primary.erase", { count, noun: levelNoun(level) })
      : t("raidCreate.primary.create");

  const formatName = (hold: CreateForm["hold"]) =>
    hold === "ext4"
      ? t("addStorage.standardFormat")
      : hold === "empty"
        ? ""
        : fsWords.typeWord(hold);

  const createConsequences = (
    form: CreateForm,
    chosen: readonly RaidDiskChoice[],
    kinds: Kinds,
    primary: string,
  ): Consequence[] => {
    const out: Consequence[] = [];
    const count = chosen.length;
    const level = levelOf(form, count);
    if (count === 1 && chosen[0]) {
      out.push({
        id: "loss",
        tone: "warning",
        ...add.lossOne(asStorage(chosen[0]), kinds),
      });
    } else if (count > 1) {
      out.push({
        id: "loss",
        tone: "warning",
        ...add.lossSeveral(chosen.map(asStorage)),
      });
    }
    const arrayIcon = <Icon name="raid-array" size={16} motion="none" />;
    if (level !== null && enoughFor(level, count)) {
      const usable = usableOf(level, sizesOf(chosen));
      out.push({
        id: "made",
        icon: arrayIcon,
        ...sentence((v) => t("raidCreate.summary.made", v), {
          noun: bold(levelNoun(level)),
          size: bold(size(usable)),
        }),
      });
      if (level === "stripe") {
        out.push({
          id: "fails",
          tone: "warning",
          words: t("raidProtect.losesAllSummary"),
        });
      } else {
        const n = survives(level, count);
        out.push({
          id: "fails",
          icon: <ShieldCheck aria-hidden="true" className={ICON_16} />,
          ...sentence(
            (v) =>
              level === "raid10"
                ? t("raidProtect.keepsMore", v)
                : t("raidProtect.keeps", { ...v, count: n }),
            { disks: bold(disksWord(n)) },
          ),
        });
        out.push({
          id: "sync",
          icon: <RefreshCw aria-hidden="true" className={ICON_16} />,
          words: t("raidCreate.summary.sync"),
        });
      }
    } else {
      out.push({
        id: "made",
        icon: arrayIcon,
        words: t("raidCreate.summary.madeLater"),
      });
    }
    if (form.hold === "empty") {
      out.push({
        id: "hold",
        icon: <Icon name="file-system" size={16} motion="none" />,
        words: t("raidCreate.summary.empty"),
      });
    } else {
      out.push({
        id: "hold",
        icon: <Icon name="file-system" mark="create" size={16} motion="none" />,
        ...sentence((v) => t("raidCreate.summary.format", v), {
          format: bold(formatName(form.hold)),
        }),
      });
      const tags = splitTags(form.tags);
      if (tags.length > 0) {
        out.push({
          id: "tags",
          icon: <Tag aria-hidden="true" className={ICON_16} />,
          ...sentence((v) => t("addStorage.summary.tags", v), {
            tags: bold(tags.join(", ")),
          }),
        });
      }
      out.push({
        id: "warn",
        icon: <Gauge aria-hidden="true" className={ICON_16} />,
        ...(form.warn === 0
          ? { words: t("addStorage.summary.noLevel") }
          : sentence((v) => t("addStorage.summary.level", v), {
              level: bold(`${String(form.warn)}%`),
            })),
      });
    }
    out.push(effect(primary));
    return out;
  };

  const effect = (primary: string): Consequence => ({
    id: "effect",
    icon: <Info aria-hidden="true" className={ICON_16} />,
    ...sentence((v) => t("addStorage.summary.effect", v), {
      button: bold(primary),
    }),
  });

  /** The outcome picture's words (4.1): the disks, the band with the level, the new storage. */
  const createPictureWords = (
    form: CreateForm,
    chosen: readonly RaidDiskChoice[],
  ) => {
    const count = chosen.length;
    const level = levelOf(form, count);
    const sizes = sizesOf(chosen);
    const enough = level !== null && enoughFor(level, count);
    return {
      disk:
        count === 0
          ? t("addStorage.picture.twoOrMore")
          : chosen.map(nameOf).join(", "),
      diskFact:
        count === 0
          ? ""
          : sizes.every((s) => s === sizes[0])
            ? t("addStorage.summary.sameSizes", {
                count,
                size: size(sizes[0] ?? 0),
              })
            : size(sizes.reduce((sum, s) => sum + s, 0)),
      bandWay: level === null ? "" : levelBand(level),
      storage:
        form.hold === "empty"
          ? t("raidCreate.picture.array")
          : t("addStorage.picture.storage"),
      storageFact: enough
        ? t("addStorage.picture.about", {
            size: size(usableOf(level, sizes)),
          })
        : "",
      ready: [
        t("addStorage.picture.readyFor"),
        t("addStorage.picture.sharedFolders"),
      ] as [string, string],
    };
  };

  // ---- The erase confirmation (4.2) -------------------------------------------------------------

  const eraseWords = (
    chosen: readonly RaidDiskChoice[],
    kinds: Kinds,
    confirmLabel: string,
  ): EraseDisksWords => ({
    ...add.eraseDialogFor(chosen.length > 1, chosen.map(asStorage), kinds),
    confirmLabel,
  });

  // ---- Add a disk (5) ---------------------------------------------------------------------------

  const addPrimary = (
    purpose: AddPurpose | null,
    picked: readonly RaidDiskChoice[],
    name: string,
    failed: boolean,
  ): string => {
    const [first] = picked;
    if (purpose === null || first === undefined) {
      return t("raidAdd.primary.add");
    }
    const device = nameOf(first);
    switch (purpose) {
      case "replace":
        return failed
          ? t("raidAdd.primary.replaceFailed", { device })
          : t("raidAdd.primary.replace", { device });
      case "spare":
        return t("raidAdd.primary.spare", { device });
      case "bigger":
        return picked.length > 1
          ? t("raidAdd.primary.biggerSeveral", { count: picked.length, name })
          : t("raidAdd.primary.bigger", { device, name });
    }
  };

  /** The loss, what happens to the array, protection after, when (5). */
  const addConsequences = ({
    row,
    name,
    purpose,
    picked,
    kinds,
    short,
    takeOut,
    hasFs,
    estimate,
    primary,
  }: {
    row: Pick<MdArray, "level" | "numdevices" | "size">;
    name: string;
    purpose: AddPurpose | null;
    picked: readonly RaidDiskChoice[];
    kinds: Kinds;
    /** The slots missing or failed now. */
    short: number;
    takeOut: AddChoices["takeOut"];
    hasFs: boolean;
    estimate: number | null;
    primary: string;
  }): Consequence[] => {
    const out: Consequence[] = [];
    const [first] = picked;
    if (picked.length === 1 && first) {
      out.push({
        id: "loss",
        tone: "warning",
        ...add.lossOne(asStorage(first), kinds),
      });
    } else if (picked.length > 1) {
      out.push({
        id: "loss",
        tone: "warning",
        ...add.lossSeveral(picked.map(asStorage)),
      });
    }
    const arrayIcon = <Icon name="raid-array" size={16} motion="none" />;
    const shield = <ShieldCheck aria-hidden="true" className={ICON_16} />;
    const named = { text: name };
    if (purpose === null) {
      out.push({
        id: "what",
        icon: arrayIcon,
        words: t("raidAdd.summary.choose", { name }),
      });
    } else if (purpose === "replace") {
      out.push({
        id: "what",
        icon: arrayIcon,
        ...(first === undefined
          ? { words: t("raidAdd.summary.replaceLater", { name }) }
          : sentence((v) => t("raidAdd.summary.replace", v), {
              name: named,
              device: bold(nameOf(first)),
            })),
      });
      if (takeOut !== null) {
        out.push({
          id: "takeOut",
          icon: <Icon name="disk" size={16} motion="none" />,
          words: t("raidAdd.summary.takeOut", {
            device: takeOut.device,
            model: takeOut.model,
            serial: takeOut.serial,
          }),
          content: (
            <Slotted
              sentence={(tokens) => t("raidAdd.summary.takeOut", tokens)}
              values={{
                device: <Identifier>{takeOut.device}</Identifier>,
                model: takeOut.model,
                serial: <Identifier>{takeOut.serial}</Identifier>,
              }}
            />
          ),
        });
      }
      const after = protectionAfter(row, short);
      out.push({
        id: "after",
        icon: shield,
        ...(after.left === 0
          ? { words: t("raidAdd.summary.stillNone") }
          : sentence(
              (v) =>
                after.again
                  ? t("raidAdd.summary.again", v)
                  : t("raidAdd.summary.left", v),
              { disks: bold(disksWord(after.left)) },
            )),
      });
    } else if (purpose === "spare") {
      out.push({
        id: "what",
        icon: arrayIcon,
        ...(first === undefined
          ? { words: t("raidAdd.summary.spareLater", { name }) }
          : sentence((v) => t("raidAdd.summary.spare", v), {
              name: named,
              device: bold(nameOf(first)),
            })),
      });
      out.push({
        id: "after",
        icon: shield,
        words: t("raidAdd.summary.spareAfter"),
      });
    } else {
      const now = size(bytesOf(row.size));
      out.push({
        id: "what",
        icon: arrayIcon,
        ...(estimate === null || first === undefined
          ? { words: t("raidAdd.summary.biggerLater", { name }) }
          : sentence((v) => t("raidAdd.summary.bigger", v), {
              name: named,
              new: bold(size(estimate)),
              size: { text: now },
            })),
      });
      if (hasFs) {
        out.push({
          id: "after",
          icon: <Icon name="file-system" size={16} motion="none" />,
          words: t("raidAdd.summary.growFs"),
        });
      }
    }
    out.push(effect(primary));
    return out;
  };

  return {
    addConsequences,
    addPrimary,
    createConsequences,
    createPictureWords,
    createPrimary,
    disksWord,
    driveGroups,
    eraseWords,
    formatName,
    levelFails,
    levelBand,
    levelNoun,
    levelTerm,
    levelTitle,
    pictureDevices,
    problemText,
  };
}
