# Shared folders: design spec (redesign step 5)

Status (2026-12-06): **agreed by the owner** (journal, 2026-12-06), with the five points of 7, and **built**; what the build settled is in the journal (2026-12-06). The prototypes:
`/ui/lab?screen=shares-pictures`, `screen=shares-folder` (a folder's page in its states and
dialogs), and the two the owner approved on 2026-11-28, `screen=add-folder` (Add a shared folder)
and `screen=folders-table` (the list). Section 7 lists what the owner is asked to agree.

Scope: `SharedFoldersPage`, `SharedFolderPage`, `AddSharedFolderPage` and what they compose. Home
folders (`/usermgmt/settings`) are a users page and move with users and groups. No contract change
and no new backend method. The rules stay as they are in [phase-5-shares.md](phase-5-shares.md) and
the NFS section of [phase-5-services.md](phase-5-services.md) 2: the words (0.1), a folder's state and
the worse of it and its file system's (0.3), what access stores and means (0.4), names and paths (0.5),
which file systems can hold a folder (0.6), what uses a folder (0.7), the pending rules (0.8), the
refusals (0.9), read-modify-write (0.10), every pre-flight, step and failure of the add flow (6), the
delete blockers and both deletes (8), and the NFS client forms and warnings (services 0.4, 0.5). What
changes is the composition, the order, the picture, how a folder's page saves, and the shape of each
confirmation.

Sources: [redesign-rethink.md](redesign-rethink.md) 2.2 and 2.3 (the critique), 3.11 ("Add a shared
folder", "A shared folder's page"), 4.9 ("Shared folders"), 5.3 (the shared folder icon: a folder with
an outward ribbon), 5.5 (the lineage strip, NFS reach, guest access, delete picture); the lab's
`add-folder` and `folders-table` prototypes, approved 2026-11-28; the ZFS and RAID pages, whose header,
answer, jump links and "What to do now" this reuses; style guide 5.2, 5.4 and 10.

---

## 0. What the person needs from a shared folder

The person has one question, asked three ways: **can my computers open it?** Which computer, who
signs in, and where the files are kept all feed that answer. Today the page says it in four places
that do not meet: a fact card, an access grid with 21 buttons per screen, a sharing fact list and an
NFS block, each with its own save. A folder whose drive is not mounted said OK twice.

The redesign draws the answer once, as a path, and uses that drawing everywhere:

**The reach picture.** Left to right: the storage the files are kept on → the folder → the ways in
(Windows and Mac, Linux and media players) → the people who may open it. Where the path breaks, the
picture cuts the line at that place and names the break: "Not mounted", "Off for the whole NAS",
"Not running", "Nobody yet". So "why can't my laptop open Photos?" is answered by where the line
stops, before any word is read.

A pro gets the same page denser: the access table with search and bulk set one press away, the
addresses to copy at the top, the full path and the folder on the drive in the details, and the
keyboard path of rethink 3.10.

---

## 1. The reach picture

`ReachPicture`, a new molecule grown from the lab's `FolderPicture` (the Add a shared folder rail).
JSX from props (UI-2), `aria-hidden`: the answer and the sections say everything it shows.

```
  ┌────────┐        ┌────────┐       ┌──────┐
  │  [fs]  │────────│ [fold] │──╮────│ [WM] │──╮       (al)(sa)(ro)
  └────────┘        └────────┘  │    └──────┘  ╰─────    3 people
  Data drive          Photos    │   Windows and Mac      2 change, 1 reads
  1.4 TiB free                  │    ┊ ‥ ┊
                                ╰ ‥ ┊[Lx]┊
                                     Linux, players
                                     Not shared
```

- **Four columns**: the storage (the file system icon on its plate, its name, "{{free}} free"), the
  folder (the shared-folder icon on a larger plate, its name), the two ways in (their service icons),
  and the people (up to three avatars by initials, then the count, then "2 change, 1 reads").
- **A way in that is not used** is drawn dashed and faint, with "Not shared" under it. Its lines are
  tracks only.
- **Breaks** cut the line where the path stops: a gap with a small mark in the stroke of its status
  and one or two words over it:

| Where                    | When                                                                                   | Drawn                                                                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Storage → folder         | 0.3 Critical: the file system is not mounted, gone, or the folder is missing or a file | The line cut, the critical mark, "Not mounted" / "Drive gone" / "Folder missing" / "A file, not a folder"; everything after it faded |
| Folder → Windows and Mac | Set up, but Windows and Mac sharing is off for the NAS                                 | The way's node dashed in the muted stroke, the line cut with the muted mark, "Off for the whole NAS"                                 |
| Folder → Windows and Mac | Sharing on but not running (0.3 Critical)                                              | The line cut, the critical mark, "Not running"                                                                                       |
| Way → people             | Shared, guest access off, nobody has access                                            | The people slot an empty dashed ring, "Nobody yet" in the warning label                                                              |
| Any line                 | A change saved and not applied                                                         | The line drawn in the pending stroke, "Not applied yet" under the node, in the pending label                                         |

- **Guest access on**: a dashed ring in the warning stroke round the people, and "and anyone on your
  network" under the count. It is a choice, not a fault, so nothing is cut.
- **Sizes**: `size="large"` on a folder's page (beside the answer, on its plate) and in the add rail;
  the list does not draw it (its "Reached by" words say the same in a row).
- **Motion**: the lines draw along their length when a switch or a save turns them on (the lab's
  `Line`); after a save that applies, one light runs once from the storage to the people. Reduced
  motion: lines and nodes crossfade.

---

## 2. The shared folders list

The approved `folders-table` prototype (rethink 4.9), with what the ZFS and RAID lists added since:

- **Title** "Shared folders", the shared folder icon on its plate. **The summary line** answers first:
  - all reachable: "**4 shared folders.** 3 are shared with Windows and Mac computers, 1 is not
    shared."
  - one not: "**1 of 4 shared folders cannot be reached.** Films: its drive Media drive is not
    mounted." in the critical label, then the rest.
  - "Read at 08:57 PM" and Refresh beside it.
- **The intro paragraph and the search quirk paragraph go.** "What is a shared folder?" stays as one
  disclosure.
- **The toolbar**: "Add a shared folder" (accent, with its icon), then the search field, the quick
  filters ("All 4", "Cannot be reached 1", "Shared 3", "Not shared 1") and "Technical columns".
- **One table, problems first** (status, then name), grouped by storage when there are two or more:

| Column          | Shows                                                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Folder          | The shared-folder icon, the name (the link to its page), the description or "on Data drive" under it                                 |
| Status          | OK in muted text; Critical with its icon, word and 0.3's reason ("Its drive is not mounted")                                         |
| Reached by      | The service icons with words, "Windows and Mac", "Linux"; "Guests too" under them when guest access is on; "Not shared" when neither |
| Who can open it | "3 people", "Everyone", "Nobody yet", "Anyone on your network" (7.2)                                                                 |
| Storage         | The file system's name with a 60px space bar and "1.4 TiB free"                                                                      |
| (actions)       | A menu: Open, Copy the Windows address, Copy the Mac address, Remove, keep the files…, Delete with its files…                        |

- **Technical columns** add Folder on the drive and Full path (middle-truncated, with copy).
- **No folder yet**: a ghost folder on a ghost drive, "No shared folders yet. A shared folder is a
  folder your computers can open over the network." and "Add a shared folder" (accent). With no
  storage that can hold one, the link "Add storage first" instead (0.6).
- **Unfinished work** (old 1.5) keeps its words. The classic-interface footer keeps its one line.
- On a narrow screen it stacks as every table does (style guide 5.2). 140 folders page by 25 as built.

The lab prototype's row checkboxes and bulk actions are **not** built in this slice: the only bulk
action the prototype had, "Stop sharing", is one write per folder with its own refusal, and nobody
asked for it. Rethink 4.9's bulk row waits until someone does.

---

## 3. A shared folder's page

The question: can my computers open it, who can, and where are its files.

### 3.1 The header

```
 Shared folders                                          ┌──────────────────────────────┐
 Photos                                                  │                              │
 On Data drive (EXT4), 1.4 TiB free. Family pictures.    │      [ReachPicture, large]   │
                                                         │                              │
 ✓ OK  Windows and Mac computers can open it.            └──────────────────────────────┘
       3 people may: 2 can change files, 1 can read.
 From Windows  \\nas\Photos  ⧉     From a Mac  smb://nas/Photos  ⧉
 Who can open it  Windows and Mac  Linux  Details  Delete
```

- Breadcrumb "Shared folders"; the title the folder's name; the secondary line "On {{storage}}
  ({{type}}), {{free}} free." and the description after it when there is one.
- **The answer**: the worse of the folder's and its file system's state (0.3), its icon and word, and
  one sentence at the answer size:

| Case                                          | Answer                                                                                                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| OK, shared, someone has access                | "Windows and Mac computers can open it. 3 people may: 2 can change files, 1 can read." (and "Linux computers at 192.0.2.0/24 can too." when NFS is on) |
| OK, not shared                                | "Its files are kept on Data drive, but no computer can open it yet."                                                                                   |
| OK, shared, guest access on                   | "Anyone on your network can open it, without a password."                                                                                              |
| OK, shared, nobody has access (set elsewhere) | Warning: "It is shared, but nobody can open it yet."                                                                                                   |
| Critical, 0.3                                 | "No computer can open it: its drive Media drive is not mounted." (each of 2.4's causes, one sentence)                                                  |
| SMB on but not running                        | Critical: "Windows and Mac computers cannot open it: Windows and Mac sharing is not running."                                                          |
| Set up, SMB off for the NAS                   | "It is set up for Windows and Mac computers, but sharing is off for the whole NAS."                                                                    |
| Saved, not applied                            | The pending mark and "Your changes reach computers when you apply them." after the sentence                                                            |

- **The addresses**, only when it can be opened from Windows and Mac now: both forms in mono, each
  with its copy button, on one line (two on a narrow screen). "If a computer cannot find nas, use the
  NAS's network address in place of the name." moves into a (?) beside them.
- **The picture** to the right at 1024px and wider, under the answer below that, on its plate.
- **Jump links** to the sections. "Read at" and Refresh sit under the answer, as the pool's do.

### 3.2 What to do now

Only when old 2.4 says so, as RAID's and ZFS's: the critical or warning family's ground with its icon
and an `h2`, old 2.4's words, and numbered steps that end in their buttons ("1. Connect the disk that
holds Media drive. 2. Open Media drive and mount it. [Open Media drive]"). Old 2.4's last two cases
(Windows and Mac sharing off, not running) are said by the answer and the Windows and Mac section,
so they leave this card.

### 3.3 Who can open it

The add form's question, the same pieces, so a folder is changed with what it was made with:

1. **Three cards**: "Everyone here can read and change files" ("That is all 6 people who use this
   NAS."), "Everyone can read; some can change", "Only the people I choose". The card that matches the
   stored entries is chosen; entries that match neither of the first two choose the third.
   Choosing a card changes the rows below; the rows are what is saved.
2. **The people picker** (the lab's `AccessRows`, into the library as `PeoplePicker`): groups first,
   each saying who is in it ("family: alex, sam, robin"), then people, each a row with an avatar, the
   name, one line (the description, or 0.4's group line "Also gets Read and change through family"),
   and one segmented control: Read and change, Read only, No access (Blocked only on a row stored as 0,
   0.4). A changed row gets the "Changed" word and the control edge. Keys 1, 2, 3 on a focused row.
3. **"Show as a table"** switches to the built `AccessGrid` with search, Show and "Set all shown to"
   (old 3.2), for many accounts. More than 12 people and groups open it as the table.
4. Guest access on: one line, warning shape, neutral: "Guest access is on, so anyone on your network
   can open it. No access does not keep anyone out." with the link "Change it under Windows and Mac".
5. Stale entries (0.4): its sentence under the rows.
6. "Why can someone still not open it?" as a disclosure: old 3.1's file-permissions sentence and its
   classic link.

### 3.4 Windows and Mac

Settings rows (foundation 11), not a form that opens:

| Row                                               | Control | Shown                                                                                                                                                                                                                                                     |
| ------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Share with Windows and Mac computers**          | Switch  | Always. Its line: "It opens in File Explorer and Finder." With SMB off for the NAS: "Windows and Mac sharing is off for the whole NAS. Saving turns it on." With a NAS name over 15 characters the switch is unavailable with old 4.4's sentence and link |
| Show it in the network list                       | Switch  | While shared. Old 4.3's hint                                                                                                                                                                                                                              |
| Read only for everyone                            | Switch  | While shared. Old 4.3's hint                                                                                                                                                                                                                              |
| Let in anyone on your network, without a password | Switch  | While shared, after a gap. When on: rethink 5.5's guest picture (an open door) beside old 4.3's warning lines, in the warning shape on the neutral surface                                                                                                |
| Set in the classic interface                      | Text    | Old 4.2's "Other options" line, when it applies                                                                                                                                                                                                           |

Turning the share off is "Stop sharing" (old 4.5): the switch goes off as a change, and the save bar
says what it does ("Stops sharing Photos with Windows and Mac computers. The files stay."). No
dialog: nothing on the disk changes, it reaches nobody until Apply, and Undo takes it back (old D10's
reasoning, now for the share too). Options set in the classic interface are named in that line when
they would be lost (old 4.5, item 3). A share turned off for this folder in the classic interface
shows the switch off with "Turned off for this folder in the classic interface."

### 3.5 Linux and media players

The built NFS section (services 2) as settings rows:

- **Share with Linux computers and media players**: a switch. Off with no entry: "Not shared."
- On with entries: one row per entry, the NFS reach glyph (rethink 5.5: one screen, a row of screens
  in a bracket, screens fading past it) beside its words ("Computers on 192.0.2.0/24", "Only
  192.0.2.10", "Any computer" in the warning shape), "Read and change" or "Read only" as a segmented
  control, and "Remove". Under them "Let in more computers…".
- Turning the switch on with no entry opens the question in place: "Which computers?" as three cards,
  "Computers on my home network (192.0.2.0/24)" chosen (7.4), "One computer" with its field under the
  card, and "Any computer" with services 0.5's warning; then Read and change / Read only.
- The address for every computer let in, with copy, under the rows (services 2).

### 3.6 The other sections

1. **Copies**: the built "Keep a copy of this folder…" line, as a row with the copy job icon.
2. **Details**: the facts that were the summary card: the storage (linked), the folder on it ("The
   whole file system" when it is), the full path with copy, the description with "Edit" (now a field
   counted by the save bar, 3.7), "Why can't I rename it?", and **Used by** (old 2.5) when anything
   besides its own shares uses it.
3. **Remove or delete** after the divider (3.8).

### 3.7 One save bar for the page

Every change on the page (access rows, the Windows and Mac rows, the Linux rows, the description)
is counted by one save bar, sticky at the foot of the page while anything is changed (rethink 3.11):

```
 3 changes: access for alex and sam, Windows and Mac sharing turned on      [Discard]  [Save 3 changes]
```

- **Save** re-reads what 0.10 asks, checks 0.9 across the whole result, then writes in this order:
  the description, access (`setPrivileges`), Windows and Mac (`SMB.setShare`, and `SMB.setSettings`
  when the NAS's sharing is off), Linux (`NFS.setShare` / `NFS.deleteShare` per entry). Each write is
  a line in the bar while it runs. A failure stops there: what was saved is said as saved, the rest
  stays changed, the server's message is shown, and "Try again" retries from the failed write.
- **0.9 across the page**: sharing with Windows and Mac while nobody has access (guest access off)
  is refused in the bar, "Choose who can open Photos first.", with "Who can open it" marked as the
  error summary does. Nothing is granted for the person (7.3).
- Saved: one toast, "Photos saved. Apply the changes to reach your computers.", the band, the pending
  marks beside each changed section's heading, and the picture's pending stroke.
- Refresh and leaving the page with changes ask first (old 2.8).
- The delete section is not counted: its actions are dialogs.

### 3.8 Remove or delete

Two rows, each an icon, a title, one sentence and its button (rethink 3.11):

- **Remove, keep the files** (unlink icon): "The files stay on Data drive. Only this NAS's setting
  goes." [Remove…]
- **Delete with its files** (trash with lines, the warning shape): "Every file in Photos is deleted
  from Data drive. This cannot be undone." [Delete…]

Each is unavailable with old 8.1's blockers in words beside it. "It is shared with Windows and Mac
computers" now says "Turn off sharing with Windows and Mac above, save and apply." since the share is
a switch.

**The dialogs** (old 8.3, 8.4, words unchanged) gain the delete picture: the folder on its storage,
with what goes struck through. Remove: the ways in struck, the files kept ("Kept on Data drive").
Delete: the folder and its files struck, the storage left. Delete keeps the typed name, focus on
Cancel, Enter does nothing, and "Remove and keep the files instead".

---

## 4. Add a shared folder

Built from the approved `add-folder` prototype in the form pattern as Add storage built it: the
questions on the left, the rail with `ReachPicture` and the summary on the right, the run in the rail.

| #   | Question                         | Controls                                                                                                                                                                            | More options                                |
| --- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| 1   | **What is it called?**           | Name, focused, 0.5's rules as they type. "Computers show the folder by this name. It cannot be changed later."                                                                      | Description                                 |
| 2   | **Where are its files kept?**    | A statement row with one storage; choice cards with a space bar each when several, most free first, the system drive last, those that cannot hold one unavailable with 0.6's reason | "Folder on the drive" (the name by default) |
| 3   | **Who can open it?**             | 3.3's cards and picker, the same component                                                                                                                                          | "Show as a table"                           |
| 4   | **How will computers reach it?** | Two toggle cards: Windows and Mac (on), Linux and media players (off; on asks 3.5's "Which computers?")                                                                             | Network list, read only, guest access       |

- **Defaults** (rethink 3.4): the mounted, OK storage with the most free space, not the system drive;
  "Everyone here can read and change files" when there are 10 people or fewer, otherwise "Only the
  people I choose" with nobody chosen; Windows and Mac on; guest access off.
- **The summary**: "Makes **Photos** on **Data drive** (1.4 TiB free).", "**6 people** can read and
  change files. Nobody else can open it.", the two addresses with copy, "Turns on Windows and Mac
  sharing for the whole NAS." when it is off, "Takes effect when you press **Create Photos**."
- **The action bar**: "Create Photos" (accent); before a name, "Create shared folder", which shows the
  error summary.
- **The run** (old 6.4's steps) in the rail; failures keep old 6.6. **The end**: "Photos is ready" with
  the addresses to copy, "Open Photos" (accent) and "Add another shared folder".
- Flow A's handover from a file system (old 6.7) chooses that storage, as built.

---

## 5. States the prototype shows

- Pictures: shared to Windows and Mac and Linux; not shared; not mounted; off for the NAS; not
  running; nobody yet; guests; pending; at 390px.
- A folder's page: shared and OK; not shared yet; its drive not mounted; Windows and Mac sharing off
  for the NAS; changes not saved (the save bar), with nobody chosen while shared (the refusal); guest
  access on; the Remove dialog; the Delete dialog. 1280 and 390, light and dark.
- The list and Add a shared folder: the approved prototypes, `folders-table` and `add-folder`.

---

## 6. What the build changes besides the composition

- `ReachPicture` and `PeoplePicker` move into the library with stories and the axe check; the lab's
  `FolderPicture` and `AccessRows` go.
- The browser tests of `shares.spec.ts` and the VM's `shares.vm.spec.ts` follow the new pages.
- The list reads the access of each folder it shows (7.2).

---

## 7. For the owner to agree

1. **One save bar for a folder's page** (3.7), as the rethink proposed. It replaces the four save
   moments (description, access, the SMB form, the NFS form). The writes run in a fixed order and a
   failure says what was saved.
2. **The list reads who can open each folder** (rethink decision 4): one `ShareMgmt.getPrivileges` per
   folder on the page being shown (25 at most), four at a time, cached for the session. Without it the
   column cannot exist. They are reads, so UI-4 is untouched.
3. **Sharing never grants access for the person.** The rethink suggested that turning on the share with
   nobody given access sets "Everyone here" and says so. This spec refuses the save instead and marks
   "Who can open it" (3.7), because a switch about computers should not decide who may open the files.
4. **Linux starts with "Computers on my home network"** (3.5, 4), as the rethink and the approved add
   prototype show, where the services slice chose "One computer" (its P10). The range is the NAS's own
   interface's network, said in the card, so the person sees what is let in.
5. **Stopping a share is a switch, not a dialog** (3.4): the switch, the save bar's sentence and Undo
   replace old 4.5's dialog. Delete keeps both its dialogs.
