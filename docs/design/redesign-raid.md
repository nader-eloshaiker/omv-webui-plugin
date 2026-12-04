# RAID: design spec (redesign step 5)

Status (2026-12-04): **agreed; being built.** The owner saw the lab prototypes (plan step 6) and
agreed them, with the level glyphs on the choice cards drawn larger (journal, 2026-12-04). The
prototypes:
`/ui/lab?screen=raid-list`, `screen=raid-array`, `screen=raid-create` and `screen=raid-add`.

Scope: `RaidPage`, `RaidArrayPage`, `RaidCreatePage`, `RaidAddPage` and what they compose. No
contract change and no new backend method. The safety rules stay as they are in
[phase-5-raid.md](phase-5-raid.md): an array's state (0.2), a disk's role (0.3), what an array
protects (0.4), what touches the disks and the one poll (0.5), which disks may go in (0.7), the
refusals (0.9), the pre-flights, the steps and their failures (3.1, 3.4 to 3.7, 4.5 to 4.7), when a
disk may be taken out (5), checks (6) and delete (7). What changes is the composition, the order of
the questions, the pictures, where the summary lives and the shape of each confirmation.

Sources: [redesign-rethink.md](redesign-rethink.md) 2.2 ("Create a RAID array", "RAID"), 3 (the form
pattern), 3.11 ("Add storage and Create a RAID array"), the defaults table of 3.4 (the level follows
the chosen disks); [redesign-add-storage.md](redesign-add-storage.md), whose pieces this reuses; the
disk page of #37 (the answer first, the drawing beside it); style guide 5.2, 5.4, 5.6 and 10.

---

## 0. What the person needs from RAID

A first-time owner meets RAID twice: when they set up disks that should survive a failure, and on
the day a disk fails. The second day matters more. On that day they need three answers at once:
**are my files safe, which physical disk is it, and what do I do now.** Today the answer is spread
over a pill, a progress bar, a card, a fact list, a table and a paragraph, and the disk is named only
as `/dev/sdb`.

The redesign draws the array. Every page about an array shows its disks side by side, each drawn as
its kind, each wearing its role. A failed disk is struck in the critical colour, a missing one is an
empty dashed slot, a rebuilding one fills as it rebuilds, a spare stands a step apart. The words say
the same, always; the picture is what lets a person see it in one look and point at the right disk.

A pro gets the same page denser: device names, levels with their RAID numbers, mdadm's report one
disclosure away, and the keyboard path unchanged.

---

## 1. The array picture

`ArrayPicture`, a new molecule. JSX from props (UI-2), `aria-hidden`: the text beside it says
everything it shows.

```
        ┌──────────────── Mirror ────────────────┐
        │  [A][A]   copies of every file          │  ← the level's blocks, small, over the bracket
   ┌────┴────┐ ┌─────────┐      ┌ ─ ─ ─ ─ ┐  ┌─────────┐
   │  disk   │ │  disk   │      │         │  │  disk   │
   │ (kind)  │ │ (kind)  │      │ missing │  │ (kind)  │
   └─────────┘ └─────────┘      └ ─ ─ ─ ─ ┘  └─────────┘
      sdb         sdc             missing        sdd
    Working     Working                         Spare
                                               waits
```

- **Members** stand on one baseline, each a `DrivePicture` of its kind (from the drive-kind store;
  a plain disk when unknown), with the device under it in mono and the role under that.
- **A bracket** joins the members that make up the array (not the spares), with the level's name
  over it.
- **Joining**: a disk being added (Add a disk's preview) has a dashed outline in the action stroke
  and "New" under it.
- **Roles**:
  - Working: the drive as drawn everywhere else.
  - Rebuilding: "Rebuilding" under the drive and a short filled bar under that, the amount in the
    usage blue and the rest in `usage-empty` (progress is filled, never outlined). The drive itself
    is not covered, so its kind stays readable.
- **Blocks over each disk**: over every disk in the array stands the column of blocks it keeps (the
  level's blocks of 1.1, one column per disk), so a mirror shows the same letters on every disk and
  parity shows its P moving. A failed or missing disk's column is dashed and empty (it gives nothing
  now); a rebuilding disk has the rows written so far; a new disk joining has none yet; a spare keeps
  nothing and has no column.
  - Spare: outside the bracket, a step apart, with "Spare" and, in small text, "Takes over when a
    disk fails".
  - Failed: the drive in the critical stroke, struck through once, "Failed" in the critical label.
  - Missing: an empty slot with a dashed critical outline and "Missing" in the critical label, in the
    member's position.
- **Sizes**: `size="large"` on an array's page (header), `size="small"` in the list's Disks column
  (members only, about 20px tall, no words under them; the cell's text says the roles).
- **Motion**: a rebuilding member's fill moves to each new reading (`slow`, `ease-settle`); when a
  rebuild ends, one light runs once along the bracket (the travelling light of Add storage). Reduced
  motion: no movement, the new value at once.

### 1.1 The level's blocks

`LevelBlocks` and `LevelGlyph` (atoms, `components/atoms/LevelBlocks.tsx`; the model in `raid/arrayPicture.ts`), the mdadm sibling of `WayBlocks` and
`WayGlyph`, with the same geometry so a card's glyph and the picture agree:

| Level | Blocks, row by row |
| --- | --- |
| Mirror (RAID1) | the same letter on every disk (mdadm keeps a copy on each, unlike BTRFS's two) |
| Parity (RAID5) | letters spread, one P per row, the P moving one disk left each row |
| Double parity (RAID6) | letters spread, P and Q per row, both moving |
| Mirror and stripe (RAID10) | pairs: the same letter on disks 1 and 2, the next on 3 and 4 |
| Stripe (RAID0) | letters spread, no copy |
| Joined (linear) | one disk fills before the next (shown on existing arrays only; not offered) |

---

## 2. The RAID list

The question: is every array safe, and which needs me (rethink 2.2: "no picture of the array's
arrangement on the list").

- **Title** "RAID", with the storage icon plate as File systems has. **The summary line** under it
  answers first:
  - all OK: "**2 arrays.** Both are working and protected."
  - one not OK: "**1 of 2 arrays needs you.** md0 is missing a disk." in the critical label, then the
    others' state.
  - busy, not a problem: "**1 array.** It is synchronising its disks, 45% done."
  - "Read at 08:57 PM" and Refresh beside it, as File systems.
- **The intro paragraph goes**, replaced by one line under the summary in muted text: "RAID keeps the
  NAS working when a disk fails. It is not a backup." A first-time owner needs the second sentence;
  the rest was a paragraph nobody reread.
- **The toolbar**: "Create array" (accent, with its icon).
- **One table, problems first** (status, then name):

| Column | Shows |
| --- | --- |
| Array | The level's glyph, the name ("md0", the link to its page), the level beside it in small text ("Mirror, RAID1") |
| Status | Icon and coloured word (OK, Warning, Critical, Unknown), the reason under it in body text; while synchronising, rebuilding, reshaping or checking, a filled progress bar and "45%, about 1 hour left" |
| Disks | `ArrayPicture size="small"`, then "2 of 2 working, 1 spare" |
| Space | The array's size; with a file system on it, its `SegmentBar` and "10%, 16.9 GiB free", as the file systems list |
| Holds | The file system's name, linked; "Nothing yet" with the link "Add storage on it" |

- On a narrow screen it stacks as every table does (style guide 5.2); the small picture stays on the
  Disks line.
- **Unfinished work** (old 1.6) and **the alerts line** (old 1.5) keep their words; the alerts line
  moves under the table as one line with its link.
- **No array yet**: the empty state draws two disks joining into one bracket (the picture with ghost
  members), "No RAID arrays yet. An array combines disks so the NAS keeps working when one fails.",
  and "Create array" (accent). Under it: "To combine disks without RAID, use Add storage."
- **Not installed** (old 0.10): unchanged words, the same picture greyed.

---

## 3. An array's page

The question: are my files safe, and what do I do now. Composed as a disk's page (#37).

### 3.1 The header

```
 RAID                                                     ┌──────────────────────────┐
 md0  Mirror, RAID1, 8.0 GiB                              │  [ArrayPicture, large]   │
                                                          │                          │
 ⊗ Critical  A disk failed. The array still has every     │                          │
             file, but it cannot lose another disk.       └──────────────────────────┘
 What it holds   Disks   Add a disk   Check   Technical details   Delete
```

- Breadcrumb "RAID", the title "md0" with "RAID /dev/md0" as its accessible name, then the level and
  size in the secondary line.
- **The answer**: icon, coloured word and 0.2's reason as one sentence, at the answer size the disk
  page uses. While busy, the filled progress bar under it with "45% done, about 1 minute left" and
  "Read at 08:57:39 PM. Updated every 30 seconds while it rebuilds."
- **The picture** to the right at 1024px and wider, under the answer below that.
- **Jump links** to the sections, as the disk page.

### 3.2 What to do now

Only when old 2.4 says so. It stands out (the owner's rule for notices): the critical or warning
family's ground with its icon and an `h2`, never a coloured left border. The cases and their words are
old 2.4's, with two changes:

- **The disk is named as a person finds it**: "sdb, an 8.0 GiB hard disk: VMware Virtual SATA Hard
  Drive, serial number EXAMPLE-SERIAL-0003", with the drive drawn small beside the sentence, so the
  serial number on the label is what they match.
- **The steps are numbered and each ends in its button**: "1. Take the failed disk out of the array
  [Take sdb out…]", "2. Turn off the NAS, swap the disks, turn it on.", "3. Add the new disk [Add the
  new disk…]" (accent). With a free place for a disk, step 1 and 2 collapse to "Connect the new disk".

### 3.3 Sections

1. **What it holds**: the file system on it with its `SegmentBar` and space, linked; or "Nothing is
   stored on this array yet." and **"Add storage on this array"** (accent), unless old 9.3 refuses.
2. **Disks**: one row per member and missing slot (old 2.5's columns), the drive's kind icon before
   the device, the role as icon and word, "Take out…" on the rows old 5 allows. Stacks on a narrow
   screen.
3. **Add a disk**: old 4.1's sentence and button, the button accent when the array is degraded.
4. **Check this array**: old 6, with "Last checked" when mdadm's report says.
5. **Technical details**: the facts (device name, name, UUID with copy) and mdadm's report, both
   behind one disclosure.
6. **Delete this array**, after the divider (old 7).

### 3.4 Confirmations

- **Take a disk out** (old 5): a failed or spare disk, plain confirmation; a working disk, typed. The
  dialog draws the array with that disk lifted out of the bracket and says what protection is left:
  "md0 will keep working, but it cannot lose another disk."
- **Delete** (old 7): typed. The dialog draws the array and what is lost struck through (the file
  system and its shared folders, from `DeletePicture`'s language), and names each disk freed.

---

## 4. Create a RAID array

The Add storage form with one more question. Title **Create a RAID array**, the RAID icon on its
plate, one line: "Combine disks so the NAS keeps working when one fails."

| # | Question | Controls | More options |
| --- | --- | --- | --- |
| 1 | **Which disks?** | `DriveCards`, checkbox cards, in 0.7's groups ("Empty", "Holds something: erased if you choose it"). Different sizes: "These disks differ in size. Each counts as the smallest, 4.0 GiB." under the cards | "Disks that cannot be used (3)" |
| 2 | **How should they protect your files?** | Choice cards: Mirror, Parity, Double parity, Mirror and stripe, then **Stripe, no protection** apart under "Not protected". Each card: `LevelGlyph` for the ticked count, the plain name with the RAID number small, "About 8.0 GiB to use of 24.0 GiB", and what failing disks do ("Keeps working if 1 disk fails", or for Stripe in the warning shape "One failing disk loses everything"). A level the ticked count does not allow stays visible and unavailable with "Choose 1 more disk" | none |
| 3 | **What should it hold?** | A statement row: "Storage for shared folders, formatted as Standard (EXT4)." with "Change". Change opens cards: Standard (EXT4), XFS, BTRFS, and "Leave it empty", which says "For something set up in the classic interface. You can add storage on it later." | "More options: tags, warning level" (hidden when empty is chosen) |

- **The level's default follows the disks** (rethink 3.4): Mirror for 2, Parity for 3, Double parity
  for 4 or more, marked "Recommended", until the person chooses a level; then it stays theirs. Stripe
  is never chosen for them (P3).
- The old Combine disks (BTRFS) sentence becomes one line under question 2: "To combine disks so a
  failed one loses only its own files, use Add storage." with the link.

### 4.1 The outcome rail

`StoragePicture` with several disks, with the band "Erased, then combined as a mirror" and the level's
blocks; then the new storage node "about 8.0 GiB" and "Ready for shared folders". With "Leave it
empty", the end node is the array itself ("RAID array, about 8.0 GiB") and no folder.

The summary, one fact per line:

1. The loss, in the warning shape, first: "**Erases 3 disks**: sdb, sdc and sdd (3 × 8.0 GiB)." with
   what each holds when it holds something.
2. "Makes a **mirror** with about **8.0 GiB** you can use."
3. "Keeps working if **1 disk** fails." or, warning shape, "If any disk fails, everything on all of
   them is lost."
4. "Then synchronises its disks, which takes hours. Its files can be used meanwhile."
5. With a file system: "Formats it as Standard (EXT4) and mounts it, so shared folders can use it at
   once." and "Warns you when it is **85%** full."
6. "Takes effect when you press **Erase 3 disks and create mirror**."

**The action bar**: "Erase 3 disks and create mirror" (accent); with nothing chosen, "Create array",
which shows the error summary. Secondary: Cancel.

### 4.2 Confirm, run, end

- **The erase dialog** of Add storage (1.5), several disks: one row per disk, each drawn small with what
  it loses struck through; type every device name; focus on Cancel; Enter does nothing.
- **The run** in the rail: old 3.4's steps, the running one numbered in the accent.
- **The end**: "The array is ready" with its size and "It is synchronising its disks now: 3%." Then
  "Share a folder on it" (accent) and "Open the array". Without a file system: "Open the array"
  (accent) only.

---

## 5. Add a disk

Title **Add a disk to md0**, the array picture in the rail showing the result.

| # | Question | Controls |
| --- | --- | --- |
| 1 | **What is the disk for?** (OK, idle RAID5 or RAID6 only; otherwise a statement: "It replaces the missing disk." / "It is kept as a spare.") | Two choice cards, no default (old D15): "Keep it as a spare" (the spare glyph) and "Make the array bigger" ("Adds about 8.0 GiB for each disk. Takes many hours, often a day or more, and cannot be undone.") |
| 2 | **Which disk?** / **Which disks?** | `DriveCards`, radio for one, checkbox to grow; "Too small" disks in the cannot-use list with their size |

The rail draws the array as it will be: the new disk joining the bracket as Rebuilding (replace,
grow) or standing apart as Spare, in the accent stroke until done. The summary: the loss first
("**Erases sdd**, an empty 8.0 GiB hard disk."), then what happens ("md0 rebuilds onto sdd. It takes
about as long as reading the whole disk."), then protection after ("Then it can lose 1 disk
again."). Primary: "Erase sdd and replace the missing disk", "Erase sdd and keep it as a spare",
"Erase 2 disks and make md0 bigger". The erase dialog as 4.2.

---

## 6. States the prototype shows

- List: all OK with a file system; one Critical (failed) and one synchronising; nothing yet. 1280 and
  390, light and dark.
- An array's page: OK with a spare; a disk failed; rebuilding; a disk missing.
- Create: nothing chosen; 3 disks chosen with Parity recommended; a level unavailable; "Leave it
  empty"; the error summary; the erase dialog; running; done.
- Add a disk: replace a missing disk; RAID5 asking what the disk is for.
