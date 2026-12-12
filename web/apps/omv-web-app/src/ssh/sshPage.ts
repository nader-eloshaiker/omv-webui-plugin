// SPDX-License-Identifier: GPL-3.0-or-later
// The SSH page's own rules (docs/design/redesign-services.md 2 and 6; phase 3 design 3.3). Pure, so
// every case is tested. The form's own checks and warnings stay in sshForm.ts.
//
// - The state is said once: from SSH.get (`enable`), Services.getStatus's `ssh` row (`running`) and
//   the pending modules, as the other service pages say theirs. A failed read says nothing either way.
// - Every field the reader changes counts as one change in the save bar while it differs from what was
//   read.
// - Saving is one write, read-change-write (services 0.11): SSH.get just before, then SSH.set with that
//   whole reply and only the changed fields replaced. A change made in another place since the page
//   read the settings is kept for every field the reader did not change.
import type {
  ServiceStatus,
  SshSettings,
} from "@atrium-ui/react-api-omv/generated";
import { toDraft, type SshDraft } from "./sshForm.ts";

/** The SSH row's name in Services.getStatus (captured). */
export const SSH_SERVICE = "ssh";
/** The pending module that holds the SSH settings. */
export const SSH_MODULE = "ssh";

export type SshState =
  /** A read is still on its way. */
  | { kind: "loading" }
  /** Services.getStatus failed, or it has no SSH row: "Not known". */
  | { kind: "unread"; error: unknown }
  /** `enable` false. */
  | { kind: "off" }
  /** `enable` true and running. */
  | { kind: "on" }
  /** `enable` true, not running, `ssh` not pending: Critical, with the service details link. */
  | { kind: "down" }
  /** `enable` true, not running, `ssh` pending: turned on, not applied yet. */
  | { kind: "pendingOn" };

export interface Read<T> {
  data: T | undefined;
  /** The read failed (and has no data to show). */
  failed: boolean;
  error?: unknown;
}

export function sshState(
  settings: Pick<SshSettings, "enable">,
  services: Read<readonly ServiceStatus[]>,
  pending: readonly string[],
): SshState {
  if (!settings.enable) {
    return { kind: "off" };
  }
  if (services.failed) {
    return { kind: "unread", error: services.error };
  }
  if (services.data === undefined) {
    return { kind: "loading" };
  }
  const row = services.data.find((r) => r.name === SSH_SERVICE);
  if (row === undefined) {
    return { kind: "unread", error: undefined };
  }
  if (row.running) {
    return { kind: "on" };
  }
  return pending.includes(SSH_MODULE)
    ? { kind: "pendingOn" }
    : { kind: "down" };
}

/** The fields the page changes, in the order the save bar names them. */
export const SSH_FIELDS = [
  "enable",
  "pubkeyauthentication",
  "passwordauthentication",
  "permitrootlogin",
  "port",
  "tcpforwarding",
  "compression",
  "extraoptions",
] as const satisfies readonly (keyof SshSettings)[];

export type SshField = (typeof SSH_FIELDS)[number];

/** The fields of the draft that differ from what was read. A port is compared as typed, trimmed. */
export function sshChanged(saved: SshSettings, draft: SshDraft): SshField[] {
  const read = toDraft(saved);
  return SSH_FIELDS.filter((field) =>
    field === "port"
      ? draft.port.trim() !== read.port
      : draft[field] !== read[field],
  );
}

/**
 * SSH.set: the whole SSH.get reply as just read, with only the changed fields taken from the draft.
 * Call only after the port's check found nothing.
 */
export function sshSaveRequest(
  read: SshSettings,
  draft: SshDraft,
  changed: readonly SshField[],
): SshSettings {
  const next: SshSettings = { ...read };
  for (const field of changed) {
    if (field === "port") {
      next.port = Number(draft.port.trim());
    } else if (field === "extraoptions") {
      next.extraoptions = draft.extraoptions;
    } else {
      next[field] = draft[field];
    }
  }
  return next;
}

/** root can sign in with a password, as stored: said once, by the card at the top (6). */
export const rootWithPassword = (
  saved: Pick<
    SshSettings,
    "enable" | "permitrootlogin" | "passwordauthentication"
  >,
): boolean =>
  saved.enable && saved.permitrootlogin && saved.passwordauthentication;

/** Both ways of signing in are off, as stored: nobody can sign in (6). */
export const noWayIn = (
  saved: Pick<
    SshSettings,
    "enable" | "passwordauthentication" | "pubkeyauthentication"
  >,
): boolean =>
  saved.enable && !saved.passwordauthentication && !saved.pubkeyauthentication;
