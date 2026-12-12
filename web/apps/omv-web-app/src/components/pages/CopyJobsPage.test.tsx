// SPDX-License-Identifier: GPL-3.0-or-later
// Services > Rsync jobs, through the whole app on the remembering services mock (redesign-services 7;
// phase 5 services design 3, 7, 8): the summary's answers first (the count and the schedule split,
// a line for each job that deletes, is trial-only or cannot reach its folder), the log line, the
// pending line, one table grouped by where the copies go, the quick filters and the search, the empty
// and failed states, the row menu (Run now with its three confirmations, Open, Change…, Delete…), a
// normal user, and no stored password anywhere in the cache (UI-6).
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { timeText } from "../../hooks/useJobWords.ts";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { SERVICES_JOBS } from "../../mocks/servicesScenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

/** A name as the interface puts it in a sentence: isolated (format/isolate.ts). */
const iso = (name: string) => `⁨${name}⁩`;
const LONG = { timeout: 15_000 };
const PASSWORD = "EXAMPLE-PASSWORD";
const PUSH = "Photos to /srv/copies/photos on backup.example.org";
const PULL = "photos on backup.example.org to Backup";

async function jobsPage(scenario: ScenarioName) {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: "/services/rsync",
  });
  await screen.findByRole("heading", { level: 1, name: "Rsync jobs" }, LONG);
  return app;
}
const table = () => screen.getByRole("region", { name: "Rsync jobs" });
/** The page once the list has arrived with the named job in it. */
async function listed(name: string) {
  await within(
    await screen.findByRole("region", { name: "Rsync jobs" }, LONG),
  ).findByRole("link", { name }, LONG);
}
const rowOf = (name: string) => {
  const row = within(table()).getByRole("link", { name }).closest("tr");
  if (row === null) {
    throw new Error(`no row for ${name}`);
  }
  return row;
};
const actions = (name: string) =>
  within(rowOf(name)).getByRole("button", { name: `Actions for ${name}` });
/** The summary: the status that counts the jobs. */
const summary = () => {
  const found = screen
    .getAllByRole("status")
    .find((s) => /^\d+ Rsync jobs?\./u.test(s.textContent ?? ""));
  if (found === undefined) {
    throw new Error("no summary");
  }
  return found;
};
const params = (call: string) =>
  seenCalls.filter((c) => c.call === call).map((c) => c.params);
/** The names of the listed jobs, in the order the table shows them. */
const names = () =>
  within(table())
    .queryAllByRole("link")
    .map((l) => l.textContent);
/** The group headings of the table, in order. */
const groups = () =>
  within(table())
    .getAllByRole("row")
    .filter((r) => r.getAttribute("data-slot") === "table-group-row")
    .map((r) => r.textContent);

describe("the summary (7.1)", () => {
  it("answers first: how many jobs, and how they run", async () => {
    await jobsPage("servicesSome");
    await listed("Media to Backup");
    const status = summary();
    expect(status).toHaveTextContent(
      "3 Rsync jobs. 2 run on a schedule. 1 runs only when started here.",
    );
    // Nothing deletes, nothing is a trial, every folder is reachable: no other line.
    expect(within(status).queryAllByRole("link")).toHaveLength(0);
    expect(
      screen.getByText(
        "This page cannot tell whether a job's last run worked. Each run's output is in the Rsync jobs log.",
        { exact: false },
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Open System logs" }),
    ).toHaveAttribute("href", "/ui/diagnostics/system-logs");
    expect(callNames()).not.toContain("Rsync.set");
    expect(callNames()).not.toContain("Rsync.execute");
  });

  it("names each job that deletes and each trial-only job, each name a link to it", async () => {
    await jobsPage("jobsDeleting");
    await listed("Media to Backup, deleting");
    const status = summary();
    expect(status).toHaveTextContent(
      "4 Rsync jobs. 3 run on a schedule. 1 runs only when started here.",
    );
    expect(status).toHaveTextContent(
      "Media to Backup, deleting also deletes files at its destination.",
    );
    expect(status).toHaveTextContent(
      "Photos into Media, trial only only does trial runs. It copies nothing yet.",
    );
    // A trial-only job deletes nothing yet: it is named once, as a trial.
    expect(
      within(status).getAllByRole("link", {
        name: "Photos into Media, trial only",
      }),
    ).toHaveLength(1);
    expect(
      within(status)
        .getByRole("link", { name: "Media to Backup, deleting" })
        .getAttribute("href"),
    ).toBe(
      within(table())
        .getByRole("link", { name: "Media to Backup, deleting" })
        .getAttribute("href"),
    );
  });

  it("names a job that cannot run because its folder cannot be reached", async () => {
    await jobsPage("jobsNotMounted");
    await listed("Archive to the backup server");
    await waitFor(() =>
      expect(summary()).toHaveTextContent(
        "Archive to the backup server cannot run because Archive cannot be reached.",
      ),
    );
    expect(
      within(summary()).getByRole("link", {
        name: "Archive to the backup server",
      }),
    ).toBeVisible();
    expect(
      within(rowOf("Archive to the backup server")).getByRole("img", {
        name: /^Copies .*Archive.* to .*backup\.example\.org/u,
      }),
    ).toHaveAttribute("data-state", "on");
  });

  it("says Run now waits while a job's change is pending", async () => {
    await jobsPage("jobsPending");
    expect(
      await screen.findByText(
        "Apply the pending changes before you run a job.",
        {},
        LONG,
      ),
    ).toBeVisible();
  });
});

describe("the table (7.2)", () => {
  it("groups the jobs by where the copies go, each with its picture, schedule and what happens there", async () => {
    await jobsPage("servicesSome");
    await listed("Media to Backup");
    expect(
      screen.getByRole("link", { name: "Rsync jobs", current: "page" }),
    ).toBeVisible();
    expect(groups()).toEqual([
      expect.stringMatching(/^To other computers/u),
      expect.stringMatching(/^Within this NAS/u),
      expect.stringMatching(/^From other computers/u),
    ]);
    expect(names()).toEqual([PUSH, "Media to Backup", PULL]);

    const local = rowOf("Media to Backup");
    expect(
      within(local).getByRole("img", {
        name: /^Copies .*Media.* to .*Backup/u,
      }),
    ).toHaveAttribute("data-state", "on");
    expect(local).toHaveTextContent(`Every day at ${timeText(3, 0)}`);
    expect(local).toHaveTextContent("Kept");
    expect(
      within(table())
        .getByRole("link", { name: "Media to Backup" })
        .getAttribute("href"),
    ).toBe(`/ui/services/rsync/jobs/${SERVICES_JOBS.local}`);
    expect(rowOf(PUSH)).toHaveTextContent(`Every Sunday at ${timeText(1, 0)}`);
    // Only when started here: the picture's line is dashed.
    expect(rowOf(PULL)).toHaveTextContent("Only when started here");
    expect(within(rowOf(PULL)).getByRole("img")).toHaveAttribute(
      "data-state",
      "off",
    );
    expect(
      screen.getAllByRole("link", { name: "Add a job" })[0],
    ).toHaveAttribute("href", "/ui/services/rsync/jobs/add");
    expect(
      screen.getByRole("link", {
        name: /Rsync tasks in the classic interface/u,
      }),
    ).toHaveAttribute("href", "/#/services/rsync/tasks");
  });

  it("says a job deletes there, and marks a trial-only job beside its schedule", async () => {
    await jobsPage("jobsDeleting");
    await listed("Media to Backup, deleting");
    expect(rowOf("Media to Backup, deleting")).toHaveTextContent("Deleted");
    expect(rowOf("Photos into Media, trial only")).toHaveTextContent(
      "Trial runs only",
    );
  });

  it("marks a job changed in this session until the changes are applied", async () => {
    const { user } = await jobsPage("servicesSome");
    await listed("Media to Backup");
    await user.click(actions("Media to Backup"));
    await user.click(await screen.findByRole("menuitem", { name: "Change…" }));
    const note = await screen.findByRole("textbox", { name: "Note" }, LONG);
    await user.clear(note);
    await user.type(note, "Weekly copy");
    await user.click(
      within(
        screen.getByRole("region", { name: "Changes not saved" }),
      ).getByRole("button", { name: "Save the change" }),
    );
    await screen.findByText("Saved. Apply the changes to use them.", {}, LONG);
    await user.click(
      (await screen.findAllByRole("link", { name: "Rsync jobs" }))[0]!,
    );
    await listed("Weekly copy");
    expect(
      within(rowOf("Weekly copy")).getByRole("img", { name: /^Copies/u }),
    ).toHaveAttribute("data-state", "pending");
    expect(
      within(rowOf(PUSH)).getByRole("img", { name: /^Copies/u }),
    ).toHaveAttribute("data-state", "on");
    expect(
      screen.getByText("Apply the pending changes before you run a job."),
    ).toBeVisible();
  }, 30_000);
});

describe("the quick filters and the search", () => {
  it("offers only the filters that count any, and shows their jobs", async () => {
    const { user } = await jobsPage("jobsDeleting");
    await listed("Media to Backup, deleting");
    const show = screen.getByRole("radiogroup", { name: "Show" });
    expect(
      within(show)
        .getAllByRole("radio")
        .map((r) => r.textContent),
    ).toEqual(["All4", "On a schedule3", "Also deletes3", "Trial runs only1"]);
    await user.click(within(show).getByRole("radio", { name: /^Trial runs/u }));
    expect(names()).toEqual(["Photos into Media, trial only"]);
    await user.click(within(show).getByRole("radio", { name: /^All/u }));
    expect(names()).toHaveLength(4);
  });

  it("leaves the filters out when none counts any", async () => {
    await jobsPage("servicesSome");
    await listed("Media to Backup");
    const show = screen.getByRole("radiogroup", { name: "Show" });
    expect(
      within(show)
        .getAllByRole("radio")
        .map((r) => r.textContent),
    ).toEqual(["All3", "On a schedule2"]);
  });

  it("finds jobs by name, folder or computer, and says when none matches", async () => {
    const { user } = await jobsPage("servicesSome");
    await listed("Media to Backup");
    const search = screen.getByRole("searchbox", { name: "Search Rsync jobs" });
    await user.type(search, "BACKUP.example");
    await waitFor(() => expect(names()).toEqual([PUSH, PULL]));
    await user.clear(search);
    await user.type(search, "nothing like it");
    expect(await screen.findByText(/^No Rsync job matches/u)).toHaveTextContent(
      "nothing like it",
    );
    await user.click(screen.getByRole("button", { name: "Show all jobs" }));
    await waitFor(() => expect(names()).toHaveLength(3));
  });
});

describe("no jobs, and a list that cannot be read", () => {
  it("shows the empty picture, one line and the way to add a job, with no summary", async () => {
    await jobsPage("servicesNone");
    expect(
      await screen.findByText("No Rsync jobs yet.", {}, LONG),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Add a job" })).toHaveAttribute(
      "href",
      "/ui/services/rsync/jobs/add",
    );
    expect(screen.queryByRole("region", { name: "Rsync jobs" })).toBeNull();
    expect(screen.queryByText(/^This page cannot tell/u)).toBeNull();
  });

  it("says the list could not be read, with the server's message and nothing else", async () => {
    await jobsPage("jobsBroken");
    expect(
      await screen.findByText("Cannot read the Rsync jobs.", {}, LONG),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(document.body.textContent).not.toContain("mock trace");
  });
});

describe("the row menu", () => {
  it("opens a job, and opens it to change it", async () => {
    const { user } = await jobsPage("servicesSome");
    await listed("Media to Backup");
    await user.click(actions("Media to Backup"));
    await user.click(await screen.findByRole("menuitem", { name: "Open" }));
    await waitFor(() =>
      expect(window.location.pathname).toBe(
        `/ui/services/rsync/jobs/${SERVICES_JOBS.local}`,
      ),
    );
    // Opened plainly, the page starts at its top: What it copies does not take focus.
    expect(
      await screen.findByRole(
        "heading",
        { level: 2, name: "What it copies" },
        LONG,
      ),
    ).not.toHaveFocus();

    await user.click(
      (await screen.findAllByRole("link", { name: "Rsync jobs" }, LONG))[0]!,
    );
    await listed("Media to Backup");
    await user.click(actions("Media to Backup"));
    await user.click(await screen.findByRole("menuitem", { name: "Change…" }));
    // Opened to change it, the page moves to What it copies, the job's questions.
    const copies = await screen.findByRole(
      "heading",
      { level: 2, name: "What it copies" },
      LONG,
    );
    await waitFor(() => expect(copies).toHaveFocus());
    expect(callNames()).not.toContain("Rsync.set");
  }, 30_000);

  it("keeps Run now unavailable while a job's change is pending, with the reason", async () => {
    const { user } = await jobsPage("jobsPending");
    await listed("Media to Backup, at 04:00");
    await user.click(actions("Media to Backup, at 04:00"));
    const run = await screen.findByRole("menuitem", { name: /^Run now/u });
    expect(run).toHaveAttribute("aria-disabled", "true");
    expect(run).toHaveTextContent(
      "Apply the changes first. The NAS runs each job as it was last applied.",
    );
  });

  it("asks plainly before copying, then runs the job as a task and shows it in This session", async () => {
    const { user } = await jobsPage("servicesSome");
    await listed("Media to Backup");
    await waitFor(() => expect(callNames()).toContain("System.getInformation"));
    await user.click(actions("Media to Backup"));
    await user.click(
      await screen.findByRole("menuitem", { name: /^Run now/u }),
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: `Copy ${iso("Media")} to ${iso("Backup")} now?`,
    });
    expect(dialog).toHaveTextContent(
      "Copies the files from Media to Backup, both on this NAS.",
    );
    expect(
      within(dialog).getByRole("button", { name: "Cancel" }),
    ).toHaveFocus();
    expect(callNames()).not.toContain("Rsync.execute");
    await user.click(
      within(dialog).getByRole("button", { name: "Start copying" }),
    );
    await waitFor(() =>
      expect(params("Rsync.execute")).toEqual([{ uuid: SERVICES_JOBS.local }]),
    );
    await waitFor(
      () =>
        expect(
          within(rowOf("Media to Backup")).getByText(/^(Running|Succeeded)$/u),
        ).toBeVisible(),
      LONG,
    );
  }, 30_000);

  it("uses the destructive confirmation for a job that deletes, and the trial words for a trial-only one", async () => {
    const { user } = await jobsPage("jobsDeleting");
    await listed("Media to Backup, deleting");
    await waitFor(() => expect(callNames()).toContain("System.getInformation"));
    await user.click(actions("Media to Backup, deleting"));
    await user.click(
      await screen.findByRole("menuitem", { name: /^Run now/u }),
    );
    const destructive = await screen.findByRole("alertdialog", {
      name: `Copy ${iso("Media")} to ${iso("Backup")} and delete there now?`,
    });
    expect(destructive).toHaveTextContent(
      "Files in Backup that are not in Media are deleted and cannot come back.",
    );
    await user.click(
      within(destructive).getByRole("button", { name: "Cancel" }),
    );

    await user.click(actions("Photos into Media, trial only"));
    await user.click(
      await screen.findByRole("menuitem", { name: /^Run now/u }),
    );
    const trial = await screen.findByRole("alertdialog", {
      name: `Run a trial of ${iso("Photos into Media, trial only")}?`,
    });
    expect(
      within(trial).getByRole("button", { name: "Run the trial" }),
    ).toBeVisible();
    await user.click(within(trial).getByRole("button", { name: "Cancel" }));
    expect(callNames()).not.toContain("Rsync.execute");
  }, 30_000);

  it("asks plainly before deleting a job, names what stays, and deletes it to the band", async () => {
    const { user } = await jobsPage("servicesSome");
    await listed("Media to Backup");
    await user.click(actions("Media to Backup"));
    await user.click(await screen.findByRole("menuitem", { name: "Delete…" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: `Delete the rsync job ${iso("Media to Backup")}?`,
    });
    expect(dialog).toHaveTextContent(
      "It stops running when you apply the changes. The files in Media and Backup stay.",
    );
    expect(
      within(dialog).getByRole("button", { name: "Cancel" }),
    ).toHaveFocus();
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
    expect(params("Rsync.delete")).toEqual([{ uuid: SERVICES_JOBS.local }]);
    await waitFor(
      () =>
        expect(
          within(table()).queryByRole("link", { name: "Media to Backup" }),
        ).toBeNull(),
      LONG,
    );
    expect(
      await screen.findByRole("region", { name: "Pending changes" }, LONG),
    ).toBeVisible();
  }, 30_000);
});

describe("who sees it, and what is kept (13.1, UI-6)", () => {
  it("shows a normal user the only-administrators page and calls nothing for it", async () => {
    await renderApp({
      signedIn: true,
      scenario: "user",
      path: "/services/rsync",
    });
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "Rsync jobs" },
        LONG,
      ),
    ).toBeVisible();
    expect(callNames().some((c) => c.startsWith("Rsync."))).toBe(false);
  });

  it("never holds a job's stored password in the query cache or the page", async () => {
    const { app } = await jobsPage("servicesSome");
    await listed("Media to Backup");
    const cached = JSON.stringify(
      app.queryClient
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
    );
    expect(cached).toContain('"password":true');
    expect(cached).not.toContain(PASSWORD);
    expect(document.body.textContent).not.toContain(PASSWORD);
  });
});
