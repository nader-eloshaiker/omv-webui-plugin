# Users and groups: design spec (redesign step 5)

Status (2026-12-06): **agreed by the owner** (journal, 2026-12-06), with the five points of 9 and
the prototypes' notes of 10. The prototypes, in the dev-only lab:
`/ui/lab?screen=users-pictures`, `screen=users-list`, `screen=users-person` (a person's page in its
states and dialogs), `screen=users-groups`, `screen=users-group`, `screen=users-home`,
`screen=add-person` and `screen=add-group`.

Scope: `UsersPage`, `PersonPage`, `AddPersonPage`, `GroupsPage`, `GroupPage`, `AddGroupPage`,
`HomeFoldersPage` and what they compose. No contract change and no new backend method. The rules stay
as they are in [phase-5-users.md](phase-5-users.md): the words (0.1), formatting (0.2), no status for a
person or a group (0.3), what takes effect at once and what waits for Apply (0.4), groups and the two
system groups that give control of the NAS (0.5), names (0.6), passwords (0.7), the built-in admin
and the signed-in person (0.8), pending changes (0.9), the refusals (0.10), read-change-write (0.11),
every pre-flight, step, failure and result of the add flows (6, 10), both deletes (7, 11), and home
folders (12), with the build's changes (23). What changes is the composition, the order, the
pictures, how a person's and a group's page save, and the forms.

Sources: [redesign-rethink.md](redesign-rethink.md) 2.2 ("Add a person"), 2.3 ("People"), 3.2 (the
outcome picture), 3.4 (defaults), 3.11 ("Add a person"), 4.9 ("People"), 5.3 (the person,
administrator, group and home folder icons), 5.5 ("Person access", a lineage strip); the lab's
`add-person` prototype; the shared folders redesign ([redesign-shares.md](redesign-shares.md)), whose
header, answer, picture plate, `PeoplePicker`, settings rows and one save bar this reuses; the ZFS and
RAID pages, for "What to do now"; style guide 5.2, 5.4 and 10.

---

## 0. What the person needs from users and groups

Two questions, asked of every person: **what can they open, and can they control the NAS?** Today a
person's page answers them in five sections with four save buttons: a fact card, "What alex can do"
(two checkboxes and a Save), "Groups" (checkboxes and Save groups), "Shared folders" (an access grid
with a pro toolbar first, and Save access), and Password. Which folders a person can open through a
group is said only in small text under each folder's segmented control. The list answers neither
question: Administrator and SSH are Yes/No columns, and what each person can open is not shown.

The redesign answers both questions in one sentence at the top of each page, and draws the first:

**The access picture.** Left to right: the person → the routes their access takes (their own, and
each group they are in) → the folders each route opens, with the level. A folder is drawn once, on the
route that decides it (the shares slice's 0.4: a 0 on any route refuses, whatever the others give;
otherwise the most any route gives applies, and their own route is named first on a tie). So "why
can sam open Photos?" is answered by which row Photos stands in, before any word is read. Control of
the NAS is a badge on the person, not a route: a shield for administrator, a terminal for SSH.

A group's page draws the same picture turned round: the members → the group → the folders it opens.
Home folders draw one shared folder holding one private folder per person.

A pro gets the same pages denser: the access table with search and "Set all shown to" one press away
("Show as a table"), the technical details one disclosure away, and keyboard paths as rethink 3.10.

---

## 1. The pictures

JSX from props (UI-2), `aria-hidden`: the answer and the sections say everything each shows. They use
the reach picture's parts (plates, nodes, straight connectors, the dashed "not yet" stroke) so the
shares and users pages read as one family. Relationships are carried by position (rows), connectors
join only neighbours and never cross (owner, 2026-11-25).

### 1.1 `AccessPicture`: what a person can open

```
                ┌─ own ────────── [Photos]  read and change
   (al)  ───────┤                 [Documents] read only
   alex         ├─ [family] ───── [Music]  read and change
   🛡 admin      │                 [Films]  read only
                └─ [kids] ─────── (nothing more)
```

- **Column 1, the person**: the initials avatar on a larger plate, the name under it. When they are an
  administrator, a shield badge on the plate's corner and "Administrator" under the name; when they may
  sign in over SSH, a terminal badge and "SSH". Both badges in the ink stroke, never a status colour:
  they are choices, not faults (users 0.3).
- **Column 2, the routes**: "Their own access" first (a small person glyph), then one node per group
  they are in (the group icon and its name). A trunk from the person joins the routes as a bracket;
  each route has one straight line to its folders.
- **Column 3, the folders**: on each route's row, its folders as small folder chips, each with the
  level word under the name: "read and change" or "read only". At most four per route, then "and 3
  more". A folder that a group also gives, but that the person's own entry decides, stands only on the
  own row; a group row whose every folder is decided elsewhere says "nothing more".
- **Blocked** (an entry stored as 0 on any route, shares 0.4): the folder chip on the route that holds
  the 0, struck through, "blocked", in the muted stroke. A 0 decides the folder, so it stands nowhere
  else.
- **Nothing yet**: no route opens anything. The folders column is one empty dashed folder with
  "Nothing yet" in the warning label (it is the page's What to do now, users 2.4).
- **Guests**: a folder shared with guest access on is drawn on its route as usual, with "and anyone on
  your network" under its level, in the warning label.
- **A change not yet saved** draws the line and chip dashed in the pending stroke: the picture always
  shows what is stored, and the change marks only show what will change.
- **Sizes**: `size="large"` beside a person's answer and in the add rail; `size="compact"` (no level
  words, chips only) at 390px.
- **Motion**: ticking a group in the form or the page draws its route line and its folder chips fan out
  along it (rethink 7, "Add a person's access fans out"). Reduced motion: crossfade.

### 1.2 `GroupPicture`: who a group lets in

```
   (al)(sa)(ro)  ────  [family]  ────  [Photos]  read and change
   3 people           Everyone at home [Music]   read only
```

Three columns on one row: the members (up to five avatars, then "+2", the count under them), the
group node with its description, and its folders with levels as in 1.1. No members: one dashed
avatar ring, "Nobody yet". No folders: one dashed folder, "No shared folders yet". A member whose own
entry overrides the group's for a folder is not drawn here; the Shared folders section says it in
words (users 9.5).

### 1.3 `HomesPicture`: home folders

```
   [Homes]  ─┬─ [⌂ alex] 🔒
   Data drive├─ [⌂ sam]  🔒
             └─ [⌂ robin] 🔒  and 3 more
```

The shared folder that holds them on its plate, with its drive under it; a bracket to one home-folder
chip (the folder with a house roofline, rethink 5.3) per person, each with a small lock: "only they can
open it". Off: the chips dashed and faded, the bracket a track, "Home folders are off" over it. The
folder not OK (users 12.7): the line cut at the folder with the critical mark and its reason, as the
reach picture cuts.

---

## 2. Users (the people list)

The rethink's 4.9 "People", with the shares list's anatomy:

- **Title** "Users", the person icon on its plate. **The summary line** answers first, from the reads:
  - "**6 people.** 1 is an administrator, and 1 may sign in over SSH." / "Nobody may sign in over SSH."
  - When anyone is in a warned system group (users 0.5), first, in the warning label: "**robin has
    control over the NAS** through the system group sudo." one sentence per person, each name a link.
  - When anyone can open nothing: "2 people cannot open any shared folder yet." with the filter
    "Cannot open anything" as its link.
  - "Read at 08:57 PM" and Refresh beside it.
- **The intro paragraph and the "Who can control this NAS" card go**: the summary line says it, and
  the Administrators group header says it again where the people are. "What is a person?" stays as one
  disclosure.
- **The toolbar**: "Add a person" (accent, with its icon), the search field, the quick filters ("All
  6", "Administrators 1", "SSH 1", "Cannot open anything 2", and "In system groups 1" only when any),
  and "Technical columns".
- **One table, grouped**: "Administrators" ("They can change every setting on this NAS. So can the
  built-in admin account.") then "People"; sorted by name in each group:

| Column        | Shows                                                                                                                                                     |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Person        | The initials avatar, the name (the link to their page), "You" after it for the signed-in person, the description under it                                 |
| Groups        | The OMV groups they are in, two then "and 1 more"; "None" in muted text                                                                                   |
| Can open      | "Photos, Music and 2 more", from each folder's stored entries and the group lists (the shares list's way, no read per person); "Nothing yet" in the warning label |
| SSH           | The terminal glyph and "Yes" when they may; otherwise nothing                                                                                             |
| (actions)     | A menu: Open, Set a new password…, Delete…                                                                                                                |

- **Technical columns** add Email address.
- **Nobody yet**: a ghost person beside a ghost folder, "Nobody uses this NAS yet apart from the
  built-in admin account. Add the people who will open its shared folders." and "Add a person"
  (accent).
- **Unfinished work** (users 1.5) keeps its words. The footer keeps its two lines (the built-in admin,
  the classic interface).
- On a narrow screen it stacks as every table does (style guide 5.2).

Rethink 4.9's bulk actions (Add to group…, Give access…, Delete…) are **not** built, as the shares
list left its bulk row out: each is one write per person with its own refusals, and nobody asked.

---

## 3. A person's page

The question: what can they open, and can they control the NAS.

### 3.1 The header

```
 Users                                                    ┌──────────────────────────────┐
 (al) alex                                                │                              │
 Alex at home. alex@example.org ⧉                         │   [AccessPicture, large]     │
                                                          │                              │
 alex can open 4 shared folders: Photos and Music to      └──────────────────────────────┘
 read and change, Documents and Films to read only.
 They cannot change the NAS's settings.
 What alex can open  Groups  What alex may change  Password  Details  Delete
```

- Breadcrumb "Users"; the title the name, with the initials avatar on its plate before it; the
  secondary line the description and the email address with copy, when set.
- For the signed-in person, under the title: "This is the account you are signed in with." with "Your
  account" (users 0.8).
- **The answer**, at the answer size, no status icon (a person has no state, users 0.3):

| Case                          | Answer                                                                                                                                 |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Opens folders, not an admin   | "alex can open 4 shared folders: Photos and Music to read and change, Documents and Films to read only. They cannot change the NAS's settings." |
| Administrator                 | "…to read only." then "They are an administrator: they can change every setting on this NAS, and read and delete every file." with the shield glyph |
| May sign in over SSH          | adds "They may sign in over SSH." with the terminal glyph                                                                              |
| Opens nothing                 | "alex cannot open any shared folder yet." (then the powers sentence)                                                                   |
| Saved, not applied            | the pending mark and "Access changes reach computers when you apply them." after the sentence                                         |

  Five folders or more: "…can open 7 shared folders: 5 to read and change, 2 to read only." The list
  is in the picture and the section.
- **The picture** to the right at 1024px and wider, under the answer below that, on its plate.
- **Jump links** to the sections. "Read at" and Refresh under the answer, as the shares page.

### 3.2 What to do now

Only when users 2.4 says so, as the shares page's: the warning family's ground with its icon and an
`h2`, users 2.4's words, and the steps with their buttons. Its four cases stay: in a warned system
group; SSH allowed but it cannot work; opens nothing ("Choose which shared folders alex may open,
below." with "Choose shared folders", which moves focus to 3.3); the home folder cannot be reached.

### 3.3 What alex can open

The shares page's access pieces, turned round: folders are the rows.

1. One row per shared folder (the shared folder icon, the name as a link to its page, its description
   or "on Data drive" under it, and one segmented control: Read and change, Read only, No access;
   Blocked only on a row stored as 0). The line under the name says the group route when there is one:
   "Also gets Read and change through family" (a group gives as much or more than the row), or, when a
   group holds a 0, "Blocked through kids: alex cannot open it, whatever is chosen here." The most any
   route gives applies, and a 0 anywhere refuses (shares 0.4). A folder that cannot be reached (shares 0.3) shows its
   critical word and reason after the name; its control still works.
2. A changed row gets the "Changed" word and the control edge. Keys 1, 2, 3 on a focused row.
3. **"Show as a table"** switches to the built `AccessGrid` (search, Show, "Set all shown to") for many
   folders. More than 12 folders open it as the table.
4. Guest access on a folder: its line says "Anyone on your network can open it, without a password."
   in the warning shape.
5. "Why can alex still not open a folder?" as a disclosure: the shares slice's file-permissions
   sentence and its classic link.
6. No shared folders: "There are no shared folders yet. Make one, then choose who may open it." with
   "Add a shared folder".

### 3.4 Groups

The group choices as rows that say what each group gives (rethink 3.11):

- One row per group: the group icon, the name (a link to its page), "Opens Photos and Music" (or "Opens
  no shared folder yet") under it, and a switch "In family". Turning one on draws its route in the
  picture's pending stroke; the folders it opens get their "through family" line in 3.3 at once, so
  the effect is seen before saving.
- "Groups give no other powers on the NAS." under the heading.
- More than ten groups: the search field and "Show: All groups / Groups alex is in" appear (users 4.1).
- No groups: users 4.1's empty sentence with "Add a group".

### 3.5 What alex may change

The add form's question, the same pieces:

1. **Two role cards**: "Uses shared folders" ("Opens the shared folders they are given, and changes
   their own password.") and "Administrator of this NAS" (the shield; "Can change every setting, and
   read and delete every file. Choose this only for someone you trust with everything."). The stored
   role is chosen. The signed-in person: the administrator card chosen, the other unavailable with
   users 3.2's reason. The group missing or the signed-in person not known: users 3.2's sentences.
2. **May sign in over SSH**, a settings row with a switch, after a gap: users 3.3's hint, its warning
   when turned on, and its line when SSH cannot work (off, keys only, not read).
3. **Other system groups** (users 3.4), only when any, as before: their names and words, the warning
   when any gives control.

### 3.6 Password

One row: the key icon, "Password", "It is never shown. A new one works at once." and "Set a new
password…". The signed-in person: "Change your own password under Your account." with its link. The
dialog is users 5.2, unchanged. **The password is never part of the save bar** (UI-6): it stays a
dialog that writes and clears itself.

### 3.7 Details

The facts that were the summary card, as settings rows: Description and Email address (fields counted
by the save bar), Home folder ("Homes › alex" linked, or "Home folders are off." with "Home folders
settings"), SSH keys, Can change their own details, "Why can't I rename alex?", and "Technical
details" as a disclosure (users 2.3).

### 3.8 One save bar for the page

Every change on the page (folder access rows, groups, the role, SSH, the description and the email
address) is counted by one save bar, sticky at the foot while anything is changed, as the shares
page's (`FolderSaveBar`'s pattern):

```
 3 changes: access to Photos and Music, made an administrator              [Discard]  [Save 3 changes]
```

- **Two writes, in this order**: one `setUser` carrying the details, the groups, the role and SSH
  (they are one account write, users 0.11, so one re-read and one write); then `ShareMgmt.setPrivileges`
  per changed folder (users 4.2's rules). Each write is a line in the bar while it runs. A failure stops
  there: what was saved is said as saved, the rest stays changed, the server's message, and "Try again"
  from the failed write.
- **The powers are still confirmed.** When the save includes a change of role or SSH, pressing Save
  opens users 3.5's dialog first ("Change what alex can do?", its lines, "Applies from their next
  sign-in…"), focus on Cancel. The other changes in the save are named under it in one line ("Also
  saves: access to Photos and Music."). Without a change of powers, Save writes at once.
- **The refusals across the page**: users 0.10's last-access rule per folder ("alex is the only one
  with access to Photos, which is shared with Windows and Mac computers…") is checked before any write,
  and refuses the whole save with the folder's row marked, as the shares page's refusal does. Taking
  away the signed-in person's own administrator rights cannot be chosen at all (3.5).
- Saved: one toast, "alex saved.", users 0.4's note once under the bar's place ("Saved, and already in
  effect…"), the band when access changed, the pending marks beside "What alex can open".
- Refresh and leaving with changes ask first. Password and Delete are not counted: they are dialogs.

### 3.9 Delete

The shares page's row form: the trash-with-lines icon, "Delete alex", users 7.1's sentence ("Their
files stay on the NAS."), and "Delete…", unavailable with users 7.1's blockers beside it. The dialogs
are users 7.2 to 7.4 unchanged (the checks, then the typed confirmation) and gain the delete picture:
the person's avatar with what goes struck through (the account, the routes to their folders, the
administrator badge) and what stays (their files, the home folder) drawn kept.

---

## 4. Add a person

The lab's `add-person` prototype in the form pattern as Add storage and Add a shared folder built it:
the questions on the left, the rail with `AccessPicture` and the summary on the right, the run in the
rail. The flow under it is users 6 unchanged (pre-flight, the five steps, the failures, the result).

| #   | Question                     | Controls                                                                                                                                                                    | More options                 |
| --- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| 1   | **Who is it?**               | Name, focused, users 0.6 as they type ("They sign in with this name. It cannot be changed later."); "Who they are" (the description, "For example: Alex at home")           | Email address                |
| 2   | **How will they sign in?**   | Password with its strength line (9.1), reveal, "Suggest a strong password", "Type it again" while hidden; the unencrypted line under it (users 0.7)                        |                              |
| 3   | **What can they open?**      | 3.4's group rows, each saying what it opens; then 3.3's folder rows, every one at No access; a folder a ticked group opens shows "through family" and its level             | "Show as a table"            |
| 4   | **What may they change?**    | 3.5's two role cards, "Uses shared folders" chosen                                                                                                                          | "May sign in over SSH"       |

- **Defaults** (rethink 3.4): no group ticked, every folder No access, "Uses shared folders", SSH off,
  email empty. Nothing is preselected that gives access or power.
- **The summary**: "Adds **alex**, who signs in as **alex**.", "Can open **Photos** (read and change)
  and **Music** (read only), through **family**." or "Cannot open any shared folder yet. You can give
  access later.", "Cannot change the NAS's settings." / the administrator line with the shield, the SSH
  line when on, "A private home folder is made in **Homes**." when home folders are on, "Takes effect
  when you press **Add alex**."
- **The action bar**: "Add alex" (accent); before a name, "Add person", which shows the error summary.
- **The run** (users 6.4's steps) in the rail; **the end**: "alex is ready", what they can open and how
  ("From Windows \\\\nas\\Photos, signing in as alex"), "Open alex" (accent) and "Add another person".
- The password is never in the summary, the run or the end (UI-6), and is cleared from memory when the
  flow ends or the person leaves the form, as users 6.3 says.

---

## 5. Groups (the list)

- **Title** "Groups", the group icon on its plate. **The summary line**: "**3 groups**, with 5 people in
  them. 1 group opens no shared folder yet." "Read at" and Refresh.
- **The intro goes**; "What is a group?" stays as a disclosure, with "Groups give no other powers on the
  NAS."
- **The toolbar**: "Add a group" (accent), the search field (name, description, members), the quick
  filters ("All 3", "Opens nothing 1", "Nobody in it 1").
- **One table**, by name:

| Column    | Shows                                                                                       |
| --------- | ------------------------------------------------------------------------------------------- |
| Group     | The group icon, the name (the link), the description under it                               |
| Members   | Up to four avatars, then "+2"; under them "alex, sam and robin" (users 0.2's five-names rule); "Nobody yet" in muted text |
| Opens     | "Photos (read and change), Music (read only)" for two, "4 shared folders" for more; "Nothing yet" in the warning label |
| (actions) | A menu: Open, Delete…                                                                       |

- **No group yet**: a ghost group of two people beside a ghost folder, users 8.3's empty sentence, and
  "Add a group" (accent).
- The footer keeps its line (system groups not listed, the classic interface).

---

## 6. A group's page

### 6.1 The header

- Breadcrumb "Groups"; the title the group's name with the group icon on its plate; the description
  under it.
- **The answer**: "Everyone in family can open Photos to read and change, and Music to read only. 3
  people are in it: alex, sam and robin." / "Nobody is in family yet." / "family opens no shared folder
  yet." / the pending mark and its sentence when saved and not applied (users 0.4: members mark Windows
  and Mac sharing).
- **The picture** (`GroupPicture`) beside it on its plate; jump links; "Read at" and Refresh.

### 6.2 Who is in it

`PeoplePicker`'s rows with one switch each ("In family"), people only, each with the avatar, name and
description; a member whose main group it is: on and unavailable with users 9.4's sentence. More than
ten: search and "Show: Everyone / Members". "Computers that are connected now may need to connect again
to use the new groups." under it after a save (users 4.1).

### 6.3 What family can open

3.3's folder rows with the group's own entry, and users 9.5's line where members have their own
choice: "alex and sam also have their own choice for this folder. Each gets the most their choices
give, and a block on any of them keeps them out."

### 6.4 Details and delete

Description as a field counted by the save bar, "Why can't I rename family?", technical details (the
group number). Delete as 3.9's row with users 11's blockers and dialogs unchanged; the dialog gains the
`GroupPicture` with the group struck and the members kept ("They stay on the NAS").

### 6.5 One save bar

Members, folder access and the description, counted by one bar: one `setGroup` (members and
description, users 0.11), then `setPrivileges` per folder. No confirmation dialog: taking someone out
changes nothing on the disk and can be undone here (users 9.4). The last-access refusal as 3.8.

---

## 7. Add a group

The form pattern, three questions, `GroupPicture` and the summary in the rail. The flow under it is
users 10 unchanged.

| #   | Question                   | Controls                                                                              | More options      |
| --- | -------------------------- | ------------------------------------------------------------------------------------- | ----------------- |
| 1   | **What is it called?**     | Name, focused, users 0.6's group rules ("Access lists show the group by this name. It cannot be changed later.") | Description       |
| 2   | **Who is in it?**          | 6.2's people rows, nobody chosen                                                      |                   |
| 3   | **What can they open?**    | 3.3's folder rows, every one at No access                                             | "Show as a table" |

Summary: "Adds the group **family**.", "**alex, sam and robin** are in it." / "Nobody is in it yet.",
"Everyone in it can open **Photos** (read and change)." / "It opens no shared folder yet.", "Takes
effect when you press **Add family**." Action "Add family" (accent). The end: "family is ready", "Open
family" (accent), "Add another group".

---

## 8. Home folders

Users > Settings keeps its route and becomes the page "Home folders" (users 12), composed as a folder's
page:

- **The answer** with `HomesPicture` beside it: "Each person has a private home folder in **Homes**,
  on Data drive. Only they can open it." / "Home folders are off. People have no private folder on the
  NAS." / the folder not OK: critical, "People cannot reach their home folders: Homes's drive is not
  mounted." with users 12.7's cases.
- **Off: "Where should home folders be kept?"**: choice cards, one per shared folder that may hold them
  (users 12.4), each with its drive and a space bar, most free first; the ones that cannot, unavailable
  with their reason, under "Cannot hold home folders (2)". No folder can: "Add a shared folder for home
  folders" (accent). Then "Turn on home folders in Homes…" (accent, naming the folder) and users 12.5's
  dialog, unchanged.
- **On**: one row: "Turn off home folders" with users 12.6's sentence and "Turn off…" (neutral), its
  dialog unchanged; the move line and its classic link (users 12.3 item 5); the SMB line (item 6).

---

## 9. For the owner to agree

1. **One save bar for a person's page and a group's page** (3.8, 6.5), as the shares page has. It
   replaces the four saves of a person's page (details, what they can do, groups, access) and the three
   of a group's. A change of administrator or SSH is still confirmed in users 3.5's dialog before
   anything is written.
2. **The password's strength line** (4). Users 0.7 ruled out a strength meter, because OMV sets no
   rule and the interface would invent one. The rethink and the lab's prototype show a line, filled as
   every progress is (journal, 2026-11-26), from length and character variety, with "Suggest a strong
   password". The spec keeps the line as advice only: it never refuses a password OMV accepts.
3. **The lists count from stored entries** (2, 5): "Can open" and "Opens" come from `ShareMgmt.getList`'s
   stored access and the group lists, as the shares list does (journal, 2026-12-06), with no read per
   person or group.
4. **The "Who can control this NAS" card goes** (2): the summary line and the Administrators group in
   the table say it instead. A person in a system group that gives control is still named first, in
   the warning label.
5. **Groups are switches, not checkboxes** (3.4, 6.2), each saying what it opens, so the effect of
   joining a group is seen in the access rows and the picture before saving.

---

## 10. What the prototypes settled

The lab builds what this spec says, with these points the prototypes settled. They are open to the
owner's correction.

- **The list counts the signed-in administrator** (2): it is a listed account, so the summary and the
  filters count it, with "You" after its name.
- **No minimum password length** (4): users 0.7 holds; the old prototype's eight-character minimum is
  gone. The strength line is advice only (9, point 2).
- **A one-step "What to do now"** (3.2) is one sentence and its button, with no number before it
  (style guide 10).
- **The home folder choice is grouped by drive** (8): each drive's free space and bar once, then its
  shared folders, so the same bar is not repeated per folder.
- **Names in the access and switch rows are links** to the folder's, group's or person's page:
  `PeoplePicker` takes a link for a row's name, and the group and member rows are the library's
  `SwitchPicker`. `SwitchPicker` has no search or "Show" filter of its own; a page with more than ten
  rows filters them itself (3.4, 6.2).
- **Which route decides a folder** (0, 1.1, 3.3, 6.3): a 0 on any route refuses; otherwise the most any
  route gives applies (the shares slice's 0.4, Samba's rules, and the access model the shared folders
  pages already use). The first draft of this spec said a person's own entry wins over their groups'.
  That was wrong, and the build follows 0.4. The lab's fixtures still draw the first draft.
