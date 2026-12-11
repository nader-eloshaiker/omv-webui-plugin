// SPDX-License-Identifier: GPL-3.0-or-later
// Storage > Shared folders through the whole app on MSW serving the contract's examples and the
// shares stories (redesign-shares 2): the summary, the columns of each row, the quick filters, the
// search, grouping by storage, paging over the whole list, the row's menu, the empty states, the
// errors, the SMB share list's failure, this session's unfinished work and pending marks, backend text
// as text (UI-2), no write on load and a normal user kept off the page without a call (UI-4).
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type { FixedAnswer } from "@atrium-ui/react-api-omv/mocks";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  recordCreated,
  recordSaved,
} from "../../sharedFolders/sharesSession.ts";
import { findDashboard } from "../../test/dashboard.ts";
import { openNavGroup } from "../../test/nav.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";
import { cellValue } from "../../test/tableText.ts";

const FOLDER = CONTRACT_EXAMPLES.shareMgmtGetList.populated.value.data[0];
const SHARE = CONTRACT_EXAMPLES.smbGetShareList.one.value.data[0];
const INFO = CONTRACT_EXAMPLES.systemGetInformation.admin.value;

/** One SMB share for the example folder, as getShareList lists it. */
const shareOfFolder = (change: Record<string, unknown> = {}): FixedAnswer => ({
  status: 200,
  value: {
    total: 1,
    data: [
      {
        ...SHARE,
        sharedfolderref: FOLDER.uuid,
        sharedfoldername: FOLDER.name,
        ...change,
      },
    ],
  },
});
/** System.getInformation with these modules pending. */
const pendingInfo = (modules: string[]): FixedAnswer => ({
  status: 200,
  value: {
    ...INFO,
    ts: Math.floor(Date.now() / 1000),
    configDirty: modules.length > 0,
    dirtyModules: Object.fromEntries(modules.map((m) => [m, ""])),
  },
});

async function sharedFolders(options: Parameters<typeof renderApp>[0] = {}) {
  const app = await renderApp({
    signedIn: true,
    path: "/storage/shared-folders",
    ...options,
  });
  await screen.findByRole("heading", { level: 1, name: "Shared folders" });
  return app;
}

const table = () => screen.getByRole("table", { name: "Shared folders" });
const rowOf = (name: string) =>
  within(table()).findByRole("row", { name: new RegExp(`\\b${name}\\b`) });
/** The row's cells after the folder, by their column's word: what a stacked row says before each. */
function cellsOf(row: HTMLElement): Record<string, string> {
  const heads = within(table())
    .getAllByRole("columnheader")
    .map((h) => h.textContent ?? "");
  const cells = within(row).getAllByRole("cell");
  return Object.fromEntries(
    cells.map((c, i) => [heads[i] ?? String(i), cellValue(c)]),
  );
}
const filter = (name: RegExp) =>
  within(screen.getByRole("radiogroup", { name: "Show" })).getByRole("radio", {
    name,
  });

describe("the shared folders list", () => {
  it("says Off when SMB is turned off, with the reason and the way to the SMB page", async () => {
    await sharedFolders({ scenario: "sharesSmbOff" });
    const line = (
      await screen.findByText(
        "SMB clients cannot open any folder because SMB is turned off.",
      )
    ).parentElement as HTMLElement;
    expect(line).toHaveTextContent(/^Off/);
    expect(line).not.toHaveTextContent("Disabled");
  });

  it("answers first in the summary, and shows how each folder is reached and who can open it", async () => {
    await sharedFolders({ scenario: "sharesSome" });
    const summary = await screen.findByText("3 shared folders.");
    expect(summary.closest("[role=status]")).toHaveTextContent(
      "3 shared folders. 2 are shared over SMB, 1 is not shared with any computer yet.",
    );
    expect(screen.getByText(/^Read at /)).toBeInTheDocument();
    const photos = cellsOf(await rowOf("Photos"));
    expect(photos).toMatchObject({
      Status: "OK",
      "Shared with": "SMB",
      "Who can open it": "2 users",
    });
    expect(photos.Storage).toMatch(/free$/);
    expect(cellsOf(await rowOf("Public"))).toMatchObject({
      "Shared with": "SMBGuests too",
      "Who can open it": "Anyone on your network",
    });
    expect(cellsOf(await rowOf("Backups"))).toMatchObject({
      // The words after "Not shared" are for assistive technology only.
      "Shared with": "Not shared, no computer can open it",
      "Who can open it": "Nobody",
    });
    // The name links to the folder's page by its UUID, never by its name.
    const link = within(await rowOf("Photos")).getByRole("link", {
      name: "Open shared folder Photos",
    });
    expect(link.getAttribute("href")).toMatch(
      /^\/ui\/storage\/shared-folders\/[0-9a-f-]{36}$/,
    );
    // Two storages are shown, so the rows are grouped under each, with its count.
    const headings = within(table())
      .getAllByRole("row")
      .filter((r) => r.querySelector("th[colspan]") !== null)
      .map((r) => r.textContent);
    expect(headings).toHaveLength(2);
    expect(headings.some((h) => /2 folders/.test(h ?? ""))).toBe(true);
    // Who can open it comes from the lists already read: no read per folder.
    expect(
      callNames().filter((c) => c === "ShareMgmt.getList").length,
    ).toBeLessThanOrEqual(2);
    expect(
      screen.getByRole("link", { name: "Add a shared folder" }),
    ).toHaveAttribute("href", "/ui/storage/shared-folders/add");
    expect(
      screen.getByRole("link", {
        name: "Shared folders in the classic interface (opens in a new tab)",
      }),
    ).toHaveAttribute("href", "/#/storage/shared-folders");
    // What a shared folder is: behind the title's (i), in the page for assistive technology.
    expect(
      screen.getByText(/^A shared folder is a named folder on a file system\./),
    ).toBeInTheDocument();
  });

  it("puts a folder that cannot be opened first, says which and why, and filters to it", async () => {
    const { user } = await sharedFolders({ scenario: "sharesOneDown" });
    const line = await screen.findByText(
      "1 of 4 shared folders cannot be opened.",
    );
    const summary = line.closest("[role=status]") as HTMLElement;
    expect(summary).toHaveTextContent(
      /Films: its file system .+ is not mounted\./,
    );
    const rows = within(table())
      .getAllByRole("row")
      .filter((r) => within(r).queryAllByRole("cell").length > 1);
    expect(within(rows[0]!).getByRole("link")).toHaveTextContent("Films");
    expect(cellsOf(rows[0]!)).toMatchObject({
      Status: "CriticalIts file system is not mounted",
    });
    expect(filter(/^Cannot be opened/)).toHaveTextContent("Cannot be opened1");
    await user.click(filter(/^Cannot be opened/));
    expect(filter(/^Cannot be opened/)).toHaveAttribute("aria-checked", "true");
    await waitFor(() =>
      expect(
        within(table()).queryByRole("link", { name: /Photos/ }),
      ).toBeNull(),
    );
    expect(
      within(table()).getByRole("link", { name: /Films/ }),
    ).toBeInTheDocument();
    // The arrow keys move the choice.
    await user.keyboard("{ArrowRight}");
    expect(filter(/^Shared/)).toHaveAttribute("aria-checked", "true");
    expect(filter(/^Shared/)).toHaveFocus();
  });

  it("searches the name, the description and the storage, and offers to show them all again", async () => {
    const { user } = await sharedFolders({ scenario: "sharesSome" });
    await rowOf("Photos");
    const search = screen.getByRole("searchbox", {
      name: "Search shared folders",
    });
    await user.type(search, "visitors");
    await waitFor(() =>
      expect(
        within(table()).queryByRole("link", { name: /Photos/ }),
      ).toBeNull(),
    );
    expect(
      within(table()).getByRole("link", { name: /Public/ }),
    ).toBeInTheDocument();
    await user.clear(search);
    await user.type(search, "nothing like it");
    expect(
      await screen.findByText('No shared folder matches "nothing like it".'),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Show all shared folders" }),
    );
    expect(search).toHaveValue("");
    expect(search).toHaveFocus();
    await rowOf("Photos");
    expect(window.location.search).toBe("");
  });

  it("pages over the whole list, 25 at a time, and keeps its page in memory only", async () => {
    const { user } = await sharedFolders({ scenario: "sharesMany" });
    await screen.findByText("1–25 of 140");
    const next = screen.getByRole("button", { name: "Next page" });
    await user.click(next);
    await screen.findByText("26–50 of 140");
    expect(next).toHaveFocus();
    // The list is read whole once: paging asks the server nothing.
    expect(
      seenCalls
        .filter((c) => c.call === "ShareMgmt.getList")
        .every((c) => (c.params as { limit: unknown }).limit === null),
    ).toBe(true);
    const nav = screen.getAllByRole("navigation", {
      name: "Main navigation",
    })[0]!;
    await user.click(within(nav).getByRole("link", { name: "Dashboard" }));
    await findDashboard();
    openNavGroup("Storage", nav);
    await user.click(within(nav).getByRole("link", { name: "Shared folders" }));
    expect(await screen.findByText("26–50 of 140")).toBeInTheDocument();
    expect(window.location.search).toBe("");
  });

  it("shows the full path at once, ending in the folder on the disk, with the full path to copy", async () => {
    await sharedFolders();
    const row = await rowOf("a4share");
    expect(screen.queryByRole("switch", { name: /technical/i })).toBeNull();
    expect(
      within(table()).getByRole("columnheader", { name: "Full path" }),
    ).toBeInTheDocument();
    // Cut in its middle: its start and the folder on the disk stay.
    expect(cellsOf(row)["Full path"]).toMatch(/^\/srv\/.*….*\/a4share\/$/u);
    expect(
      within(row).getByRole("button", { name: "Copy full path of a4share" }),
    ).toBeInTheDocument();
  });

  it("offers Open, the two addresses and the two ways to delete in each row's menu", async () => {
    Object.defineProperty(window, "isSecureContext", {
      configurable: true,
      value: false,
    });
    const { user } = await sharedFolders({ scenario: "sharesSome" });
    const photos = await rowOf("Photos");
    await user.click(
      within(photos).getByRole("button", { name: "Actions for Photos" }),
    );
    const items = (await screen.findAllByRole("menuitem")).map(
      (i) => i.textContent,
    );
    expect(items).toEqual([
      "Open",
      "Copy the Windows address",
      "Copy the Mac address",
      "Remove, keep the files…",
      "Delete with its files…",
    ]);
    // Over plain HTTP the browser cannot copy: the address is shown to select.
    await user.click(
      screen.getByRole("menuitem", { name: "Copy the Windows address" }),
    );
    const shown = await screen.findByRole("dialog", {
      name: /^The Windows address of .?Photos.?$/,
    });
    expect(shown).toHaveTextContent("\\\\nas\\Photos");
    await user.click(within(shown).getByRole("button", { name: "Close" }));

    // A folder that is not shared has no address to copy; Remove opens the delete dialog.
    const backups = await rowOf("Backups");
    await user.click(
      within(backups).getByRole("button", { name: "Actions for Backups" }),
    );
    expect(
      screen.queryByRole("menuitem", { name: "Copy the Windows address" }),
    ).toBeNull();
    await user.click(
      screen.getByRole("menuitem", { name: "Remove, keep the files…" }),
    );
    expect(await screen.findByRole("alertdialog")).toHaveTextContent(/Backups/);
    Object.defineProperty(window, "isSecureContext", {
      configurable: true,
      value: true,
    });
  });

  it("with no folder yet: a ghost folder, what one is, and Add a shared folder", async () => {
    await sharedFolders({ scenario: "sharesNone" });
    expect(
      await screen.findByText("This NAS has no shared folders."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(
      await screen.findByRole("link", { name: "Add a shared folder" }),
    ).toHaveAttribute("href", "/ui/storage/shared-folders/add");
  });

  it("with no file system that can hold one, Add storage instead", async () => {
    await sharedFolders({ scenario: "sharesNoStorage" });
    expect(
      await screen.findByRole("link", { name: "Add storage" }),
    ).toHaveAttribute("href", "/ui/storage/filesystems/add");
    expect(
      screen.queryByRole("link", { name: "Add a shared folder" }),
    ).toBeNull();
  });

  it("says plainly when the list cannot be read, with the server's words as text, and tries again", async () => {
    let fail = true;
    const { user } = await sharedFolders({
      answers: {
        shareMgmtGetList: () =>
          fail
            ? { status: 500, message: "<i>Database</i> is busy." }
            : "populated",
      },
    });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Cannot read the shared folders.");
    expect(alert).toHaveTextContent("<i>Database</i> is busy.");
    expect(alert.querySelector("i")).toBeNull();
    fail = false;
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    await rowOf("a4share");
  });

  it("keeps the table when the share list fails: Not known, the server's words as text, and Try again", async () => {
    let fail = true;
    const { user } = await sharedFolders({
      answers: {
        smbGetSettings: "on",
        smbGetShareList: () =>
          fail
            ? { status: 500, message: "<b>Failed</b> to execute XPath query." }
            : shareOfFolder(),
      },
    });
    await waitFor(async () =>
      expect(cellsOf(await rowOf("a4share"))["Shared with"]).toBe("Not known"),
    );
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("<b>Failed</b> to execute XPath query.");
    expect(alert.querySelector("b")).toBeNull();
    fail = false;
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    await waitFor(async () =>
      expect(cellsOf(await rowOf("a4share"))["Shared with"]).toBe("SMB"),
    );
  });

  it("stacks a row for a narrow screen: the folder on top, the status beside it, each other fact a line after its word", async () => {
    await sharedFolders({ scenario: "sharesOneDown" });
    const films = await rowOf("Films");
    const cells = [...films.querySelectorAll("td")];
    expect(cells[0]).toHaveAttribute("data-narrow", "title");
    expect(cells[1]).toHaveAttribute("data-narrow", "aside");
    const labels = cells
      .slice(2, -1)
      .map(
        (c) => c.querySelector('[data-slot="table-cell-label"]')?.textContent,
      );
    expect(labels).toEqual([
      "Why",
      "Shared with",
      "Who can open it",
      "Storage",
      "Full path",
    ]);
  });

  it("renders names and descriptions as text (UI-2)", async () => {
    await sharedFolders({
      answers: {
        shareMgmtGetList: {
          status: 200,
          value: {
            total: 1,
            data: [
              {
                ...FOLDER,
                name: '<img src=x onerror="alert(1)">',
                comment: "<script>alert(1)</script>‮evil",
              },
            ],
          },
        },
      },
    });
    const row = await within(table()).findByRole("row", { name: /img src=x/ });
    expect(row.querySelector("img, script")).toBeNull();
    expect(
      within(row).getByText('<img src=x onerror="alert(1)">'),
    ).toHaveAttribute("dir", "auto");
  });

  it("sends no state-changing call on load (UI-4)", async () => {
    await sharedFolders({ scenario: "sharesSome" });
    await rowOf("Photos");
    expect(
      callNames().filter(
        (c) =>
          !/\.(get|is|enumerate)/.test(c) && c !== "Zfs.listCompressionTypes",
      ),
    ).toEqual([]);
  });

  it("keeps a normal user off the page without asking the server (UI-4)", async () => {
    await renderApp({
      signedIn: true,
      scenario: "user",
      path: "/storage/shared-folders",
    });
    expect(
      await screen.findByText("Only administrators can open this page."),
    ).toBeInTheDocument();
    for (const call of [
      "ShareMgmt.getList",
      "SMB.getShareList",
      "SMB.getSettings",
    ]) {
      expect(callNames()).not.toContain(call);
    }
  });
});

describe("this session's unfinished work and pending marks (design 1.3, 1.5)", () => {
  const made = (smb: boolean) =>
    recordCreated({ uuid: FOLDER.uuid, name: FOLDER.name, smb });

  it("says a folder made here is not saved yet while its change is pending, and marks its name", async () => {
    made(false);
    await sharedFolders({
      answers: {
        systemGetInformation: pendingInfo(["sharedfolders", "systemd"]),
      },
    });
    const line = await screen.findByText(/^Apply the changes to use/);
    expect(line).toHaveTextContent("Apply the changes to use a4share.");
    const row = await rowOf("a4share");
    expect(within(row).getByText("Not applied")).toBeInTheDocument();
  });

  it("offers to share a folder whose flow chose SMB and that has no share", async () => {
    made(true);
    await sharedFolders({ answers: { smbGetShareList: "none" } });
    await screen.findByText(/is not shared over SMB\.$/);
    expect(screen.getByRole("link", { name: "Share it" })).toHaveAttribute(
      "href",
      `/ui/storage/shared-folders/${FOLDER.uuid}#sharing`,
    );
  });

  it("marks a folder whose saved section is not applied, and nothing for folders not touched", async () => {
    recordSaved(FOLDER.uuid, "access");
    await sharedFolders({
      answers: { systemGetInformation: pendingInfo(["sharedfolders"]) },
    });
    const row = await rowOf("a4share");
    expect(await within(row).findByText("Not applied")).toBeInTheDocument();
  });

  it("shows no line and no mark for folders this session did not touch", async () => {
    await sharedFolders({
      answers: { systemGetInformation: pendingInfo(["sharedfolders"]) },
    });
    const row = await rowOf("a4share");
    expect(within(row).queryByText("Not applied")).toBeNull();
    expect(
      screen.queryByText(/^Apply the changes to use/),
    ).not.toBeInTheDocument();
  });
});
