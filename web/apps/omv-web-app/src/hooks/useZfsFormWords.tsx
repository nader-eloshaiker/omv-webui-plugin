// SPDX-License-Identifier: GPL-3.0-or-later
// The ZFS forms' words (docs/design/redesign-zfs.md 4, 6, 7): the drive cards and the erase
// confirmation as Add storage says them (its words, for a disk the ZFS choices offer), the layouts as
// choice cards (0.5 in a card's words), each summary in its section's order with the loss first, the
// primary that names the loss and the outcome, the pictures' words, and the problems a press can
// find. A server value sits in our sentence as text, each isolated (Slotted, UI-2).
import type {
  Consequence,
  DrivePictureKind,
} from "@omv-webui/react-ui-components";
import { Icon, Identifier } from "@omv-webui/react-ui-components";
import { FileCheck, Gauge, Info, RefreshCw, ShieldCheck } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { StrongText } from "../components/atoms/StrongText.tsx";
import type { DriveGroup } from "../components/molecules/DriveCards.tsx";
import type { EraseDisksWords } from "../components/molecules/EraseDisksDialog.tsx";
import type { PoolPictureWords } from "../components/molecules/PoolPicture.tsx";
import type { PoolSpaceBarWords } from "../components/molecules/PoolSpaceBar.tsx";
import type {
  PictureDevice,
  StoragePictureWords,
} from "../components/molecules/StoragePicture.tsx";
import type { DiskChoice } from "../filesystems/storageChoices.ts";
import { formatBytes } from "../format/format.ts";
import type { ZfsChoices, ZfsDiskChoice } from "../zfs/zfsChoices.ts";
import {
  enoughFor,
  shortName,
  sizesOf,
  type FormProblem,
  type Hold,
} from "../zfs/zfsForm.ts";
import {
  createProtection,
  layoutOfCreate,
  MIN_DISKS,
  usableSize,
  type CreateLayout,
} from "../zfs/zfsModel.ts";
import { shapeOf, useAddStorageWords } from "./useAddStorageWords.tsx";
import { useZfsWords } from "./useZfsWords.tsx";

const ICON_16 = "size-4";

/** A disk the ZFS choices offer, as Add storage's words take it. */
export const asStorage = (choice: ZfsDiskChoice): DiskChoice => ({
  kind: "disk",
  group: choice.group,
  disk: choice.disk,
  holds: choice.holds,
});

type Kinds = ReadonlyMap<string, DrivePictureKind | null>;
type Known = Extract<ZfsChoices, { state: "known" }>;

/** What a layout keeps working through (0.5), for the chosen count. */
export function layoutSurvives(layout: CreateLayout, count: number): number {
  const p = createProtection(layout, Math.max(count, MIN_DISKS[layout]));
  return "count" in p ? p.count : 0;
}

export function useZfsFormWords() {
  const { t } = useTranslation();
  const add = useAddStorageWords();
  const zfsWords = useZfsWords();
  const { sentence, bold } = add;
  const size = (bytes: number) => formatBytes(bytes);
  const nameOf = (choice: ZfsDiskChoice) =>
    shortName(choice.disk.canonicaldevicefile);
  const disksWord = (count: number) => t("raidProtect.disks", { count });

  // ---- Disks ------------------------------------------------------------------------------------

  /** 0.8's groups as drive cards: empty first, then those that hold something. */
  const driveGroups = (choices: Known, kinds: Kinds): DriveGroup[] => {
    const option = (c: ZfsDiskChoice) => add.driveOption(asStorage(c), kinds);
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
    chosen: readonly ZfsDiskChoice[],
    kinds: Kinds,
  ): PictureDevice[] =>
    chosen.map((c) => ({
      id: nameOf(c),
      shape: shapeOf(asStorage(c), kinds),
    }));

  const problemText = (problem: FormProblem): string => {
    switch (problem.kind) {
      case "min":
        return t("zfsCreate.minOne");
      case "minFor":
        return t("zfsCreate.minFor", {
          count: problem.need,
          layout: zfsWords.layoutWord(
            layoutOfCreate(problem.layout, problem.need),
          ),
        });
      case "chooseLayout":
        return t("zfsCreate.chooseLayout");
      case "pool":
        return t(`zfsName.pool.${problem.problem}`, { name: problem.name });
      case "fs":
        return t(`zfsName.fs.${problem.problem}`, {
          name: problem.name,
          pool: problem.pool,
        });
      case "fsEmpty":
        return t("zfsFsAdd.nameEmpty");
      case "limit":
        return t("zfsFsAdd.limitInvalid");
      case "chooseOld":
        return t("zfsReplace.chooseOne");
      case "chooseDisk":
        return t("zfsReplace.chooseNew");
    }
  };

  // ---- The layouts (4, question 2) --------------------------------------------------------------

  const layoutTitle = (l: CreateLayout) => t(`zfsCreate.layouts.${l}.title`);
  const layoutTerm = (l: CreateLayout) => {
    const term = t(`zfsCreate.layouts.${l}.term`);
    return term === "" ? undefined : term;
  };
  const layoutNoun = (l: CreateLayout) => t(`zfsCreate.layouts.${l}.noun`);

  /** What failing disks do, for the chosen count (0.5), as a card says it. */
  const layoutFails = (l: CreateLayout, count: number): string => {
    if (l === "basic") {
      return t("raidProtect.losesAll");
    }
    const n = layoutSurvives(l, count);
    return t("raidProtect.keeps", { count: n, disks: disksWord(n) });
  };

  // ---- Create: the primary, the summary, the picture (4.1) --------------------------------------

  const createPrimary = (layout: CreateLayout | null, count: number) =>
    enoughFor(layout, count)
      ? t("zfsCreate.confirm", { count })
      : t("zfsCreate.create");

  const effect = (primary: string): Consequence => ({
    id: "effect",
    icon: <Info aria-hidden="true" className={ICON_16} />,
    ...sentence((v) => t("addStorage.summary.effect", v), {
      button: bold(primary),
    }),
  });

  /** 4.1's facts, one per line: the loss, the pool, what failing disks do, what it holds, when. */
  const createConsequences = ({
    chosen,
    layout,
    name,
    hold,
    fsName,
    kinds,
    primary,
  }: {
    /** In device order. */
    chosen: readonly ZfsDiskChoice[];
    layout: CreateLayout | null;
    name: string;
    hold: Hold;
    fsName: string;
    kinds: Kinds;
    primary: string;
  }): Consequence[] => {
    const out: Consequence[] = [];
    const count = chosen.length;
    const [one] = chosen;
    if (count === 1 && one) {
      out.push({
        id: "loss",
        tone: "warning",
        ...add.lossOne(asStorage(one), kinds),
      });
    } else if (count > 1) {
      out.push({
        id: "loss",
        tone: "warning",
        ...add.lossSeveral(chosen.map(asStorage)),
      });
    }
    const poolIcon = <Icon name="zfs-pool" size={16} motion="none" />;
    if (enoughFor(layout, count)) {
      const usable = bold(size(usableSize(layout, sizesOf(chosen))));
      const values = { name: bold(name), size: usable };
      out.push({
        id: "made",
        icon: poolIcon,
        ...(layout === "basic" && count === 1
          ? sentence((v) => t("zfsCreate.summary.madeOne", v), values)
          : layout === "mirror" || layout === "basic"
            ? sentence((v) => t("zfsCreate.summary.madeA", v), {
                ...values,
                noun: bold(layoutNoun(layout)),
              })
            : sentence((v) => t("zfsCreate.summary.madeWith", v), {
                ...values,
                noun: bold(layoutNoun(layout)),
              })),
      });
      if (layout === "basic") {
        out.push({
          id: "fails",
          tone: "warning",
          words:
            count === 1
              ? t("zfsCreate.summary.losesAllOne")
              : t("zfsCreate.summary.losesAll"),
        });
      } else {
        const n = layoutSurvives(layout, count);
        out.push({
          id: "fails",
          icon: <ShieldCheck aria-hidden="true" className={ICON_16} />,
          ...sentence((v) => t("raidProtect.keeps", { ...v, count: n }), {
            disks: bold(disksWord(n)),
          }),
        });
      }
    } else {
      out.push({
        id: "made",
        icon: poolIcon,
        words:
          count > 0 && layout === null
            ? t("zfsCreate.summary.madeChoose")
            : t("zfsCreate.summary.madeLater"),
      });
    }
    if (hold === "empty") {
      out.push({
        id: "hold",
        icon: <Icon name="file-system" size={16} motion="none" />,
        words: t("zfsCreate.summary.empty"),
      });
    } else {
      out.push({
        id: "hold",
        icon: <Icon name="file-system" mark="create" size={16} motion="none" />,
        ...sentence((v) => t("zfsCreate.summary.fs", v), {
          path: bold(`${name}/${fsName}`),
        }),
      });
    }
    out.push({
      id: "checks",
      icon: <FileCheck aria-hidden="true" className={ICON_16} />,
      words: t("zfsCreate.summary.checks"),
    });
    out.push(effect(primary));
    return out;
  };

  /** The outcome picture's words (4.1): the disks, the band with the layout, the pool, what it holds. */
  const createPictureWords = ({
    chosen,
    layout,
    name,
    fsName,
    alone,
  }: {
    chosen: readonly ZfsDiskChoice[];
    layout: CreateLayout | null;
    name: string;
    fsName: string;
    /** One disk alone, as Stripe: drawn as Add storage draws one disk. */
    alone: boolean;
  }): StoragePictureWords => {
    const count = chosen.length;
    const sizes = sizesOf(chosen);
    const same = sizes.every((s) => s === sizes[0]);
    const erased = <tspan className="fill-warning-label font-semibold" />;
    return {
      disk:
        count === 0
          ? t("zfsCreate.picture.disks")
          : chosen.map(nameOf).join(", "),
      diskFact:
        count === 0
          ? ""
          : count === 1 || !same
            ? sizes.map(size).join(", ")
            : t("addStorage.summary.sameSizes", {
                count,
                size: size(sizes[0] ?? 0),
              }),
      band: (
        <Trans
          i18nKey={
            alone ? "zfsCreate.picture.bandOne" : "zfsCreate.picture.band"
          }
          components={{ erased }}
        />
      ),
      bandWay: alone
        ? t("zfsCreate.picture.bandWayOne")
        : layout === null
          ? ""
          : t(`zfsCreate.layouts.${layout}.band`),
      storage: t("zfsCreate.picture.pool", { name }),
      storageFact: enoughFor(layout, count)
        ? t("addStorage.picture.about", {
            size: size(usableSize(layout, sizes)),
          })
        : "",
      ready: [
        t("zfsCreate.picture.readyFor", { name: fsName }),
        t("addStorage.picture.sharedFolders"),
      ],
    };
  };

  // ---- The erase confirmation (4.2, 7) ----------------------------------------------------------

  /** Add storage's dialog for the chosen disks, in the order given, with the form's primary. */
  const eraseWords = (
    chosen: readonly ZfsDiskChoice[],
    kinds: Kinds,
    confirmLabel: string,
  ): EraseDisksWords => ({
    ...add.eraseDialogFor(chosen.length > 1, chosen.map(asStorage), kinds),
    confirmLabel,
  });

  // ---- Replace a disk (7) -----------------------------------------------------------------------

  const replacePrimary = (old: string | null, device: string | null) =>
    old === null
      ? t("zfsReplace.primary.any")
      : device === null
        ? t("zfsReplace.primary.choose", { old })
        : t("zfsReplace.primary.replace", { device, old });

  /** 7's facts: the loss, what happens, protection after (or the old disk kept), when. */
  const replaceConsequences = ({
    pool,
    old,
    target,
    kinds,
    others,
    broken,
    after,
    groups,
    meanwhile,
    primary,
  }: {
    pool: string;
    /** "sdb"; null before the disk being replaced is chosen. */
    old: string | null;
    target: ZfsDiskChoice | undefined;
    kinds: Kinds;
    /** The other disks of the old disk's group, that ZFS rebuilds from. */
    others: number;
    /** The old disk is missing, failed or removed: it is no longer used. */
    broken: boolean;
    /** What the group can lose once the new disk is in; null when not known. */
    after: number | null;
    /** The pool's data groups. */
    groups: number;
    /** What the pool can lose now, while the old disk still works. */
    meanwhile: string;
    primary: string;
  }): Consequence[] => {
    const out: Consequence[] = [];
    if (target !== undefined) {
      out.push({
        id: "loss",
        tone: "warning",
        ...add.lossOne(asStorage(target), kinds),
      });
    }
    const poolIcon = <Icon name="zfs-pool" size={16} motion="none" />;
    const shield = <ShieldCheck aria-hidden="true" className={ICON_16} />;
    if (old === null) {
      out.push({
        id: "what",
        icon: poolIcon,
        words: t("zfsReplace.summary.chooseOld", { pool }),
      });
      out.push(effect(primary));
      return out;
    }
    out.push({
      id: "what",
      icon: poolIcon,
      ...(target === undefined
        ? { words: t("zfsReplace.summary.whatLater", { old, pool }) }
        : sentence(
            (v) =>
              t("zfsReplace.summary.what", {
                ...v,
                count: Math.max(1, others),
              }),
            {
              device: bold(nameOf(target)),
              old: { text: old },
              pool: bold(pool),
            },
          )),
    });
    if (broken) {
      if (after !== null && after > 0) {
        out.push({
          id: "after",
          icon: shield,
          ...sentence(
            (v) =>
              groups > 1
                ? t("zfsReplace.summary.againGroup", v)
                : t("zfsReplace.summary.again", v),
            { pool: { text: pool }, disks: bold(disksWord(after)) },
          ),
        });
      }
    } else {
      out.push({
        id: "keeps",
        icon: <RefreshCw aria-hidden="true" className={ICON_16} />,
        ...sentence((v) => t("zfsReplace.summary.keeps", v), {
          old: bold(old),
        }),
      });
      out.push({ id: "after", icon: shield, words: meanwhile });
    }
    out.push(effect(primary));
    return out;
  };

  /** The pool picture's words: the layout on each bracket, each disk's role, "Waits". */
  const poolPictureWords = (): PoolPictureWords => ({
    layouts: {
      mirror: t("zfsReplace.picture.layouts.mirror"),
      raidz1: t("zfsReplace.picture.layouts.raidz1"),
      raidz2: t("zfsReplace.picture.layouts.raidz2"),
      raidz3: t("zfsReplace.picture.layouts.raidz3"),
      single: t("zfsReplace.picture.layouts.single"),
      stripe: t("zfsReplace.picture.layouts.stripe"),
      draid: t("zfsReplace.picture.layouts.draid"),
      other: t("zfsReplace.picture.layouts.other"),
    },
    roles: {
      working: t("zfsReplace.picture.roles.working"),
      workingErrors: t("zfsReplace.picture.roles.workingErrors"),
      rebuilding: t("zfsReplace.picture.roles.rebuilding"),
      failing: t("zfsReplace.picture.roles.failing"),
      failed: t("zfsReplace.picture.roles.failed"),
      missing: t("zfsReplace.picture.roles.missing"),
      removed: t("zfsReplace.picture.roles.removed"),
      offline: t("zfsReplace.picture.roles.offline"),
      spare: t("zfsReplace.picture.roles.spare"),
      standingIn: t("zfsReplace.picture.roles.standingIn"),
      other: t("zfsReplace.picture.roles.other"),
      joining: t("zfsReplace.picture.roles.joining"),
    },
    spareNote: t("zfsReplace.picture.spareNote"),
  });

  // ---- Add a file system (6) --------------------------------------------------------------------

  /** A name in bold: given as a prop, so the sentence's empty tag cannot drop it. */
  const strong = (name?: string) =>
    name === undefined ? (
      <strong className="font-semibold" />
    ) : (
      <StrongText value={name} />
    );

  /** The space bar's legend, with the planned file system (6). */
  const spaceWords = (): PoolSpaceBarWords => ({
    part: (name, used, limit) =>
      limit === null ? (
        <Trans
          i18nKey="zfsFsAdd.space.part"
          values={{ used }}
          components={{ name: strong(name) }}
        />
      ) : (
        <Trans
          i18nKey="zfsFsAdd.space.partLimit"
          values={{ used, limit }}
          components={{ name: strong(name) }}
        />
      ),
    others: (count, used) => (
      <Trans
        i18nKey="zfsFsAdd.space.others"
        values={{ count, used }}
        components={{ name: strong() }}
      />
    ),
    ownFolder: (used) => (
      <Trans
        i18nKey="zfsFsAdd.space.ownFolder"
        values={{ used }}
        components={{ name: strong() }}
      />
    ),
    free: (free) => (
      <Trans
        i18nKey="zfsFsAdd.space.free"
        values={{ free }}
        components={{ name: strong() }}
      />
    ),
    planned: (name, sized, limited) =>
      limited ? (
        <Trans
          i18nKey="zfsFsAdd.space.plannedLimit"
          values={{ size: sized }}
          components={{ name: strong(name) }}
        />
      ) : (
        <Trans
          i18nKey="zfsFsAdd.space.planned"
          values={{ size: sized }}
          components={{ name: strong(name) }}
        />
      ),
  });

  /** 6's facts: what it makes and where, how large it may grow, compression, when. */
  const addFsConsequences = ({
    pool,
    name,
    limit,
    free,
    compression,
    primary,
  }: {
    pool: string;
    name: string;
    /** The limit in bytes; null for none (or one not yet valid). */
    limit: number | null;
    free: number;
    compression: string;
    primary: string;
  }): Consequence[] => {
    const out: Consequence[] = [];
    const fsIcon = (
      <Icon name="file-system" mark="create" size={16} motion="none" />
    );
    const path = `${pool}/${name}`;
    out.push({
      id: "made",
      icon: fsIcon,
      ...(name === ""
        ? { words: t("zfsFsAdd.summary.madeLater", { pool }) }
        : sentence((v) => t("zfsFsAdd.summary.made", v), {
            path: bold(path),
            folder: {
              text: `/${path}`,
              node: <Identifier>{`/${path}`}</Identifier>,
            },
          })),
    });
    const gauge = <Gauge aria-hidden="true" className={ICON_16} />;
    out.push({
      id: "limit",
      icon: gauge,
      ...(limit === null
        ? sentence((v) => t("zfsFsAdd.summary.shares", v), {
            pool: { text: pool },
            free: bold(size(free)),
          })
        : sentence((v) => t("zfsFsAdd.summary.limit", v), {
            size: bold(size(limit)),
          })),
    });
    if (compression !== "") {
      out.push({
        id: "compression",
        icon: <FileCheck aria-hidden="true" className={ICON_16} />,
        ...sentence((v) => t("zfsFsAdd.summary.compression", v), {
          compression: bold(compression),
        }),
      });
    }
    out.push(effect(primary));
    return out;
  };

  return {
    addFsConsequences,
    createConsequences,
    createPictureWords,
    createPrimary,
    disksWord,
    driveGroups,
    eraseWords,
    layoutFails,
    layoutNoun,
    layoutTerm,
    layoutTitle,
    nameOf,
    pictureDevices,
    poolPictureWords,
    problemText,
    replaceConsequences,
    replacePrimary,
    spaceWords,
  };
}
