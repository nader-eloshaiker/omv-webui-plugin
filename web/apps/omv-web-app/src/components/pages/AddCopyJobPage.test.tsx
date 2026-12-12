// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a job", through the whole app on the remembering services mock (redesign-services 9; phase 5
// services design 5): the pre-flight while changes are pending (R1, 5.1), the form's refusals in the
// error summary, the live summary in the rail, only "Save and try it" for a job that deletes, the
// steps, the trial's result read from its output, turning the job on with the destination's name
// typed (UI-8), "Save and turn on" for a job that does not delete, a failed save, and a shared
// folder's page handing its folder over in memory (12.1).
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { SERVICES_FOLDERS } from "../../mocks/servicesScenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

/** A name as the interface puts it in a sentence: isolated (format/isolate.ts). */
const iso = (name: string) => `⁨${name}⁩`;
const LONG = { timeout: 20_000 };

async function addPage(scenario: ScenarioName) {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: "/services/rsync/jobs/add",
  });
  await screen.findByRole("heading", { level: 1, name: "Add a job" }, LONG);
  return app;
}
const params = (call: string) =>
  seenCalls
    .filter((c) => c.call === call)
    .map((c) => c.params as Record<string, unknown>);

type User = Awaited<ReturnType<typeof addPage>>["user"];

const GROUP = {
  from: "Shared folder to copy from",
  to: "Shared folder to copy into",
} as const;

async function folderCard(which: "from" | "to", name: string) {
  const group = await screen.findByRole(
    "radiogroup",
    { name: GROUP[which] },
    LONG,
  );
  return within(group).getByRole("radio", {
    name: new RegExp(`^${name}`, "u"),
  });
}

async function chooseFolder(user: User, which: "from" | "to", name: string) {
  await user.click(await folderCard(which, name));
}

const saveTry = () => screen.getByRole("button", { name: /^Save and try it/u });

describe("adding a job (redesign-services 9)", () => {
  it("keeps what a job is behind the title's (i), not in view (journal 2026-12-10)", async () => {
    await addPage("jobsTrial");
    expect(
      screen.getByRole("button", { name: "About this page" }),
    ).toBeVisible();
    // Heard in reading order, not shown as a line under the title.
    const line =
      "A job keeps a second copy of a shared folder on another disk of this NAS or on another computer.";
    expect(document.body).toHaveTextContent(line);
    expect(screen.queryByText(line, { selector: "p" })).toBeNull();
  });

  it("refuses a folder on both sides and a missing destination before anything is saved", async () => {
    const { user } = await addPage("jobsTrial");
    await chooseFolder(user, "from", "Photos");
    // The source cannot be the destination: its card says why and cannot be chosen.
    const same = await folderCard("to", "Photos");
    expect(same).toHaveAttribute("aria-disabled", "true");
    expect(document.body).toHaveTextContent("Choose two different folders.");
    await user.click(saveTry());
    expect(
      await screen.findByRole("button", {
        name: "Choose the shared folder the copy goes into.",
      }),
    ).toBeVisible();
    expect(callNames()).not.toContain("Rsync.set");
  }, 30_000);

  it("tries a job that deletes, reads its trial, and turns it on with the destination's name typed", async () => {
    const { user } = await addPage("jobsTrial");
    const summary = screen.getByRole("list", { name: "What the job does" });
    expect(summary).toHaveTextContent(
      "Choose both sides to see what the job does.",
    );
    await chooseFolder(user, "from", "Photos");
    await chooseFolder(user, "to", "Backup");
    expect(
      screen.getByRole("button", { name: /^Save and turn on/u }),
    ).toBeVisible();
    await user.click(
      screen.getByRole("radio", { name: /^Delete them to make Backup/u }),
    );
    expect(
      screen.getByText(
        "So the job is saved for trial runs only. You see what it deletes first.",
      ),
    ).toBeVisible();
    // The rail's summary follows the form: the direction with "from" and "to", and the deletion.
    expect(summary).toHaveTextContent(
      `Copies the files from ${iso("Photos")} to ${iso("Backup")}, both on this NAS.`,
    );
    expect(summary).toHaveTextContent(
      `Each run deletes the files in ${iso("Backup")} that are not in ${iso("Photos")}.`,
    );
    // A job that deletes always starts with a trial (P7).
    expect(
      screen.queryByRole("button", { name: /^Save and turn on/u }),
    ).toBeNull();
    expect(callNames()).not.toContain("Rsync.set");
    await user.click(saveTry());

    expect(
      await screen.findByText(
        "The trial run finished. It changed nothing.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(document.body).toHaveTextContent("The job copies 20 files.");
    expect(document.body).toHaveTextContent(
      "The job deletes 12 files from Backup.",
    );
    expect(document.body).toHaveTextContent("old-copies/file-12.txt");
    expect(
      screen.getByRole("img", { name: /^Copies .*Photos.* to .*Backup/u }),
    ).toHaveTextContent("Files only there: 12 deleted");
    const saved = params("Rsync.set")[0];
    expect(saved).toMatchObject({
      optiondryrun: true,
      enable: false,
      optiondelete: true,
      srcsharedfolderref: SERVICES_FOLDERS.photos,
      destsharedfolderref: SERVICES_FOLDERS.backup,
    });
    expect(Object.keys(saved ?? {})).toHaveLength(36);
    expect(callNames()).toContain("Config.applyChangesBg");
    expect(callNames()).toContain("Rsync.execute");

    await user.click(screen.getByRole("button", { name: "Turn the job on…" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: `Turn on ${iso("Photos to Backup")} and delete files in ${iso("Backup")}?`,
    });
    expect(dialog).toHaveTextContent("Photos: 12 files now.");
    const confirm = within(dialog).getByRole("button", {
      name: "Turn on and delete",
    });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    await user.type(within(dialog).getByRole("textbox"), "Backup");
    await user.click(confirm);
    expect(
      await screen.findByRole(
        "heading",
        { name: `${iso("Photos to Backup")} is on` },
        LONG,
      ),
    ).toBeVisible();
    expect(params("Rsync.set")[1]).toMatchObject({
      optiondryrun: false,
      enable: true,
    });
    expect(screen.getByRole("button", { name: "Run it now…" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Open the job" })).toBeVisible();
  }, 60_000);

  it("saves and turns on a job that does not delete, without a trial", async () => {
    const { user } = await addPage("jobsTrial");
    await chooseFolder(user, "from", "Photos");
    await chooseFolder(user, "to", "Media");
    await user.click(
      screen.getByRole("button", { name: /^Save and turn on/u }),
    );
    expect(
      await screen.findByRole(
        "heading",
        { name: `${iso("Photos to Media")} is on` },
        LONG,
      ),
    ).toBeVisible();
    expect(params("Rsync.set")[0]).toMatchObject({
      optiondryrun: false,
      enable: true,
    });
    expect(callNames()).not.toContain("Rsync.execute");
  }, 30_000);

  it("says the job was not saved, with the server's message", async () => {
    const { user } = await addPage("jobsAddFailsSave");
    await chooseFolder(user, "from", "Photos");
    await chooseFolder(user, "to", "Backup");
    await user.click(saveTry());
    expect(
      await screen.findByText("The job was not saved.", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Try this step again" }),
    ).toBeVisible();
    expect(document.body.textContent).not.toContain("mock trace");
  }, 30_000);

  it("refuses to start while other changes are pending (R1, 5.1)", async () => {
    const { user } = await addPage("jobsPending");
    expect(
      await screen.findByText(
        "Apply or undo them before you add a job.",
        {},
        LONG,
      ),
    ).toBeVisible();
    await chooseFolder(user, "from", "Photos");
    await chooseFolder(user, "to", "Backup");
    await user.click(saveTry());
    expect(
      await screen.findByRole("button", {
        name: "Apply or undo the pending changes first.",
      }),
    ).toBeVisible();
    expect(callNames()).not.toContain("Rsync.set");
  }, 30_000);
});

describe("from a shared folder's page (12.1)", () => {
  it("opens the add flow with the folder chosen as the source, handed over in memory", async () => {
    const { user } = await renderApp({
      signedIn: true,
      scenario: "servicesSome",
      path: `/storage/shared-folders/${SERVICES_FOLDERS.photos}`,
    });
    const link = await screen.findByRole(
      "link",
      { name: "Keep a copy of this folder…" },
      LONG,
    );
    expect(link.getAttribute("href")).toBe("/ui/services/rsync/jobs/add");
    await user.click(link);
    await screen.findByRole("heading", { level: 1, name: "Add a job" }, LONG);
    await waitFor(
      async () => expect(await folderCard("from", "Photos")).toBeChecked(),
      LONG,
    );
    expect(window.location.search).toBe("");
  }, 30_000);
});
