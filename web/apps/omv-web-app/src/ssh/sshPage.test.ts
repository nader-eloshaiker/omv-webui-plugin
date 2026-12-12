// SPDX-License-Identifier: GPL-3.0-or-later
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type {
  ServiceStatus,
  SshSettings,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { toDraft } from "./sshForm.ts";
import {
  noWayIn,
  rootWithPassword,
  sshChanged,
  sshSaveRequest,
  sshState,
} from "./sshPage.ts";

const DEFAULTS: SshSettings = { ...CONTRACT_EXAMPLES.sshGet.defaults.value };
const row = (running: boolean) =>
  ({ name: "ssh", enabled: true, running }) as ServiceStatus;
const read = (data: ServiceStatus[] | undefined, failed = false) => ({
  data,
  failed,
});

describe("the state, said once", () => {
  it("is off, on, not running or waiting to be applied", () => {
    const on = { enable: true };
    expect(sshState({ enable: false }, read(undefined, true), [])).toEqual({
      kind: "off",
    });
    expect(sshState(on, read([row(true)]), [])).toEqual({ kind: "on" });
    expect(sshState(on, read([row(false)]), [])).toEqual({ kind: "down" });
    expect(sshState(on, read([row(false)]), ["ssh"])).toEqual({
      kind: "pendingOn",
    });
  });

  it("is not known when the services cannot be read or have no SSH row", () => {
    const on = { enable: true };
    expect(sshState(on, read(undefined, true), [])).toMatchObject({
      kind: "unread",
    });
    expect(sshState(on, read([]), [])).toMatchObject({ kind: "unread" });
    expect(sshState(on, read(undefined), [])).toEqual({ kind: "loading" });
  });
});

describe("the changes and the save (0.11)", () => {
  it("counts each field that differs, the port as typed", () => {
    const draft = toDraft(DEFAULTS);
    expect(sshChanged(DEFAULTS, draft)).toEqual([]);
    expect(sshChanged(DEFAULTS, { ...draft, port: " 22 " })).toEqual([]);
    expect(
      sshChanged(DEFAULTS, {
        ...draft,
        port: "2222",
        permitrootlogin: !DEFAULTS.permitrootlogin,
        extraoptions: "LogLevel VERBOSE",
      }),
    ).toEqual(["permitrootlogin", "port", "extraoptions"]);
  });

  it("sends the settings as read just before, with only the changed fields replaced", () => {
    const page = toDraft(DEFAULTS);
    const draft = { ...page, port: "2222", compression: true };
    // Changed in another place since the page read it: kept.
    const now = { ...DEFAULTS, tcpforwarding: true };
    expect(sshSaveRequest(now, draft, sshChanged(DEFAULTS, draft))).toEqual({
      ...now,
      port: 2222,
      compression: true,
    });
  });
});

describe("the warnings at the top (6)", () => {
  it("says root can sign in with a password, as stored", () => {
    const on = {
      enable: true,
      permitrootlogin: true,
      passwordauthentication: true,
    };
    expect(rootWithPassword(on)).toBe(true);
    expect(rootWithPassword({ ...on, permitrootlogin: false })).toBe(false);
    expect(rootWithPassword({ ...on, passwordauthentication: false })).toBe(
      false,
    );
    expect(rootWithPassword({ ...on, enable: false })).toBe(false);
  });

  it("says nobody can sign in when both ways are off", () => {
    const off = {
      enable: true,
      passwordauthentication: false,
      pubkeyauthentication: false,
    };
    expect(noWayIn(off)).toBe(true);
    expect(noWayIn({ ...off, pubkeyauthentication: true })).toBe(false);
    expect(noWayIn({ ...off, enable: false })).toBe(false);
  });
});
