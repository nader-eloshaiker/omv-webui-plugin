# ZFS: design spec (redesign step 5)

Status (2026-12-05): **agreed with the owner** (journal, 2026-12-05) and built. The prototypes:
`/ui/lab?screen=zfs-pictures`, `screen=zfs-list`, `screen=zfs-pool`, `screen=zfs-create`,
`screen=zfs-replace`, `screen=zfs-fs` and `screen=zfs-fs-add`.

Scope: `ZfsPage`, `ZfsPoolPage`, `ZfsCreatePage`, `ZfsReplacePage`, `ZfsFsPage`, `ZfsFsAddPage` and
what they compose. No contract change and no new backend method. The safety rules stay as they are in
[phase-5-zfs.md](phase-5-zfs.md) and its section 20: the words (0.1), a pool's state (0.3), a disk's
place and role (0.4), what a pool protects and the space estimate (0.5), what touches the disks and
the one poll (0.6), names (0.7), which disks may go in (0.8), the pending rules (0.9), the refusals
(0.10), what uses a pool or a file system (0.12), every pre-flight, step and failure (3, 4.2, 5, 6, 7,
9), and when each action is offered (7.1). What changes is the composition, the order of the
questions, the pictures, where the summary lives and the shape of each confirmation.

Sources: [redesign-rethink.md](redesign-rethink.md) 3 (the form pattern), 3.4 (defaults), 3.9 (the
erase inside a create flow), 5.3 (the icons: "disks standing in a basin", "folder inside the basin
outline", "folder with a shutter corner"), 5.5 (the arrangement diagram); [redesign-raid.md](redesign-raid.md),
whose array picture, level blocks, "What to do now", form and erase dialog this reuses;
[redesign-add-storage.md](redesign-add-storage.md); the disk page of #37; style guide 5.2, 5.4, 5.6 and 10.

---

## 0. What the person needs from ZFS

ZFS gives an owner three things RAID does not: every file is checked when it is read, the pool's
space is shared by several file systems, and a snapshot can bring back yesterday's files. Today's
pages say all three in paragraphs and hide them in fact lists. A first-time owner does not see that
`tank/media` and `tank/backup` draw on the same free space, or that a snapshot is a point they can go
back to.

The redesign draws each idea once and uses that drawing everywhere:

- **The pool** is its disks standing in a basin (the icon of rethink 5.3, grown): each disk group
  bracketed with its layout's blocks over it, as RAID draws an array, and the basin round all of them,
  because the pool is one store of space whatever its groups are.
- **The space** is one bar of the pool's space, split by file system. Every file system's page shows
  the same bar with itself lit, so "shared with the other file systems" is something they see.
- **Snapshots** are points on a line that ends in "Now". Rolling back strikes out the line from the
  newest point to Now: that is what is lost.

A pro gets the same pages denser: device names, layouts with their RAID-Z numbers, ZFS's report one
disclosure away, and the keyboard path unchanged.

---

## 1. The pictures

All three are JSX from props (UI-2) and `aria-hidden`: the text beside each says everything it shows.

### 1.1 The pool picture

`PoolPicture`, a new molecule, built from the array picture's parts (`ArrayGroup`, taken out of
`ArrayPicture` so both draw a group the same way).

```
        Mirror                 Mirror
     [A][A]                  [C][C]
     [B][B]                  [D][D]
   ┌───┴───┐               ┌───┴───┐
   │ disk  │ │ disk │      │ disk  │ │ disk │      ┊ disk ┊
   └───────┘ └──────┘      └───────┘ └──────┘      ┊      ┊
 ╰───sdb───────sdc──────────sdd────────sde────────── sdf ───╯   ← the basin, "tank" on its rim
    Working   Working      Working    Rebuilding     Spare
```

- **The basin**: one shallow U under and round every disk of the pool, in the art line, its inside
  in the art surface. The pool's name is the page's title, not part of the drawing. Groups stand in
  it side by side, a step apart. Spares stand in it too,
  a step apart from the groups, with no bracket. A pool's other classes (read cache, write log,
  metadata disks, deduplication table) stand after the spares under their own short label ("Read
  cache"), without blocks: the page says they are managed in the classic interface.
- **A group**: as the array picture (redesign-raid 1): the drives on one baseline, each its kind
  (from the drive-kind store; a plain disk when unknown), the device under it in mono and the role
  under that; a bracket over the group with the layout's word; the layout's blocks over each disk.
- **One group and nothing else**: the bracket keeps the layout's word, as a RAID array's does.
- **The blocks** (1.2) follow the layout: a mirror keeps the same letter on every disk, RAID-Z1 one P
  moving, RAID-Z2 P and Q, RAID-Z3 P, Q and R, a stripe spreads with no copy, a single disk is one
  column. A dRAID group or a layout not recognised draws its disks and bracket with no blocks.
- **Roles** (phase-5-zfs 0.4), each with its word under the drive:

| Role | Drawn |
| --- | --- |
| Working | the drive as everywhere else |
| Working, with errors | the drive, and a small warning mark (the warning shape, warning stroke) at its top corner; the word "Errors" in the warning label |
| Rebuilding | "Rebuilding", the filled bar under it; the drive not covered |
| Failing, Failed, Removed | the drive in the critical stroke, struck through once; "Failing", "Failed" or "Removed" in the critical label |
| Missing | an empty slot with a dashed critical outline, "Missing" |
| Offline | the drive faded, with a dashed outline in the muted stroke; "Offline" in muted text. Not critical: it was a choice; the pool's answer says what it costs |
| Spare | outside the brackets, "Spare" and, in small text, "Waits" |
| Spare, standing in | moved into the failed disk's group beside it, "Standing in" |
| Replacing | the new disk in the old one's place, Rebuilding with its bar, and "Was sdb" under it (phase-5-zfs 0.4: one row, one slot) |
| New (the replace flow's preview) | the dashed action-stroke outline and "New", as RAID's joining disk, in the old disk's slot, with "In place of sdb" under it |

- **Sizes**: `size="large"` on a pool's page (header) and in the create and replace rails;
  `size="small"` in the list's Disks column (the drives in their basin, about 20px tall, no words).
- **Motion**: as the array picture: a rebuilding bar moves to each new reading (`slow`,
  `ease-settle`); when a rebuild ends, one light runs once along the basin. Reduced motion: none.

### 1.2 The layout's blocks

`levelBlocks` gains a parity count, so RAID-Z3 is drawn by the same model; ZFS's layouts map onto it:

| Layout | Blocks |
| --- | --- |
| Mirror | the same letter on every disk |
| Parity (RAID-Z1) | letters spread, one P per row, moving one disk left each row |
| Double parity (RAID-Z2) | P and Q per row, both moving |
| Triple parity (RAID-Z3) | P, Q and R per row, all moving |
| Stripe, Single disk | letters spread, no copy |

`LayoutGlyph` is the level glyph (redesign-raid 1.1) for a ZFS layout, the same size, for the choice
cards and the list.

### 1.3 The space bar

`PoolSpaceBar`, built on `SegmentBar`. One bar of the pool's space for files (phase-5-zfs 0.2: the
pool's own folder's `used + available`):

- one segment per file system, by its `used`, largest first, in the series colours, each named in the
  legend under the bar with its size: "media 340.0 GiB";
- "The pool's own folder" for what the pool's folder holds outside its file systems, in the muted
  series, only when above zero;
- the rest is free (`usage-empty`), "6.8 TiB free";
- a file system with a size limit has a thin tick at its limit's end, and its legend says "of 500 GiB".

On a file system's page (`highlight`), that file system's segment keeps its colour and every other
segment is drawn in the muted series, so it reads "this is mine, the rest is the others'". The legend
then names only it, "the others" and free. Snapshots are inside each file system's `used`; the bar
does not split them out.

### 1.4 The snapshot line

`SnapshotLine`, a new molecule. A horizontal line from the oldest snapshot to **Now** at the right end:

- each snapshot is a point on the line: the snapshot glyph (folder with a shutter corner) small, on a
  short stem. A snapshot whose name is the NAS's own date form (`YYYY-MM-DD_HH-MM-SS`, phase-5-zfs
  5.3) stands at its time, from the oldest to the newest; the others stand evenly between their
  neighbours, in the server's order;
- **Now** stands a fixed stretch after the newest point, not at its time, so the part a roll-back
  loses is always wide enough to see, however recent the newest snapshot is;
- under the newest: its name and "Newest"; under the oldest: its name. Others are named only on hover
  in the table, not in the picture, so it never crowds;
- **Now** at the end is a filled dot with "Now" under it;
- **Roll back** (the dialog's picture, 5.2): the line from the newest point to Now is struck in the
  critical stroke, with "Changes since then are lost" over it;
- **Delete a snapshot** (the dialog's picture): that point struck through, the line unbroken: the
  files of now are not touched;
- **Take a snapshot now**: the new point drops onto the line at Now (`ease-settle`, `base`); reduced
  motion: it is there.
- More snapshots than fit at their least distance (an automatic schedule): the line draws the newest
  that fit and starts with "{{count}} older" at its left end.

---

## 2. The ZFS list

The question: is every pool safe, which needs me, and is any nearly full.

- **Title** "ZFS", with the pool icon on its plate. **The summary line** answers first:
  - all OK: "**2 pools.** Both are working and protected."
  - one not OK: "**1 of 2 pools needs you.** tank is missing a disk." in the critical label, then the
    others' state.
  - nearly full: "**tank is 86% full.** ZFS slows down above 80%." in the warning label.
  - busy, not a problem: "**1 pool.** It is being checked, 27% done."
  - "Read at 08:57 PM" and Refresh beside it, as RAID.
- **The intro paragraph goes**, replaced by one muted line: "A pool keeps your files on its disks and
  checks every file it reads. It is not a backup, but its snapshots can bring back older files."
- **The toolbar**: "Create pool" (accent, with its icon).
- **One table, problems first** (status, then name):

| Column | Shows |
| --- | --- |
| Pool | The layout's glyph, the name (the link to its page), the layout beside it in small text ("Mirror, 2 disks"; "2 groups, 4 disks") |
| Status | Icon and coloured word, 0.3's reason under it; while checking or rebuilding, the filled bar and "27%, about 10 minutes left" |
| Disks | `PoolPicture size="small"`, then "2 of 2 working, 1 spare" |
| Space | `PoolSpaceBar` compact (the segments, no legend) and "17% full, 6.8 TiB free"; the Warning or Critical word beside it at 80% and 95% |
| Holds | The file systems by name, linked, up to three, then "and 2 more"; "Nothing yet" with the link "Add a file system" |
| Last check | 0.2's words; over 35 days or never, "Check it about once a month." under it in muted text |

- On a narrow screen it stacks as every table does (style guide 5.2); the small picture stays on the
  Disks line.
- **Unfinished work** (old 1.6) and **the alerts line** (old 1.5) keep their words; the alerts line
  moves under the table as one line with its link. The classic-interface footer stays.
- **No pool yet**: the empty state draws a basin with two ghost disks in it, "No ZFS pools yet. A pool
  joins disks into one store of space, checks every file, and can keep snapshots.", and "Create pool"
  (accent). Under it: "A pool from another NAS is imported in the classic interface."
- **Not installed** (old 0.11): unchanged words, the same picture greyed.

---

## 3. A pool's page

The question: are my files safe, what does the pool hold, and what do I do now. Composed as RAID's
array page.

### 3.1 The header

```
 ZFS                                                      ┌──────────────────────────┐
 tank  Mirror, 2 disks, about 3.6 TiB                     │  [PoolPicture, large]    │
                                                          │                          │
 ⊗ Critical  A disk is missing. tank still has every      │                          │
             file, but it cannot lose another disk.       └──────────────────────────┘
 What it holds   Disks   Check   Technical details   Delete
```

- Breadcrumb "ZFS", the title the pool's name with "ZFS pool tank" as its accessible name, then the
  layout and the space for files in the secondary line.
- **The answer**: icon, coloured word and 0.3's reason as one sentence, at the answer size. While
  busy, the filled bar under it with "27.0% done, about 10 minutes left" and "Read at 08:57:39 PM.
  Updated every 30 seconds while it is checked."
- **The picture** to the right at 1024px and wider, under the answer below that.
- **Jump links** to the sections.

### 3.2 What to do now

Only when old 2.4 says so, as RAID's (redesign-raid 3.2): the critical or warning family's ground
with its icon and an `h2`. The cases and their words are old 2.4's, with RAID's two changes: the disk
is named as a person finds it (device, kind, size, model and serial number, drawn small beside the
sentence), and the steps are numbered, each ending in its button ("1. Connect the new disk. 2.
Replace sdb [Replace sdb…]"). "A disk has reported errors" ends in "Check now…" and "Clear the error
counts…", as built.

### 3.3 Sections

1. **What it holds**: `PoolSpaceBar` with its legend, then the file systems as a table: the name
   (linked), state, used (and "of 500 GiB" with a limit), snapshots (once read this session),
   shared folders ("2 shared folders" or "Not shared"). The pool's own folder is the last row,
   "tank (the pool's own folder)". Under it **"Add a file system"** (accent when the pool has none,
   otherwise plain). With none: "Nothing is kept in a file system on this pool yet." and the button.
   "What is a file system?" stays as a disclosure, once.
2. **Disks**: one table, grouped as old 2.5 (group heading rows only with more than one group or a
   class), the drive's kind icon before the device, the role as icon and word, health from the
   session's check, and "Replace…", "Take offline…" or "Bring back…" on the rows 7.1 and 7.7 allow.
3. **Check this pool**: old 6, with the last check's words first.
4. **Technical details**: the facts (the pool's folder with copy, compression, encryption when
   encrypted) and ZFS's report, behind one disclosure.
5. **Delete this pool**, after the divider (old 9.2).

### 3.4 Confirmations

- **Delete the pool** (old 9.2): typed. Old 9.2's refusal stays: while the pool has file systems,
  "Delete pool…" is unavailable and names each one with a link to its page. The dialog then draws
  what is left to lose: the pool's own folder struck through (`DeletePicture`) beside the pool, and
  names each disk freed with its label size and serial number.
- **Take a disk offline** (old 7.7): plain (P10). Taking the last working copy of a group is refused
  before the dialog (0.10), so the dialog never puts the pool's files at stake. The dialog draws the pool with that disk faded and dashed, and says what protection is left: "tank keeps
  working, but it cannot lose another disk."
- **Clear the error counts**, **Check now**, **Stop the check**: old 6.2 and 7.8, plain.

---

## 4. Create a pool

The RAID form, with the pool's own questions. Title **Create a ZFS pool**, the pool icon on its plate,
one line: "Join disks into one store of space that checks every file."

| # | Question | Controls | More options |
| --- | --- | --- | --- |
| 1 | **Which disks?** | `DriveCards`, checkbox cards, in 0.8's groups ("Empty", "Holds something: erased if you choose it"). Different sizes: "These disks differ in size. Each counts as the smallest, 3.6 TiB." | "Disks that cannot be used (2)" |
| 2 | **How should they protect your files?** | Choice cards: Mirror, Parity (RAID-Z1), Double parity (RAID-Z2), Triple parity (RAID-Z3), then **Stripe, no protection** apart under "Not protected". Each card: `LayoutGlyph` for the ticked count, the plain name with the RAID-Z number small, "About 3.2 TiB to use of 7.2 TiB", and what failing disks do ("Keeps working if 1 disk fails", or for Stripe in the warning shape "One failing disk loses everything"). A layout the ticked count does not allow stays visible and unavailable with "Choose 1 more disk" | none |
| 3 | **What is it called?** | Pool name, default the first free of "pool1", "pool2"…, with the folder under it as they type: "Its folder on the NAS is /pool1." 0.7's rules | none |
| 4 | **What should it hold?** | A statement row: "A file system named data, for shared folders." with "Change". Change opens cards: "A file system for shared folders" (with its name field, default "data") and "Leave it empty", which says "For something set up in the classic interface. You can add a file system later." | "Settings this page chooses for you" (old 3.2's list, as text) |

- **The layout's default follows the disks** (rethink 3.4, as RAID): Mirror for 2, Parity (RAID-Z1)
  for 3, Double parity (RAID-Z2) for 4 or more, marked "Recommended", until the person chooses one;
  then it stays theirs. Triple parity is never recommended. **Stripe is never chosen for them**, not
  even for one disk (P3): with one disk ticked, no card is chosen, and question 2 says "One disk
  cannot be protected. Choose Stripe to use it alone, or add a disk." with, under it, "For one disk,
  Add storage makes a simpler file system that needs no plugin." and the link.
- Under question 2, once, muted: "ZFS checks every file it reads. With a protected layout it also
  repairs a damaged file from a good copy."

### 4.1 The outcome rail

`StoragePicture` with several disks, the band "Erased, then joined as a mirror" and the layout's
blocks; then the pool node "ZFS pool pool1, about 3.2 TiB" in the basin outline, and the file system
node "data, ready for shared folders". With "Leave it empty", the pool is the end node.

The summary, one fact per line:

1. The loss, in the warning shape, first: "**Erases 2 disks**: sdb and sdc (2 × 3.6 TiB)." with what
   each holds when it holds something.
2. "Makes the pool **pool1**, a **mirror** with about **3.2 TiB** you can use."
3. "Keeps working if **1 disk** fails." or, warning shape, "If any disk fails, everything on the pool
   is lost."
4. With a file system: "Makes the file system **pool1/data**, ready for shared folders."
5. "Compression is on. ZFS checks every file it reads."
6. "Takes effect when you press **Erase 2 disks and create pool**."

**The action bar**: "Erase 2 disks and create pool" (accent); with nothing chosen, "Create pool",
which shows the error summary. Secondary: Cancel.

### 4.2 Confirm, run, end

- **The erase dialog** of Add storage and RAID (`EraseDisksDialog`): one row per disk, each drawn
  small with what it loses struck through; type every device name; focus on Cancel; Enter does
  nothing. With Stripe, old 3.3's "This pool has no protection" stands in the dialog above the typed
  field, in the warning shape, neutral surface.
- **The run** in the rail: old 3.4's steps, the running one numbered in the accent.
- **The end**: "pool1 is ready" with its space, then "Share a folder on it" (accent) and "Open the
  pool". Without a file system: "Add a file system" (accent) and "Open the pool". After a failure,
  old section 20 item 3's sentence, and only "Change choices" and "Stop here".

---

## 5. A file system's page

The question: how much does it hold, what uses it, and which snapshots keep its older files.

### 5.1 The header

- Breadcrumb "ZFS" › "tank", the title "tank/media" (the pool's own folder: "tank, the pool's own
  folder"), the secondary line "ZFS file system on tank, 340.0 GiB used".
- **The answer**: OK "Mounted and ready." / Critical "Locked…" or "Not mounted…" (old 2.6's words);
  when the pool is not OK, a second sentence with the pool's word and a link: "Pool tank is Critical:
  a disk is missing."
- **The space**: `PoolSpaceBar highlight` under the answer, full width of the text column: this file
  system lit, the others muted, free; with a limit, the tick and "340.0 GiB of 500 GiB, the limit".
  One line under it: "It shares tank's free space with 2 other file systems."
- **Jump links**: Shared folders, Snapshots, Settings, Technical details, Delete.

### 5.2 Snapshots

- **The line** (`SnapshotLine`) first, then "6 snapshots, holding 1.2 GiB." and **"Take a snapshot
  now"** (plain; accent while there are none), with "Include the file systems inside it" when there
  are any (old 5.3).
- **The table**: Snapshot (name; "Newest" beside the last), Holds (right-aligned, with "Space freed if
  you delete it" as the column's description), and the actions: "Roll back…" on the newest only,
  "Delete…" on each. Under it, once: "To go back further, delete the newer snapshots first." and the
  schedules link. Pages of 50 as built.
- **Getting one file back** stands under the line, in body text, not a footnote: "To get back one
  file, there is no need to roll back. Each snapshot's files are in the hidden folder .zfs/snapshot
  inside this file system's folder." (kept from old 5.1 as built).
- **Roll back** (old 5.4): the dialog draws the line with the newest-to-Now segment struck, says what
  is lost in one sentence, names the shared folders whose people see their files change, and types
  the file system's name.
- **Delete a snapshot** (old 5.5): the dialog draws that point struck, "The files in tank/media now
  are not touched.", typed snapshot name.
- **No snapshot yet**: the line with only Now, and "No snapshots yet. Take one before a big change,
  so you can go back." with the button in the accent.

### 5.3 The other sections

1. **Shared folders on it** (old Used by): each shared folder with its lineage strip's first link;
   with none, Flow A's handover "Share a folder on it" (accent).
2. **Settings** (old 4.4) as a settings form: "How large may it grow?" as two choice cards, "No
   limit" and "Up to" with the size field inside the card; "Compression" as two cards, "On (LZ4),
   recommended" and "Off" (and "Keep zstd" when set elsewhere). The save bar and the pending mark as
   everywhere.
3. **Technical details**: on press, as built.
4. **Delete this file system** after the divider (old 9.1), typed; the dialog's picture is
   `DeletePicture` with its shared folders and snapshots struck through. The pool's own folder says
   instead "This is the pool's own folder. It goes when the pool is deleted."

---

## 6. Add a file system

A short form in the form pattern. Title **Add a file system to tank**.

| # | Question | Controls |
| --- | --- | --- |
| 1 | **What is it called?** | Name, no default, with "Its folder on the NAS is /tank/{{name}}." under it as they type |
| 2 | **How large may it grow?** | Two choice cards: "No limit" (Recommended): "It can use all of tank's free space, 6.8 TiB."; "Up to": the size field in the card, "A limit keeps it from filling the pool for the others." |

- The rail draws `PoolSpaceBar` with the new file system as a dashed segment: with no limit, a dashed
  outline over the whole free part ("can grow into 6.8 TiB"); with a limit, a dashed segment of the
  limit's width.
- The summary: "Makes **tank/photos** in the folder /tank/photos.", "It can grow to **500 GiB**." or
  "It shares tank's **6.8 TiB** free.", "Compression is **on (LZ4)**, as for the pool.", "Takes effect
  when you press **Add file system**."
- No erase, so no typed confirmation: "Add file system" (accent) runs old 4.2's steps in the rail.
  The end: "tank/photos is ready." with "Share a folder on it" (accent) and "Open the file system".

---

## 7. Replace a disk

Title **Replace sdb in tank**, the pool picture in the rail showing the result.

| # | Question | Controls |
| --- | --- | --- |
| 1 | **Which disk is being replaced?** | A statement: the old disk drawn small with its role, "sdb, a 3.6 TiB hard disk: WDC WD40EFRX, serial number EXAMPLE-SERIAL-0003. Missing." with "Change" when the pool has more than one disk 7.1 allows |
| 2 | **Which disk takes its place?** | `DriveCards`, radio, in 0.8's groups; "Too small" disks in the cannot-use list with their size. The only offered disk is chosen for them (old 7.2) |

- The rail draws the pool as it will be: the new disk in the old one's slot, outlined in the action
  stroke as New, with "In place of sdb" under it.
- The summary: the loss first ("**Erases sdd**, an empty 3.6 TiB hard disk."), then what happens
  ("sdd takes sdb's place in tank. ZFS rebuilds onto it from the other disk; it takes hours on a
  large disk."), then protection after ("Then tank can lose 1 disk again."), and for a working old
  disk "ZFS keeps using sdb until the rebuild ends. Then take it out."
- Primary: "Erase sdd and replace sdb". The erase dialog as 4.2, one disk.
- The end: "Rebuilding onto sdd has started." with "Open pool tank" (accent), and old 7.2's sentence on
  taking out the old disk and wiping it.

---

## 8. States the prototype shows

- Pictures: every role, every layout, two groups with a spare and a read cache, replacing; the space
  bar plain, highlighted and with a limit; the snapshot line plain, roll back, delete, none, many.
- List: two pools OK; one Critical (a disk missing) and one being checked and 86% full; none yet. 1280
  and 390, light and dark.
- A pool: OK with two groups and a spare; a disk missing; rebuilding onto a new disk; a disk with
  errors; the delete dialog.
- Create: nothing chosen; 2 disks with Mirror recommended; 3 disks with a layout unavailable; one disk
  (nothing chosen, Stripe offered); "Leave it empty"; the error summary; the erase dialog; running;
  done.
- Replace: a missing disk; a working disk with errors; the erase dialog.
- A file system: snapshots and two shared folders; a size limit; no snapshot yet; the roll back dialog;
  the delete-snapshot dialog.
- Add a file system: nothing typed; a name and a limit; done.

## 9. Agreed with the owner (2026-12-05)

1. **The pool's name has a default** ("pool1", the first free), where old 3.2 left it empty. The
   rethink's defaults rule (3.4) asks for one, and the name can be changed in the field.
2. **The list puts problems first**, as RAID now does, where old 1.3 kept the server's order.
3. **The snapshot line places named snapshots by their time**; a snapshot named otherwise in the
   classic interface stands between its neighbours, by order only.

## 10. Notes from the prototype

- A choice card is a label, so a field cannot sit inside it. The "Up to" size field and the first
  file system's name field stand directly under their card, lined up with its title, while that card
  is chosen.
- At 390px the snapshot line keeps its own size in a strip that scrolls sideways and opens at its
  right end (Now and the newest point), on the page and in both snapshot dialogs.
- `PoolSpaceBar` gained a `planned` segment (dashed) and a `rail` size for Add a file system;
  `StoragePicture` gained the pool and file system nodes for Create a ZFS pool.
