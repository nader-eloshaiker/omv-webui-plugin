// SPDX-License-Identifier: GPL-3.0-or-later
// Add storage's words (docs/design/redesign-add-storage.md 1.3 to 1.6): each device as a drive card
// (its size, kind, model, device and serial number, and what is on it), the ways of combining, the
// outcome summary in 1.4's order with the loss first, the primary that names the loss, the picture's
// labels, and the erase confirmation that names every disk exactly (phase 5 file-systems design 6.5,
// 7.2). A server value sits in our sentence as text, each isolated (Slotted, UI-2).
import type {
  Consequence,
  DrivePictureKind,
  DrivePictureShape,
  ErasedDisk,
} from "@atrium-ui/react-ui-components";
import { DrivePicture, Icon } from "@atrium-ui/react-ui-components";
import { Gauge, Info, ShieldCheck, Tag } from "lucide-react";
import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { SerialText } from "../components/atoms/SerialText.tsx";
import { Slotted } from "../components/atoms/Slotted.tsx";
import type {
  DriveGroup,
  DriveOption,
} from "../components/molecules/DriveCards.tsx";
import type { PictureDevice } from "../components/molecules/StoragePicture.tsx";
import type { FsRef } from "../disks/diskUse.ts";
import { labelSize } from "../disks/diskWords.ts";
import {
  choiceBytes,
  shortDevice,
  type KnownChoices,
  type StorageForm,
  type StorageProblem,
  type WayUnavailable,
} from "../filesystems/addStorageForm.ts";
import { fsName, splitTags } from "../filesystems/fsModel.ts";
import {
  choiceDevice,
  choiceKey,
  type BtrfsProfile,
  type StorageChoice,
} from "../filesystems/storageChoices.ts";
import { formatBytes, parseByteCount } from "../format/format.ts";
import { arrayState, levelKey } from "../raid/raidModel.ts";
import { useFlowWords } from "./useFlowWords.tsx";
import { useFsWords } from "./useFsWords.ts";
import { useRaidWords } from "./useRaidWords.tsx";

/** A device's picture: its kind from the drive-kind store, a plain disk when not known, or an array. */
export type DeviceShape = DrivePictureShape | "raid";

export const shapeOf = (
  choice: StorageChoice,
  kinds: ReadonlyMap<string, DrivePictureKind | null>,
): DeviceShape =>
  choice.kind === "raid"
    ? "raid"
    : (kinds.get(choice.disk.devicename) ?? "disk");

/** The short name a device goes by in the summary and the buttons: "sdd", "md0". */
const nameOf = (choice: StorageChoice): string =>
  shortDevice(choiceDevice(choice));

const listOf = (items: readonly string[]): string =>
  new Intl.ListFormat(undefined, { type: "conjunction" }).format(items);

const ICON_16 = "size-4";

/** One sentence of the summary, as plain words and as shown, the object names in bold. */
interface Part {
  text: string;
  node?: ReactNode;
}

export function useAddStorageWords() {
  const { t } = useTranslation();
  const fsWords = useFsWords();
  const raidWords = useRaidWords();
  const flowWords = useFlowWords();

  const size = (bytes: number): string => formatBytes(bytes);
  const kindWord = (shape: DeviceShape): string =>
    t(`addStorage.kind.${shape}`);

  /**
   * "Erases sdd, an empty 8.0 GiB hard disk.": the sentence in words, and the same with each value in
   * its own isolated slot and the object names in bold (Slotted).
   */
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

  /** A file system's name as 6.4 says it: its label, or "EXT4 on /dev/sdd1". */
  const fsPhraseName = (fs: FsRef): string =>
    fsWords.nameOf(
      fsName({
        label: fs.label,
        type: fs.type,
        canonicaldevicefile: fs.device,
        devicefile: fs.device,
      }),
    );

  /** "the file system old-pc (NTFS, 8.0 GiB)": a file system that is lost, named as 6.4 names it. */
  const fsPhrase = (fs: FsRef, withSize: boolean): string => {
    const name = fsPhraseName(fs);
    const type = fsWords.typeWord(fs.type);
    return withSize && fs.size !== null
      ? t("addStorage.summary.fs", { name, type, size: size(fs.size) })
      : t("addStorage.summary.fsNoSize", { name, type });
  };

  // ---- The drive cards (1.3) --------------------------------------------------------------------

  const picture = (shape: DeviceShape): ReactNode =>
    shape === "raid" ? (
      <Icon name="raid-array" size={24} motion="none" />
    ) : (
      <DrivePicture kind={shape} size="tile" orientation="upright" />
    );

  const driveOption = (
    choice: StorageChoice,
    kinds: ReadonlyMap<string, DrivePictureKind | null>,
  ): DriveOption => {
    const shape = shapeOf(choice, kinds);
    const bytes = choiceBytes(choice);
    if (choice.kind === "raid") {
      const { array } = choice;
      const state = arrayState(array);
      const notes = [];
      if (
        state.kind === "resyncing" ||
        state.kind === "resyncPending" ||
        state.kind === "resyncDelayed" ||
        state.kind === "reshaping"
      ) {
        notes.push({ id: "syncing", text: t("addStorage.raidSyncing") });
      }
      if (levelKey(array.level) === "raid0") {
        notes.push({ id: "raid0", text: t("addStorage.raidNoProtection") });
      }
      return {
        value: choiceKey(choice),
        picture: picture(shape),
        size: size(bytes),
        kind: kindWord(shape),
        device: array.devicefile,
        line: t("addStorage.drives.raidLine", {
          level: raidWords.levelWord(array.level),
          count: array.numdevices,
        }),
        notes,
      };
    }
    const { disk } = choice;
    const serial = disk.serialnumber.trim();
    const model = disk.model.trim();
    return {
      value: choiceKey(choice),
      picture: picture(shape),
      size: size(bytes),
      kind: kindWord(shape),
      device: disk.canonicaldevicefile,
      line: model === "" ? undefined : <span dir="auto">{model}</span>,
      serial:
        serial === "" ? undefined : (
          <Trans
            i18nKey="addStorage.optionSerial"
            components={{ serial: <SerialText value={serial} /> }}
          />
        ),
      notes:
        choice.group === "reuse"
          ? [{ id: "holds", text: flowWords.holdsText(choice.holds).join(" ") }]
          : undefined,
    };
  };

  /** The offered devices in 6.3's groups; several disks never offer an array (7.1). */
  const driveGroups = (
    choices: KnownChoices,
    mode: StorageForm["mode"],
    kinds: ReadonlyMap<string, DrivePictureKind | null>,
  ): DriveGroup[] => {
    const option = (c: StorageChoice) => driveOption(c, kinds);
    const groups: DriveGroup[] = [
      {
        id: "empty",
        heading: t("addStorage.drives.empty"),
        options: choices.empty.map(option),
      },
      {
        id: "raid",
        heading: t("addStorage.drives.raid"),
        options: mode === "multi" ? [] : choices.raid.map(option),
      },
      {
        id: "reuse",
        heading: t("addStorage.drives.reuse"),
        options: choices.reuse.map(option),
      },
    ];
    return groups.filter((g) => g.options.length > 0);
  };

  // ---- The ways of combining (1.3 question 2) ---------------------------------------------------

  const wayTitle = (way: BtrfsProfile) => t(`addStorage.way.${way}.title`);
  const wayTerm = (way: BtrfsProfile) => t(`addStorage.way.${way}.term`);
  const loses = (way: BtrfsProfile) => way === "raid0" || way === "single";
  const wayFails = (way: BtrfsProfile) =>
    way === "raid0"
      ? t("addStorage.way.losesAll")
      : way === "single"
        ? t("addStorage.way.losesSome")
        : t("addStorage.way.keeps");
  const wayUsable = (usable: number, total: number) =>
    t("addStorage.way.usable", { usable: size(usable), total: size(total) });
  const wayUnavailableText = (why: WayUnavailable) =>
    why.kind === "more"
      ? t("addStorage.way.more", { count: why.count })
      : t("addStorage.way.needs", { count: why.need });

  // ---- The primary, the problems ----------------------------------------------------------------

  /** 1.4: the primary names the loss and the outcome; with nothing chosen, the general one. */
  const primaryLabel = (
    form: StorageForm,
    chosen: readonly StorageChoice[],
  ): string => {
    if (form.mode === "multi") {
      return chosen.length >= 2
        ? t("addStorage.primary.eraseSeveral", { count: chosen.length })
        : t("addStorage.primary.combine");
    }
    const [one] = chosen;
    return one === undefined
      ? t("addStorage.title")
      : t("addStorage.primary.erase", { device: nameOf(one) });
  };

  const problemText = (problem: StorageProblem): string => {
    switch (problem.kind) {
      case "choose":
        return t("addStorage.chooseDisk");
      case "min":
        return problem.need > 2
          ? t("addStorage.multi.minFor", { count: problem.need })
          : t("addStorage.multi.min", { count: problem.need });
      case "tagsTooLong":
        return t("filesystem.settings.tagsTooLong");
    }
  };

  // ---- The summary (1.4) ------------------------------------------------------------------------

  const formatName = (form: StorageForm): string =>
    form.format === "ext4"
      ? t("addStorage.standardFormat")
      : fsWords.typeWord(form.format);

  /** "Erases 3 disks: sdb, sdc and sdd (3 × 8.0 GiB).", with what each holds when it holds something. */
  const lossSeveral = (
    chosen: readonly StorageChoice[],
  ): { words: string; content: ReactNode } => {
    const sizes = chosen.map(choiceBytes);
    const same = sizes.every((s) => s === sizes[0]);
    const holding = chosen.flatMap((c) =>
      c.kind === "disk" && c.group === "reuse"
        ? c.holds.map((fs) =>
            t("addStorage.summary.on", {
              what: fsPhrase(fs, false),
              device: nameOf(c),
            }),
          )
        : [],
    );
    const parts = {
      erases: bold(
        t("addStorage.summary.erasesCount", { count: chosen.length }),
      ),
      devices: { text: listOf(chosen.map(nameOf)) },
      sizes: {
        text: same
          ? t("addStorage.summary.sameSizes", {
              count: chosen.length,
              size: size(sizes[0] ?? 0),
            })
          : listOf(sizes.map(size)),
      },
    };
    return holding.length > 0
      ? sentence((v) => t("addStorage.summary.lossSeveralHolding", v), {
          ...parts,
          what: { text: listOf(holding) },
        })
      : sentence((v) => t("addStorage.summary.lossSeveral", v), parts);
  };

  /** "Erases sdd, an empty 8.0 GiB hard disk.", or what it holds. */
  const lossOne = (
    one: StorageChoice,
    kinds: ReadonlyMap<string, DrivePictureKind | null>,
  ): { words: string; content: ReactNode } => {
    const erases = bold(
      t("addStorage.summary.erases", { device: nameOf(one) }),
    );
    if (one.kind === "raid") {
      return sentence((v) => t("addStorage.summary.lossRaid", v), {
        erases,
        size: { text: size(choiceBytes(one)) },
      });
    }
    if (one.group === "reuse") {
      return one.holds.length === 0
        ? sentence((v) => t("addStorage.summary.lossUnknown", v), { erases })
        : sentence((v) => t("addStorage.summary.lossHolds", v), {
            erases,
            what: { text: listOf(one.holds.map((fs) => fsPhrase(fs, true))) },
          });
    }
    return sentence((v) => t("addStorage.summary.lossEmpty", v), {
      erases,
      size: { text: size(choiceBytes(one)) },
      kind: { text: kindWord(shapeOf(one, kinds)) },
    });
  };

  const lossOf = (
    form: StorageForm,
    chosen: readonly StorageChoice[],
    kinds: ReadonlyMap<string, DrivePictureKind | null>,
  ): { words: string; content: ReactNode } | null => {
    if (form.mode === "multi") {
      return chosen.length === 0 ? null : lossSeveral(chosen);
    }
    const [one] = chosen;
    return one === undefined ? null : lossOne(one, kinds);
  };

  /** The facts in 1.4's order: the loss, what is made, a failing disk, the level, tags, mount, when. */
  const consequences = (
    form: StorageForm,
    chosen: readonly StorageChoice[],
    kinds: ReadonlyMap<string, DrivePictureKind | null>,
    made: number | null,
    primary: string,
  ): Consequence[] => {
    const out: Consequence[] = [];
    const several = form.mode === "multi";
    const loss = lossOf(form, chosen, kinds);
    if (loss !== null) {
      out.push({ id: "loss", tone: "warning", ...loss });
    }
    const newStorage = bold(t("addStorage.summary.newStorage"));
    const madeIcon = (
      <Icon name="file-system" mark="create" size={16} motion="none" />
    );
    if (made === null) {
      out.push({
        id: "made",
        icon: madeIcon,
        words: several
          ? t("addStorage.summary.madeLaterSeveral")
          : t("addStorage.summary.madeLater"),
      });
    } else if (several) {
      out.push({
        id: "made",
        icon: madeIcon,
        ...sentence((v) => t("addStorage.summary.madeSeveral", v), {
          storage: newStorage,
          way: { text: t(`addStorage.way.${form.profile}.as`) },
          size: bold(size(made)),
        }),
      });
    } else {
      out.push({
        id: "made",
        icon: madeIcon,
        ...sentence((v) => t("addStorage.summary.made", v), {
          storage: newStorage,
          size: bold(size(made)),
          format: { text: formatName(form) },
        }),
      });
    }
    if (several && made !== null) {
      out.push(
        loses(form.profile)
          ? {
              id: "fails",
              tone: "warning",
              words:
                form.profile === "raid0"
                  ? t("addStorage.summary.losesAll")
                  : t("addStorage.summary.losesSome"),
            }
          : {
              id: "fails",
              icon: <ShieldCheck aria-hidden="true" className={ICON_16} />,
              words: t("addStorage.summary.survives"),
            },
      );
    }
    const [one] = chosen;
    if (
      !several &&
      one?.kind === "raid" &&
      levelKey(one.array.level) === "raid0"
    ) {
      out.push({
        id: "raid0",
        tone: "warning",
        words: t("addStorage.raidNoProtection"),
      });
    }
    out.push({
      id: "level",
      icon: <Gauge aria-hidden="true" className={ICON_16} />,
      ...(form.level === 0
        ? { words: t("addStorage.summary.noLevel") }
        : sentence((v) => t("addStorage.summary.level", v), {
            level: bold(`${String(form.level)}%`),
          })),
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
      id: "mount",
      icon: <Icon name="mount" size={16} motion="none" />,
      words: t("addStorage.summary.mount"),
    });
    out.push({
      id: "effect",
      icon: <Info aria-hidden="true" className={ICON_16} />,
      ...sentence((v) => t("addStorage.summary.effect", v), {
        button: bold(primary),
      }),
    });
    return out;
  };

  // ---- The picture (1.4) ------------------------------------------------------------------------

  const pictureDevices = (
    chosen: readonly StorageChoice[],
    kinds: ReadonlyMap<string, DrivePictureKind | null>,
  ): PictureDevice[] =>
    chosen.map((c) => ({ id: nameOf(c), shape: shapeOf(c, kinds) }));

  const pictureWords = (
    form: StorageForm,
    chosen: readonly StorageChoice[],
    kinds: ReadonlyMap<string, DrivePictureKind | null>,
    made: number | null,
  ) => {
    const several = form.mode === "multi";
    const [one] = chosen;
    const sizes = chosen.map(choiceBytes);
    const erased = <tspan className="fill-warning-label font-semibold" />;
    return {
      disk: several
        ? chosen.length === 0
          ? t("addStorage.picture.twoOrMore")
          : chosen.map(nameOf).join(", ")
        : one === undefined
          ? t("addStorage.picture.aDisk")
          : nameOf(one),
      diskFact: several
        ? chosen.length === 0
          ? ""
          : sizes.every((s) => s === sizes[0])
            ? t("addStorage.summary.sameSizes", {
                count: chosen.length,
                size: size(sizes[0] ?? 0),
              })
            : size(sizes.reduce((sum, s) => sum + s, 0))
        : one === undefined
          ? ""
          : t("addStorage.picture.fact", {
              size: size(choiceBytes(one)),
              kind: kindWord(shapeOf(one, kinds)),
            }),
      band: (
        <Trans
          i18nKey={
            several
              ? "addStorage.picture.bandSeveral"
              : "addStorage.picture.band"
          }
          components={{ erased }}
        />
      ),
      bandWay: several
        ? t(`addStorage.way.${form.profile}.as`)
        : t("addStorage.picture.asFormat", { format: formatName(form) }),
      storage: t("addStorage.picture.storage"),
      storageFact:
        made === null
          ? ""
          : several
            ? t("addStorage.picture.about", { size: size(made) })
            : size(made),
      ready: [
        t("addStorage.picture.readyFor"),
        t("addStorage.picture.sharedFolders"),
      ] as [string, string],
    };
  };

  // ---- The erase confirmation (1.5) -------------------------------------------------------------

  const erasedDisk = (
    choice: StorageChoice,
    kinds: ReadonlyMap<string, DrivePictureKind | null>,
  ): ErasedDisk => {
    const shape = shapeOf(choice, kinds);
    const title = t("addStorage.erase.diskTitle", {
      device: choiceDevice(choice),
      size: size(choiceBytes(choice)),
      kind: kindWord(shape),
    });
    if (choice.kind === "raid") {
      return {
        id: choiceKey(choice),
        kind: "array",
        holds: false,
        what: t("addStorage.erase.whatArray"),
        title,
        detail: t("addStorage.drives.raidLine", {
          level: raidWords.levelWord(choice.array.level),
          count: choice.array.numdevices,
        }),
      };
    }
    const { disk } = choice;
    const holds = choice.group === "reuse";
    const [first] = choice.holds;
    const model = disk.model.trim();
    const serial = disk.serialnumber.trim();
    const label = labelSize(parseByteCount(disk.size));
    return {
      id: choiceKey(choice),
      kind: shape === "raid" ? "array" : shape,
      holds,
      what:
        first !== undefined
          ? t("addStorage.erase.whatFs", {
              name: fsPhraseName(first),
              type: fsWords.typeWord(first.type),
            })
          : holds
            ? t("addStorage.erase.whatUnknown")
            : t("addStorage.erase.whatNothing"),
      title,
      detail: (
        <>
          {model === "" ? null : <span dir="auto">{model}</span>}
          {serial === "" ? null : (
            <>
              {model === "" ? null : ", "}
              <Trans
                i18nKey="addStorage.erase.serial"
                components={{ serial: <SerialText value={serial} /> }}
              />
            </>
          )}
          {label === null ? null : (
            <>
              {model === "" && serial === "" ? null : ", "}
              {t("addStorage.erase.label", {
                label: t("format.sizeDecimal", label),
              })}
            </>
          )}
        </>
      ),
    };
  };

  /** The erase confirmation for the chosen devices: one, or several (`several`). */
  const eraseDialogFor = (
    several: boolean,
    chosen: readonly StorageChoice[],
    kinds: ReadonlyMap<string, DrivePictureKind | null>,
  ) => {
    const [one] = chosen;
    const devices = chosen.map(choiceDevice);
    const confirmText = devices.join(" ");
    const lost = chosen.flatMap((c) =>
      c.kind === "disk" && c.group === "reuse"
        ? c.holds.map((fs) => ({ fs, device: nameOf(c) }))
        : [],
    );
    let description: string;
    if (several) {
      description =
        lost.length > 0
          ? t("addStorage.erase.severalHolding", {
              what: listOf(
                lost.map(({ fs, device }) =>
                  t("addStorage.summary.on", {
                    what: fsPhrase(fs, false),
                    device,
                  }),
                ),
              ),
            })
          : t("addStorage.erase.several");
    } else if (one?.kind === "raid") {
      description = t("addStorage.erase.raid");
    } else if (one?.kind === "disk" && one.group === "reuse") {
      description =
        lost.length > 0
          ? t("addStorage.erase.holds", {
              what: listOf(lost.map(({ fs }) => fsPhrase(fs, false))),
            })
          : t("addStorage.erase.unknown");
    } else {
      description = t("addStorage.erase.empty");
    }
    return {
      title: several
        ? t("addStorage.erase.titleSeveral", { count: chosen.length })
        : t("addStorage.erase.title", {
            device: one === undefined ? "" : nameOf(one),
          }),
      description,
      disks: chosen.map((c) => erasedDisk(c, kinds)),
      confirmText,
      prompt: several
        ? t("addStorage.multi.typePrompt", { devices: confirmText })
        : t("addStorage.typePrompt", { device: confirmText }),
      confirmLabel: several
        ? t("addStorage.erase.confirmSeveral", { count: chosen.length })
        : t("addStorage.erase.confirm", {
            device: one === undefined ? "" : nameOf(one),
          }),
    };
  };

  const eraseDialog = (
    form: StorageForm,
    chosen: readonly StorageChoice[],
    kinds: ReadonlyMap<string, DrivePictureKind | null>,
  ) => eraseDialogFor(form.mode === "multi", chosen, kinds);

  return {
    bold,
    consequences,
    driveGroups,
    driveOption,
    eraseDialog,
    eraseDialogFor,
    formatName,
    kindWord,
    lossOne,
    lossSeveral,
    pictureDevices,
    pictureWords,
    primaryLabel,
    problemText,
    sentence,
    wayFails,
    wayTerm,
    wayTitle,
    wayUnavailableText,
    wayUsable,
  };
}
