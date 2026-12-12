# Services: design spec (redesign step 5)

Status (2026-12-12): **building (owner go-ahead 2026-12-12); names follow style guide 11.0.** The SMB
page is the first slice (section 3). The second pass below was the one agreed. The owner's first review
(2026-12-10) found the pages "too full of words and instructions" and the door picture "not obvious".
This pass draws the service as the cable picture the live pages already use, and moves every
sentence that helps only the first time behind an (i) (section 2.0). Where sections 3 to 9 still quote
copy that this pass cut or tucked away, the prototypes win. The prototypes, in the dev-only lab:
`/ui/lab?screen=services-pictures`, `screen=services-smb`, `screen=services-nfs`, `screen=services-ssh`,
`screen=services-rsyncd`, `screen=jobs-pictures`, `screen=jobs-list`, `screen=jobs-job` and
`screen=jobs-add`.

Scope: `SmbPage`, `NfsPage`, `SshPage`, `RsyncServerPage` (`RsyncServerTab`), `CopyJobsPage`
(`CopyJobsTab`), `CopyJobPage`, `AddCopyJobPage` and what they compose. No contract change and no new
backend method. The rules stay as they are in [phase-5-services.md](phase-5-services.md) (cited
"services 0.4") with its build changes (22), in [phase-5-shares.md](phase-5-shares.md) 5 for Windows
and Mac sharing (cited "shares 5.3"), and in the SSH form of Phase 3. What changes is the composition,
the order, the pictures, how each page saves, and the forms.

Sources: [redesign-rethink.md](redesign-rethink.md) 2.2 ("Windows and Mac sharing, Linux and Unix
sharing"), 3.2 (the copy job's outcome picture), 3.11 ("the service page pattern; NFS, rsync and SSH
follow it"), 4.9 ("Services status and connections"), 5.3 (the service icons), 5.5 (NFS reach, guest
access, copy direction); the shared folders and users redesigns ([redesign-shares.md](redesign-shares.md),
[redesign-users.md](redesign-users.md)), whose header, answer, picture plate, settings rows and one
save bar this reuses; style guide 5.2, 5.4 and 10.

---

## 0. What the person needs from services

Each service page has one question: **is it on, and what does it share?** Windows and Mac sharing,
Linux sharing and the rsync server open shared folders to other computers; SSH lets people type
commands on the NAS. Copy jobs answer **what is copied where, and when?**

Today every service page says its state three times (a status pill, a sentence, a card repeating
"is off" with "Turn on"), puts a lone settings card with its own Save under it, and shows the most
useful part, the folders it shares, last, as an empty state that looks like an error (rethink 2.2).
Copy jobs are a five-column table of words; a job's page is a fact list with three sections of one
button each; Add a copy job is a long single column whose consequence is said only after "Review the
job…".

The redesign gives every service page the same short shape and draws what the service does:

**The cable picture.** The computers that use the service, a network cable and the NAS, as the live
service pages draw them since 2026-12-07 (`FlowPicture` through `ServicePicture`). While the service
runs, packets travel along the cable and the port lights flicker; off, not running or blocked, the
cable lies still and says why in one word.

**The copy picture.** A copy job is drawn as its two ends and the way between: the source, a line
the files travel along with the schedule on it, and the destination; under the destination what
happens to files that are only there (kept, or struck through and deleted). The same picture is a
row in the list (small), the header of a job's page (large) and the rail of Add a copy job (live).

A pro gets the same pages denser: addresses to copy in every row, the standard term as the name
("SMB", style guide 11.0) and the classic options one link away. Identity values show at once: there
is no "Technical columns" switch (owner, 2026-12-11).

---

## 1. The pictures

Pictures stand on the page with no plate or card round them, and follow the motion rule: a state
loops while it holds, an event plays once (visual foundation 7.2 and 9).

### 1.1 The cable picture: what a service does

```
   [screen]  ▫━━━━━━ ▸ ▸ ━━━━━━▫  [nas]
   Windows and Mac      Files       nas
```

- `FlowPicture` with two steps: the computers that use the service (a screen for Windows and Mac, a
  terminal for Linux, another NAS for the rsync server, a laptop for SSH) and the NAS in the area's
  colour. The join word is what passes ("Files", "Commands") while it runs.
- **Still states** say one word on the cable: "Off", "Not running", "Not applied yet", "Blocked" (SSH
  behind the firewall) and "No way in" (SSH with both ways of signing in off).
- The folders, people and settings are not drawn: the table and rows under the header show them.
- The door picture of the first pass is dropped (owner, 2026-12-10).

### 1.2 `CopyPicture`: what a copy job does

```
   ┌────────┐                                      ┌────────────────┐
   │[folder]│ ─ ▫ ─ ▫ ─ ▫ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ▶  │ [computer]     │
   └────────┘        ⏱ Every Sunday at 01:00        └────────────────┘
    Photos           over SSH, with example-key      backup.example.org
    on Data drive                                    /srv/copies/photos
                                                     Files only there: kept
```

- **The source** (left) and **the destination** (right), each on a plate: a shared folder on this NAS
  (the shared folder icon, its name, "on Data drive"), or another computer (the computer glyph, the
  host in mono, the folder or rsync module under it, middle-truncated). The NAS's own side carries a
  small "This NAS" label so the direction reads without knowing push and pull.
- **The way between**: one straight line, the arrow at the destination end, mirrored in right-to-left
  (as `CopyDirection`). On the line, the schedule in a clock chip ("Every Sunday at 01:00", "Only when
  started here"); under the line, for another computer, how it signs in ("over SSH, with example-key",
  "to its rsync server, as backup").
- **Files only at the destination**, under the destination plate: "Files only there: kept" with two
  small file glyphs standing; or, when the job also deletes (services 0.6), "Files only there:
  deleted" with the glyphs struck through, in the warning stroke. A job that removes the source files
  after copying (services 0.6, set in the classic interface) draws the source's files struck too, with
  "Removed here after copying".
- **States**: a job turned off is drawn with the line dashed and "Off" on the clock chip; a job whose
  shared folder is gone (services 0.3) cuts the line at that end with the critical mark and "Folder
  gone"; a job saved and not applied draws the line in the pending stroke.
- **Running now**: while the job runs in this session the files travel along the line, one at a time,
  until it ends; then the line rests. At rest nothing moves (CopyDirection's rule: the job is not
  running, so nothing loops). Reduced motion: a static "Running" word on the clock chip.
- **Sizes**: `size="row"` (the two names and the arrow only, one line, for the list), `size="large"`
  (a job's page, the add rail). At 390px `large` stacks: the source above, the line downward, the
  destination below.

---

## 2. The service page

Windows and Mac sharing, Linux sharing, the rsync server and SSH share one composition (rethink 3.11,
"the service page pattern"). What differs per service is in 3 to 6.

### 2.0 Words

- The page shows before it tells. A sentence that helps only the first time waits behind an (i):
  what the service is (beside the title), what a section is for (beside its heading), what a setting
  does (beside its label). The sentence stays in the page for assistive technology.
- In view stays only what must not be missed: the status, a count, a warning, a value, and what a
  change cuts when it is about to happen (the save bar, a confirmation).
- No jump links, no "Read at" line and no "What is …?" disclosure. No sentence repeats what the
  picture or the table already shows.

### 2.1 The header

```
 [icon] SMB (i)                                         [screen] ▫━━ ▸ ━━▫ [nas]
 ✓ On   4 folders shared
 ⚠ Public opens without a password.
 Sharing  [●━] On
```

- **The title**: the service icon in the area's colour, the standard term as the name ("SMB", "NFS",
  "Rsync server", "SSH"; style guide 11.0) and the (i) with what is specific to openmediavault. No
  subtitle repeats the term.
- **The status**: its label (On, Off, Not running) and the one count that matters ("4 folders
  shared"), then any warning line. The state is said once.
- **The switch**, under the status: a short label ("Sharing", "Sign-in over SSH") and the switch. What
  turning it off cuts is said by the save bar when it is about to happen (2.4). It is a change counted
  by the save bar, not a button that writes at once.
- **The picture** to the right at 1024px and wider, under the switch below that.
- **Not running** (critical): a "Not running" notice under the switch with one button to the
  service's details page.

### 2.2 What comes through

The section that is the page's reason, second, never an empty state centred in a void (rethink 2.2):

- **A table of what the service shares**, in the table pattern (rethink 4): problems first, then
  by name; every row's first column the shared folder icon, its name as the link to its page, the
  description under it. Its other columns are per service (3 to 6). It stacks under 40rem (style guide
  5.2).
- **The add action** first in the section's toolbar, in the accent ("Share a folder…", "Offer a
  folder…").
- **Nothing yet**: a faint folder, "No folder shared yet." and the add action in the accent.

### 2.3 Settings

The service's own settings as settings rows (foundation 11): the label and its (i) on the left, the
control on the right, sized to its content (a port field four digits wide, the workgroup fifteen
characters). A warning that applies while a setting is on stays in view under its label. One link,
"More settings in the classic interface", follows the rows.

### 2.4 One save bar for the page

Every change on a service page (the switch, the settings rows, and per service the rows of 3 and 5) is counted by one save bar, sticky at the foot while anything is changed, as a folder's and a
person's page ([redesign-shares.md](redesign-shares.md) 3.7):

```
 2 changes not saved. SMB turned off and the workgroup changed.          [Discard]  [Save 2 changes]
```

- **Turning a service off** says what it cuts in the bar, in place of services 1.3's and 9.3's dialogs
  and shares 5's: "Turns off Windows and Mac sharing. Photos, Music and Films can no longer be opened
  from Windows or Mac computers. The files stay." (at most five names, then "and 2 more"), with
  services 1.3's second line for NFS ("Computers that use these folders may stop responding…") and 9.3's
  for the rsync server. Nothing on a disk changes, it reaches nobody until Apply, and the band's Undo
  takes it back: the reasoning that made stopping a folder's share a switch (shares 7.5).
- **SSH turned off** keeps its warning in the bar: "New SSH connections are refused after you apply
  this. Anything that connects over SSH, such as a backup from another computer, stops working."
- **The writes**, each read-change-write as services 0.11 says, in a fixed order: the service's
  settings (with `enable` and the settings rows in one write), then the rows (3, 5). Each write is a
  line in the bar while it runs; a failure stops there, says what was saved, shows the server's
  message, and "Try again" retries from the failed write.
- Saved: one toast, the band, the pending mark beside each changed section's heading, and the
  picture's pending stroke. Refresh and leaving with changes ask first.

### 2.5 States

- **Loading**: the header's skeleton (the title is known), the answer as `PageAnswerHeadlineSkeleton`,
  three rows of the table.
- **The service's settings cannot be read**: services 0.3's Unknown sentence as the answer, with the
  server's message and "Try again"; no switch, no table. **The table's read fails**: in the table's
  place, services 1.5's sentence and "Try again"; the switch stays.
- **A normal user**: the "only administrators" page, unchanged (services 13.1).

---

## 3. SMB (`/services/smb`)

The question: can SMB clients open my folders, and which ones. The name is "SMB" (style guide
11.0); the copy below is the first pass's, and the build says it for the competent reader: the
answer is the status and the one count (2.1), and the save bar says what turning it off cuts.

- **The answer**:

| Case                        | Answer                                                                                                    |
| --------------------------- | --------------------------------------------------------------------------------------------------------- |
| Running, folders shared     | "Windows and Mac computers can open 3 shared folders: Photos, Music and Films."                           |
| Running, none shared        | "It is on, but no folder is shared this way yet."                                                         |
| Running, guests on a folder | adds, in the warning label: "Anyone on your network can open Public, without a password."                 |
| Off                         | "Off. No shared folder can be opened from Windows or Mac computers." (3 folders are set up for it: named) |
| On, not running             | Critical: "On, but not running. Windows and Mac computers cannot open any shared folder."                 |
| Turned on, not applied      | The pending mark and "It starts when you apply the pending changes."                                      |

- **The picture**: the cable picture (1.1), a screen to the NAS.
- **Shared folders** (2.2):

| Column          | Shows                                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Folder          | The shared folder icon, the name (the link), the description or "on Data drive" under it; the folder's state when not OK |
| Who can open it | "3 people", "Everyone", "Nobody yet" in the warning label, "Anyone on your network" in the warning label (shares 7.2)    |
| Address         | `\\nas\Photos` in mono with its copy button; the Mac form `smb://nas/Photos` under it, also with its copy button         |
| Recycle bin     | "Keeps 30 days", "Keeps until emptied", or nothing when off                                                              |
| (actions)       | A menu: Open, Copy the Windows address, Copy the Mac address, Empty the recycle bin… (opens the folder's page at it)     |

- **"Share a folder…"** (accent) opens a dialog listing the shared folders not yet shared this way, as
  choice rows with their storage; choosing one opens its page at its SMB section with the switch
  turned on as a change (handed over in memory, never in the address, UI-4).
- **Settings**: the Workgroup row (services 11.2's rule, hint and errors), counted by the save bar.
  Then one line: "Home folders, protocol versions and other options are in the classic interface."
  with its link.
- **Connected now**: one row with the connections icon, "See which computers are connected now" to the
  service's diagnostics page.
- **The 15-character name rule** (shares 4.4): the switch is unavailable with its sentence and
  link while the NAS's name is longer.

---

## 4. Linux sharing (`/services/nfs`)

The question: which computers can open which folders, without a password.

- **The answer**: "Linux computers and media players can open 2 shared folders: Media and Backup."
  then, in the warning label when any entry lets in any computer: "Any computer that can reach the NAS
  can open Backup." Off, not running, pending and unknown as 3, with services 0.3's NFS words. No NFS
  version chosen: the switch unavailable with services 1.2's sentence.
- **"NFS asks for no password."** Services 0.5's first sentence stays visible under the answer, once,
  with the open-door glyph (rethink 5.5, guest access), because it is what a person must know before
  letting anything in.
- **The picture**: the cable picture (1.1), a terminal to the NAS.
- **Shared with Linux and media players**, grouped by folder: the folder's row (icon, link, its
  addresses to copy: `nas:/export/Media` and, with an NFSv4 version on, "NFSv4 `nas:/Media`"), then one
  row per entry as a folder's page draws it ([redesign-shares.md](redesign-shares.md) 3.5): the NFS
  reach glyph (one screen, a bracket of screens, screens fading past the bracket), the words ("Only
  192.0.2.10", "Computers on 192.0.2.0/24", "Any computer" in the warning shape), "Read and change" /
  "Read only" as a segmented control, and "Remove". Services 0.5's notes stay on their entry (the
  no_root_squash warning, other NFS options). A classic value is shown as stored with "(set in the
  classic interface)" (services 22).
- **Changing an entry's access and removing an entry are changes in the save bar** ("Stops letting
  computers on 192.0.2.0/24 open Media."; the last entry of a folder adds "Media is then not shared with
  Linux computers at all."), in place of services 2.5's dialog, as on a folder's page.
- **"Share a folder…"** (accent) opens a dialog: the folder (choice rows, refused ones unavailable
  with services 0.10's reasons), then shares 3.5's "Which computers?" cards ("Computers on my home
  network" chosen, shares 7.4), then Read only / Read and change. "Add" puts the entry in the table as a
  new row, counted by the save bar; services 0.10's checks run then and again before the write.
- **Settings**: "NFS versions offered: NFSv3, NFSv4, NFSv4.1 and NFSv4.2." as a statement row, and the
  classic line with its link. "See what is shared now" to the diagnostics page.

---

## 5. The rsync server (`/services/rsync/server`)

The question: can other computers copy to and from this NAS, and which folders, for whom.

- **The answer**: "Other computers can copy to and from 2 shared folders with rsync: Backup and Media."
  / services 0.3's rsyncd words when off, not running, pending or unknown. "It listens on port 873."
  under it.
- **Not encrypted** (services 9.2): one line under the answer, the warning shape on the neutral
  surface, the open-lock glyph: "The rsync server does not encrypt. Files and passwords cross the
  network as they are. Use it only on a network you trust." with "Copy over SSH instead" to the SSH
  page. The picture's line carries "Not encrypted" too.
- **The picture**: the cable picture (1.1), another NAS to this one.
- **Folders offered** (2.2):

| Column              | Shows                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| Folder              | The icon, the name (the link to the folder's page), "Turned off for this folder" under it when so          |
| Address             | `rsync://nas/Backup/` in mono with its copy button                                                         |
| Other computers may | "Copy from it" / "Copy to and from it" / "Copy to it only (set in the classic interface)"                  |
| Sign-in             | The lock and "Name and password: backup"; "No password" with the warning icon and services 9.2's line      |
| Who may connect     | services 0.4's words ("Any computer with the name and password", "Only 192.0.2.10", "Any computer" warned) |
| (actions)           | A menu: Change…, Stop offering…                                                                            |

- **"Offer a folder…"** (accent) and **Change…** keep services 10's dialog and its rules, recomposed:
  the folder as choice rows; "Other computers may" as two choice cards ("Copy from it", "Copy to and
  from it", with 10.2's hint on the second); "Ask for a name and password" as a switch, on by default,
  its warning when off; the who-may-connect cards as on a folder's page. The dialog writes when its
  button is pressed, as today: it holds a password (services 0.8), which never waits in a save bar.
  **Stop offering…** keeps 10.4's dialog for the same reason when the folder has a sign-in, and for
  symmetry when it has none.
- **The save bar** (2.4) counts the switch only.
- **Settings**: "The port and other rsync server options are in the classic interface." with its
  link.

---

## 6. SSH (`/services/ssh`)

The question: who may sign in to the NAS itself, and how.

- **The answer**: "On. 2 people may sign in over SSH, lee and alex, with a key or a password, on port
  22." Off: "Off. Nobody can sign in to the NAS over SSH." Not running and pending as 3. Then, each in
  its family, the cases the form warns of today:

| Case                             | Said                                                                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| root may sign in with a password | Warning card: the root line ("Anyone who guesses it controls the NAS."), button "Turn off root sign-in" (a change) |
| The firewall blocks SSH          | Warning card: "The firewall blocks SSH for every computer." with "Open the firewall rules"                         |
| Nobody may sign in               | Warning label: "Nobody may sign in over SSH yet: allow it on a person's page." with "Choose people"                |
| Both ways of signing in off      | Warning label: "With both ways of signing in turned off, nobody can sign in."                                      |

- **The picture**: the cable picture (1.1), a laptop to the NAS, with commands on the cable; "Blocked"
  behind the firewall and "No way in" with both ways of signing in off.
- **Who may sign in** (2.2): the people in the SSH group as rows (the initials avatar, the name as the
  link to their page, their description), five then "and 3 more" with "See them all" to the Users list
  filtered to SSH. "Who may sign in is chosen on each person's page." under the heading. Nobody: a ghost
  avatar, the nobody sentence and "Choose people" (accent) to the Users list.
- **How people sign in**: two toggle cards side by side, each with its glyph and a switch: "With a key"
  ("A file on their computer proves who they are. There is nothing to guess.", with the keys hint and
  its Users link) and "With a password". Turning the password off with keys on shows the keys-only
  warning ("Check that yours is added before you apply.") in the card.
- **The root account**: a settings row with a switch, "Let the root account sign in", the hint, and the
  root warning in the warning shape beside it when turning it on is a change not yet saved
  (the stored case is said once, by the card at the top).
- **Connection**: Port (a number field four digits wide, its hint and errors), "Allow port forwarding"
  and "Compress data" as settings rows. "Advanced" stays a disclosure with the extra lines and their
  warning; its label counts the lines set.
- **One save bar** (2.4) replaces the form's Save and Discard; the pending-on-arrival note becomes the
  pending mark and "Saved settings are waiting to be applied." under the answer.

---

## 7. Copy jobs (`/services/rsync`)

The question: which copies does the NAS make, of what, to where, and when (services 3).

- **Title** "Copy jobs", the copy job icon (folder, arrow, folder) on its plate, "rsync" under it.
  **The summary line** answers first:
  - "**3 copy jobs.** 2 run on a schedule, 1 only when started here."
  - In the warning label when any: "1 also deletes files at its destination: Media to Backup." and
    "1 does trial runs only, so it copies nothing yet." each name a link.
  - In the critical label when a job's shared folder cannot be reached: "Photos to backup.example.org
    cannot run: Photos's drive is not mounted."
  - Services 3.2's log line stays, under the summary: "This page cannot tell whether a job's last run
    worked. Each run's output is in the Rsync jobs log." with "Open System logs". Unknown is never
    drawn as OK.
  - "Read at" and Refresh.
- **"What is a copy job?"** as a disclosure holding services 0.1's term sentence, with "It keeps one
  copy, not earlier versions" in it, as the intro paragraph goes.
- **Pending**: services 3.2's line ("Copy jobs cannot be started here until the pending changes are
  applied.") stays, under the summary, in the pending family.
- **The toolbar**: "Add a copy job" (accent, its icon), the search field (names, folders, computers),
  the quick filters ("All 3", "On a schedule 2", "Also deletes 1", "Trial runs only 1", each only when
  it has any).
- **One table, grouped by where the copies go**: "To other computers", "Within this NAS", "From other
  computers" (only the groups that have jobs), by name in each:

| Column           | Shows                                                                                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Job              | The job's name as the link (services 0.2), the pending mark; under it `CopyPicture size="row"`: [Photos] → [backup.example.org]           |
| When             | Services 0.7's words, "(NAS time)" when the zones differ; "Only when started here" in muted text; "Trial runs only" with the warning icon |
| Files only there | "Kept"; "Deleted" with the warning icon and word (services 0.6, extra options included)                                                   |
| This session     | While it runs here: "Running" with the elapsed time; then "Finished" or "Failed" with its icon; empty otherwise                           |
| (actions)        | A menu: Run now…, Open, Change…, Delete… (services 3.2, with 7.1's reasons as the items' descriptions)                                    |

- **The remote side's address** (mono, middle-truncated, with copy) and how it signs in ("SSH key
  example-key", "rsync sign-in backup") show at once in the row (style guide 11.0, rule 2).
- **No job yet**: a ghost `CopyPicture` (a folder → another drive), "No copy jobs yet. A copy job keeps
  a second copy of a shared folder, on another drive of this NAS or on another computer." and "Add a
  copy job" (accent).
- The footer keeps its classic line. On a narrow screen the table stacks (style guide 5.2), the copy
  picture on its own line.

**The tabs go.** Copy jobs and the rsync server are two menu items under Services (10), so the
"Rsync" page with two tabs is no longer needed: each page has its own title and question.

---

## 8. A copy job's page (`/services/rsync/jobs/$job`)

The question: what does this job copy, where, when, and did it run now.

### 8.1 The header

```
 Copy jobs                                                ┌──────────────────────────────────┐
 [⇢] Photos to backup.example.org                         │  [CopyPicture, large]            │
                                                          │  Photos ──⏱ Sun 01:00──▶ backup  │
 Copies the files of Photos from this NAS to              └──────────────────────────────────┘
 /srv/copies/photos on backup.example.org,
 every Sunday at 01:00. Files only there are kept.
 [Run now…]   Read at 08:57 PM  Refresh
 Run it now  What it copies  How it signs in  Delete
```

- Breadcrumb "Copy jobs"; the title the job's name with the copy job icon on its plate; the note under
  it when the name is not the note.
- **The answer** (a job has no status, services 0.3): services 0.6's direction sentence at the answer
  size with the words "from" and "to", then the schedule in 0.7's words, then what happens to files only
  at the destination: "Files only there are kept." or, with the warning icon, "Each run deletes the
  files in Backup that are not in Media." Trial-only: "It does trial runs only, so it copies nothing
  yet." Not applied: the pending mark and its sentence.
- **"Run now…"** under the answer in the accent: running the job is this page's main action. It is
  unavailable with services 7.1's reasons beside it.
- **The picture** beside the answer at 1024px and wider, under it below that.

### 8.2 What to do now

Services 4.2 item 3's cases as the pages' card (the warning or critical family's ground, an `h2`, the
step and its button): trial runs only ("Turn the job on…", accent), not applied ("Apply the pending
changes before the job can run."), a folder that cannot be reached (its link).

### 8.3 Run it now

Services 7 unchanged in its rules and dialogs. While the run is in this session: the task's heading
with its state and elapsed time, the copy picture's files travelling along its line, and the
`TaskLog` (follows the tail, copy, download, Stop). The result sentence of services 7.3 under it. When
nothing has run here: one line, services 4.2's "This page cannot tell whether its last run worked."
with the log link.

### 8.4 What it copies

The job's settings as the add form's questions, so a job is changed with what it was made with (9):

1. **From** and **To**: statement rows, each with its plate glyph, the folder or the remote address,
   and "Change…". Changing a side opens that question in place (9's cards and fields).
2. **Files only at the destination**: 9's two cards, "Keep them" / "Delete them". The stored one is
   chosen.
3. **When**: the schedule field (services 5.2 field 6), a schedule that fits no choice opening on
   Custom (services 6).
4. **Email the output** and **Note** as settings rows.

### 8.5 One save bar, and when it must try first

Every change in 8.4 is counted by one save bar. Services 6 decides what the save does:

- **Only When, Email or Note changed**: "Save" writes the job (read-change-write) to the band, as
  today.
- **A side, the direction, or deletion turned on**: the bar says "These changes need a trial run
  before the job runs again." and its button is "Save and try it". Pressing it runs services 5.6's
  steps in a panel that opens over the bar (the add form's run, 9.4), with services 5.1's pre-flight
  first; the trial result and "Turn the job on…" follow there, with 5.7's dialogs unchanged.
- **Deletion turned off**: "Save", with "Files the job deleted before stay deleted." in the bar.
- **A job that signs in with a password**: the bar shows one password field before its button,
  services 0.8's sentence as its label; it is never filled and is cleared after the request.

### 8.6 How it signs in

For a remote side only: a row with the key glyph, "The SSH key example-key" and "Show its public key"
(the key in mono with its copy button), or the rsync sign-in ("A password: Set"). Services 4.2's
words for an unreadable key list stay.

### 8.7 Delete

The row form after the divider: the trash-with-lines icon, "Delete this copy job", services 8's
sentence ("The files it copied stay in Backup, and Media is not touched."), "Delete…", unavailable
while it runs here. The dialog is services 8's, unchanged, with `CopyPicture` in it: the line struck,
both ends drawn kept.

---

## 9. Add a copy job (`/services/rsync/jobs/add`)

The form pattern as Add storage and Add a shared folder built it: the questions on the left, the rail
with `CopyPicture` (live) and the summary on the right, the run in the rail. Services 5 holds every
rule: the pre-flight (5.1), the side fields and their checks (5.3), the deletion warning (5.4), the
steps (5.6), the trial result and turning on (5.7), the failures (5.8).

| #   | Question                                  | Controls                                                                                                                                                                                                               | More options           |
| --- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| 1   | **What should be copied?**                | Two cards: "A shared folder on this NAS" (chosen), "A folder on another computer". Then the shared folders as choice rows with their storage and a space bar; or 5.3's computer fields                                 |                        |
| 2   | **Where should the copy go?**             | The same two cards; "A folder on another computer" unavailable while question 1 is remote, with 5.3's reason. Choice rows put drives other than the source's first: a copy on the same drive dies with it              |                        |
| 3   | **What about files that are only there?** | Two cards: "Keep them" (chosen: "Files already in Backup stay. Files with the same name are replaced by the version from Media.") and "Delete them, so Backup is an exact copy" (the warning shape, 5.4's three lines) |                        |
| 4   | **When should it run?**                   | The schedule field as built (services 5.2 field 6), "Every day at 03:00" chosen (services D4), `DayChoice` for weekdays and days of the month                                                                          | Email the output, Note |

- **The remote side** (5.3): "How the NAS reaches it" as two cards, "Over SSH, with one of the NAS's
  keys" (chosen) and "Through its rsync server" (its no-encryption line in the warning shape); then
  the fields, each sized to its content: Computer, Port, Sign in as, Folder, Key (choice rows by comment,
  the public key one disclosure away with its copy button) or Password.
- **The direction is never a position alone** (services 0.6): the rail's sentence says "from" and "to",
  and the picture labels "This NAS".
- **The summary** in the rail, live (services 5.5's items): the direction sentence; "When: every day
  at 03:00 (NAS time)."; with deletion, the warning-shape item; for a remote side the sign-in line and
  the no-encryption line; "The output is emailed after each run." when on; and "Saving runs a trial
  first: you see what it would copy and delete before it changes anything." The separate "Review the
  job…" step goes: the summary is always in view, as on every add form since Add storage.
- **The action bar**: "Save and try it" (accent), and "Save and turn on" (neutral) only when nothing
  is deleted (services P7).
- **The run** in the rail: services 5.6's steps as `RunSteps`; the trial's output on the terminal
  pair under them; **the trial's result** as services 5.7 says, with the picture's destination files
  struck once per listed deletion (up to five glyphs, then the count). Then "Turn the job on…"
  (accent), "Change the job" and "Leave it for trial runs". The typed confirmation of 5.7 is unchanged.
- **The end**: "Media to Backup is on" with its schedule, "Run it now…" (accent) and "Open the job".
- Reached from a folder's page's "Keep a copy of this folder…" with question 1 chosen, as built.

---

## 10. Navigation

The Services group's items say what each does, with the technical name second (rethink N5), and copy
jobs and the rsync server become two items (7):

| Today    | Becomes                       | Route                    |
| -------- | ----------------------------- | ------------------------ |
| NFS      | Linux sharing (NFS)           | `/services/nfs`          |
| Rsync    | Copy jobs (rsync)             | `/services/rsync`        |
| Rsync    | Rsync server                  | `/services/rsync/server` |
| SMB/CIFS | Windows and Mac sharing (SMB) | `/services/smb`          |
| SSH      | SSH                           | `/services/ssh`          |

Ordered by how often a home NAS needs each: Windows and Mac sharing, Linux sharing, Copy jobs, Rsync
server, SSH. The command palette finds each by both names. Routes do not change.

---

## 11. States the prototypes show

- **Pictures**: the cable picture for each service in each state it can have; the copy picture for a local, a push and a pull job,
  keeping and deleting, off, trial-only, a folder gone, running; at 390px.
- **Windows and Mac sharing**: running with folders (one with guests); off with folders set up; on and
  not running; nothing shared yet; changes not saved (turned off, the workgroup) in the save bar.
- **Linux sharing**: on with entries (one any computer, one classic value); the Share a folder dialog;
  an entry removed in the save bar; off.
- **The rsync server**: on with two folders (one without a password); off; the Offer a folder dialog.
- **SSH**: on with people; root with a password; nobody may sign in; keys only, not saved; off.
- **Copy jobs**: three jobs in their groups (one deleting, one trial-only, one running here); a job's
  folder not mounted; pending; no job yet.
- **A copy job's page**: a push job; running now with output; a deleting job; trial runs only; a side
  changed in the save bar ("Save and try it").
- **Add a copy job**: empty; a local job filled; a remote SSH job; deletion chosen; the trial's result
  with deletions; the end. 1280 and 390, dark and light.

---

## 12. What the build changes besides the composition

- `CopyPicture` moves into the library with stories and the axe check (the service pages reuse
  `ServicePicture`);
  `CopyDirection` is replaced by `CopyPicture size="row"` where it is used.
- The service pages' save bar is one shared organism (`ServiceSaveBar`), on `FolderSaveBar`'s pattern.
- The services' browser tests and `e2e/vm/services.vm.spec.ts` follow the new pages.

---

## 13. For the owner to agree

1. **Turning a service off is a switch and the save bar**, not a dialog (2.4). The bar names what is
   cut. It replaces services P17's confirmations and shares 5's, as stopping a folder's share already
   did (shares 7.5). Nothing on a disk changes, and the band's Undo takes it back.
2. **Linux sharing's entries are changed in their rows** (4): access as a segmented control and Remove
   as changes in the save bar, as on a folder's page, in place of services 2.5's "Stop letting them
   in" dialog. New entries start at "Computers on my home network" (shares 7.4).
3. **The rsync server's dialogs stay dialogs** (5): they hold a password, which never waits in a save
   bar (services 0.8, UI-6).
4. **Copy jobs and the rsync server become two menu items**, and the Services items get plain names
   with the technical name second (7, 10). The routes do not change.
5. **Add a copy job loses its "Review the job…" step** (9): the summary is live in the rail, as on
   every other add form, and "Save and try it" stays the default.
6. **A job's page changes in place with one save bar** (8.5): the bar says when a change needs a trial
   run, and runs it there.
7. **Fewer words** (2.0, owner 2026-12-10): one-time explanations behind the (i), the cable picture
   in place of the door, no jump links or "Read at" lines.
