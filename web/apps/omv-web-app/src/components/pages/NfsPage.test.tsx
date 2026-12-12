// SPDX-License-Identifier: GPL-3.0-or-later
// Services > NFS through the whole app on MSW (redesign-services 2 and 4; services design 0.10, 0.11):
// the answer in each state with its count and the any-computer warning, the switch counted by the save
// bar (turning off names what it cuts; unavailable with no NFS version), the entries grouped by folder
// with their addresses, access changes and removals as changes saved in a fixed order, each
// read-change-write, "Share a folder…" adding a row that the save writes (turning NFS on last when it
// is off), the checks before any write, each failed read, backend text as text, and a normal user
// kept off the page without a call. The NFS answers remember (test/nfsAnswers.ts).
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type { SharedFolder } from "@atrium-ui/react-api-omv/generated";
import type { Answers } from "@atrium-ui/react-api-omv/mocks";
import { screen, waitFor, within } from "@testing-library/react";
import { delay, http } from "msw";
import { describe, expect, it } from "vitest";
import { nfsEntry, nfsMock, type NfsMockState } from "../../test/nfsAnswers.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls, server } from "../../test/server.ts";

const LONG = { timeout: 15_000 };
const NEW_OBJECT = "fa4b1c66-ef79-11e5-87a0-0002b3a176b4";
/** The isolates round each name in a sentence. */
const FSI_PDI = new RegExp("[\\u2068\\u2069]", "gu");
const BASE = CONTRACT_EXAMPLES.shareMgmtGetList.populated.value
  .data[0] as SharedFolder;
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${(0x200 + n).toString(16).padStart(12, "0")}`;
const sharedFolder = (
  n: number,
  name: string,
  over: Partial<SharedFolder> = {},
): SharedFolder => ({
  ...BASE,
  uuid: uuid(n),
  name,
  comment: "",
  reldirpath: `${name}/`,
  description: `${name} [on /dev/sdb1, ${name}/]`,
  status: "OK",
  ...over,
});
const PHOTOS = sharedFolder(1, "Photos");
const MEDIA = sharedFolder(2, "Media");
const HOLIDAY = sharedFolder(3, "Holiday", { reldirpath: "Holiday Photos/" });
const MISSING = sharedFolder(4, "Gone", { status: "Missing" });
const FOLDERS = [PHOTOS, MEDIA, HOLIDAY, MISSING];
const NAMES = Object.fromEntries(FOLDERS.map((f) => [f.uuid, f.name]));

const folderList = (folders: SharedFolder[]) => ({
  status: 200,
  value: { total: folders.length, data: folders },
});

async function page(
  start: Partial<NfsMockState> = {},
  answers: Answers = {},
  scenario: "admin" | "user" = "admin",
) {
  const nfs = nfsMock({ names: NAMES, ...start });
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: "/services/nfs",
    answers: {
      ...nfs.answers,
      servicesGetStatus: nfs.servicesGetStatus,
      shareMgmtGetList: folderList(FOLDERS),
      ...answers,
    },
  });
  nfs.attach(app.mock);
  if (scenario === "admin") {
    await screen.findByRole("heading", { level: 1, name: "NFS" }, LONG);
  }
  return { ...app, nfs };
}

const paramsOf = (call: string) =>
  seenCalls
    .filter((c) => c.call === call)
    .map((c) => c.params as Record<string, unknown>);
const text = (el: Element | null | undefined) =>
  el?.textContent?.replace(FSI_PDI, "") ?? "";
const answer = () =>
  screen
    .getAllByRole("status")
    .find((s) => s.querySelector("[data-slot=status-pill]") !== null);
const answerSays = async (words: string) =>
  waitFor(() => expect(text(answer())).toContain(words), LONG);
const sharing = () => screen.getByRole("switch", { name: "Sharing" });
const bar = () => screen.getByRole("region", { name: "Changes not saved" });
const noBar = () =>
  expect(
    screen.queryByRole("region", { name: "Changes not saved" }),
  ).toBeNull();
const list = () => screen.getByRole("list", { name: "Shared folders" });
/** An entry's row in the list, by the words that start it. */
const entry = (words: string) => {
  const row = within(list())
    .getAllByRole("listitem")
    .find(
      (li) =>
        text(li).includes(words) &&
        li.querySelector("[role=radiogroup]") !== null,
    );
  expect(row).toBeDefined();
  return row as HTMLElement;
};

/** Two entries for Media, one for Photos with options set in the classic interface. */
const SOME = () => [
  nfsEntry(1, MEDIA.uuid, "Media", { client: "192.0.2.10", options: "rw" }),
  nfsEntry(2, MEDIA.uuid, "Media", { client: "192.0.2.0/24", options: "ro" }),
  nfsEntry(3, PHOTOS.uuid, "Photos", {
    client: "*",
    options: "ro",
    extraoptions: "subtree_check,insecure,no_root_squash",
  }),
];

describe("NFS", () => {
  it("says it is on with the count and the any-computer warning, and lists the entries by folder", async () => {
    await page({ shares: SOME() });
    await answerSays("On2 folders shared");
    expect(text(answer())).toContain(
      "Any computer that can reach the NAS can open Photos.",
    );
    expect(sharing()).toBeChecked();
    const shared = await screen.findByRole(
      "list",
      { name: "Shared folders" },
      LONG,
    );
    const media = within(shared).getByRole("link", {
      name: "Open shared folder Media",
    });
    expect(media).toHaveAttribute(
      "href",
      `/ui/storage/shared-folders/${MEDIA.uuid}`,
    );
    expect(shared).toHaveTextContent("nas:/export/Media");
    expect(shared).toHaveTextContent("nas:/Media");
    expect(
      within(shared).getByRole("button", {
        name: "Copy the NFS address of Media",
      }),
    ).toBeVisible();
    expect(entry("The computer at 192.0.2.10")).toBeDefined();
    expect(entry("Computers on 192.0.2.0/24")).toBeDefined();
    const any = entry("Any computer");
    expect(text(any)).toContain(
      "Administrators of these computers can read, change and delete every file in Photos",
    );
    expect(within(any).getByRole("radio", { name: "Read-only" })).toBeChecked();
    noBar();
  });

  it("shows only the export address when no NFSv4 version is offered", async () => {
    await page({ shares: SOME().slice(0, 1), versions: ["3"] });
    await answerSays("On");
    const shared = await screen.findByRole(
      "list",
      { name: "Shared folders" },
      LONG,
    );
    expect(shared).toHaveTextContent("nas:/export/Media");
    expect(shared).not.toHaveTextContent("NFSv4");
    expect(screen.getByText("NFS versions offered: NFSv3.")).toBeVisible();
  });

  it("shows values set in the classic interface, and markup, as text", async () => {
    await page({
      shares: [
        nfsEntry(1, MEDIA.uuid, "Media", {
          client: '<img src=x onerror="alert(1)">',
          options: "rw,sync",
        }),
      ],
    });
    const shared = await screen.findByRole(
      "list",
      { name: "Shared folders" },
      LONG,
    );
    expect(shared).toHaveTextContent(
      '<img src=x onerror="alert(1)"> (set in the classic interface)',
    );
    expect(shared).toHaveTextContent(
      "Its access was set in the classic interface. Choose an option here to replace it.",
    );
    expect(shared.querySelector("img")).toBeNull();
  });

  it("turns it off as a change that names what it cuts, and saves the versions as read", async () => {
    const { user } = await page({ shares: SOME() });
    await answerSays("On");
    await user.click(sharing());
    expect(callNames()).not.toContain("NFS.setSettings");
    expect(bar()).toHaveTextContent("1 change not saved");
    expect(bar()).toHaveTextContent("NFS turned off.");
    expect(text(bar())).toContain(
      "NFS clients cannot open Media and Photos after you apply. The files stay.",
    );
    expect(bar()).toHaveTextContent(
      "Computers that use these folders can stop responding.",
    );
    await user.click(
      within(bar()).getByRole("button", { name: "Save the change" }),
    );
    await waitFor(
      () =>
        expect(paramsOf("NFS.setSettings")).toEqual([
          { enable: false, versions: ["3", "4", "4.1", "4.2"] },
        ]),
      LONG,
    );
    // Read just before the write (0.11).
    const calls = callNames();
    expect(
      calls.lastIndexOf("NFS.getSettings", calls.indexOf("NFS.setSettings")),
    ).toBeGreaterThan(-1);
    await answerSays("Off");
    noBar();
  }, 30_000);

  it("discards a change", async () => {
    const { user } = await page({ shares: SOME() });
    await answerSays("On");
    await user.click(sharing());
    await user.click(within(bar()).getByRole("button", { name: "Discard" }));
    noBar();
    expect(sharing()).toBeChecked();
  });

  it("says it is off with the folders set up, and keeps the switch unavailable with no NFS version", async () => {
    const { user } = await page({
      enable: false,
      running: false,
      versions: [],
      shares: SOME(),
    });
    await answerSays("Off2 folders set up");
    const control = sharing();
    expect(control).toHaveAccessibleDescription(
      /^Choose an NFS version in the classic interface to turn it on\./u,
    );
    await user.click(control);
    noBar();
    expect(callNames()).not.toContain("NFS.setSettings");
    expect(screen.getByText("No NFS version is chosen.")).toBeVisible();
  });

  it("says when it is on but not running, with the service details", async () => {
    await page({ running: false });
    await answerSays("Not running");
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Find out why NFS stopped",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Open the NFS service details" }),
    ).toHaveAttribute("href", "/ui/diagnostics/services/nfs");
  });

  it("changes an entry's access and removes another as changes, saved in order and read-change-write", async () => {
    const shares = SOME();
    const { user } = await page({ shares });
    await answerSays("On");
    await user.click(
      within(entry("The computer at 192.0.2.10")).getByRole("radio", {
        name: "Read-only",
      }),
    );
    await user.click(
      within(entry("Any computer")).getByRole("button", { name: "Remove" }),
    );
    expect(bar()).toHaveTextContent("2 changes not saved");
    expect(bar()).toHaveTextContent("2 shares changed.");
    const said = text(bar());
    expect(said).toContain("Lets the computer at 192.0.2.10 only read Media.");
    expect(said).toContain(
      "Stops letting any computer open Photos. Photos is then not shared over NFS.",
    );
    expect(callNames()).not.toContain("NFS.setShare");
    await user.click(
      within(bar()).getByRole("button", { name: "Save 2 changes" }),
    );
    await waitFor(() => expect(paramsOf("NFS.setShare")).toHaveLength(1), LONG);
    expect(paramsOf("NFS.deleteShare")).toEqual([{ uuid: shares[2]!.uuid }]);
    // Only the access changed: everything else as read just before.
    expect(paramsOf("NFS.setShare")[0]).toEqual({
      uuid: shares[0]!.uuid,
      sharedfolderref: MEDIA.uuid,
      mntentref: shares[0]!.mntentref,
      client: "192.0.2.10",
      options: "ro",
      extraoptions: shares[0]!.extraoptions,
      comment: shares[0]!.comment,
    });
    const writes = callNames().filter((c) =>
      ["NFS.deleteShare", "NFS.getShare", "NFS.setShare"].includes(c),
    );
    expect(writes).toEqual(["NFS.deleteShare", "NFS.getShare", "NFS.setShare"]);
    await waitFor(noBar, LONG);
  }, 30_000);

  it("stops the save when an entry changed in another place, before any write", async () => {
    const shares = SOME();
    const { user, nfs } = await page({ shares });
    await answerSays("On");
    await user.click(
      within(entry("Any computer")).getByRole("button", { name: "Remove" }),
    );
    // Let in a different computer in another place since the page read the list.
    nfs.state.shares = [
      ...shares.slice(0, 2),
      { ...shares[2]!, client: "192.0.2.99" },
    ];
    await user.click(
      within(bar()).getByRole("button", { name: "Save the change" }),
    );
    expect(
      await within(bar()).findByText(
        "The NFS shares changed in another place. Check them and save again.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(callNames()).not.toContain("NFS.deleteShare");
  }, 30_000);

  it("shows no switch and no list when the settings cannot be read", async () => {
    await page(
      {},
      { nfsGetSettings: { status: 500, message: "Settings unreadable." } },
    );
    expect(
      await screen.findByText("Cannot read the NFS settings.", {}, LONG),
    ).toBeVisible();
    expect(screen.getByText("Settings unreadable.")).toBeVisible();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("list", { name: "Shared folders" })).toBeNull();
  });

  it("keeps the switch when only the entries cannot be read", async () => {
    await page({}, { nfsGetShareList: "folderGone" });
    expect(
      await screen.findByText("Cannot read the NFS shares.", {}, LONG),
    ).toBeVisible();
    expect(screen.getByText(/Failed to execute XPath query/u)).toBeVisible();
    expect(sharing()).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Share a folder…" }),
    ).toBeNull();
  });

  it("names no folder it could not read, and offers no sharing without the folders", async () => {
    const { user } = await page(
      { shares: SOME() },
      { shareMgmtGetList: { status: 500, message: "Folders unreadable." } },
    );
    const shared = await screen.findByRole(
      "list",
      { name: "Shared folders" },
      LONG,
    );
    expect(
      await within(shared).findAllByText(
        "Cannot read this shared folder",
        {},
        LONG,
      ),
    ).toHaveLength(2);
    expect(within(shared).queryByRole("link")).toBeNull();
    const add = screen.getByRole("button", { name: "Share a folder…" });
    expect(add).toHaveAttribute("aria-disabled", "true");
    expect(add).toHaveAccessibleDescription("Cannot read the shared folders.");
    await user.click(add);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says when no folder is shared, and links what is shared now and the classic settings", async () => {
    await page();
    await answerSays("No folder shared yet");
    expect(screen.getByText("No folder shared yet.")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "See what is shared now" }),
    ).toHaveAttribute("href", "/ui/diagnostics/services/nfs");
    expect(
      screen.getByRole("link", {
        name: /^More settings in the classic interface/u,
      }),
    ).toHaveAttribute("href", "/#/services/nfs/settings");
  });

  it("says it is loading while the settings are on their way", async () => {
    server.use(
      http.post("*/rpc.php", async ({ request }) => {
        const body = (await request.clone().json()) as {
          service?: string;
          method?: string;
        };
        if (body.service === "NFS" && body.method === "getSettings") {
          await delay("infinite");
        }
        return undefined;
      }),
    );
    await renderApp({
      signedIn: true,
      path: "/services/nfs",
      answers: nfsMock().answers,
    });
    expect(
      await screen.findByText("Loading the NFS settings…", {}, LONG),
    ).toBeInTheDocument();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("keeps a normal user off the page without a call", async () => {
    await page({}, {}, "user");
    expect(
      await screen.findByText(/only administrators/iu, {}, LONG),
    ).toBeVisible();
    expect(callNames()).not.toContain("NFS.getSettings");
    expect(callNames()).not.toContain("NFS.getShareList");
  });
});

describe("Share a folder… (4)", () => {
  it("offers the folders with the refused ones unavailable, and adds a row the save writes", async () => {
    const { user } = await page({ shares: SOME() });
    await answerSays("On");
    await user.click(screen.getByRole("button", { name: "Share a folder…" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Share a folder over NFS",
    });
    const folders = within(dialog).getByRole("radiogroup", {
      name: "Shared folder",
    });
    const holiday = within(folders).getByRole("radio", { name: /^Holiday/u });
    expect(holiday).toHaveAttribute("aria-disabled", "true");
    expect(folders).toHaveTextContent(
      "Its folder name on the disk has a space.",
    );
    expect(folders).toHaveTextContent("It cannot be opened.");
    await user.click(within(folders).getByRole("radio", { name: /^Media/u }));
    expect(
      within(dialog).getByRole("radio", {
        name: /^My home network \(192\.0\.2\.0\/24\)/u,
      }),
    ).toBeChecked();
    await user.click(
      within(dialog).getByRole("radio", { name: /^One computer/u }),
    );
    await user.type(
      within(dialog).getByRole("textbox", { name: /address or name/iu }),
      "192.0.2.20",
    );
    await user.click(within(dialog).getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const row = entry("The computer at 192.0.2.20");
    expect(row).toHaveTextContent("New. Not saved yet.");
    expect(bar()).toHaveTextContent("1 change not saved");
    expect(text(bar())).toContain(
      "Lets the computer at 192.0.2.20 open Media.",
    );
    expect(callNames()).not.toContain("NFS.setShare");
    await user.click(
      within(bar()).getByRole("button", { name: "Save the change" }),
    );
    await waitFor(
      () =>
        expect(paramsOf("NFS.setShare")).toEqual([
          {
            uuid: NEW_OBJECT,
            sharedfolderref: MEDIA.uuid,
            mntentref: NEW_OBJECT,
            client: "192.0.2.20",
            options: "ro",
            extraoptions: "subtree_check,insecure",
            comment: "",
          },
        ]),
      LONG,
    );
    expect(callNames()).not.toContain("NFS.setSettings");
    await waitFor(noBar, LONG);
  }, 30_000);

  it("refuses a computer already let in to that folder, before any write", async () => {
    const { user } = await page({ shares: SOME() });
    await answerSays("On");
    await user.click(screen.getByRole("button", { name: "Share a folder…" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("radio", { name: /^Media/u }));
    // The home network, 192.0.2.0/24, already opens Media.
    await user.click(within(dialog).getByRole("button", { name: "Add" }));
    await waitFor(
      () =>
        expect(text(dialog)).toContain(
          "192.0.2.0/24 can already open Media. Change that entry instead.",
        ),
      LONG,
    );
    expect(screen.getByRole("dialog")).toBeVisible();
    noBar();
    expect(callNames()).not.toContain("NFS.setShare");
  }, 30_000);

  it("turns NFS on in the same save when it is off, after the new entry", async () => {
    const { user } = await page({ enable: false, running: false });
    await answerSays("Off");
    await user.click(
      await screen.findByRole("button", { name: "Share a folder…" }, LONG),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sharing()).toBeChecked();
    expect(bar()).toHaveTextContent("2 changes not saved");
    expect(bar()).toHaveTextContent("NFS turned on and 1 share changed.");
    await user.click(
      within(bar()).getByRole("button", { name: "Save 2 changes" }),
    );
    await waitFor(
      () => expect(paramsOf("NFS.setSettings")).toHaveLength(1),
      LONG,
    );
    expect(paramsOf("NFS.setSettings")[0]).toEqual({
      enable: true,
      versions: ["3", "4", "4.1", "4.2"],
    });
    expect(paramsOf("NFS.setShare")[0]).toMatchObject({
      sharedfolderref: MEDIA.uuid,
      client: "192.0.2.0/24",
    });
    const order = callNames().filter((c) => c.startsWith("NFS.set"));
    expect(order).toEqual(["NFS.setShare", "NFS.setSettings"]);
  }, 30_000);
});
