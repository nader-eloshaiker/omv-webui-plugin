// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a shared folder" as one form (redesign-shares 4; phase 5 shares design 0.5, 0.6, 0.9, 6.2): the
// answers to the four questions, the defaults (rethink 3.4), the storage cards in their order, the NAS's
// own network for "Computers on my home network", the problems a press of the primary finds, in the
// order of the form, and the choices a run is started with. Pure, so every rule is tested.
import type {
  ConfiguredFilesystem,
  SharedFolder,
  SharedFolderPrivilegeEntry,
} from "@omv-webui/react-api-omv/generated";
import { parseByteCount } from "../format/format.ts";
import {
  isLoopback,
  rowNetwork,
  type Connection,
} from "../network/connection.ts";
import type { DeviceRow } from "../network/dto.ts";
import { formatNetwork, type IpNetwork } from "../network/ip.ts";
import { checkComputer, checkNetwork } from "../services/clientRules.ts";
import type { AccessChoice } from "../services/nfsModel.ts";
import {
  anyAccess,
  choicesOf,
  defaultWho,
  opensAsTable,
  type WhoPreset,
} from "./accessChoice.ts";
import {
  privilegesToSave,
  type Access,
  type AccessModel,
} from "./accessModel.ts";
import {
  defaultPath,
  descriptionProblem,
  nameProblem,
  normalisePath,
  pathProblem,
  WHOLE_FS,
  type NameProblem,
  type PathProblem,
} from "./nameRules.ts";
import type { CannotHold, FsChoices, FsOffered } from "./shareActions.ts";

/** Which computers may reach it over NFS (3.5's "Which computers?"; services 0.4). */
export type NfsReach = "home" | "one" | "any";

/** The form's answers. Held by the page, and in memory while a run lasts (addFlow's draft). */
export interface AddShareForm {
  /** The chosen storage's `devicefile`, or null. */
  fs: string | null;
  name: string;
  comment: string;
  /** "Folder on the drive" as typed; "" uses the name (the default). */
  path: string;
  /** Share the whole file system. */
  whole: boolean;
  who: WhoPreset;
  /** The reader's own row choices, by the access model's row id. */
  picked: Readonly<Record<string, Access>>;
  /** "Show as a table". */
  table: boolean;
  smb: boolean;
  nfs: boolean;
  nfsReach: NfsReach;
  nfsComputer: string;
  nfsAccess: AccessChoice;
  browseable: boolean;
  readonly: boolean;
  guest: boolean;
}

// ---- The storage (0.6) ---------------------------------------------------------------------------

const freeOf = (fs: Pick<ConfiguredFilesystem, "available">): number =>
  parseByteCount(fs.available) ?? 0;

/** How full a file system is, 0 to 1, or undefined without a reading. */
export function usedOf(
  fs: Pick<ConfiguredFilesystem, "available" | "size">,
): number | undefined {
  const size = parseByteCount(fs.size);
  const free = parseByteCount(fs.available);
  if (size === null || free === null || size <= 0) {
    return undefined;
  }
  return Math.min(1, Math.max(0, 1 - free / size));
}

const nearlyFull = (o: FsOffered) =>
  o.usage === "warning" || o.usage === "critical";

/**
 * The storage the form opens with: the one Flow A handed over, while it is offered; else the offered
 * one that is not nearly full with the most free space; else the only one offered; else none. The
 * system drive is never offered (0.6), so it is never chosen.
 */
export function defaultStorage(
  offered: readonly FsOffered[],
  handedOver: string | null,
): FsOffered | undefined {
  const handed =
    handedOver === null
      ? undefined
      : offered.find((o) => o.fs.devicefile === handedOver);
  if (handed !== undefined) {
    return handed;
  }
  const roomy = offered
    .filter((o) => !nearlyFull(o))
    .sort((a, b) => freeOf(b.fs) - freeOf(a.fs));
  return roomy[0] ?? (offered.length === 1 ? offered[0] : undefined);
}

export type StorageCard =
  | { kind: "offered"; offered: FsOffered }
  | { kind: "cannot"; fs: ConfiguredFilesystem; reason: CannotHold };

/**
 * The storage cards in their order (4): those offered, most free first; then those that cannot hold
 * one, with 0.6's reason, the system drive last.
 */
export function storageCards(choices: FsChoices): StorageCard[] {
  const offered = [...choices.offered]
    .sort((a, b) => freeOf(b.fs) - freeOf(a.fs))
    .map((o): StorageCard => ({ kind: "offered", offered: o }));
  const cannot = [...choices.cannot]
    .sort(
      (a, b) =>
        Number(a.reason === "system") - Number(b.reason === "system") ||
        freeOf(b.fs) - freeOf(a.fs),
    )
    .map((c): StorageCard => ({ kind: "cannot", fs: c.fs, reason: c.reason }));
  return [...offered, ...cannot];
}

// ---- The NAS's own network (3.5, 7.4) -------------------------------------------------------------

const ipv4Network = (
  row: Pick<DeviceRow, "address" | "address6" | "prefix" | "prefix6">,
): IpNetwork | null => rowNetwork(row, 4);

/**
 * "Computers on my home network ({{range}})": the IPv4 network of the interface this page reaches the
 * NAS through; else of the one interface with an IPv4 address. Null when it cannot be worked out, or
 * when it is not a network NFS may be given (services 0.4: /8 to /32): the card is then unavailable.
 */
export function homeNetwork(
  connection: Connection,
  devices: readonly DeviceRow[] | undefined,
): string | null {
  let network: IpNetwork | null = null;
  if (
    (connection.kind === "known" || connection.kind === "unmanaged") &&
    connection.network !== null &&
    connection.network.family === 4
  ) {
    network = connection.network;
  } else if (devices !== undefined) {
    const row =
      connection.kind === "probable"
        ? devices.find((d) => d.devicename === connection.iface)
        : undefined;
    if (row !== undefined) {
      network = ipv4Network(row);
    } else {
      const found = new Map<string, IpNetwork>();
      for (const d of devices) {
        const n = isLoopback(d) || d.type === "virtual" ? null : ipv4Network(d);
        if (n !== null) {
          found.set(formatNetwork(n), n);
        }
      }
      network = found.size === 1 ? ([...found.values()][0] ?? null) : null;
    }
  }
  if (network === null) {
    return null;
  }
  const text = formatNetwork(network);
  return checkNetwork(text).ok ? text : null;
}

// ---- The form ------------------------------------------------------------------------------------

/** The form as it opens (rethink 3.4): the storage of defaultStorage, Windows and Mac on, guests off. */
export function initialAddForm(input: {
  fs: string | null;
  model: AccessModel;
  /** Windows and Mac sharing cannot be turned on (the NAS's name is too long): it starts off. */
  smbBlocked: boolean;
  /** The NAS's own network is known: Linux starts there (7.4), else at One computer. */
  home: boolean;
}): AddShareForm {
  return {
    fs: input.fs,
    name: "",
    comment: "",
    path: "",
    whole: false,
    who: defaultWho(input.model),
    picked: {},
    table: opensAsTable(input.model),
    smb: !input.smbBlocked,
    nfs: false,
    nfsReach: input.home ? "home" : "one",
    nfsComputer: "",
    nfsAccess: "ro",
    browseable: true,
    readonly: false,
    guest: false,
  };
}

/** What is sent as `reldirpath`: "/" for the whole file system, the path typed, else the name. */
export function relDirPath(
  form: Pick<AddShareForm, "name" | "path" | "whole">,
) {
  if (form.whole) {
    return WHOLE_FS;
  }
  const typed = normalisePath(form.path);
  return typed === "" ? defaultPath(form.name) : typed;
}

/** How many options inside each "More options" are not at their default. */
export function changedOptions(form: AddShareForm): {
  name: number;
  where: number;
  how: number;
} {
  const typed = normalisePath(form.path);
  return {
    name: form.comment.trim() === "" ? 0 : 1,
    where: (form.whole ? 1 : 0) + (typed !== "" && typed !== form.name ? 1 : 0),
    how:
      (form.browseable ? 0 : 1) +
      (form.readonly ? 1 : 0) +
      (form.guest ? 1 : 0),
  };
}

export type AddShareProblem =
  | { field: "fs" }
  | { field: "name"; problem: NameProblem }
  | { field: "path"; problem: PathProblem }
  | { field: "comment" }
  | { field: "who" }
  /** NFS cannot share a name or a folder with a space in it (services 0.10). */
  | { field: "nfsSpace" }
  | { field: "nfsComputer" }
  /** NFS is off and no version is chosen, so it cannot be turned on from here. */
  | { field: "nfsVersions" };

export interface ProblemContext {
  model: AccessModel;
  folders: readonly SharedFolder[];
  /** The chosen storage's mount entry, or "" when none is chosen. */
  mntentref: string;
  /** NFS is off and has no version chosen. */
  nfsNoVersions: boolean;
}

const SPACE = /\s/u;

/** Everything a press of the primary refuses, in the order of the form (0.5, 0.6, 0.9; services 0.10). */
export function addShareProblems(
  form: AddShareForm,
  ctx: ProblemContext,
): AddShareProblem[] {
  const out: AddShareProblem[] = [];
  const name = nameProblem(form.name, ctx.folders);
  if (name !== null) {
    out.push({ field: "name", problem: name });
  }
  if (form.fs === null || ctx.mntentref === "") {
    out.push({ field: "fs" });
  } else if (name === null) {
    const path = pathProblem(relDirPath(form), ctx.mntentref, ctx.folders);
    if (path !== null) {
      out.push({ field: "path", problem: path });
    }
  }
  if (descriptionProblem(form.comment) !== null) {
    out.push({ field: "comment" });
  }
  if (form.smb && !form.guest && !anyAccess(ctx.model, form.who, form.picked)) {
    out.push({ field: "who" });
  }
  if (form.nfs) {
    if (SPACE.test(form.name) || SPACE.test(relDirPath(form))) {
      out.push({ field: "nfsSpace" });
    }
    if (form.nfsReach === "one" && !checkComputer(form.nfsComputer).ok) {
      out.push({ field: "nfsComputer" });
    }
    if (ctx.nfsNoVersions) {
      out.push({ field: "nfsVersions" });
    }
  }
  return out;
}

/** Who may connect over NFS, as sent (services 0.4): one address or name, the network, or "*". */
export function nfsClient(
  form: Pick<AddShareForm, "nfsReach" | "nfsComputer">,
  home: string | null,
): string | null {
  switch (form.nfsReach) {
    case "home":
      return home;
    case "any":
      return "*";
    case "one": {
      const check = checkComputer(form.nfsComputer);
      return check.ok ? check.client : null;
    }
  }
}

/** The whole access list a new folder is given (0.4): no entry for No access. */
export const privilegesOf = (
  form: Pick<AddShareForm, "who" | "picked">,
  model: AccessModel,
): SharedFolderPrivilegeEntry[] =>
  privilegesToSave(model, choicesOf(model, form.who, form.picked));
