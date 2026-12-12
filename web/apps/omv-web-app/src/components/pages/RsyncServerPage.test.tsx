// SPDX-License-Identifier: GPL-3.0-or-later
// Services > Rsync server through the whole app on the remembering services mock (redesign-services 2
// and 5; phase 5 services design 9, 10; 0.3, 0.4, 0.8, 0.10, 0.11): the answer in each state with the
// port and "Not encrypted", the switch counted by the save bar (turning off names what it cuts), the
// one read-change-write save, a failed save with Try again, the folders offered with their words,
// loading and each failed read, a normal user; offering a folder (its cards and defaults, the name
// rule and uniqueness ignoring case, the sign-in switch and its warning, who may connect, the password
// typed twice), changing one with a sign-in (the password asked again, cleared after the request
// whatever its result), the read-only case for several sign-ins, stopping, and no password in the
// query cache, the mutation cache or the page.
import type { Answers } from "@atrium-ui/react-api-omv/mocks";
import { screen, waitFor, within } from "@testing-library/react";
import { delay, http } from "msw";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { SERVICES_FOLDERS } from "../../mocks/servicesScenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { markupOf } from "../../test/secrets.ts";
import { callNames, seenCalls, server } from "../../test/server.ts";

const LONG = { timeout: 15_000 };
const NEW_OBJECT = "fa4b1c66-ef79-11e5-87a0-0002b3a176b4";
const PASSWORD = "EXAMPLE-PASSWORD";
/** The isolates round each name in a sentence. */
const FSI_PDI = new RegExp("[\\u2068\\u2069]", "gu");

async function page(scenario: ScenarioName, answers: Answers = {}) {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: "/services/rsync/server",
    answers,
  });
  await screen.findByRole("heading", { level: 1, name: "Rsync server" }, LONG);
  return app;
}

type User = Awaited<ReturnType<typeof page>>["user"];

const sent = (call: string) =>
  seenCalls
    .filter((c) => c.call === call)
    .map((c) => c.params as Record<string, unknown>);

const answer = () =>
  screen
    .getAllByRole("status")
    .find((s) => s.querySelector("[data-slot=status-pill]") !== null);
const answerText = () => answer()?.textContent?.replace(FSI_PDI, "") ?? "";
const answerSays = async (text: string) =>
  waitFor(() => expect(answerText()).toContain(text), LONG);
const serverSwitch = () => screen.getByRole("switch", { name: "Server" });
const bar = () => screen.getByRole("region", { name: "Changes not saved" });
const noBar = () =>
  expect(
    screen.queryByRole("region", { name: "Changes not saved" }),
  ).toBeNull();

/** The table of folders offered, once its rows are read (not its skeleton). */
async function table() {
  let found: HTMLElement | undefined;
  await waitFor(() => {
    found = screen
      .getAllByRole("region", { name: "Folders offered" })
      .find(
        (r) =>
          r.querySelector("table") !== null &&
          within(r).queryAllByRole("button", { name: /^Actions for /u })
            .length > 0,
      );
    expect(found).toBeDefined();
  }, LONG);
  return found as HTMLElement;
}

async function openOffer(user: User) {
  await user.click(
    await screen.findByRole("button", { name: "Offer a folder…" }, LONG),
  );
  return screen.findByRole("dialog", { name: "Offer a folder over rsync" });
}

async function rowActions(
  user: User,
  folder: string,
  action: "Change…" | "Stop offering…",
) {
  await user.click(
    await screen.findByRole("button", { name: `Actions for ${folder}` }, LONG),
  );
  await user.click(await screen.findByRole("menuitem", { name: action }));
}

const askSwitch = (dialog: HTMLElement) =>
  within(dialog).getByRole("switch", { name: "Ask for a name and password" });

describe("the Rsync server page (redesign-services 5)", () => {
  it("is its own menu item, and says it is on with the count, the port and Not encrypted", async () => {
    await page("servicesSome");
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(
      within(nav).getByRole("link", { name: "Rsync server" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      within(nav).getByRole("link", { name: "Rsync jobs" }),
    ).not.toHaveAttribute("aria-current");
    await answerSays("On2 folders offered");
    expect(answerText()).toContain("It listens on port 873.");
    expect(answerText()).toContain("Media needs no password.");
    expect(answerText()).toContain(
      "Files and passwords cross the network without encryption. Use it only on a network you trust.",
    );
    expect(serverSwitch()).toBeChecked();
    // What the page is for, and the way to copy encrypted, wait behind the title's (i).
    expect(
      screen.getByRole("button", { name: "About this page" }),
    ).toBeVisible();
    expect(document.body).toHaveTextContent(
      "Copy over SSH instead to encrypt the files and passwords.",
    );
    expect(
      screen.getByRole("link", {
        name: /^Port and other settings in the classic interface/u,
      }),
    ).toHaveAttribute("href", "/#/services/rsync/server/settings");
    noBar();
  });

  it("lists the folders offered, a folder without a password first, with address, access, sign-in and who may connect", async () => {
    await page("servicesSome");
    const region = await table();
    const rows = within(region).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    const [media, photos] = rows as [HTMLElement, HTMLElement];
    expect(media).toHaveTextContent("rsync://nas/media/");
    expect(media).toHaveTextContent("Copy to and from it");
    expect(media).toHaveTextContent(
      "No passwordThe computers that can connect need no password.",
    );
    expect(media).toHaveTextContent("The computer at 192.0.2.10");
    expect(photos).toHaveTextContent("rsync://nas/photos/");
    expect(photos).toHaveTextContent("Copy from it");
    expect(photos).toHaveTextContent("Name and password: copier");
    expect(photos).toHaveTextContent("Any computer with the name and password");
    // The whole row opens the folder's page.
    expect(
      within(media).getByRole("link", { name: "Open shared folder Media" }),
    ).toHaveAttribute(
      "href",
      `/ui/storage/shared-folders/${SERVICES_FOLDERS.media}`,
    );
    expect(
      within(media).getByRole("button", {
        name: "Copy the rsync address of media",
      }),
    ).toBeVisible();
    expect(region).not.toHaveTextContent("Technical columns");
  });

  it("turns it off as a change that names what it cuts, and saves port and options as read with only enable changed", async () => {
    const { user } = await page("servicesSome");
    await answerSays("On");
    await user.click(serverSwitch());
    expect(callNames()).not.toContain("Rsyncd.setSettings");
    expect(bar()).toHaveTextContent("1 change not saved");
    expect(bar()).toHaveTextContent("Rsync server turned off.");
    expect(bar().textContent?.replace(FSI_PDI, "")).toContain(
      "Rsync clients cannot copy to or from Media and Photos after you apply, and jobs that use them fail. The files stay.",
    );
    await user.click(
      within(bar()).getByRole("button", { name: "Save the change" }),
    );
    expect(
      await screen.findByText(
        "Saved. Apply the changes to use them.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(sent("Rsyncd.setSettings")).toEqual([
      { enable: false, port: 873, extraoptions: "" },
    ]);
    // Read just before the write (0.11).
    const calls = callNames();
    expect(
      calls.lastIndexOf(
        "Rsyncd.getSettings",
        calls.indexOf("Rsyncd.setSettings"),
      ),
    ).toBeGreaterThan(-1);
    await answerSays("Off");
    noBar();
  }, 30_000);

  it("discards a change", async () => {
    const { user } = await page("servicesSome");
    await answerSays("On");
    await user.click(serverSwitch());
    await user.click(within(bar()).getByRole("button", { name: "Discard" }));
    noBar();
    expect(serverSwitch()).toBeChecked();
    expect(callNames()).not.toContain("Rsyncd.setSettings");
  });

  it("says it is off with nothing offered, and turns it on as a change, saved to the band", async () => {
    const { user } = await page("servicesNone");
    await answerSays("Off");
    expect(answerText()).not.toContain("port");
    expect(answerText()).not.toContain("encryption");
    expect(
      await screen.findByText("No folder offered yet.", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Offer a folder…" }),
    ).toBeVisible();
    await user.click(serverSwitch());
    expect(bar()).toHaveTextContent("Rsync server turned on.");
    expect(bar()).not.toHaveTextContent("The files stay");
    await user.click(
      within(bar()).getByRole("button", { name: "Save the change" }),
    );
    await waitFor(
      () =>
        expect(sent("Rsyncd.setSettings")).toEqual([
          { enable: true, port: 873, extraoptions: "" },
        ]),
      LONG,
    );
    await answerSays("Turned on, not applied yet");
  }, 30_000);

  it("shows a failed save with the server's words, and tries again from there", async () => {
    const { user } = await page("servicesSome", {
      rsyncdSetSettings: { status: 500, message: "Settings not stored." },
    });
    await answerSays("On");
    await user.click(serverSwitch());
    await user.click(
      within(bar()).getByRole("button", { name: "Save the change" }),
    );
    const alert = await within(bar()).findByRole("alert", {}, LONG);
    expect(alert).toHaveTextContent(
      "Saving stopped at “Save the Rsync server settings”.",
    );
    expect(alert).toHaveTextContent("Settings not stored.");
    await user.click(within(bar()).getByRole("button", { name: "Try again" }));
    await waitFor(
      () => expect(sent("Rsyncd.setSettings")).toHaveLength(2),
      LONG,
    );
  }, 30_000);

  it("says when it is on but not running, with the system logs", async () => {
    await page("servicesDown");
    await answerSays("Not running");
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Find out why it stopped",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Open System logs" }),
    ).toHaveAttribute("href", "/ui/diagnostics/system-logs");
  });

  it("shows the title and a busy page while the settings load", async () => {
    server.use(
      http.post("*/rpc.php", async ({ request }) => {
        const body = (await request.clone().json()) as {
          service?: string;
          method?: string;
        };
        if (body.service === "Rsyncd" && body.method === "getSettings") {
          await delay("infinite");
        }
        return undefined;
      }),
    );
    await renderApp({
      signedIn: true,
      scenario: "servicesNone",
      path: "/services/rsync/server",
    });
    expect(
      await screen.findByText("Loading the Rsync server settings…", {}, LONG),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Rsync server" }),
    ).toBeVisible();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("shows no switch and no table when the settings cannot be read", async () => {
    await page("servicesSome", {
      rsyncdGetSettings: { status: 500, message: "Settings unreadable." },
    });
    expect(
      await screen.findByText(
        "Cannot read the Rsync server settings.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(screen.getByText("Settings unreadable.")).toBeVisible();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("keeps the switch when only the folders cannot be read", async () => {
    await page("servicesSome", {
      rsyncdGetModuleList: { status: 500, message: "Modules unreadable." },
    });
    expect(
      await screen.findByText("Cannot read the folders offered.", {}, LONG),
    ).toBeVisible();
    expect(screen.getByText("Modules unreadable.")).toBeVisible();
    expect(serverSwitch()).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Offer a folder…" }),
    ).toBeNull();
  });

  it("shows markup-looking names and sign-ins as text (UI-2)", async () => {
    await page("servicesHostile");
    const region = await table();
    expect(region).toHaveTextContent("<b>x</b>");
    expect(region).toHaveTextContent("rsync://nas/<script>alert(1)</script>/");
    expect(region.querySelector("script, b, img")).toBeNull();
    expect(document.querySelector("main script")).toBeNull();
  });

  it("keeps a normal user off the page without a call", async () => {
    await renderApp({
      signedIn: true,
      scenario: "user",
      path: "/services/rsync/server",
    });
    expect(
      await screen.findByText(/only administrators/iu, {}, LONG),
    ).toBeVisible();
    expect(callNames()).not.toContain("Rsyncd.getSettings");
  });

  it("never holds a stored password in the query cache or the page", async () => {
    const { app, user } = await page("servicesSome");
    await table();
    await rowActions(user, "Photos", "Change…");
    await screen.findByRole("dialog", {
      name: /^Change how .*Photos.* is offered$/u,
    });
    await screen.findByText("Password: Set", {}, LONG);
    const cache = JSON.stringify(
      app.queryClient
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
    );
    expect(cache).toContain("copier");
    expect(cache).not.toContain(PASSWORD);
    expect(markupOf()).not.toContain(PASSWORD);
  });
});

describe("offering a folder (services 10, recomposed)", () => {
  it("opens on the first folder with read only, a sign-in and any computer with it, and offers under the folder's name", async () => {
    const { app, user } = await page("servicesSome");
    const dialog = await openOffer(user);
    // Offered folders are not offered again.
    expect(within(dialog).queryByRole("radio", { name: "Media" })).toBeNull();
    expect(within(dialog).getByRole("radio", { name: "Backup" })).toBeChecked();
    expect(
      within(dialog).getByRole("radio", { name: "Copy from it" }),
    ).toBeChecked();
    expect(askSwitch(dialog)).toBeChecked();
    expect(
      within(dialog).getByRole("radio", {
        name: "Any computer with the name and password",
      }),
    ).toBeChecked();
    expect(
      within(dialog).queryByRole("radio", { name: /^Any computer$/u }),
    ).toBeNull();
    // Why the folder's access settings do not apply waits behind the (i).
    expect(
      within(dialog).getByRole("button", {
        name: "More about Who can connect",
      }),
    ).toBeVisible();
    const name = within(dialog).getByRole("textbox", { name: "Offered as" });
    expect(name).toHaveValue("Backup");
    expect(dialog).toHaveTextContent(
      "Other computers use this name: rsync://nas/Backup/.",
    );
    await user.type(
      within(dialog).getByRole("textbox", { name: "Name" }),
      "copier2",
    );
    await user.type(
      within(dialog).getByLabelText("Password", { selector: "input" }),
      "pw-Q7xz",
    );
    await user.type(
      within(dialog).getByLabelText("Type it again", { selector: "input" }),
      "other",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Offer folder" }),
    );
    expect(
      await within(dialog).findByText("The two passwords are not the same."),
    ).toBeVisible();
    expect(callNames()).not.toContain("Rsyncd.setModule");
    const again = within(dialog).getByLabelText("Type it again", {
      selector: "input",
    });
    await user.clear(again);
    await user.type(again, "pw-Q7xz");
    await user.click(
      within(dialog).getByRole("button", { name: "Offer folder" }),
    );
    expect(
      await screen.findByText(
        /^Saved\. Apply the changes to offer .?Backup.? as .?Backup.?\.$/u,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(sent("Rsyncd.setModule")).toEqual([
      {
        uuid: NEW_OBJECT,
        enable: true,
        sharedfolderref: SERVICES_FOLDERS.backup,
        name: "Backup",
        comment: "",
        uid: "nobody",
        gid: "users",
        readonly: true,
        writeonly: false,
        maxconnections: 0,
        list: true,
        hostsallow: "",
        hostsdeny: "",
        authusers: true,
        usechroot: true,
        users: [{ name: "copier2", password: "pw-Q7xz" }],
        extraoptions: "",
      },
    ]);
    // The save bar counts the switch only: offering wrote at once, to the band.
    noBar();
    const region = await table();
    await waitFor(() =>
      expect(region).toHaveTextContent("rsync://nas/Backup/"),
    );
    expect(
      within(region)
        .getAllByRole("row")
        .find((r) => r.textContent?.includes("rsync://nas/Backup/")),
    ).toHaveTextContent("Not applied");
    // The typed password is nowhere once the request is over.
    expect(markupOf()).not.toContain("pw-Q7xz");
    expect(
      JSON.stringify(
        app.queryClient
          .getMutationCache()
          .getAll()
          .map((m) => m.state.variables),
      ),
    ).not.toContain("pw-Q7xz");
  }, 40_000);

  it("refuses a name outside the rule and one taken, ignoring case", async () => {
    const { user } = await page("servicesSome");
    const dialog = await openOffer(user);
    await user.click(
      within(dialog).getByRole("radio", { name: "Holiday Photos" }),
    );
    const name = within(dialog).getByRole("textbox", { name: "Offered as" });
    // "Holiday Photos" has a space: no name is proposed (D8).
    expect(name).toHaveValue("");
    await user.type(name, "My Photos");
    await user.tab();
    expect(
      within(dialog).getByText(
        'Use 1 to 64 letters, digits, ".", "_" or "-". Start with a letter or digit.',
      ),
    ).toBeVisible();
    await user.clear(name);
    await user.type(name, "MEDIA");
    await user.tab();
    expect(
      within(dialog).getByText(
        "Another folder is offered as MEDIA. Choose another name.",
      ),
    ).toBeVisible();
    await user.click(
      within(dialog).getByRole("button", { name: "Offer folder" }),
    );
    expect(callNames()).not.toContain("Rsyncd.setModule");
  });

  it("without a sign-in warns in view, offers no 'any computer', and needs one computer or network", async () => {
    const { user } = await page("servicesSome");
    const dialog = await openOffer(user);
    await user.click(askSwitch(dialog));
    expect(askSwitch(dialog)).not.toBeChecked();
    const warning = await within(dialog).findByText(
      /^Every computer allowed below can/u,
    );
    // One sentence: the folder's name sits inside it, not on a line of its own.
    expect(warning.closest("p")?.textContent?.replace(FSI_PDI, "")).toBe(
      "Every computer allowed below can copy from Backup over rsync without a name and password.",
    );
    expect(within(warning).getByText("Backup").tagName).toBe("BDI");
    expect(
      within(dialog).queryByRole("radio", {
        name: "Any computer with the name and password",
      }),
    ).toBeNull();
    expect(
      within(dialog).getByRole("radio", { name: "One computer" }),
    ).toBeChecked();
    expect(within(dialog).queryByLabelText("Type it again")).toBeNull();
    await user.click(
      within(dialog).getByRole("button", { name: "Offer folder" }),
    );
    expect(
      await within(dialog).findByText(
        "Write one address such as 192.0.2.10 or one computer name.",
      ),
    ).toBeVisible();
    await user.click(
      within(dialog).getByRole("radio", { name: "Computers on one network" }),
    );
    await user.type(
      within(dialog).getByRole("textbox", { name: "Network" }),
      "192.0.2.5/24",
    );
    await user.tab();
    expect(
      await within(dialog).findByText(
        "192.0.2.5/24 is not the start of a network. Did you mean 192.0.2.0/24?",
      ),
    ).toBeVisible();
    const network = within(dialog).getByRole("textbox", { name: "Network" });
    await user.clear(network);
    await user.type(network, "192.0.2.0/24");
    await user.click(
      within(dialog).getByRole("button", { name: "Offer folder" }),
    );
    await waitFor(() => expect(sent("Rsyncd.setModule")).toHaveLength(1));
    expect(sent("Rsyncd.setModule")[0]).toMatchObject({
      authusers: false,
      users: [],
      hostsallow: "192.0.2.0/24",
      readonly: true,
    });
  }, 30_000);

  it("says the Rsync server is off and offering does not turn it on", async () => {
    const { user } = await page("servicesNone");
    const dialog = await openOffer(user);
    expect(dialog).toHaveTextContent(
      "The Rsync server is off. Offering a folder does not turn it on.",
    );
  });

  it("shows OMV's refusal of a name taken elsewhere, and clears the password", async () => {
    const { user } = await page("servicesSome", {
      rsyncdSetModule: "nameTaken",
    });
    const dialog = await openOffer(user);
    await user.type(within(dialog).getByRole("textbox", { name: "Name" }), "a");
    await user.type(
      within(dialog).getByLabelText("Password", { selector: "input" }),
      "pw",
    );
    await user.type(
      within(dialog).getByLabelText("Type it again", { selector: "input" }),
      "pw",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Offer folder" }),
    );
    expect(
      await within(dialog).findByText("The folder was not offered.", {}, LONG),
    ).toBeVisible();
    expect(dialog).toHaveTextContent("is not unique");
    // Cleared after the request, whatever its result.
    expect(
      within(dialog).getByLabelText("Password", { selector: "input" }),
    ).toHaveValue("");
    expect(
      within(dialog).getByLabelText("Type it again", { selector: "input" }),
    ).toHaveValue("");
  }, 30_000);
});

describe("changing and stopping (services 10.2, 10.4)", () => {
  it("asks for the password again, and clears it after a failed request", async () => {
    const { user } = await page("servicesSome", {
      rsyncdSetModule: { status: 500, message: "Saving refused." },
    });
    await table();
    await rowActions(user, "Photos", "Change…");
    const dialog = await screen.findByRole("dialog", {
      name: /^Change how .*Photos.* is offered$/u,
    });
    expect(
      await within(dialog).findByText("Password: Set", {}, LONG),
    ).toBeVisible();
    expect(
      within(dialog).getByRole("textbox", { name: "Offered as" }),
    ).toHaveAttribute("readonly");
    expect(within(dialog).getByRole("textbox", { name: "Name" })).toHaveValue(
      "copier",
    );
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(
      await within(dialog).findByText("Enter the password."),
    ).toBeVisible();
    expect(callNames()).not.toContain("Rsyncd.setModule");
    const field = within(dialog).getByLabelText("Password", {
      selector: "input",
    });
    expect(field).toHaveValue("");
    await user.type(field, "retyped");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(
      await within(dialog).findByText("The changes were not saved.", {}, LONG),
    ).toBeVisible();
    expect(within(dialog).getByText("Saving refused.")).toBeVisible();
    expect(sent("Rsyncd.setModule")[0]).toMatchObject({
      name: "photos",
      users: [{ name: "copier", password: "retyped" }],
    });
    expect(
      within(dialog).getByLabelText("Password", { selector: "input" }),
    ).toHaveValue("");
    expect(markupOf()).not.toContain("retyped");
  }, 30_000);

  it("saves a change with a new password typed twice, read and changed just before the write", async () => {
    const { user } = await page("servicesSome");
    await table();
    await rowActions(user, "Photos", "Change…");
    const dialog = await screen.findByRole("dialog", {
      name: /^Change how .*Photos.* is offered$/u,
    });
    await within(dialog).findByText("Password: Set", {}, LONG);
    await user.click(within(dialog).getByRole("button", { name: "Change" }));
    await user.type(
      within(dialog).getByLabelText("New password", { selector: "input" }),
      "newer",
    );
    await user.type(
      within(dialog).getByLabelText("Type it again", { selector: "input" }),
      "newer",
    );
    await user.click(
      within(dialog).getByRole("radio", { name: "Copy to and from it" }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText(
        /^Saved\. Apply the changes to use them\.$/u,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(sent("Rsyncd.setModule")[0]).toMatchObject({
      uuid: expect.not.stringMatching(NEW_OBJECT) as unknown,
      name: "photos",
      readonly: false,
      writeonly: false,
      authusers: true,
      users: [{ name: "copier", password: "newer" }],
    });
    // The module was read again just before the write (0.11).
    const calls = callNames();
    expect(
      calls.lastIndexOf("Rsyncd.getModule", calls.indexOf("Rsyncd.setModule")),
    ).toBeGreaterThan(-1);
  }, 30_000);

  it("opens a folder with several sign-ins read-only, with the classic link", async () => {
    const { user } = await page("modulesMany");
    expect(await table()).toHaveTextContent(
      "3 sign-ins (set in the classic interface)",
    );
    await rowActions(user, "Backup", "Change…");
    const dialog = await screen.findByRole("dialog", {
      name: /^Change how .*Backup.* is offered$/u,
    });
    expect(
      await within(dialog).findByText(
        "This folder has 3 sign-ins set in the classic interface. Change it there.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(
      within(dialog).getByRole("link", {
        name: /^Rsync server folders in the classic interface/u,
      }),
    ).toHaveAttribute("href", "/#/services/rsync/server/modules");
    expect(within(dialog).queryByRole("button", { name: "Save" })).toBeNull();
    expect(within(dialog).queryByLabelText("Password")).toBeNull();
  });

  it("stops offering after a plain confirmation that names the address and the sign-in", async () => {
    const { user } = await page("servicesSome");
    await table();
    await rowActions(user, "Photos", "Stop offering…");
    const dialog = await screen.findByRole("alertdialog", {
      name: /^Stop offering .*Photos.* over rsync\?$/u,
    });
    expect(dialog).toHaveTextContent(
      "Rsync clients cannot open rsync://nas/photos/ after you apply, and jobs that use it fail. The files stay.",
    );
    expect(dialog).toHaveTextContent("Its name and password are removed.");
    expect(
      within(dialog).getByRole("button", { name: "Cancel" }),
    ).toHaveFocus();
    await user.click(
      within(dialog).getByRole("button", { name: "Stop offering" }),
    );
    expect(
      await screen.findByText(
        /^Saved\. Apply the changes to stop offering .?Photos.?\.$/u,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(sent("Rsyncd.deleteModule")).toHaveLength(1);
    noBar();
    const region = await table();
    await waitFor(() =>
      expect(region).not.toHaveTextContent("rsync://nas/photos/"),
    );
  }, 30_000);
});
