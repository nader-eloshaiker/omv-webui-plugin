// SPDX-License-Identifier: GPL-3.0-or-later
// The copy job prototypes' screens and the states the lab's switcher can show
// (docs/design/redesign-services.md 1.2, 7, 8, 9 and 11). Development only (UI-11). `?state=` only
// seeds what is shown (UI-4).

export const JOBS_SCREENS = [
  "jobs-pictures",
  "jobs-list",
  "jobs-job",
  "jobs-add",
] as const;
export type JobsScreen = (typeof JOBS_SCREENS)[number];

export const JOBS_SCREEN_WORD: Record<JobsScreen, string> = {
  "jobs-pictures": "Pictures",
  "jobs-list": "Copy jobs",
  "jobs-job": "A copy job",
  "jobs-add": "Add a copy job",
};

export const JOBS_STATES: Record<
  JobsScreen,
  readonly { id: string; name: string }[]
> = {
  "jobs-pictures": [
    { id: "all", name: "Every state of the copy picture, row and large" },
  ],
  "jobs-list": [
    {
      id: "three",
      name: "Three jobs: one deleting, one trial-only, one running here",
    },
    { id: "not-mounted", name: "A job's folder is not mounted" },
    { id: "pending", name: "Saved, not applied yet" },
    { id: "technical", name: "Technical columns on" },
    { id: "empty", name: "No job yet" },
    { id: "run-dialog", name: "Run now dialog: a job that also deletes" },
    { id: "delete-dialog", name: "Delete dialog" },
  ],
  "jobs-job": [
    { id: "push", name: "A push job to another computer" },
    { id: "running", name: "Running now, with its output" },
    { id: "deleting", name: "A job that also deletes" },
    { id: "trial-only", name: "Trial runs only: what to do now" },
    { id: "side-changed", name: "A side changed: Save and try it" },
    { id: "save-trying", name: "Save and try it: the trial over the bar" },
    { id: "schedule-changed", name: "Only When changed: Save" },
    { id: "deletion-off", name: "Deletion turned off: Save" },
    { id: "password", name: "Signs in with a password: typed again" },
    { id: "pending", name: "Saved, not applied yet" },
    { id: "run-dialog", name: "Run now dialog" },
    { id: "turn-on-dialog", name: "Turn the job on dialog" },
    { id: "delete-dialog", name: "Delete dialog" },
  ],
  "jobs-add": [
    { id: "empty", name: "Empty" },
    { id: "local", name: "A local job filled" },
    { id: "remote-ssh", name: "To another computer over SSH" },
    { id: "rsyncd", name: "From another computer's rsync server" },
    { id: "deletion", name: "Deletion chosen" },
    { id: "run", name: "Save and try it: the steps running" },
    { id: "trial-result", name: "The trial's result, with deletions" },
    { id: "trial-failed", name: "The trial failed: host key" },
    { id: "turn-on", name: "Turn on, typed confirmation" },
    { id: "end", name: "The end: the job is on" },
  ],
};
