// SPDX-License-Identifier: GPL-3.0-or-later
// Storage > RAID through the whole app on MSW (redesign-raid 2; phase 5 RAID design 1, 0.10): the
// summary that answers first, the not-installed state, no array yet, error and populated tables, problems
// first, counts and roles from each array's report, progress on the bar, the poll only while an array is
// busy, the disks' kinds read from the store and never from a disk, and backend text as text with no
// host part ever shown.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 8000 };

async function list(scenario: ScenarioName = "raidMirror") {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: "/storage/md",
  });
  await screen.findByRole("heading", { level: 1, name: "RAID" });
  return app;
}
const table = () => screen.findByRole("table", { name: "RAID arrays" }, LONG);
const settled = (app: { queryClient: { isFetching(): number } }) =>
  waitFor(() => expect(app.queryClient.isFetching()).toBe(0), LONG);
/** The summary under the title: the first polite region in the header. */
const summary = () =>
  screen
    .getAllByRole("status")
    .find((el) => el.tagName === "P" && el.textContent !== "") as HTMLElement;

/** Calls that change an array, or that write the store or wake a disk: none on this page. */
const NEVER = [
  "MdMgmt.create",
  "MdMgmt.add",
  "MdMgmt.grow",
  "MdMgmt.remove",
  "MdMgmt.delete",
  "MdMgmt.setSyncAction",
  "WebGui.setLocalStorageItem",
  "Smart.getInformation",
];

describe("Storage > RAID", () => {
  it("lists a healthy mirror with its level, size, disks from the report, and what it holds", async () => {
    const { app } = await list();
    const t = await table();
    const link = await within(t).findByRole(
      "link",
      { name: "Open RAID /dev/md0" },
      LONG,
    );
    expect(link).toHaveAttribute("href", "/ui/storage/md/md0");
    expect(link).toHaveTextContent("md0");
    await settled(app);
    const row = link.closest("tr") as HTMLElement;
    expect(row).toHaveTextContent("OK");
    expect(row).toHaveTextContent("Mirror, RAID1");
    expect(row).toHaveTextContent("8.0 GiB");
    expect(row).toHaveTextContent("2 of 2 working");
    expect(row).toHaveTextContent("Nothing yet");
    // The disks are drawn small beside their counts; the drawing is decorative.
    expect(
      row.querySelector('[data-slot="array-picture"][aria-hidden="true"]'),
    ).not.toBeNull();
    expect(
      within(row).getByRole("link", { name: "Add storage on it: md0" }),
    ).toHaveAttribute("href", "/ui/storage/filesystems/add");
    // The answer first.
    expect(summary()).toHaveTextContent(
      "1 array. It is working and protected.",
    );
    expect(
      screen.getByText(
        "RAID keeps the NAS working when a disk fails. It is not a backup.",
      ),
    ).toBeVisible();
    // Nothing polls an idle NAS.
    expect(
      screen.queryByText(
        "Updated every 30 seconds while an array is synchronising, rebuilding or being checked.",
      ),
    ).toBeNull();
    expect(
      seenCalls.filter((c) => c.call.startsWith("MdMgmt.") && c.background),
    ).toEqual([]);
    // Nothing that changes an array; the kinds come from the store, which is only read.
    for (const call of NEVER) {
      expect(callNames()).not.toContain(call);
    }
    expect(callNames()).toContain("WebGui.getLocalStorageItems");
    expect(screen.getByRole("link", { name: "Create array" })).toHaveAttribute(
      "href",
      "/ui/storage/md/create",
    );
    expect(screen.getByRole("button", { name: "Refresh" })).toBeVisible();
  });

  it("leads with what needs the reader: a mirror with a failed disk is Critical, counted from the report", async () => {
    await list("raidFailed");
    const t = await table();
    await waitFor(
      () => expect(t).toHaveTextContent("1 of 2 working, 1 failed"),
      LONG,
    );
    expect(summary()).toHaveTextContent("1 array. md0 has a failed disk.");
    expect(t).toHaveTextContent("Critical");
    expect(t).toHaveTextContent(
      "A disk is missing or has failed. If one more fails, its files are lost. Replace the disk.",
    );
    // No storage is offered on an array short of a disk (9.3).
    expect(
      within(t).queryByRole("link", { name: /^Add storage on it/ }),
    ).toBeNull();
  });

  it("says a RAID6 with two failed disks has two failed, not that it is missing four", async () => {
    await list("raidRaid6TwoFailed");
    const t = await table();
    await waitFor(
      () => expect(t).toHaveTextContent("2 of 4 working, 2 failed"),
      LONG,
    );
    expect(summary()).toHaveTextContent("has 2 failed disks.");
  });

  it("shows a resync's progress on its bar, and says it polls while busy", async () => {
    await list("raidSyncing");
    const t = await table();
    const bars = await within(t).findAllByRole("progressbar", {}, LONG);
    expect(bars[0]).toHaveAccessibleName("Synchronising RAID /dev/md0");
    expect(bars[0]).toHaveAttribute(
      "aria-valuetext",
      expect.stringMatching(/^\d+%, about /),
    );
    expect(t).toHaveTextContent(
      "Synchronising its disks. Its files can be used, but it is not fully protected until this ends.",
    );
    expect(t).toHaveTextContent("Warning");
    // Busy, not a problem: the summary does not say it needs the reader.
    expect(summary()).toHaveTextContent(
      /^1 array\. md0 is synchronising its disks, \d+% done\.$/,
    );
    expect(
      screen.getByText(
        "Updated every 30 seconds while an array is synchronising, rebuilding or being checked.",
      ),
    ).toBeVisible();
  });

  it("shows a reshape's progress, which only the report has", async () => {
    await list("raidReshaping");
    const t = await table();
    await waitFor(
      () =>
        expect(within(t).getAllByRole("progressbar")[0]).toHaveAttribute(
          "aria-valuetext",
          expect.stringMatching(/^\d+%/),
        ),
      LONG,
    );
    expect(t).toHaveTextContent(
      "Being reshaped to use the added disks. Do not turn off the NAS until this ends.",
    );
  });

  it("draws two disks joining when there is no array yet, with Create array", async () => {
    await list("admin");
    expect(
      await screen.findByText("There are no RAID arrays yet.", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByText(
        "An array combines disks so the NAS keeps working when one fails.",
      ),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Create array" })).toHaveAttribute(
      "href",
      "/ui/storage/md/create",
    );
    expect(screen.getByRole("link", { name: "Add storage" })).toHaveAttribute(
      "href",
      "/ui/storage/filesystems/add",
    );
    expect(screen.queryByRole("table", { name: "RAID arrays" })).toBeNull();
  });

  it("shows a failed read as an error, not as no arrays", async () => {
    await list("raidReadFails");
    expect(
      await screen.findByText("Could not read the RAID arrays.", {}, LONG),
    ).toBeVisible();
    expect(screen.getByText(/mdadm --detail --scan/)).toBeVisible();
    expect(screen.queryByText(/There are no RAID arrays yet/)).toBeNull();
  });

  it("says the plugin is needed, links to the classic Plugins page, and resolves no array", async () => {
    await list("raidNoPlugin");
    expect(
      await screen.findByText(
        "RAID needs the openmediavault-md plugin, which is not installed on this NAS.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: /Plugins in the classic interface/ }),
    ).toHaveAttribute("href", "/#/system/plugins");
    expect(callNames()).not.toContain("MdMgmt.getDetail");
    expect(callNames()).not.toContain("MdMgmt.getSlaves");
  });

  it("never shows a host part; names and states from the server stay text", async () => {
    await list("raidHostile");
    const t = await table();
    await within(t).findByRole("link", { name: "Open RAID /dev/md0" }, LONG);
    expect(t).not.toHaveTextContent("otherpc");
    expect(t.querySelector("img")).toBeNull();
    // An array whose device file is not /dev/mdN has no page.
    expect(t).toHaveTextContent(
      "This page cannot open this array. Manage it in the classic interface.",
    );
    expect(
      within(t).queryByRole("link", { name: "Open RAID /dev/md/media" }),
    ).toBeNull();
  });

  it("shows an unrecognised state as Unknown, in the server's words as text", async () => {
    await list("raidUnrecognised");
    const t = await table();
    await waitFor(
      () =>
        expect(t).toHaveTextContent(
          "Its state is “clean, frobnicating”, which this page does not recognise.",
        ),
      LONG,
    );
    expect(t).toHaveTextContent("Unknown");
    expect(summary()).toHaveTextContent(
      "The state of md0 is not one this page recognises.",
    );
  });

  it("lists twenty arrays without paging, the busy one first", async () => {
    await list("raidMany");
    const t = await table();
    await waitFor(
      () =>
        expect(
          within(t).getAllByRole("link", { name: /^Open RAID / }),
        ).toHaveLength(20),
      LONG,
    );
    const rows = within(t).getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent("Warning");
    expect(summary()).toHaveTextContent(/^20 arrays\./);
    expect(summary()).toHaveTextContent(
      "The other 19 arrays are working and protected.",
    );
  });

  it("gives a normal user the administrators-only page, and asks nothing about RAID", async () => {
    await renderApp({ signedIn: true, scenario: "user", path: "/storage/md" });
    await screen.findByRole("heading", { level: 1, name: "RAID" });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(callNames().filter((c) => c.startsWith("MdMgmt."))).toEqual([]);
  });
});
