// SPDX-License-Identifier: GPL-3.0-or-later
// Services > SMB through the whole app on the remembering shares mock (redesign-services 2 and 3): the
// answer in each state, the switch counted by the save bar (turning off names what it cuts, turning on
// keeps the 15-character name rule), the one read-change-write save with every other setting kept, a
// failed save with Try again, the shared folders table and its failure with the switch kept, "Share a
// folder…" handing a folder to its page, loading, a settings read that fails, and a normal user.
import { screen, waitFor, within } from "@testing-library/react";
import { delay, http } from "msw";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls, server } from "../../test/server.ts";

const LONG = { timeout: 15_000 };
/** The isolates round each name in a sentence. */
const FSI_PDI = new RegExp("[\\u2068\\u2069]", "gu");
/** A shared folder's page, by its UUID. */
const FOLDER_PAGE = new RegExp(
  `^${["", "ui", "storage", "shared-folders", "[0-9a-f-]{36}"].join("/")}$`,
  "u",
);

async function page(
  scenario: ScenarioName,
  answers: Parameters<typeof renderApp>[0] extends infer O
    ? O extends { answers?: infer A }
      ? A
      : never
    : never = {},
) {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: "/services/smb",
    answers,
  });
  await screen.findByRole("heading", { level: 1, name: "SMB" }, LONG);
  return app;
}

const answer = () =>
  screen
    .getAllByRole("status")
    .find((s) => s.querySelector("[data-slot=status-pill]") !== null);
const answerSays = async (text: string) =>
  waitFor(
    () => expect(answer()?.textContent?.replace(FSI_PDI, "")).toContain(text),
    LONG,
  );
const sharing = () => screen.getByRole("switch", { name: "Sharing" });
const bar = () => screen.getByRole("region", { name: "Changes not saved" });
const noBar = () =>
  expect(
    screen.queryByRole("region", { name: "Changes not saved" }),
  ).toBeNull();
const settingsSent = () =>
  seenCalls
    .filter((c) => c.call === "SMB.setSettings")
    .map((c) => c.params as Record<string, unknown>);

describe("SMB", () => {
  it("says it is on with the count and a guest warning, and lists the shares with their pages and addresses", async () => {
    await page("sharesSome");
    await answerSays("On2 folders shared");
    expect(answer()?.textContent?.replace(FSI_PDI, "")).toContain(
      "Public opens without a password.",
    );
    expect(sharing()).toBeChecked();
    const table = await screen.findByRole("table", {}, LONG);
    const photos = within(table).getByRole("link", {
      name: "Open shared folder Photos",
    });
    expect(photos.getAttribute("href")).toMatch(FOLDER_PAGE);
    expect(table).toHaveTextContent("\\\\nas\\Photos");
    expect(table).toHaveTextContent("smb://nas/Photos");
    expect(
      within(table).getByRole("button", {
        name: /^Copy the Windows address of .?Photos.?$/u,
      }),
    ).toBeVisible();
    await waitFor(() =>
      expect(table).toHaveTextContent("Anyone on your network"),
    );
    expect(table).not.toHaveTextContent("Technical columns");
    noBar();
  });

  it("turns it off as a change that names what it cuts, and saves the whole settings with only enable changed", async () => {
    const { user } = await page("sharesSome");
    await answerSays("On");
    await user.click(sharing());
    expect(callNames()).not.toContain("SMB.setSettings");
    expect(bar()).toHaveTextContent("1 change not saved");
    expect(bar()).toHaveTextContent("SMB turned off.");
    expect(bar().textContent?.replace(FSI_PDI, "")).toContain(
      "SMB clients cannot open Photos and Public after you apply. The files stay.",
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
    const [sent] = settingsSent();
    expect(sent?.enable).toBe(false);
    expect(sent?.workgroup).toBe("WORKGROUP");
    expect(sent).toHaveProperty("homesenable");
    expect(sent).toHaveProperty("serverstring");
    // Read just before the write (0.11).
    const calls = callNames();
    expect(
      calls.lastIndexOf("SMB.getSettings", calls.indexOf("SMB.setSettings")),
    ).toBeGreaterThan(-1);
    await answerSays("Off");
    noBar();
  }, 30_000);

  it("names at most five folders it cuts, then how many more", async () => {
    const { user } = await page("sharesMany");
    await answerSays("28 folders shared");
    await user.click(sharing());
    expect(bar().textContent?.replace(FSI_PDI, "")).toMatch(
      /cannot open (folder-\d{3}, ){4}folder-\d{3} and 23 more after you apply\. The files stay\./u,
    );
  }, 30_000);

  it("discards a change", async () => {
    const { user } = await page("sharesSome");
    await answerSays("On");
    await user.click(sharing());
    await user.click(within(bar()).getByRole("button", { name: "Discard" }));
    noBar();
    expect(sharing()).toBeChecked();
  });

  it("says it is off and turns it on as a change, saved to the band", async () => {
    const { user } = await page("sharesSmbOff");
    await answerSays("Off2 folders set up");
    expect(sharing()).not.toBeChecked();
    await user.click(sharing());
    expect(bar()).toHaveTextContent("SMB turned on.");
    expect(bar()).not.toHaveTextContent("The files stay");
    await user.click(
      within(bar()).getByRole("button", { name: "Save the change" }),
    );
    await waitFor(() => expect(settingsSent()[0]?.enable).toBe(true), LONG);
    expect(callNames()).toContain("System.getInformation");
    await answerSays("Turned on, not applied yet");
  }, 30_000);

  it("shows a failed save with the server's words, and tries again from there", async () => {
    const { user } = await page("sharesSome", {
      smbSetSettings: { status: 500, message: "Settings not stored." },
    });
    await answerSays("On");
    await user.click(sharing());
    await user.click(
      within(bar()).getByRole("button", { name: "Save the change" }),
    );
    const alert = await within(bar()).findByRole("alert", {}, LONG);
    expect(alert).toHaveTextContent(
      "Saving stopped at “Save the SMB settings”.",
    );
    expect(alert).toHaveTextContent("Settings not stored.");
    await user.click(within(bar()).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(settingsSent()).toHaveLength(2), LONG);
  }, 30_000);

  it("keeps the switch unavailable while the NAS's name is longer than 15 characters", async () => {
    const { user } = await page("sharesLongHost");
    await answerSays("Off");
    const control = sharing();
    expect(control).toHaveAccessibleDescription(
      /^SMB allows a NAS name of at most 15 characters/u,
    );
    expect(
      screen.getByRole("link", {
        name: /^Network settings in the classic interface/u,
      }),
    ).toHaveAttribute("href", "/#/network/general");
    await user.click(control);
    noBar();
    expect(callNames()).not.toContain("SMB.setSettings");
  });

  it("says when it is on but not running, with the service details", async () => {
    await page("sharesSmbDown");
    await answerSays("Not running");
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Find out why SMB stopped",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Open the SMB service details" }),
    ).toHaveAttribute("href", "/ui/diagnostics/services/smb");
  });

  it("says nothing is shared yet, with Share a folder…", async () => {
    await page("sharesNone");
    expect(
      await screen.findByText("No folder shared yet.", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Share a folder…" }),
    ).toBeVisible();
  });

  it("hands a folder to its page with sharing turned on as a change, not in the address", async () => {
    const { user } = await page("sharesSome");
    await answerSays("On");
    await user.click(
      await screen.findByRole("button", { name: "Share a folder…" }, LONG),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Share a folder over SMB",
    });
    expect(
      within(dialog).getByRole("radio", { name: /^Backups/u }),
    ).toBeChecked();
    await user.click(
      within(dialog).getByRole("button", { name: /^Open .?Backups.?$/u }),
    );
    await screen.findByRole("heading", { level: 1, name: "Backups" }, LONG);
    // The address names the folder's page and its section; the hand-over is in memory.
    expect(window.location.pathname).toMatch(FOLDER_PAGE);
    expect(window.location.search).toBe("");
    expect(window.location.hash).toBe("#sf-smb");
    expect(
      screen.getByRole("switch", { name: /^Share over SMB/u }),
    ).toBeChecked();
    const saveBar = await screen.findByRole("region", {
      name: "Changes not saved",
    });
    expect(saveBar).toHaveTextContent("1 change not saved");
    expect(callNames()).not.toContain("SMB.setShare");
  }, 30_000);

  it("links who is connected and the classic settings", async () => {
    await page("sharesSome");
    await answerSays("On");
    expect(
      screen.getByRole("link", {
        name: "See which computers are connected now",
      }),
    ).toHaveAttribute("href", "/ui/diagnostics/services/smb");
    expect(
      screen.getByRole("link", {
        name: /^More settings in the classic interface/u,
      }),
    ).toHaveAttribute("href", "/#/services/smb/settings");
  });

  it("shows no switch and no table when the settings cannot be read", async () => {
    await page("sharesSome", {
      smbGetSettings: { status: 500, message: "Settings unreadable." },
    });
    expect(
      await screen.findByText("Cannot read the SMB settings.", {}, LONG),
    ).toBeVisible();
    expect(screen.getByText("Settings unreadable.")).toBeVisible();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("keeps the switch when only the shares cannot be read", async () => {
    await page("sharesSome", {
      smbGetShareList: { status: 500, message: "Share list unreadable." },
    });
    expect(
      await screen.findByText("Cannot read the SMB shares.", {}, LONG),
    ).toBeVisible();
    expect(screen.getByText("Share list unreadable.")).toBeVisible();
    expect(sharing()).toBeVisible();
  });

  it("shows the title and a busy page while the settings load", async () => {
    server.use(
      http.post("*/rpc.php", async ({ request }) => {
        const body = (await request.clone().json()) as {
          service?: string;
          method?: string;
        };
        if (body.service === "SMB" && body.method === "getSettings") {
          await delay("infinite");
        }
        return undefined;
      }),
    );
    await renderApp({
      signedIn: true,
      scenario: "sharesSome",
      path: "/services/smb",
    });
    expect(
      await screen.findByText("Loading the SMB settings…", {}, LONG),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "SMB" }),
    ).toBeVisible();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("keeps a normal user off the page without a call", async () => {
    await renderApp({
      signedIn: true,
      scenario: "user",
      path: "/services/smb",
    });
    expect(
      await screen.findByText(/only administrators/iu, {}, LONG),
    ).toBeVisible();
    expect(callNames()).not.toContain("SMB.getSettings");
  });
});
