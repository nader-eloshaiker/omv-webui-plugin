// SPDX-License-Identifier: GPL-3.0-or-later
// An Rsync job's page, through the whole app on the remembering services mock (redesign-services 8;
// phase 5 services design 4, 6, 7, 8): the answer for each direction, how a remote job signs in (the
// password said as Set, never shown), what it copies as questions with one save bar: a change that
// only saves (the whole job written back, 36 fields), one that needs a trial (in the panel over the
// bar), deletion turned off, the password typed again for a job that signs in with one, the pre-flight;
// Run now with its task, output and Stop, deleting, and a deleting trial-only job that cannot be
// turned on without a trial seen here.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { SERVICES_JOBS } from "../../mocks/servicesScenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { markupOf } from "../../test/secrets.ts";
import { callNames, seenCalls } from "../../test/server.ts";

/** A name as the interface puts it in a sentence: isolated (format/isolate.ts). */
const iso = (name: string) => `\u2068${name}\u2069`;
const LONG = { timeout: 15_000 };
const PASSWORD = "EXAMPLE-PASSWORD";
const jobUuid = (n: number) =>
  `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;

async function jobPage(scenario: ScenarioName, uuid: string, title?: string) {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: `/services/rsync/jobs/${uuid}`,
  });
  if (title !== undefined) {
    await screen.findByRole("heading", { level: 1, name: title }, LONG);
  }
  return app;
}
const params = (call: string) =>
  seenCalls
    .filter((c) => c.call === call)
    .map((c) => c.params as Record<string, unknown>);

describe("a job's page (redesign-services 8)", () => {
  it("says the answer, then what it copies, for a job on this NAS", async () => {
    await jobPage("servicesSome", SERVICES_JOBS.local, "Media to Backup");
    expect(document.body).toHaveTextContent(
      "Copies the files from Media to Backup, both on this NAS.",
    );
    expect(screen.getByText("Files only there are kept.")).toBeVisible();
    expect(
      screen.getByRole("img", { name: "Copies Media to Backup" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Run now…" })).toBeVisible();
    // Nothing ran here: the log has the earlier runs, and there is no run section yet.
    expect(
      screen.getByText(/^Results of earlier runs are in the Rsync jobs log\./u),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { level: 2, name: "Run it now" }),
    ).toBeNull();
    expect(
      screen.getByRole("heading", { level: 2, name: "What it copies" }),
    ).toBeVisible();
    expect(screen.getByRole("radio", { name: "Keep them" })).toBeChecked();
    expect(
      screen.getByRole("switch", { name: "Email the output after each run" }),
    ).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Delete…" })).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "How it signs in" }),
    ).toBeNull();
    // Opening it only reads, and nothing is counted as changed.
    expect(
      screen.queryByRole("region", { name: "Changes not saved" }),
    ).toBeNull();
    expect(callNames()).not.toContain("Rsync.set");
  });

  it("names the SSH key of a job over SSH and shows its public half on request", async () => {
    const { user } = await jobPage(
      "servicesSome",
      SERVICES_JOBS.push,
      "Photos to /srv/copies/photos on backup.example.org",
    );
    expect(document.body).toHaveTextContent(
      "Copies the files from Photos on this NAS to /srv/copies/photos on backup.example.org.",
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "How it signs in" }),
    ).toBeVisible();
    expect(await screen.findByText("example-key", {}, LONG)).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Show its public key" }),
    );
    expect(
      screen.getByText(/example-key$/u, { selector: "code" }),
    ).toBeVisible();
  });

  it("says a password is set without ever holding it", async () => {
    const { app } = await jobPage(
      "servicesSome",
      SERVICES_JOBS.pull,
      "photos on backup.example.org to Backup",
    );
    expect(await screen.findByText("A password: Set", {}, LONG)).toBeVisible();
    expect(screen.getAllByText(/Only when started here/u)[0]).toBeVisible();
    const cached = JSON.stringify(
      app.queryClient
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
    );
    expect(cached).not.toContain(PASSWORD);
    expect(document.body.textContent).not.toContain(PASSWORD);
  });

  it("calls nothing for an address that is not a job's", async () => {
    await renderApp({
      signedIn: true,
      scenario: "servicesSome",
      path: "/services/rsync/jobs/Rsync.delete",
    });
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "This rsync job does not exist." },
        LONG,
      ),
    ).toBeVisible();
    expect(callNames().some((c) => c.startsWith("Rsync."))).toBe(false);
  });

  it("says a job the list does not hold no longer exists", async () => {
    await jobPage("servicesSome", jobUuid(0x5999));
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "This rsync job does not exist." },
        LONG,
      ),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Open Rsync jobs" })).toBeVisible();
  });

  it("says a deleting job's deletion in the warning shape, its card chosen", async () => {
    await jobPage("jobsDeleting", jobUuid(0x5021), "Media to Backup, deleting");
    expect(document.body).toHaveTextContent(
      "Each run deletes the files in Backup that are not in Media.",
    );
    expect(
      screen.getByRole("radio", { name: /^Delete them to make Backup/u }),
    ).toBeChecked();
  });
});

const saveBar = () => screen.getByRole("region", { name: "Changes not saved" });

describe("changing a job in place, one save bar (8.4, 8.5, services 6)", () => {
  it("saves a change of the note alone to the band, writing back the whole job", async () => {
    const { user } = await jobPage(
      "servicesSome",
      SERVICES_JOBS.local,
      "Media to Backup",
    );
    const note = screen.getByRole("textbox", { name: "Note" });
    await user.clear(note);
    await user.type(note, "Weekly copy");
    expect(saveBar()).toHaveTextContent("1 change not saved");
    expect(saveBar()).toHaveTextContent("The note changed.");
    await user.click(
      within(saveBar()).getByRole("button", { name: "Save the change" }),
    );
    expect(
      await screen.findByText(
        "Saved. Apply the changes to use them.",
        {},
        LONG,
      ),
    ).toBeVisible();
    const sent = params("Rsync.set")[0];
    expect(Object.keys(sent ?? {})).toHaveLength(36);
    expect(sent).toMatchObject({
      uuid: SERVICES_JOBS.local,
      comment: "Weekly copy",
      type: "local",
      optiondelete: false,
      optiondryrun: false,
      enable: true,
    });
    // Read just before the write (0.11).
    expect(params("Rsync.get").length).toBeGreaterThan(1);
    expect(callNames()).not.toContain("Rsync.execute");
  }, 30_000);

  it("asks for the password again for a job that signs in with one, sends it once and keeps none", async () => {
    const { user } = await jobPage(
      "servicesSome",
      SERVICES_JOBS.pull,
      "photos on backup.example.org to Backup",
    );
    // Every sentence names the other computer's side in 0.2's words, never blank.
    await waitFor(() => {
      expect(document.body).toHaveTextContent(
        "A file in photos on backup.example.org replaces the file of the same name in Backup even when that file is newer.",
      );
      expect(document.body).toHaveTextContent(
        "The name is photos on backup.example.org to Backup when this is empty.",
      );
    }, LONG);
    expect(screen.queryByLabelText("The rsync server's password")).toBeNull();
    await user.type(
      screen.getByRole("textbox", { name: "Note" }),
      "Pulled photos",
    );
    const field = within(saveBar()).getByLabelText(
      "The rsync server's password",
    );
    expect(field).toHaveValue("");
    expect(saveBar()).toHaveTextContent(
      "Type it again to save. The NAS does not give it back.",
    );
    // A stored password is not sent away empty: the save stops before it writes.
    await user.click(
      within(saveBar()).getByRole("button", { name: "Save the change" }),
    );
    expect(
      await within(saveBar()).findByRole("button", {
        name: "Type the rsync server's password to save.",
      }),
    ).toBeVisible();
    expect(callNames()).not.toContain("Rsync.set");
    await user.type(
      within(saveBar()).getByLabelText("The rsync server's password"),
      "typed-again",
    );
    await user.click(
      within(saveBar()).getByRole("button", { name: "Save the change" }),
    );
    await waitFor(() =>
      expect(params("Rsync.set")[0]?.password).toBe("typed-again"),
    );
    expect(markupOf()).not.toContain("typed-again");
  }, 30_000);

  it("needs a trial for a changed destination: Save and try it runs the steps in a panel over the bar", async () => {
    const { user } = await jobPage(
      "servicesSome",
      SERVICES_JOBS.local,
      "Media to Backup",
    );
    const change = screen.getAllByRole("button", { name: "Change…" })[1];
    if (change === undefined) {
      throw new Error("no Change… for To");
    }
    await user.click(change);
    await user.click(
      within(
        await screen.findByRole("radiogroup", {
          name: "Shared folder to copy into",
        }),
      ).getByRole("radio", { name: /^Photos/u }),
    );
    expect(saveBar()).toHaveTextContent("The destination changed.");
    expect(saveBar()).toHaveTextContent(
      "These changes need a trial run before the job runs again.",
    );
    expect(callNames()).not.toContain("Rsync.set");
    await user.click(
      within(saveBar()).getByRole("button", { name: "Save and try it" }),
    );
    const panel = await screen.findByRole("region", { name: "Saving the job" });
    expect(within(panel).getByRole("list", { name: "Steps" })).toBeVisible();
    await waitFor(
      () =>
        expect(params("Rsync.set")[0]).toMatchObject({
          uuid: SERVICES_JOBS.local,
          optiondryrun: true,
          enable: false,
        }),
      LONG,
    );
  }, 30_000);

  it("saves deletion turned off, saying the files it deleted stay deleted", async () => {
    const { user } = await jobPage(
      "jobsDeleting",
      jobUuid(0x5021),
      "Media to Backup, deleting",
    );
    await user.click(screen.getByRole("radio", { name: "Keep them" }));
    expect(saveBar()).toHaveTextContent("Deletion turned off.");
    expect(saveBar()).toHaveTextContent(
      "Files the job deleted before stay deleted.",
    );
    await user.click(
      within(saveBar()).getByRole("button", { name: "Save the change" }),
    );
    await waitFor(
      () =>
        expect(params("Rsync.set")[0]).toMatchObject({ optiondelete: false }),
      LONG,
    );
    expect(callNames()).not.toContain("Rsync.execute");
  }, 30_000);

  it("refuses to try a change while other changes are pending (5.1)", async () => {
    const { user } = await jobPage("jobsPending", SERVICES_JOBS.local);
    await screen.findByRole(
      "heading",
      { level: 2, name: "What it copies" },
      LONG,
    );
    await user.click(
      screen.getByRole("radio", { name: /^Delete them to make Backup/u }),
    );
    expect(saveBar()).toHaveTextContent("Deletion turned on.");
    await user.click(
      within(saveBar()).getByRole("button", { name: "Save and try it" }),
    );
    expect(
      await within(saveBar()).findByRole("button", {
        name: "Apply or undo the pending changes first.",
      }),
    ).toBeVisible();
    expect(
      screen.getByText("Apply or undo them before you try the changed job."),
    ).toBeVisible();
    expect(callNames()).not.toContain("Rsync.set");
  }, 30_000);
});

describe("running a job now (7)", () => {
  it("runs it as a task, shows its output, and stops it after a plain confirmation", async () => {
    const { user } = await jobPage(
      "jobsRun",
      SERVICES_JOBS.long,
      "Media to Backup (large)",
    );
    const run = await screen.findByRole("button", { name: "Run now…" });
    await waitFor(
      () => expect(run).not.toHaveAttribute("aria-disabled", "true"),
      LONG,
    );
    await user.click(run);
    const dialog = await screen.findByRole("alertdialog", {
      name: `Copy ${iso("Media")} to ${iso("Backup")} now?`,
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Start copying" }),
    );
    const heading = await screen.findByRole(
      "heading",
      { level: 3, name: `Rsync job: ${iso("Media to Backup (large)")}` },
      LONG,
    );
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByRole("button", { name: "Run now…" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByText("It is running.")).toBeVisible();
    await user.click(
      await screen.findByRole("button", { name: "Stop the copy…" }, LONG),
    );
    const stop = await screen.findByRole("alertdialog", {
      name: `Stop ${iso("Media to Backup (large)")}?`,
    });
    expect(stop).toHaveTextContent(
      "Copied files stay and deleted files stay deleted. The next run continues.",
    );
    await user.click(
      within(stop).getByRole("button", { name: "Stop the copy" }),
    );
    expect(
      await screen.findByText(
        `${iso("Media to Backup (large)")} was stopped.`,
        {},
        LONG,
      ),
    ).toBeVisible();
    // Stop is gone with the task's end: focus is on the task's heading, not lost to the page.
    await waitFor(() => expect(heading).toHaveFocus());
    expect(callNames()).toContain("Exec.stop");
  }, 30_000);

  it("says a run that ended at once without a word, as when it is already running", async () => {
    const { user } = await jobPage(
      "jobsRun",
      SERVICES_JOBS.atOnce,
      "Documents to Backup",
    );
    const run = await screen.findByRole("button", { name: "Run now…" });
    await waitFor(
      () => expect(run).not.toHaveAttribute("aria-disabled", "true"),
      LONG,
    );
    await user.click(run);
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Start copying",
      }),
    );
    expect(
      await screen.findByText(
        `${iso("Documents to Backup")} stopped at once without a message. Wait for a scheduled run to end and try again.`,
        {},
        LONG,
      ),
    ).toBeVisible();
  }, 30_000);

  it("keeps Run now unavailable while a change is pending", async () => {
    await jobPage("jobsPending", SERVICES_JOBS.local);
    expect(
      await screen.findByText(
        "Apply the changes first. The NAS runs each job as it was last applied.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Run now…" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });
});

describe("another computer in the words of 0.2, and a failed run's output (7.2, 7.3)", () => {
  it("names the other computer's folder in Run now's confirmation, never its stored address", async () => {
    const { user } = await jobPage(
      "servicesSome",
      SERVICES_JOBS.push,
      "Photos to /srv/copies/photos on backup.example.org",
    );
    const run = await screen.findByRole("button", { name: "Run now…" });
    await waitFor(
      () => expect(run).not.toHaveAttribute("aria-disabled", "true"),
      LONG,
    );
    await user.click(run);
    const dialog = await screen.findByRole("alertdialog", {
      name: `Copy ${iso("Photos")} to ${iso("/srv/copies/photos on backup.example.org")} now?`,
    });
    expect(dialog).toHaveTextContent(
      "Files in Photos replace the files of the same name in /srv/copies/photos on backup.example.org.",
    );
    expect(dialog.textContent).not.toContain("backup@");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  }, 30_000);

  it("shows a failed run's output once, with its last lines in the result", async () => {
    const { user } = await jobPage(
      "jobsRun",
      SERVICES_JOBS.hostKey,
      "Photos to /srv/copies/photos on backup.example.org",
    );
    const run = await screen.findByRole("button", { name: "Run now…" });
    await waitFor(
      () => expect(run).not.toHaveAttribute("aria-disabled", "true"),
      LONG,
    );
    await user.click(run);
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Start copying",
      }),
    );
    expect(
      await screen.findByText(
        `${iso("Photos to /srv/copies/photos on backup.example.org")} failed.`,
        {},
        LONG,
      ),
    ).toBeVisible();
    const output = screen.getByRole("region", {
      name: "Output of Photos to /srv/copies/photos on backup.example.org",
    });
    const times =
      (output.textContent ?? "").split("Host key verification failed.").length -
      1;
    expect(times).toBe(1);
    expect(output.textContent).not.toContain("Failed to execute command");
  }, 30_000);
});

describe("a trial-only job and deleting (4.2, 8)", () => {
  it("refuses to turn on a deleting job without a trial seen in this session", async () => {
    await jobPage(
      "jobsDeleting",
      jobUuid(0x5024),
      "Photos into Media, trial only",
    );
    expect(
      screen.getByText("It does trial runs only and copies nothing."),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Turn the job on…" }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(
      screen.getByText("Run a trial first to see what the job deletes."),
    ).toBeVisible();
  });

  it("deletes the job after a plain confirmation and goes back to the list", async () => {
    const { user } = await jobPage(
      "servicesSome",
      SERVICES_JOBS.local,
      "Media to Backup",
    );
    await user.click(screen.getByRole("button", { name: "Delete…" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: `Delete the rsync job ${iso("Media to Backup")}?`,
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Delete rsync job" }),
    );
    expect(
      await screen.findByText(
        `Saved. Apply the changes to delete ${iso("Media to Backup")}.`,
        {},
        LONG,
      ),
    ).toBeVisible();
    await screen.findByRole("region", { name: "Rsync jobs" }, LONG);
    expect(params("Rsync.delete")).toEqual([{ uuid: SERVICES_JOBS.local }]);
  }, 30_000);
});
