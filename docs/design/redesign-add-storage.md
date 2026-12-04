# Add storage and the file systems list: design spec (redesign step 5)

Status (2026-12-04): **agreed; being built.** The owner saw the lab prototypes (`screen=add-storage`
and `screen=fs-table`, plan step 6) and agreed the erase confirmation of 1.5 (rethink section 0,
decision 6; journal, 2026-12-04).

Scope: `AddStoragePage`, `AddStorageDecisions`, `AddStorageRun`, `FileSystemsPage` and what they
compose. No contract change and no new backend method. The flow's safety rules stay as they are in
[phase-5-filesystems.md](phase-5-filesystems.md) 6 and 7: which devices are offered and in which
group (6.3, the stricter list wins, fail closed), the pre-flight (6.2), the steps and their failures
(6.6, 6.7), and the typed confirmation of every device name (6.5, 7.2). What changes is the
composition, the order of the questions, the pictures, where the summary lives and the confirmation's
shape.

Sources: [redesign-rethink.md](redesign-rethink.md) 2.2 (the critique of Add storage), 3 (the form
pattern), 3.11 ("Add storage and Create a RAID array"), 4.9 ("File systems"); the lab's
`add-folder` prototype, which the owner approved on 2026-11-28; style guide 5.4 (destructive
confirmation) and 10 (the generated look).

---

## 1. Add storage

### 1.1 What the person is doing

They have a disk and want space for shared folders. They know the disk by what it is (the new 4 TB
drive, the old SSD from the laptop), not by `/dev/sdc`. What they cannot see on their own: that
"empty" still means erased, and that combining disks is a choice made here.

### 1.2 One flow, not two

"Add storage" and "Combine disks (BTRFS)" become one form. Its first question asks how many disks
("One disk" or "Several disks, combined"), as choice cards. `/storage/filesystems/add-multi` stays
as an address and opens the form with "Several disks" chosen. The file systems page loses its second
button.

### 1.3 The questions

Title: **Add storage**, with the storage icon on its plate. One line under it: "Turn a disk into
space for shared folders."

| # | Question | Controls | More options |
| --- | --- | --- | --- |
| 1 | **Which disk?** / **Which disks?** | Two choice cards: "One disk" and "Several disks, combined" (the second unavailable, with "Needs 2 disks that can be used" when fewer are offered). Then the offered devices as **drive cards**, one card per device: the disk drawn as its kind (`DrivePicture`, the kind from the drive-kind store, a plain disk when unknown), the size large, the model, the device in mono, the serial number small. Radio cards for one disk, checkbox cards for several. Groups in 6.3's order, each a short heading: "Empty", "RAID arrays", "Holds something: erased if you choose it" | "Disks that cannot be used (3)": the existing disclosure, each with its blocker sentence |
| 2 | **How should they be combined?** (several only) | The four ways as choice cards, each with the arrangement glyph, the usable space for the chosen disks ("About 8.0 GiB to use of 24.0 GiB") and what one failing disk does ("Keeps working if a disk fails" or, in the warning shape, "One failing disk loses everything"). Mirror is recommended. A way that needs more disks stays visible, unavailable, with "Choose 2 more disks" | none |
| 3 | **How should it keep files?** | One disk: a statement row, "Standard (EXT4). Works well for almost everything." with a "Change" button. Change opens the other three formats as cards (XFS, BTRFS, F2FS) with 6.4's lines. Several disks: a statement without Change, "Combined disks use BTRFS" | "More options: tags, warning level", with "1 changed" when either is not the default |

Tags and "Warn when it is this full" leave the first view, as the rethink's 2.2 asked. Their fields,
defaults and hints are 6.4's (A3, A4), sized to their content (owner decision 5).

A device handed over from a disk's page is chosen as before (only when it is still offered).

### 1.4 The outcome rail

Sticky beside the questions at 1024px and wider; a bottom bar with "Review" below that (3.7).

**The picture** (`aria-hidden`; the summary says the same in words): the chosen disk drawn as its
kind → a band "Erased, then formatted as Standard (EXT4)" → the new storage node with its size
("New storage, 8.0 GiB"; with several disks "about", from the way's usable space) → "Ready for shared folders" (a ghost folder). With several disks,
the disks stand side by side and join into the one storage node through the way's glyph. Before a
disk is chosen, the disk node is a dashed ghost.

**The summary**, one fact per line, in this order:

1. The loss, in the warning shape and the warning label, always first, because it is real:
   - Holds something: "**Erases sdd**: the file system old-pc (NTFS, 8.0 GiB) and everything in it."
   - Empty: "**Erases sdb**, an empty 8.0 GiB hard disk. Anything left on it is overwritten."
   - Several: "**Erases 3 disks**: sdb, sdc and sdd (3 × 8.0 GiB)."
2. What is made: "Makes **new storage** from the whole **8.0 GiB**, formatted as Standard (EXT4), for
   shared folders." The size is the disk's own; the page does not guess what the file system's records
   take. Several: "Makes **new storage** as a **mirror** with about **8.0 GiB** for shared folders."
3. Several only: "Keeps working if 1 disk fails." or, in the warning shape, "If any disk fails,
   everything on all of them is lost."
4. "Warns you when it is **85%** full." (or "Never warns you when it fills up.")
5. "Mounts it, so shared folders can use it at once."
6. "Takes effect when you press **Erase and add**." (the last line, always)

**The action bar:** the primary names the loss and the outcome, in the accent: **"Erase sdd and add
storage"**, **"Erase 3 disks and combine"**. With nothing chosen: "Add storage", which shows the
error summary ("Choose a disk") instead of the dialog. Secondary: Cancel.

### 1.5 The erase confirmation (owner decision 6)

The primary opens a dialog. It replaces the in-page summary page of 6.5: the rail already says what
will happen, so the dialog does one job, making sure it is the right disk.

```
 ┌ ⚠ Erase sdd? ───────────────────────────────────────────────┐
 │                                                               │
 │   [drawing: the disk as its kind; on it, the old file system  │
 │    "old-pc, NTFS" as a block that dissolves into blank cells]│
 │                                                               │
 │   sdd, an 8.0 GiB hard disk                                   │
 │   VMware Virtual SATA Hard Drive, serial EXAMPLE-SERIAL-0005  │
 │                                                               │
 │   Everything on it is erased: the file system old-pc (NTFS).  │
 │   This cannot be undone.                                      │
 │                                                               │
 │   Type /dev/sdd to confirm                                    │
 │   [                    ]                                      │
 │                                                               │
 │                         [ Cancel ]  [ Erase sdd and add ]     │
 └───────────────────────────────────────────────────────────────┘
```

- The object is named exactly as 6.5 names it: device, kind, size, model, serial number (and the
  label size where the disk reports one). With several disks, one row per disk, each with its
  drawing small, and the typed text is every device name (7.2).
- The drawing is `DeletePicture`'s language: what is lost is drawn, never decorative. An empty disk
  shows a blank disk with "Nothing found on it".
- Type-to-confirm (UI-8, style guide 5.4): focus starts on Cancel; Enter in the field does not
  confirm; the confirm button is `destructive` and unavailable until the text matches.
- On confirm, the dialog closes and the run starts in place (1.6).

### 1.6 The run and the end

As 3.9: the questions stay on the page, read-only and dimmed; the rail's summary becomes the steps
(6.6's steps and copy, the running step numbered in the accent). Failures keep 6.7's messages and
actions, in the rail. At the end, the rail shows **"The new storage is ready"** with its size, and
**"Share a folder on it"** (accent) beside "Open the file system".

### 1.7 States the prototype shows

Choosing nothing yet; one empty disk chosen; a disk that holds something chosen; several disks with
a way unavailable; Other formats open; More options with "1 changed"; the error summary after
pressing with nothing chosen; the confirmation dialog (one disk, three disks); running; failed at
the mount; done; nothing can be used; looking for disks; the pre-flight (changes pending). At 1280
and 390, light and dark.

---

## 2. The file systems list

The question: how full is each, and is it working (rethink 4.9).

- **A summary line** under the title: "2 file systems. The fullest is 10% full. 1 more
  was found on a disk and is not mounted.". "Refresh" becomes the "Read at" line beside it, with its button.
- **One table, two groups**: "Mounted", then "Found on the disks, not mounted" (same columns; status
  Unknown "Not mounted"; "Mount…" as the row's action). Today the second group is a second table with
  its own columns.
- **Columns:** File system (its kind's icon, the name or "EXT4 on sda1", the format beside it in small text, as the folder prototype does);
  Status; Space (the segment bar and "10%, 16.9 GiB free", as today); **Shared folders** ("3
  folders", linked to the shared folders list; "None" when none, since that is what "can I remove
  it?" needs; "In use by other settings" when OMV says it is used and no folder uses it); On (the
  disk's kind icon and its device); actions.
- **Sort:** status first, then the fullest.
- **The toolbar:** "Add storage" (accent) only.
- The system drive keeps its line "Where openmediavault is installed".
- On a narrow screen the table stacks as every table does (style guide 5.2).

The shared folders count uses `ShareMgmt.getList`, a read already in the contract. A file system's
page reads it on open; the list reads it today only after a flow made storage in this session, and
will read it on open too. It is a read, so UI-4 is untouched.
