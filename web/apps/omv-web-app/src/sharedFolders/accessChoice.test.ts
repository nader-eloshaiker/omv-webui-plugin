// SPDX-License-Identifier: GPL-3.0-or-later
// "Who can open it?" for a new folder (redesign-shares 3.3, 4): the card the form opens at, what each
// card sets, the rows as the grid's choices and back, and the card after a row is changed.
import type {
  UserAccount,
  UserGroup,
} from "@omv-webui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  anyAccess,
  choicesOf,
  defaultWho,
  opensAsTable,
  pickedFromGrid,
  presetValue,
  rowValue,
  whoAfterEdit,
} from "./accessChoice.ts";
import { accessModel } from "./accessModel.ts";

const user = (name: string, groups: string[] = ["users"]): UserAccount => ({
  name,
  comment: "",
  groups,
});
const group = (name: string, members: string[] = []): UserGroup => ({
  name,
  members,
});
const people = (n: number) =>
  Array.from({ length: n }, (_, i) => user(`person${String(i + 1)}`));

const MODEL = accessModel(
  [user("alex", ["users", "family"]), user("sam")],
  [group("family", ["alex"])],
  "",
);
const row = (id: string) => {
  const found = MODEL.rows.find((r) => r.id === id);
  if (found === undefined) {
    throw new Error(id);
  }
  return found;
};

describe("defaultWho and opensAsTable", () => {
  it("opens at everyone for ten people or fewer, at nobody chosen for more", () => {
    expect(defaultWho(accessModel(people(10), [], ""))).toBe("everyone");
    expect(defaultWho(accessModel(people(11), [], ""))).toBe("chosen");
  });

  it("opens the rows as the table only past twelve people and groups", () => {
    expect(opensAsTable(accessModel(people(12), [], ""))).toBe(false);
    expect(opensAsTable(accessModel(people(12), [group("g")], ""))).toBe(true);
  });
});

describe("what each card sets", () => {
  it("sets people only; groups start at No access", () => {
    expect(presetValue("everyone", row("user:alex"))).toBe("rw");
    expect(presetValue("readSome", row("user:sam"))).toBe("ro");
    expect(presetValue("chosen", row("user:sam"))).toBe("none");
    expect(presetValue("everyone", row("group:family"))).toBe("none");
  });

  it("lets the reader's own choice win over the card", () => {
    expect(rowValue("readSome", { "user:sam": "rw" }, row("user:sam"))).toBe(
      "rw",
    );
    expect(rowValue("readSome", {}, row("user:sam"))).toBe("ro");
  });

  it("gives the grid every row that differs from nothing stored", () => {
    expect(choicesOf(MODEL, "everyone", {})).toEqual({
      "user:alex": "rw",
      "user:sam": "rw",
    });
    expect(choicesOf(MODEL, "chosen", { "group:family": "ro" })).toEqual({
      "group:family": "ro",
    });
  });

  it("takes the grid's rows back as the reader's own, for every row", () => {
    expect(pickedFromGrid(MODEL, { "user:sam": "rw" })).toEqual({
      "group:family": "none",
      "user:alex": "none",
      "user:sam": "rw",
    });
  });
});

describe("whoAfterEdit", () => {
  it("leaves everyone once a person no longer reads and changes", () => {
    expect(whoAfterEdit(MODEL, "everyone", { "user:sam": "ro" })).toBe(
      "chosen",
    );
    expect(whoAfterEdit(MODEL, "everyone", { "user:sam": "rw" })).toBe(
      "everyone",
    );
  });

  it("keeps the other two cards as chosen", () => {
    expect(whoAfterEdit(MODEL, "readSome", { "user:sam": "rw" })).toBe(
      "readSome",
    );
  });
});

describe("anyAccess (0.9)", () => {
  it("is false only while no row lets anyone in", () => {
    expect(anyAccess(MODEL, "chosen", {})).toBe(false);
    expect(anyAccess(MODEL, "chosen", { "group:family": "ro" })).toBe(true);
    expect(anyAccess(MODEL, "readSome", {})).toBe(true);
  });
});
