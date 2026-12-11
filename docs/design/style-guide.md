# Style guide

The visual language of the new openmediavault web UI: what it should feel like, what colour is
allowed to say, and the rules a component must follow. It is written for whoever implements the UI
(a person or an agent) and for whoever reviews it.

- Token values: [`design/tokens.css`](../../design/tokens.css) (the only place a colour, size or
  duration is declared).
- Specimen sheet: [`design/preview.html`](../../design/preview.html) (open it in a browser; no
  build, no network).
- Colour audit: [`tools/colour-audit.mjs`](../../tools/colour-audit.mjs). Every contrast and
  distance number in this document is that script's output. When a token changes, rerun it and
  update the numbers quoted here in the same change.

**The generated look is out.** Section 10 lists twenty habits of generated design and what replaces
each (owner, 2026-11-25). It overrides every other section of this guide, the visual foundation and
any spec that asks for one of them. Check every design against it.

**Re-founded.** The owner chose the new look on 2026-11-24 (Sky as the base, Atlas's map as the
diagram language, Instrument as the compact density). [visual-foundation.md](visual-foundation.md)
is normative for everything its section 0 lists, and where the two disagree on those, the foundation
wins. Each superseded section below says so in its first line and points to the foundation; what it
still says is kept only where the foundation does not replace it. What survives unchanged is listed
there too: status semantics, contrast and colour-vision rules, accessibility, focus behaviour,
forms, destructive confirmation, tasks, the pending loop, empty states, toasts and security.

**This is an unofficial community plugin.** It must not present itself as the official
openmediavault interface. It does not use the openmediavault logo artwork (upstream's trademark);
the product name appears as plain text, and the About screen says the UI is a community plugin and
links to upstream.

**Stack assumption:** React, Tailwind CSS v4, shadcn-style components (Base UI primitives), and
lucide icons, organised the way the reference application is: a token stylesheet package, a
component package, and the app. Tailwind reads the `@theme` block for utilities; the semantic
`--theme-*` roles are exposed to it with `@theme inline` in the `css-ui-style` package, which is
built from `design/tokens.css`.

---

## 1. What this product should feel like

**Superseded** by [visual foundation](visual-foundation.md), sections 1 and 2.

A NAS console is opened to check that things are fine, to change one setting, or because something
broke. The first two should be quick and unobtrusive. The third must be unmistakable.

1. **Calm.** Almost everything on screen is neutral. Colour appears where the reader can act or
   where the system has something to report, and nowhere else.
2. **Dense but legible.** Disks, shares, users and services are tabular data. The default text is
   14px with compact rows; density comes from tight spacing on a regular scale, never from small or
   low-contrast text.
3. **Appliance-like.** It behaves like the front panel of a piece of equipment: stable layout,
   predictable controls, plain words, no marketing surfaces, no decoration that moves.
4. **Honest about state.** Every status is a word plus a mark. "Unknown" is its own state and is
   never drawn as "fine". A change that has been saved but not applied is always visible.
5. **Careful with destruction.** Wiping a disk and deleting a share look and behave differently
   from saving a form, and colour is never the only difference.

### 1.1 The essence of OMV: what is kept and what changes

| OMV trait                                                       | Decision                                                                                                                                                                                                                       | Why                                                                                                                                                                    |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sky "corporate" blue `#5dacdf`                                  | **Kept, exactly**, as the brand (the mark, the light, the live trace, the focus ring) and the checked mark in dark. No longer a top bar (foundation 3.2), and no longer the primary action, which is Cobalt's (foundation 3.6) | It is the most recognisable thing about OMV. It cannot carry white words: see 3.3                                                                                      |
| White text on the blue bar                                      | **Gone with the bar** (foundation 3.2)                                                                                                                                                                                         | White on `#5dacdf` is 2.49:1                                                                                                                                           |
| Slate-gray neutrals                                             | **Kept as a family**, rebuilt as one ramp at one hue with lower chroma                                                                                                                                                         | Stock slate is already cool and near the brand hue; the ramp is made even so steps read as greys                                                                       |
| Yellow `#f8d400` with coffee ink `#4d2e25`                      | **Kept as the idea, warmed to gold `#ffcd47` with Sky's navy ink** (foundation 3.6, owner, 2026-11-24), with exactly one job: pending configuration changes                                                                    | It is OMV's signature banner. In stock OMV the same yellow is also "accent" and "warning": one hue, three jobs. The coffee ink sat on neither side of the colour wheel |
| Dark orange `#f78f00`                                           | **Kept, exactly**, as the warning fill                                                                                                                                                                                         | It frees the pending gold from the warning job, and it sits on the exact complement of the blue                                                                        |
| Green / red status                                              | **Kept as hues**, retuned, and split into fill, stroke and label                                                                                                                                                               | The stock fills are used as words and fail (3.6)                                                                                                                       |
| Inter and Roboto Mono                                           | **Kept**                                                                                                                                                                                                                       | Already the OMV faces; Inter has tabular numerals                                                                                                                      |
| Green-on-black terminal                                         | **Kept as an idea**: a dark output ground in both themes, now with the slate text tiers (foundation 3.6)                                                                                                                       | Neon `#33ff33` glares, and green, even as a tint, is OK's hue                                                                                                          |
| Material look (ripples, floating buttons, elevation everywhere) | **Dropped** (the flat replacement is itself superseded: foundation 6 and 7)                                                                                                                                                    | Depth and motion now mean hierarchy and change, never decoration                                                                                                       |

---

## 2. Colour is a signal channel

Colour in this console may say five things, and only five:

1. **Where you can act**: the one action expected here (the accent, Cobalt), and where you can
   interact (Sky): the focused control, the selected item, a link.
2. **The state of a thing the system monitors**: a disk, a file system, a service, a task. OK,
   Warning, Critical, or Unknown/Disabled.
3. **That configuration is pending**: changes are saved but not yet applied.
4. **Which series is which** in a chart.
5. **Identity**: this is the openmediavault console.

Everything else is neutral: structure, text, borders, surfaces. The test for any colour is to
remove it and ask whether information was lost. If not, it was decoration, and decoration may not
borrow a hue that one of the five jobs owns.

**A status colour is a claim.** A red mark says "act now" whatever the words beside it say. Red is
reserved for a monitored thing in a failed or failing state (a degraded array, a failed SMART
test, a service that should be running and is not). A destructive button is red by form, not by
status (3.6). A validation error is not a system status: see 5.3.

### 2.1 The colour budget

**Superseded in part** by [visual foundation](visual-foundation.md), section 3: colour also
expresses identity and depth (the live trace, raised surfaces). Each hue's one job, below, still
holds.

Dense product interfaces run at roughly 90% neutral by area, because a signal only reads when
nothing around it is shouting. Each hue has one job.

| Hue                                                                                                                                                                                                  | Its one job                                                                                                                                                                                                                                                                                                                           | Never                                                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Slate neutrals**                                                                                                                                                                                   | Every surface, border, divider and word that is not a signal                                                                                                                                                                                                                                                                          | A second neutral temperature; a warm grey; an off-hue step                                                                                                           |
| **The accent, Cobalt** (`action`, `action-label`, `action-stroke`, `action-wash`; foundation 3.6)                                                                                                    | "Do this": the primary button of a view, the next step on an item that needs the person, the current step of a flow, the first-steps progress, an empty state's create button                                                                                                                                                         | A status; pending; a link; selection; a checked control; the focus ring; a hover; a destructive confirm; a chart series; decoration; more than one filled per region |
| **Interaction Sky** (`link`, `selected`, `selected-label`, `selected-mark`, `focus-ring`)                                                                                                            | "You can interact with this": links, the ghost button, selection, the current navigation item and tab, checked controls, the focus ring                                                                                                                                                                                               | The primary action; a status; a chart series; an "info" severity; decoration                                                                                         |
| **Brand sky blue** (`brand`, `trace`, `art-path`)                                                                                                                                                    | The mark, the health ring, the live trace, the traced path on a map (foundation 3.2)                                                                                                                                                                                                                                                  | A surface fill or bar; a glow; a "live" dot; a button or anything that looks pressable in light theme; a status                                                      |
| **Pending gold** (`pending`)                                                                                                                                                                         | Configuration saved but not applied: the banner, and a mark on the item that is pending                                                                                                                                                                                                                                               | Warning; "accent"; highlight; a hover; a badge count; anything decorative                                                                                            |
| **OK green**                                                                                                                                                                                         | A monitored thing is healthy                                                                                                                                                                                                                                                                                                          | "Success" confetti; a positive button; decoration; a chart series                                                                                                    |
| **Warning orange**                                                                                                                                                                                   | A monitored thing needs attention soon (a threshold crossed, a degraded-but-working state)                                                                                                                                                                                                                                            | Emphasis; a hover; a "new" badge; pending changes                                                                                                                    |
| **Critical red**                                                                                                                                                                                     | A monitored thing has failed or is failing                                                                                                                                                                                                                                                                                            | Emphasis; decoration; a gradient; a chart series                                                                                                                     |
| **Destructive red** (`destructive`)                                                                                                                                                                  | The confirm button of an irreversible action                                                                                                                                                                                                                                                                                          | A status mark; a cancel button; a link                                                                                                                               |
| **Unknown grey** (`unknown`)                                                                                                                                                                         | No reading, not monitored, disabled, stopped on purpose                                                                                                                                                                                                                                                                               | "Fine"; plain secondary text                                                                                                                                         |
| **Chart categorical** (`series-1..4`: violet, teal, magenta, moss, in the gaps of the scheme, foundation 3.6)                                                                                        | Telling series apart                                                                                                                                                                                                                                                                                                                  | Blue, gold, green, orange, red; a fifth generated hue                                                                                                                |
| **Area hues** (`area-<name>` the ink, `area-<name>-fill` the icon's inside: storage teal, network violet, users magenta, services green, system slate; the dashboard and diagnostics take the brand) | Where the reader is: the icon beside a menu group's name, a page's title and a section's heading, and a page's picture (owner, 2026-12-07). The icon stands on the page with no tile: its outline in the ink, its closed shapes filled with the fill tint (the outline clears at least 3.41:1 over its fill in light, 4.89:1 in dark) | A status; a word that carries a state; a control or a call to act; the only sign of anything                                                                         |
| **Usage ramp** (Sky blue by lightness)                                                                                                                                                               | How full something is, on a meter or a sequential chart                                                                                                                                                                                                                                                                               | A status; thresholds are the status hues with words (5.6)                                                                                                            |
| **Terminal pair**                                                                                                                                                                                    | Task and log output                                                                                                                                                                                                                                                                                                                   | Any other surface                                                                                                                                                    |

Checks that follow from the table:

- **One interaction hue, one accent.** Sky means "you can interact with this"; Cobalt means "this
  is the one to press". A control that acts in place hovers with a neutral step (`muted` inside a
  card, `muted-strong` on a control); selected is the `selected` tint; focus is the Sky ring.
- **One filled accent per region, at most three accent elements in a viewport.** If two things are
  filled Cobalt, one of them is not primary.
- **Count the hues on a screen.** Neutrals, blue, the status hues actually present, and chart
  series. Any other hue must name its job from the table.
- **There is no "info" colour.** Informational messages are neutral with an icon. Blue is taken.

---

## 3. The colour system

### 3.1 Three tiers

1. **Primitives**: the static scales in `@theme` (`--color-brand-*`, `--color-slate-*`,
   `--color-status-*`, `--color-pending-fill`, `--color-pending-ink`).
2. **Semantic roles**: `--theme-*`, declared on `:root` and redefined under `.dark`.
3. **Component vocabulary**: the shadcn names, mapped onto the semantic tier in `css-ui-style`.
   Every semantic role is also a utility by its own name (`bg-page`, `text-warning-label`).

Components read tier 2 or 3. A component never uses a primitive, a raw Tailwind palette class
(`bg-blue-500`), or a literal colour.

### 3.2 Mapping the shadcn vocabulary

| shadcn name                              | Maps to                                  | Note                                                                                                                                                                                             |
| ---------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `background` / `foreground`              | `page` / `foreground`                    |                                                                                                                                                                                                  |
| `card` (+ `-foreground`)                 | `surface` / `foreground`                 |
| `popover` (+ `-foreground`)              | `popover` / `foreground`                 | Its own ground, a step above the page (foundation 6, owner 2026-12-07); `surface-popover` adds its edge and shadow                                                                               |     |
| `primary` / `primary-foreground`         | `action` / `action-foreground`           | The accent, Cobalt (foundation 3.6)                                                                                                                                                              |
| `secondary` / `secondary-foreground`     | `muted` / `foreground`                   | A neutral button. There is no chromatic secondary                                                                                                                                                |
| `muted` / `muted-foreground`             | `muted` / `muted-foreground`             |                                                                                                                                                                                                  |
| `accent` / `accent-foreground`           | `popover-hover` / `foreground`           | In shadcn, `accent` is the _hover ground_ of a menu item, not a hue. It is neutral here, and the product's accent is `primary`. Mapping a hue here would paint every menu hover as a call to act |
| `destructive` / `destructive-foreground` | `destructive` / `destructive-foreground` |                                                                                                                                                                                                  |
| `border`                                 | `border`                                 | Dividers                                                                                                                                                                                         |
| `input`                                  | `border-control`                         | The edge of a control must clear 3:1                                                                                                                                                             |
| `ring`                                   | `focus-ring`                             |                                                                                                                                                                                                  |

### 3.3 Decision: the sky blue is identity; a deeper blue of the same hue acts

**Superseded in part**: the identity bar is gone ([visual foundation](visual-foundation.md), section
3.2), so the `identity` bullets below are history; and the primary action moved to the accent,
Cobalt (foundation 3.6, owner, 2026-11-25). The split by job stands: the values below are now
Sky's interaction roles, `selected-mark` (was `action`) and `link` and `selected-label` (were
`action-label`), unchanged, with the numbers measured on the new grounds.

Measured on the stock palette (`node tools/colour-audit.mjs legacy`):

| Stock pair                                                       | Ratio  | Bar   | Result                                   |
| ---------------------------------------------------------------- | ------ | ----- | ---------------------------------------- |
| White text on corporate blue `#5dacdf` (top bar, primary button) | 2.49:1 | 4.5:1 | Fails; also fails the 3:1 large-text bar |
| Corporate blue as a link or word on white                        | 2.49:1 | 4.5:1 | Fails                                    |
| Corporate blue as a word on the app background `#eef0f2`         | 2.18:1 | 4.5:1 | Fails                                    |
| "Corporate darker" `#1b7bba` as a word on white                  | 4.58:1 | 4.5:1 | Passes on pure white only                |
| "Corporate darker" as a word on the app background               | 4.01:1 | 4.5:1 | Fails                                    |

A blue this light cannot carry white text or be read as text on a light ground; no adjustment of
the surrounding greys fixes that. So the hue is split by job, staying at one OKLCH hue (about 240):

- (History) `identity` was `#5dacdf` with deep-navy ink on the light top bar, and the container
  blue `#074469` in dark. Both went with the bar.
- **`selected-mark` = `#1272ab`** (brand-600) for checked controls and the current item's bar, and
  the focus ring: white on it is 5.22:1, and it clears 3:1 as an edge on every ground (4.47 to
  5.22:1).
- **`link` and `selected-label` = `#095a8a`** (brand-700) for links and Sky words: 6.32 to 7.39:1 on
  the four grounds, 6.54:1 on the selected-row tint.
- **In dark, `#5dacdf` is the checked mark itself**, with the navy ink on it (6.91:1), and `#87c6f2`
  is the link colour (7.97 to 10.26:1).
- **The primary button is Cobalt** in both themes, white on `#0065da` (5.42:1), edged where the
  fill alone is under 3:1; its numbers are in foundation 3.6.

### 3.4 Decision: gold means "pending", and only that

**Values superseded** by [visual foundation](visual-foundation.md), section 3.6 (owner, 2026-11-24):
the pending colour is gold `#ffcd47` with Sky's navy ink `#021d30` (11.53:1), on the split
complement of the blue. The decision below, one hue with one job, stands; the table is the measured
result for the gold.

In stock OMV, `$omv-color-accent`, `$omv-color-warning` and the pending-changes banner are all
`#f8d400`: OKLab distance 0.0 between "accent" and "warning". A yellow chip could mean "selected",
"careful" or "not applied yet".

- **Gold keeps one job: configuration that is saved but not applied.** This is OMV's most
  distinctive piece of interface and the reason to keep the hue at all. `pending` was OMV's
  `#f8d400` with the coffee ink `#4d2e25` (8.31:1); it is now the warmer gold `#ffcd47`, as light as
  the lemon, with navy ink (11.53:1).
- **Warning moves to OMV's own dark orange `#f78f00`.**
- **Gold is not the accent.** The accent is Cobalt, with one job of its own, "do this" (foundation
  3.6, owner, 2026-11-25); shadcn's `accent` stays neutral (3.2).

Is orange far enough from the gold, and from red? From `node tools/colour-audit.mjs distinct` (OKLab
distance x100; about 2 is one just-noticeable difference, and under 10 a pair needs its word or
icon):

| Pair               | Normal | Deuteranopia | Protanopia | Tritanopia | Greyscale lightness gap |
| ------------------ | ------ | ------------ | ---------- | ---------- | ----------------------- |
| pending / warning  | 14.5   | 12.1         | 15.8       | 15.2       | 12.5                    |
| pending / critical | 37.2   | 31.7         | 41.5       | 31.3       | 32.0                    |
| pending / ok       | 16.6   | **9.4**      | **7.3**    | 19.7       | 3.1                     |
| pending / unknown  | 18.3   | 18.9         | 17.7       | 11.0       | 7.0                     |
| warning / critical | 23.0   | 19.7         | 25.8       | 16.5       | 19.6                    |
| ok / warning       | 24.9   | 11.9         | 19.7       | 30.4       | 9.4                     |
| ok / critical      | 43.6   | 27.7         | 44.1       | 43.4       | 29.0                    |
| ok / unknown       | 16.7   | **9.5**      | 13.1       | 11.2       | 3.9                     |
| warning / unknown  | 19.4   | 17.6         | 19.6       | 19.6       | 5.5                     |
| critical / unknown | 33.5   | 26.3         | 37.8       | 33.3       | 25.1                    |

The suggestion holds: the gold and the orange stay apart under all three simulated deficiencies,
mostly on lightness (the gold is the lightest chromatic colour in the system, and the attention
colours step down in lightness from gold to orange to red). Two pairs fall under 10 and are carried
by form instead: **pending / ok** under deuteranopia and protanopia (pending is the band or a
status label with its own clock icon, never a bare dot), and **ok / unknown** under deuteranopia
(the reason the Unknown icon is a dashed ring and OK's a check: 5.5).

The status fills were chosen for this table, not for looks. With the stock green `#4cd964` and red
`#ff3b30` the green / red distance under deuteranopia is 11.7; a mid-lightness green tested during
tuning took it as low as 5.6. Keeping OK light and Critical dark (OKLCH lightness 0.84 against
0.55) is what gives 27.7, so the two states that matter most differ in lightness as well as hue.

### 3.5 Fill, foreground, label, stroke

Every chromatic family has members with different jobs, and each job has its own contrast bar.

| Member         | Job                                                                                                               | Bar                                                                                         | Example                  |
| -------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------ |
| fill (`x`)     | Solid buttons, the health ring's segments                                                                         | 3:1 only if it carries meaning alone; status fills never do (they are ringed by the stroke) | `bg-ok`, `bg-action`     |
| `x-foreground` | Words on the solid fill                                                                                           | 4.5:1 against the fill                                                                      | `text-action-foreground` |
| `x-label`      | Words in that hue on a ground or on the family's tint                                                             | 4.5:1 on every ground it lands on                                                           | `text-warning-label`     |
| `x-stroke`     | Outlines, rings and small icons; the amount of a meter past a threshold (5.6)                                     | 3:1 on every ground, and on `usage-empty`                                                   | `text-critical-stroke`   |
| `x-wash`       | A panel waiting on a decision (the job runner on `pending-wash`), never a tinted card, row or status capsule (10) | The label must clear 4.5:1 on the wash                                                      | `bg-pending-wash`        |

**Fills draw; labels are read.** The stock UI's commonest colour defect is a fill used as a word:

| Stock usage                                         | Ratio  |
| --------------------------------------------------- | ------ |
| Status green `#4cd964` as a word on white           | 1.84:1 |
| Warning yellow `#f8d400` as a word on white (stock) | 1.46:1 |
| Dark orange `#f78f00` as a word on white            | 2.36:1 |
| Status red `#ff3b30` as a word on white             | 3.55:1 |
| White text on the red fill                          | 3.55:1 |
| White text on the orange fill                       | 2.36:1 |

The new fills are no better as words (OK green on white is 1.55:1), and are not meant to be. A word
takes the `-label` member:

| Label                           | Light: page / surface / muted / muted-strong | Light: on its wash over surface | Dark: page / surface / muted / muted-strong | Dark: on its wash over surface |
| ------------------------------- | -------------------------------------------- | ------------------------------- | ------------------------------------------- | ------------------------------ |
| `ok-label`                      | 6.03 / 6.73 / 6.31 / 5.76                    | 6.37                            | 11.51 / 10.64 / 9.88 / 8.94                 | 8.15                           |
| `warning-label`                 | 6.34 / 7.08 / 6.64 / 6.06                    | 6.28                            | 9.78 / 9.04 / 8.39 / 7.60                   | 7.28                           |
| `critical-label`                | 6.67 / 7.45 / 6.99 / 6.37                    | 5.91                            | 9.01 / 8.32 / 7.73 / 7.00                   | 7.77                           |
| `unknown-label`                 | 6.42 / 7.17 / 6.73 / 6.14                    | 6.78                            | 9.82 / 9.07 / 8.43 / 7.63                   | 7.47                           |
| `pending-label` (navy in light) | 15.41 / 17.20 / 16.14 / 14.72                | 16.23                           | 13.19 / 12.19 / 11.32 / 10.24               | 8.88                           |

The washes are 14% (warning, critical, pending), 12% (ok) and 10% (unknown) of the fill. On every
ground, each status label clears 5.10:1 light and 6.08:1 dark on its own wash (foundation 3.5). The
light labels sit at one weight, 5.10 to 5.70:1 at their worst (foundation 3.6).

Status **fills are identical in both themes** so a state reads as the same state everywhere; the
labels and strokes flip.

### 3.6 Status and destructive actions

- **Never colour alone** (WCAG 1.4.1). Every status colour travels with its word, or with an icon
  whose shape differs per status. See 5.5 for the anatomy.
- **Same meaning, same treatment.** One status label (its icon and its word) per status, on every
  surface; where the word does not fit, the same icon with the word in its name (5.5).
- **Destructive is a form, not a status.** `destructive` (`#b7191c` with white, 6.63:1; in dark
  `#f66d67` with Sky's navy ink, 5.98:1) is used only on the confirm button of an irreversible
  action, with a verb ("Wipe disk"). Critical is a status label or a ring with its word. The two
  never share a shape.
- **Blue is not a severity.** There is no blue "info" tier between OK and Warning.

### 3.7 Neutrals

**Superseded** for the ramp's values, the grounds and the tiers by [visual
foundation](visual-foundation.md), section 3.1. The rules below stand, with the new numbers.

- **One hue, low chroma.** The slate ramp, now Sky's night sky, sits at OKLCH hue 246 to 259
  (median 252, no step more than 7.4 degrees off) with chroma 0.005 to 0.037. It is kept cool and
  tinted toward the brand so greys and blues belong together.
- **Four grounds** (`page`, `surface`, `muted`, `muted-strong`) and **three reading tiers** plus one
  for placeholders: `foreground` (14.96 to 17.49:1 light, 12.58 to 16.19:1 dark), `muted-foreground`
  (6.41 to 7.49:1, 7.12 to 9.17:1), `tertiary-foreground` for captions and metadata (5.24 to
  6.13:1, 4.68 to 6.02:1), and `subtle-foreground` for placeholders and disabled text only (2.98 to
  4.19:1; exempt from 1.4.3 and never used for anything a reader needs).
- **Two borders.** `border` is a decorative divider (1.10 to 1.42:1, intentionally faint).
  `border-control` marks something you can operate and clears 3:1 on every ground (3.86 to 4.52:1
  light, 4.23 to 5.44:1 dark).
- **No pure black and no pure white for text.** White is the light card surface only.

### 3.8 Dark theme: re-derived, not inverted

- Every semantic token has its own dark value; nothing is produced by inverting or by a Material
  dark-palette function.
- Chromatic words and marks go **lighter and less saturated**; the grounds are a night sky, the
  same family as light at more chroma (0.025 to 0.037).
- **Elevation**: superseded by [visual foundation](visual-foundation.md), section 6 (a lighter
  surface, an inner top highlight and a soft long shadow).
- WCAG 2 flatters dark pairs, so read the APCA column too. The dark pairs the audit lists as
  advisory are all labels, captions or button text, not body copy: `tertiary-foreground` (Lc 40 to
  43), `muted-foreground` on the darker grounds and washes (Lc 57 to 60), `critical-label` (Lc 57
  to 59), `action-label` (the outlined next step's words, Lc 46 to 52) and `destructive-foreground`
  (Lc 48). Set them at
  medium weight (500) or above; do not use them for running text.
- The same status must look like the same status in both themes.

### 3.9 Charts

- **Categorical: at most four series** (`series-1..4`). A fifth folds into "Other" or the chart
  becomes small multiples. **The hues and values are [visual foundation](visual-foundation.md),
  section 3.6**: violet, teal, magenta and moss sit in the gaps between the scheme's hues, never on
  Sky or the Cobalt accent, the pending gold or the three status hues, so a line can never be mistaken for an
  alarm.
- Each series clears 3:1 against the plot ground (page, surface or an inset): 3.09 to 8.27:1 light,
  4.16 to 13.77:1 dark. A single-series live chart draws in `trace` with its `trace-area` fill
  instead (foundation 3.2 and 8).
- **Series share one chroma and an even lightness ladder** so they survive colour-vision
  deficiency, but not every pair is safe on colour alone: in light, violet / magenta falls to 8.2
  under protanopia, and the trace beside a series to 9.2 at worst. So **label lines directly** and
  give each series its own dash pattern or marker shape. The legend is never the only link.
- **Sequential (how full, how much): one hue by lightness**, Sky's usage blue. Darker is more in
  light; lighter is more in dark.
- **Progress and amounts of a whole are filled, never outlined** (owner, 2026-11-26): the amount in
  `usage`, the rest in `usage-empty`, and no stroke round the track or the cells. This holds for
  every chart that shows how much of something is done or used; the anatomy and the numbers are
  in 5.6. Line charts are not amounts and keep their own rules.
- **Grey for context, colour for the series being discussed.**
- **Thresholds are status, with words.** A capacity meter is blue; when it crosses a threshold the
  admin configured, the _label_ gains a Warning or Critical status label. The bar may take the
  status fill only together with that word.
- Chart text uses the text tokens, never a series colour.

### 3.10 Tints, alpha and gradients

- Alpha is safe on one known ground and unpredictable over variable ones. The audited washes are
  tokens, not `x/NN` classes: `ok-wash`, `warning-wash`, `critical-wash`, `unknown-wash` and
  `pending-wash` over each of the four grounds, `action-wash` (the accent at 8% light, 18% dark),
  and `selected` (Sky at 9% light, 14%
  dark) for a selected row on `surface` and the current side-navigation item on `page`. Any other
  combination must be added to the audit before it ships.
- **State layers** (hover, pressed) use the neutral steps (`muted`, `muted-strong`). Pick tonal step
  or overlay per component and do not mix them.
- **Gradients**: superseded by [visual foundation](visual-foundation.md), section 3.4: one kind is
  left, the area under a live line, audited at its stops. No glow, no lit card, no gradient on a
  surface or a button (10).

### 3.11 Contrast and colour-vision deficiency

- **WCAG 2.2 AA is the bar**: 4.5:1 for text; 3:1 for large text (24px, or 18.66px bold), for
  icons and marks needed to understand content, for the edge of a control (1.4.11), and for the
  focus indicator (2.4.11).
- **APCA is advisory**: body text wants Lc 75, secondary text Lc 60, large or bold text Lc 45.
- **Measure on real grounds**: `page`, `surface`, `muted`, `muted-strong`, the wash a label sits on,
  and the light it sits in. A value tuned on white fails on the page.
- About 8% of men have a red-green deficiency. The design does not depend on telling green from
  red by hue: lightness separates them, and words and shapes carry every status.

Current audit result: **624 required pairs, 0 failures**, both themes (foundation 3.5).
Fifty-seven text pairs pass 4.5:1 but sit under Lc 60 (the terminal timestamps at Lc 46 to 47, one
light label on its wash at Lc 60, and the dark pairs listed in 3.8, among them secondary text on the
washes); all are labels, captions, secondary text or deliberately subdued metadata.

---

## 4. Type, space and form

### 4.1 Typography

**Superseded** for the scale by [visual foundation](visual-foundation.md), section 4 (Sky's 15px
body, the seven named steps, compact density). The faces, numerals, units and zoom rules below stand.

- **Inter** for the interface, **Roboto Mono** for anything a user might copy or compare character
  by character: device paths (`/dev/sda1`), UUIDs, mount points, IP addresses, SSH keys, log and
  task output. Fonts are bundled with the app; no font is fetched from a third party.
- **Tabular numerals** (`font-variant-numeric: tabular-nums`) for sizes, counts, percentages,
  temperatures and timestamps, so columns align and live values do not jitter.
- Scale before the re-founding (history; the plain steps keep their names, with `base` now 15px and
  `lg` 17px):

| Token       | Size | Use                                    |
| ----------- | ---- | -------------------------------------- |
| `text-xs`   | 12px | Captions, table metadata, count badges |
| `text-sm`   | 13px | Dense table cells, form hints          |
| `text-base` | 14px | Body, form labels, buttons             |
| `text-lg`   | 16px | Section and card titles (semibold)     |
| `text-xl`   | 20px | Page title (semibold)                  |
| `text-2xl`  | 24px | Dashboard figures                      |
| `text-3xl`  | 30px | The one headline figure on a tile      |

- Weights: 400 body, 500 labels and buttons, 600 titles. No lighter weights, no italics for
  emphasis, no all-caps and no letter-spaced labels anywhere: table headers, group labels and
  value labels are in sentence case (10).
- Line height 1.5 for prose and 1.25 for titles and figures. Prose lines stay under about 75
  characters.
- Sizes are in `rem`; the layout must survive 200% zoom and a user font-size change.
- **Units are stated and consistent**: binary sizes (GiB, TiB) with the unit always shown, one
  decimal place, a non-breaking space before the unit.

### 4.2 Space and density

**Superseded** for card padding, gaps, control and row heights by [visual
foundation](visual-foundation.md), section 5 (Sky, and Instrument's values as the compact density),
and for the vertical spacing of pages, sections and tables by 4.7. The base and the form rhythm
stand.

A 4px base (`--spacing`). Use the steps 4, 8, 12, 16, 24, 32, 48; nothing off the scale.

| Context                        | Value                                                                            |
| ------------------------------ | -------------------------------------------------------------------------------- |
| Control height                 | 32px default, 28px in table toolbars, 40px on the sign-in form                   |
| Table row height               | 36px default; 44px when the row is the main touch target on a narrow screen      |
| Card padding                   | 16px                                                                             |
| Gap between cards and sections | 16px within a group, 24px between groups                                         |
| Form field vertical rhythm     | 16px between fields, 4px between label and control, 4px between control and hint |
| Page gutter                    | 24px (16px under 640px wide)                                                     |

### 4.3 Radius, borders and elevation

**Superseded** for the radii and for elevation by [visual foundation](visual-foundation.md), section
6: controls 12px (16px squircle), cards 20px (30px squircle), and raised and floating surfaces with
soft shadows. The squircle rules (native CSS only, meters and count badges stay round, nothing
depends on the difference) stand.

- Radius: 6px for controls, 8px for cards and dialogs, full for meters, rings, count badges and
  removable filter tokens. One radius per kind of thing.
- **Squircle corners where the browser supports them.** Controls, cards, dialogs, menus and toasts
  take `corner-shape: squircle` inside `@supports (corner-shape: squircle)`. In 2026 only Chromium
  browsers support it; everywhere else the same elements keep ordinary rounded corners, and nothing
  may depend on the difference. A squircle corner of the same radius looks tighter than a round
  one, so the squircle radii are their own tokens, tuned by eye in `design/preview.html`. Components
  write `rounded-control` and `rounded-card`, which carry both radii; the squircle radii
  (10px and 14px) were approved by the owner on 2026-11-20.
- **Meters, rings and count badges stay round** (`corner-shape: round`). A status is not a pill
  (5.5, 10).
- **Native CSS only.** No squircle made with an SVG mask, `clip-path` or a background image: those
  cut off borders, shadows and the focus ring (4.6). Before shipping, check in a Chromium browser
  that the focus outline follows the squircle and still clears 3:1.
- **Pictures have no frame** (owner, 2026-12-07; [visual foundation](visual-foundation.md) 9). A
  picture, diagram, map or chart stands on the page ground with no card round it and takes the
  column's width. A card is for a group of controls saved together or a notice that must be seen.
- **Borders before shadows.** A card is a `surface` with a 1px `border`. Shadows are for things
  that float above the page (menus, popovers, dialogs, toasts) and nothing else.
- Three elevation levels only: flat, raised (menus and popovers, `shadow-md`), and modal
  (`shadow-lg` over the `scrim` token, which nothing is ever read on).

### 4.4 Icons

- **lucide** for interface glyphs (a disclosure's chevron, copy, close, eye), 16px beside text and
  20px standalone, stroke width 2, `currentColor`. No arrow or chevron on a button or a text link
  (10).
- **The custom set** (`Icon`, rethink 5.2) for domain objects and actions on them: disks by kind,
  file systems, RAID, ZFS, shared folders, people, groups, each service, each network interface
  kind, copy jobs, add-ons, the NAS; and create, share, mount, unmount, mirror, wipe, apply, undo,
  check health, sleep, wake, restart. A 24 grid, a 1.75px stroke at every size (16, 20, 24, and the
  32px `IconPlate`), outline in `currentColor` and one plane in `art-plane`; status and pending as
  a badge cut out at the bottom right (`badge`), an object's create mark the same way (`mark`).
  Decorative beside a word, named with `label` when alone. Action icons act out their action on the
  hover of the button they sit in and on success (rethink 7.7), never in lists or navigation.
- An icon-only button has an accessible name and a tooltip.
- Status icons differ by **shape**, not only colour: check-in-circle (OK), triangle with
  exclamation mark (Warning), octagon with cross (Critical), dashed or hollow circle (Unknown),
  clock-with-arrow or similar (Pending).
- No emoji as icons, no multicolour icons, no sparkle, wand, star or "AI" glyph, no icon used as
  decoration beside a title. A status icon before a title is not decoration: it carries the state.

### 4.5 Motion

**Superseded** by [visual foundation](visual-foundation.md), section 7 (the motion tokens, named
easings and the catalogue). The reduced-motion rule stands and is stricter there.

- Motion explains a change of state; it never entertains. Durations are 120ms (hover, focus),
  180ms (menus, toasts) and 260ms (dialogs), with one ease-out curve.
- **A state loops; an event plays once** (owner, 2026-12-07; [visual foundation](visual-foundation.md)
  7.2). A motion that shows something going on now runs for as long as it holds: a service that is
  on flows along its line, a spinner turns beside words that say work is running. A motion that
  answers an event (a page or a picture arriving, hover, press, a save, a result) runs once and
  rests. Nothing pulses, breathes or blinks, skeletons included (10).
- Live values (temperatures, throughput) update in place without animation.
- Under `prefers-reduced-motion: reduce` every duration is zero (the tokens do this) and
  indeterminate progress is shown as a static label ("Working...") with a non-moving indicator.

### 4.6 Focus

- Every interactive element shows a **2px `focus-ring` outline with a 2px offset** on
  `:focus-visible`. It clears 3:1 against all four grounds (4.47 to 5.22:1 light, 7.97 to 10.26:1
  dark). The top bar has no ring of its own any more: it sits on the page ground.
- The ring is never removed, never replaced by a colour change alone, and never clipped by an
  `overflow: hidden` parent.
- Focus order follows reading order. Opening a dialog moves focus into it; closing returns focus to
  the control that opened it.

### 4.7 Spacing shows the hierarchy

The owner, 2026-11-28: the pages read crammed, the Disks table worst, because everything on them sat
at one rhythm. Space is how a page says what belongs together. Four steps, one per level of the
hierarchy; each is a token (`--space-*`) and a spacing utility (`gap-line`, `mt-pair`, ...), and each
follows the density:

| Step      | Separates                                                                                                                                                  | Comfortable | Compact |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------- |
| `line`    | The lines of one thing: a disk's model and its serial, a cell's second line                                                                                | 4px         | 2px     |
| `pair`    | A thing and what belongs to it alone: a title and its subtitle, a section heading and its lead, a table and its toolbar or note, a status and its sentence | 8px         | 6px     |
| `group`   | The things inside one section: paragraphs, an alert, fields, a heading block and its content                                                               | 16px        | 12px    |
| `section` | The sections of a page, and the page's header to its first section                                                                                         | 56px        | 36px    |

- **Each step at least doubles the one under it,** so a reader sees the levels without counting
  pixels. Nothing between two things on a page uses a gap off this scale.
- **The page is built from the layout pieces** in `react-ui-components`, so every page takes the
  rule from one place:
  - `Page`: the page's header, then its sections, a section step apart. A section with no heading
    straight under the header (a list page's table) sits two group steps under it instead, since it
    has no heading to open it.
  - `PageHeader`: the parent page's link, the title (`text-title`, 28px) and its subtitle a pair
    step apart; then the intro, the status line and the page's own actions a group step apart.
  - `PageSection`: its heading (`text-section`) and lead a pair step apart, then its content a group
    step under them. It is a `section` named by its heading. A heading is never followed by a
    section step, and never preceded by less than one.
  - A part of a section (`PageSection headingLevel={3}`, or a bare `h3` among a section's
    children) has its heading at the body size, semibold, and sits two group steps under what comes
    before it, so it reads as a part of its section and not as one more paragraph.
  - `PairStack`: a table with its toolbar and note, or anything else that belongs to one thing.
- **Tables** take their row height from the density alone: cells `py-cell-y` (14px, compact 8px),
  the header `py-head-y` (10px, compact 6px). A cell's padding is never overridden. A block under the
  first line in a cell sits a line step under it (`TableCell` does this), so a row reads as one disk
  and the next row as the next.
- **Inside a panel or a card** the same steps apply at their own scale: the panel's padding stands
  in for the section step around it.
- The dashboard keeps its own composition (2026-11-28, the owner: "The Dashboard is fine"). Its
  pictures and readings ("Right now", the NAS map, the temperatures) stand on the page ground with
  no frame (owner, 2026-12-07), a section step apart; what needs the person, the first steps, the
  Shortcuts and This NAS keep their panel, and the panel's padding stands in for the section step.

---

## 5. Components

Principles, not specifications. A component that needs something this section does not cover gets
the rule written here first.

### 5.1 App shell and navigation

**Superseded** for the top bar's ground and the navigation's shape by [visual
foundation](visual-foundation.md), section 10. The stacking order and the skip link stand.

- **Top bar** on the solid page ground with a hairline under it (no identity bar, no frosted blur):
  the product mark and name, the host name as plain text, the pending-changes indicator,
  notifications, and the user menu. Nothing on the bar looks like a filled button; its controls are
  the `plain` variant.
- **Side navigation** on `page`, grouped as OMV groups it (System, Network, Storage, Services,
  Users, Diagnostics) so existing users find things. The current item has the `selected` tint and
  `selected-label` text (5.89:1 light, 8.28:1 dark) plus a non-colour cue (a heavier weight) and
  `aria-current="page"`. No bar on its leading edge (10). An item whose page
  exists only in the classic interface says so with a short word and the external-link mark.
- Under 1024px wide the side navigation collapses to a drawer.
- **What stacks under the top bar**, in this order and never side by side: the top bar; the
  unencrypted-connection notice (UI-12), which stays for the whole visit; the pending-changes band
  (5.8), which comes and goes. Both bands are full width and in the page flow, not fixed, so they
  never cover a focused control (6); only the top bar may be sticky, and it carries the pending
  indicator, so nothing is lost when the bands scroll away. A skip link to the main content is the
  first focusable element on every page.
- **The unencrypted-connection notice reads as a notice, not as the frame** (owner, 2026-11-28: it
  was "easy to see as background noise"). `NoticeBanner tone="warning"`: the raised ground between
  two rules in `warning-stroke`, the lock icon in `warning-stroke`, the first sentence ("This
  connection is not encrypted.") semibold in `warning-label`, the rest in the body ink, and the HTTPS
  link. No wash and no orange fill: a wash is never a status ground (3.10), and a filled band would
  outshout what needs the person on the dashboard. The pending band keeps its gold.
- One page title per page, in the content area. Breadcrumbs only below the second level.
- **Breadcrumbs show only the parent page** (owner, 2026-11-25): one plain link in the link colour,
  underlined, above the page title ("Shared folders" over "Photos"). No separator (no chevron,
  slash or dot) and no crumb for the current page, which the title already names. It is a `nav`
  named "Breadcrumb". Where a page spec writes a trail ("ZFS" › the pool › "Add a file system"),
  only its nearest ancestor is shown; `Breadcrumbs` does that for a caller that still passes the
  whole trail, and an item marked `current` renders nothing.
- The address bar always reflects where you are, but a URL only ever _selects a view_. See 7.

### 5.2 Data tables

- The default presentation for disks, file systems, shares, users and jobs.
- Header on `muted`, in sentence case, regular weight, in the secondary ink; sortable columns marked
  with an arrow that shows the sort direction and states it to assistive technology (`aria-sort`).
- Rows on `surface`, separated by `border`. No zebra striping (it fights the selected and hovered
  states).
- **A row that opens something is one target** (owner, 2026-12-07): its name is a `RowLink`, a
  real link stretched over the row, so pointing anywhere on the row lights it and pressing it opens
  the page. The name reads as the row's title (body ink, medium weight, no underline) and shows no
  hover of its own; a chevron at the row's end says it opens. The hover fill sweeps in once
  (`row-hover`, pressed `row-pressed`; foundation 7.2, "Row hover"), and the focus ring goes round the
  row, inside it. Any other control in the row (`RowControl`) stays pressable. **A row that opens
  nothing has no hover at all.** **Selected** is the `selected` tint plus a checked checkbox. A row
  is never selected by colour alone.
- A row's icon stands on the row with no tile (`RowIcon`), as an area's icon does: the outline in the
  row's ink, the closed shapes in the area's fill.
- Numbers right-aligned with tabular numerals; identifiers in mono; status as its icon and word in
  its own column. A row's state is never a coloured edge.
- Actions that apply to a selection live in a toolbar above the table and are disabled, with a
  reason in the tooltip, when they do not apply. Destructive actions sit apart from the rest.
- Loading shows skeleton rows of the right height. Empty shows an empty state (5.9). An error shows
  the error in place with a retry control. A stale table never looks current: show when it was last
  refreshed if it is not live.
- **A narrow table stacks** (owner, 2026-11-28: columns squeezed to a word's width help no one).
  Under 40rem of its own width (a phone, or a narrow column on a wide screen) the header goes and
  each row becomes a block; a sortable table keeps its sort buttons as one row above the blocks. The row's name is its title, at the top. A short status sits beside it,
  never a sentence. Every other column is a line under them that says the column's word, then its
  value, and a line with no value is left out. Every table gives each cell its place (`TableCell`
  `narrow`, `label`), says each fact once, and never builds a phone layout of its own. Cell minimum
  widths apply only when the table does not stack (`@min-[40rem]:`).

### 5.3 Forms and validation

- Label above the control, always visible. A placeholder is an example, never the label.
- **Explanations wait behind an (i)** (owner, 2026-12-07). A sentence that helps the first few
  times and then only takes space (a field's hint, a section's lead, a page's "what this is for")
  sits behind a small (i) beside the label or heading. Pointing at the (i) or pressing it opens the
  sentence in a bubble; Escape or a press elsewhere closes it. The sentence stays in the page for
  assistive technology. `FieldHint`, `PageSection lead` and `PageHeader about` do this by
  themselves. Keep in view what the reader must not miss: a warning, a consequence, a status, a
  count, a value that changes as they type (`FieldHint visible`, `leadVisible`). Say what the
  setting does in plain words; never require Linux knowledge to understand a field.
- **Draw it where a picture says it.** A page's purpose is a picture beside its title (who
  connects, what passes, the NAS: `FlowPicture`); a page and its main sections carry their area's
  icon (`AreaTile`), which stands on the page with no tile behind it: the outline in the area's
  ink, its closed shapes filled with the area's fill tint (an open line, such as a tick or a
  person's shoulders, stays a line). The sentence the picture replaces goes behind the (i).
- **Validation errors** use the `critical-label` text colour and the `critical-stroke` edge, with
  an icon and a message below the field that says how to fix it, linked with `aria-describedby`. A
  red border alone is not an error message. Validate on blur and on submit, not on every keystroke.
- Required fields are marked in words ("Required") or with an asterisk that is explained once.
- **Saving a form does not apply it.** After a save, the pending banner appears (5.8). The save
  button says "Save", not "Apply".
- **Secrets** (passwords, keys, tokens, shared secrets) are masked, have a deliberate reveal
  control, are never pre-filled with the stored value, and are never echoed back in a toast, a URL
  or a confirmation dialog. An existing secret is shown as "Set" with a "Change" control.
- Disabled controls say why (tooltip or hint). Prefer hiding what can never apply and disabling
  what could.
- **A schedule repeats, so it has no calendar.** A day is chosen with `DayChoice`, a grid of buttons
  seven to a row: the weekdays in one row (short words, each named in full), the days of a month
  laid out like a month's page with no month named. Under 17rem it is five to a row. How often and
  the time stay lists. A time takes only the precision the setting is stored with: whole hours for
  disk self-tests.

### 5.4 Destructive-action confirmation

For anything that destroys data or cuts access: wiping a disk, deleting a file system, a share, a
user or a certificate in use, resetting configuration.

- A modal dialog that **names the exact object** ("Wipe disk `/dev/sdb`, WDC WD40EFRX, 3.6 TiB")
  and states the consequence in one plain sentence, including what depends on it ("2 shared folders
  use this file system").
- **Type-to-confirm** for the irreversible ones: the user types the object's name. The confirm
  button stays disabled until it matches.
- The confirm button is `destructive`, carries a verb and the object ("Wipe disk"), and is never
  the default focus; focus starts on Cancel. Enter does not confirm.
- Colour is never the only signal: the dialog has a warning-shape icon, a title that states the
  action, and the typed confirmation.
- No "don't ask again" on a destructive confirmation.

### 5.5 Status labels and health indicators

One anatomy per status, used everywhere:

- **Status label** (`StatusLabel`): the status icon and the status word, both in `-label`, 14px
  medium. No capsule, no wash, no edge: a pill is kept for a removable filter token or a count
  badge (10).
- **Icon alone** (`StatusDot`, where the word does not fit, such as a compact tile): the same icon,
  with the word next to it or in an accessible name plus tooltip. There is no coloured disc. **Unknown
  is a dashed ring**, because OK and Unknown are close under deuteranopia (3.4).
- **A healthy thing shows no mark beyond its word**, and often not even that: status marks appear
  where they say something.
- The words are fixed: **OK, Warning, Critical, Unknown**, plus **Disabled** and **Stopped**, which
  use the Unknown treatment with their own word. Do not invent synonyms per page.
- A roll-up shows the worst state of its children and says how many ("1 of 4 disks: Critical").
- Unknown is never rendered as OK, and "no data yet" is never green.

### 5.6 Capacity meters and everything that shows progress

**Filled, never outlined** (owner, 2026-11-26). Anything that shows progress or an amount of a
whole is drawn in two fills and nothing else:

- **The amount is `usage`**, the blue.
- **The rest is `usage-empty`**, a slate: `#c2cfdb` light (OKLCH 0.848 0.022 246), `#3b495b` dark
  (0.401 0.035 255).
- **No stroke** round the track, the ring or the cells. The amount is read against the rest, so that
  pair carries the value (WCAG 1.4.11): 3.29:1 light, 3.68:1 dark.
- The rest only has to show on its ground, not to pass a bar: 1.42 to 1.59:1 on the light grounds
  (page 1.42, card 1.59), 1.60 to 2.06:1 on the dark ones (page 2.06, card 1.91).

It covers capacity meters, segment bars, progress bars, task and job progress, the first-steps
progress, a password-strength line, and a level drawn against a fixed range, such as a temperature
gauge. A level with no whole (a temperature column on a chart) is a filled bar with no track.

- **Always paired with numbers**: "3.1 TiB of 3.6 TiB (86%)", tabular.
- The bar is blue. Crossing an admin-configured threshold adds a Warning or Critical status label
  beside the figure; only then may the amount take the status colour, and never without its word.
  It takes the status **stroke**, not the fill, because it must clear 3:1 on the rest:
  `warning-stroke` 3.07:1 light, 3.88:1 dark; `critical-stroke` 3.70:1 light, 3.19:1 dark. The fills
  do not (the warning fill is 1.49:1 on the rest in light, the critical fill 1.69:1 in dark).
- **The first-steps progress** keeps the accent (rethink A4), at its `action-label` step: 4.84:1
  light, 3.60:1 dark on the rest. `action-stroke` would be 2.56:1 in dark.
- **No reading** is not empty: a dashed outline in `unknown-stroke` with the Unknown icon, never an
  empty track. **Loading** is the still `muted-strong` skeleton step. The Unknown grey fill is close
  to the rest (4.9 apart), so it never stands for one.
- In compact density the bar is counted out in cells: used cells in the amount's colour, empty
  cells in `usage-empty`, with gaps between them and no edge.
- It is exposed as a `meter` (or `progressbar`) with `aria-valuenow`, `aria-valuemin`,
  `aria-valuemax` and a text alternative.

### 5.7 Long-running tasks and log output

- A task (installing updates, building an array, a file-system check) has a title, a state
  (Waiting, Running, Succeeded, Failed, Cancelled) as a status label, a progress bar where progress is known,
  elapsed time, and a cancel control where cancelling is safe. Waiting is a step in a list that has
  not started yet because an earlier step is still running ([UX audit](ux-audit.md), R5). It uses the
  Unknown treatment with its own word, as Disabled and Stopped do (5.5); it is never pending gold.
- **Output is shown on the terminal pair** in both themes: `terminal` ground,
  `terminal-foreground` text (13.68:1 light theme, 14.57:1 dark), `terminal-muted` for timestamps
  (6.40 and 6.82:1), Roboto Mono 13px. The text has a faint green tint as a nod to OMV's terminal;
  it is not a status and nothing in the output is coloured as one.
- **Output is text.** It is rendered as text nodes, never as HTML. ANSI colour codes are stripped
  or mapped to a fixed, audited set; they are never passed through.
- The view follows the tail while the user is at the bottom and stops following when they scroll
  up. There is a copy control and a download control.
- A task survives navigation: leaving the page does not cancel it, and a running task is reachable
  from the top bar.
- When a task ends, the result is announced through a polite live region and stays on screen until
  dismissed.

### 5.8 The pending-changes banner

OMV's signature, and the only place the pending gold appears at size. Its colours are
[visual foundation](visual-foundation.md), section 3.6: gold `#ffcd47`, navy ink.

- A full-width band on `pending` with `pending-foreground` text, directly under the top bar, shown
  whenever there are saved-but-unapplied changes. It is not dismissible while changes are pending.
- It says what is pending in words ("3 pending changes: SMB, SSH, Network"), with **Apply** and
  **Undo** controls that carry the count ("Apply 3 changes", "Undo 3 changes"). "Undo" is the one
  verb for discarding pending changes everywhere, the job runner included; the backend method is
  still `Config.revertChangesBg`. Buttons on the band are outlined in the navy ink; the gold is the
  ground, not the button. Apply is the inverse pair (gold words on navy).
- Undo asks first: a plain confirmation that names what is lost ("The saved changes to SMB, SSH
  and Network are discarded"), focus on Cancel, no typing, since nothing on disk is lost.
- Apply opens a confirmation that lists the affected services and warns when applying may cut the
  current connection (network and web-server changes).
- The item that is pending carries a small pending mark (the pending icon with `pending-stroke`,
  3.26 to 3.97:1 light) and, as text, `pending-label`.
- The top bar's pending count (a count badge, the one pill on the bar) is the gold edged in
  `pending-stroke`, so it clears 3:1 on the light page where the gold alone does not (1.34:1).
- While changes are being applied the band shows progress, both controls are unavailable, and a
  "Show progress" control opens the apply task's output. Unavailable, the controls are dashed
  outlines in the navy ink, never faded: navy at partial opacity over the gold is an unaudited
  khaki.
- If applying fails, the band says so and its first offer is "Try applying again" (UX audit R7);
  Undo stays available.
- The same indicator sits in the top bar, so the state is visible when the band is scrolled away.

### 5.9 Empty states

- One sentence saying what belongs here and one primary action to create it. An icon is optional
  and neutral.
- An empty table caused by a filter says so and offers to clear the filter.
- "No disks found" and "could not read disks" are different states and look different.

### 5.10 Toasts

- For confirmation of something the user just did ("Shared folder saved") and for background
  results. Never for an error the user must act on (that goes in place, or in a dialog), and never
  the only record of a failure.
- Neutral `surface` with an icon; a status toast uses the status icon and word, not a filled
  status ground.
- Polite live region; errors are assertive. Auto-dismiss after about 5 seconds only for
  confirmations; anything with an action or an error stays until dismissed. Dismissible by
  keyboard, and timing pauses on hover and focus.
- Toast text is plain text and never contains a secret or raw server output.

---

## 6. Accessibility

The bar is **WCAG 2.2 level AA**. In particular:

- **Contrast**: section 3.11, enforced by the audit.
- **Never colour alone** (1.4.1): status, selection, validation, required fields, links in running
  text (underlined), chart series.
- **Keyboard** (2.1.1, 2.1.2): everything is operable without a pointer; no trap; menus, dialogs,
  tabs and tables follow the WAI-ARIA Authoring Practices patterns. Use the Base UI primitives rather
  than hand-built ones.
- **Focus visible and not obscured** (2.4.7, 2.4.11): section 4.6. Sticky bars must not cover the
  focused element.
- **Target size** (2.5.8): at least 24 by 24 CSS pixels, including icon buttons in dense tables;
  44 by 44 where touch is the main input.
- **Dragging** (2.5.7): anything draggable (dashboard tiles, column order) has a non-drag
  alternative.
- **Reflow and zoom** (1.4.10, 1.4.4): usable at 320 CSS pixels wide and at 200% zoom without
  two-dimensional scrolling, except inside data tables, which scroll in their own region.
- **Reduced motion** (2.3.3): section 4.5.
- **Names, roles, values** (4.1.2) and **status messages** (4.1.3): live regions for task results,
  save confirmations and validation summaries.
- **Authentication** (3.3.8): the sign-in and one-time-code forms allow paste and password
  managers; one-time-code fields use `autocomplete="one-time-code"`.
- **Consistent help and no redundant entry** (3.2.6, 3.3.7).
- **Language**: all strings come from the translation catalogue; layouts tolerate text 40% longer
  than English and do not rely on word order.

Check each screen in light and dark, in greyscale (`filter: grayscale(1)`), and with the browser's
deuteranopia and protanopia emulation. In greyscale every status must still be identifiable.

---

## 7. Security rules for the UI

The normative requirements are in [`docs/05-security.md`](../05-security.md).
The rules below are the ones that shape components; where the two differ, that document wins.

1. **No `innerHTML`, no `dangerouslySetInnerHTML`.** Everything from the server (names, comments,
   device labels, log lines, error messages, task output) is rendered as text.
2. **No server-provided HTML or Markdown is rendered, at all** (UI-2). There is no sanitiser
   and no "rich text from the API" component; a sanitiser is a thing that can be bypassed, and
   nothing in a NAS console needs one. Help text and documentation are part of the build.
3. **No navigation to a target supplied by the server or by the URL** (UI-3). No open
   redirects, no `returnUrl` parameter of any kind (after login the app goes to a fixed route), no
   `window.open` of an API-supplied address. External links are fixed in the code, open with
   `rel="noopener noreferrer"`, and are visibly external.
4. **No route may derive an API call from URL parameters.** A URL selects a view; it never names an
   operation, a method or its arguments. Every state-changing request follows an explicit user
   action on the page.
5. **Secrets are masked and never echoed**: section 5.3. They are never written to the URL,
   browser storage, logs, analytics or error reports.
6. **No inline scripts or styles**, so the content security policy can forbid them. No third-party
   scripts, fonts, images or analytics; the console makes no request to any other origin.
7. **Templating never evaluates data.** No client-side template engine is run over server data, and
   no string from the server is ever passed to `eval`, `new Function` or a template compiler.
8. **Destructive actions** follow 5.4 (UI-8).
9. **Error messages are plain and safe**: show the server's user-facing message as text; never a
   stack trace. (`rpc.php` returns no correlation identifier, so there is none to show.)

---

## 8. Adding or changing a colour

1. **Name its job** from the table in 2.1. If none fits, it does not get a hue.
2. **Give it its place in the scheme** of [visual foundation](visual-foundation.md), section 3.6: the
   blue base, the attention arc opposite it, the quarter turn, or a gap between them. Words on a
   light fill are Sky's navy. A colour with no place in the scheme does not come in.
3. **Reuse a family.** If a new one is unavoidable, give it the full shape (fill, foreground,
   label, stroke) with light and dark values. Build values in OKLCH so the hue stays put:
   `node tools/colour-audit.mjs oklch 0.55 0.12 240`.
4. **Declare it in `design/tokens.css`** as a primitive plus semantic roles, hex only.
5. **Add its pairs to `PAIRS`** in `tools/colour-audit.mjs` in the same change: every ground the
   colour can land on, with the right bar (`text`, `ui`, or `deco` with the reason). If it must be
   told apart from another colour, add the pair to `DISTINCT`.
6. **Run the audit.** `contrast` must exit 0. A new hue within 10 of an existing one with a
   different meaning, in any column of `distinct`, needs a non-colour cue wherever both can appear.
7. **Look at it** in `design/preview.html` (mirror the token there) and in the app: both themes,
   greyscale, deuteranopia.
8. **Update the numbers in this guide** that the change affects.

### Running the audit

```
node tools/colour-audit.mjs                # contrast + distinct + neutrals
node tools/colour-audit.mjs contrast       # exit 1 if a required pair fails; add --quiet for CI
node tools/colour-audit.mjs distinct       # status, brand and series under simulated CVD
node tools/colour-audit.mjs neutrals       # hue drift and chroma of the slate ramp
node tools/colour-audit.mjs legacy         # the stock OMV palette's measured defects
node tools/colour-audit.mjs measure '#fff' '#5dacdf'   # one ad-hoc pair
```

`contrast --quiet` belongs in the test target so a token change that breaks a pair fails the build.
The script needs only Node; it has no dependencies. Colour-vision deficiency is simulated with the
Machado, Oliveira and Fernandes (2009) matrices at full severity; APCA uses the 0.0.98G-4g
constants. Both are approximations: the simulation is a guide to which pairs need a second cue, not
proof that a pair is safe.

---

## 9. Checklist

- [ ] Every chromatic element names one of the five jobs (section 2); the rest is neutral.
- [ ] Sky is the only interaction hue and Cobalt only says "do this"; hover is neutral; one filled
      accent per region.
- [ ] The pending gold appears only for pending configuration; nothing else is gold or yellow.
- [ ] Every colour has its place in the scheme of foundation 3.6; ink on a light fill is navy.
- [ ] Status hues mean only status; there is no blue "info" severity.
- [ ] Words use `-label` (or `-foreground` on a solid fill); fills and strokes are not text colours.
- [ ] Every status has its word or a distinct icon shape; Unknown is a dashed ring; greyscale and
      deuteranopia views still tell the states apart.
- [ ] `node tools/colour-audit.mjs contrast` exits 0; advisory pairs are labels, not body text.
- [ ] No literal colours, raw palette classes or primitives in components.
- [ ] No gradients but the area under a live line; alpha tints only on the audited grounds.
- [ ] None of the twenty habits of section 10, checked element by element: is it here because this
      screen needs it?
- [ ] Charts: at most four series, directly labelled, each with its own dash or marker; no status
      hues, blue or the pending gold in a series.
- [ ] Both themes checked; dark is not an inversion.
- [ ] Focus ring visible on every control, on every ground, including the top bar.
- [ ] Keyboard-only pass of the screen; targets at least 24 by 24.
- [ ] Destructive actions: named object, typed confirmation, focus on Cancel, verb on the button.
- [ ] Sizes, counts and times use tabular numerals; identifiers use mono.
- [ ] Nothing from the server is rendered as HTML; no secret is echoed; no URL parameter drives an
      API call.
- [ ] No openmediavault logo artwork; the product is labelled as a community plugin.

---

## 10. The generated look: what we never do

The owner, 2026-11-25: twenty habits mark a design as generated by a machine rather than made for
its screen. None of them is used anywhere: not in the library, the lab prototypes or a page. This
section overrides every other section of this guide, the [visual foundation](visual-foundation.md)
and any spec that asks for one of the habits.

The test behind all twenty: **a habit is used because it is the default look, not because the
screen needs it.** For any decoration, ask what it tells the person that nothing else on the screen
does. If the answer is nothing, it goes.

| #   | Never                                                                                                                        | Instead                                                                                                                                                                                                                                                                                                                                                                                |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | An arrow or chevron glyph on a button or a text link                                                                         | The words say where it goes ("Sharing settings"). Kept: the chevron of a disclosure (it shows open or closed), the chevron at the end of a row whose whole surface opens it (owner, 2026-12-07: the sign at rest that the row opens), the external mark on a link that opens a new tab (it warns of the tab), and icon-only previous and next in pagination where the words do not fit |
| 2   | Separators between words or values: `·`, `•`, `\|`, `/`                                                                      | A sentence with commas ("92 % used, 290 GiB free"); separate labelled values (label over value, or a fact list); or a real gap between distinct cells. Metadata that only repeats what the screen already shows is removed, not reformatted                                                                                                                                            |
| 3   | Eyebrows: small uppercase, letter-spaced labels above headings, sections, values or columns                                  | Sentence case at the size the job needs. A section has a real heading. A value has its label in sentence case, regular weight, secondary ink, beside or above it. Table and map column headers are in sentence case. Where the content explains itself, no label at all                                                                                                                |
| 4   | Cream, beige, paper or other warm off-white grounds                                                                          | The cool neutrals of the Sky scheme (foundation 3.6)                                                                                                                                                                                                                                                                                                                                   |
| 5   | Italic for emphasis in a heading or in copy, the one slanted word in a headline                                              | Emphasis comes from the words and from weight                                                                                                                                                                                                                                                                                                                                          |
| 6   | Sparkle, magic wand, stars or "AI" glyphs                                                                                    | The icon of the actual thing or action                                                                                                                                                                                                                                                                                                                                                 |
| 7   | Everything in a card                                                                                                         | Regions sit on the page ground, separated by space and their heading; groups inside a region by alignment and, where needed, a hairline rule. A card (a raised or outlined surface) is only for a thing the person handles as one unit: a dialog, a menu, a popover, an item whose whole surface opens it, a form being filled                                                         |
| 8   | The word "quiet", in copy or in a design document describing a style ("a quiet button", "quiet text")                        | Plain, secondary, subdued, or what it is: "secondary text", "a text button", "the `plain` button". The one exception is the drive's acoustic mode, "Quiet, slower"                                                                                                                                                                                                                     |
| 9   | Numbers on sections, headings or steps as decoration; a stepper rail                                                         | First steps are a checklist: a tick when done, an empty circle when not, the next one's button in the accent. Forms have no "1. 2. 3." sections. Numbers stay only where order is the content (a RAID disk order, a priority)                                                                                                                                                          |
| 10  | Anything that pulses, breathes or blinks; green "live" or "online" dots                                                      | A live readout says once, in words, how often it updates, or says nothing. A healthy thing shows no dot at all; a status mark appears only where it says something. Skeletons stand still. Drawings of disks have no light. The one thing that repeats is a spinner beside words that say work is running                                                                              |
| 11  | Ambient light, radial glows, blurred colour shapes or frosted-glass blur behind headings or regions                          | Plain grounds. The sticky top bar is the solid page ground with a hairline under it                                                                                                                                                                                                                                                                                                    |
| 12  | A display serif or a fashionable display face                                                                                | One sans family (Inter) and one mono (Roboto Mono). The compact density's old working name "Instrument" is never shown                                                                                                                                                                                                                                                                 |
| 13  | A coloured left edge (a border, a bar or a `::before` strip) on cards, rows, alerts, callouts or the current navigation item | A row's state is its leading status icon and its coloured state word; a card's, the status icon before its title (`CardTitle tone`). The current navigation item has the selected tint and a heavier weight                                                                                                                                                                            |
| 14  | Rows of same-shaped tiles: an icon, a title and a line of text, three across                                                 | Say it in the place it belongs: an add-on the map already shows is a row of the map; any other add-on is one line in the NAS's facts. Live readouts are one line of figures of different widths, not boxes                                                                                                                                                                             |
| 15  | Pills near the headline, and status drawn as a pill everywhere                                                               | The answer sentence and what needs the person carry it; the map shows status in place. A status is its icon and a coloured word (`StatusLabel`), no capsule. A pill is kept only for a removable filter token or a count badge                                                                                                                                                         |
| 16  | The word "real" in copy ("real-time", "real data", "the real thing")                                                         | Say what it is ("live"), or nothing                                                                                                                                                                                                                                                                                                                                                    |
| 17  | Made-up figures: trends, "uptime 99.9 %", invented history, counts the backend does not give                                 | Every figure on screen comes from a backend read named in the contract. A prototype's model names the source method of each figure. Fixtures stay plausible and agree with each other                                                                                                                                                                                                  |
| 18  | Fragments set as sentences ("Holds the system." "Not in use yet." "All OK." "None yet.")                                     | Either a label that is part of a field ("Shared folders: none") or a complete sentence that tells the person something ("This drive holds the system itself, so it keeps no shared folders."). A headline is a full short sentence ("Everything is working.", "Four things need you.")                                                                                                 |
| 19  | Sections fading or rising in, on scroll or on entrance                                                                       | Content is there when the page is. Motion answers the person's action or a change of state. The one exception the owner approved: the NAS assembling on the first visit and on "Show me around", played once, never on scroll                                                                                                                                                          |
| 20  | Dithered gradients, noise or grain                                                                                           | Flat grounds                                                                                                                                                                                                                                                                                                                                                                           |

Also out, for the same reason: gradient fills on surfaces and buttons, glassmorphism, oversized
rounded corners on everything, emoji in copy, and decorative large numbers. One gradient is left:
the area under a live line, which shows the data (foundation 3.4).

### 10.1 What the system does about it

- **Tokens and the stylesheet.** There is no ambient-light token or utility, no `animate-pulse`,
  `animate-ping`, `animate-bounce` or breathing keyframe, and no blur step (`backdrop-blur-*` and
  `blur-*` generate nothing). `animate-spin` is the one repeating motion. The tests of
  `css-ui-style` fail if any of these comes back.
- **Components.** `StatusLabel` is the status (its icon and word); `StatusPill` is its deprecated old
  name, and `StatusDot` draws the icon, not a disc. `Card` no longer takes a lit or tinted state:
  `tone` on a `Card` is deprecated and paints nothing, and `CardTitle tone` leads the title with the
  status icon. `CardChevron` is deprecated and renders nothing. The button variant is `plain`;
  `quiet` is its deprecated alias. Table headers, menu, select and palette group labels, chart and
  map labels are sentence case and regular weight. Skeletons, loading tracks and an indeterminate
  progress bar stand still. The top bar is solid with a hairline, the page has no glow, the drive
  bay has no lights and no gradient, and a page's answer has no entrance motion. `Breadcrumbs`
  renders the parent page's link alone, with no chevron; `BreadcrumbItem current` is deprecated and
  renders nothing. The jump highlight (`animate-arrive`, the ring round what a link, search or the
  command palette jumped to) appears once, holds still for about a second and fades; under reduced
  motion it is shown still for a second and removed without the fade. It never flashes or repeats.

### 10.2 How to check

- Search the change for `·`, `uppercase`, `tracking-`, `letter-spacing`, `border-inline-start`,
  `border-l`, `border-s` on a coloured edge, `before:` strips, `animate-pulse`, `animate-ping`,
  `radial-gradient`, `blur`, `italic`, `sparkle`, `rounded-full` around a status, and for "quiet" and
  "real" in copy.
- Look at every screenshot and ask of each element: is it here because this screen needs it?

---

## 11. Words: Simplified Technical English

Every string in the interface follows ASD-STE100 (Simplified Technical English), about 80% strict
(owner, 2026-12-06: "more words doesn't mean better"). The aim is text that reads right the first
time. Fewer words help only when the sentence still sounds like a person wrote it: a clipped
fragment that must be read twice is worse than a longer sentence (owner, 2026-12-07). This section
overrides any wording in a spec, a design document or the catalogue.

### 11.0 The reader

The owner, 2026-12-11: the reader installed openmediavault. They put Linux on a machine, booted it
and found this interface, so they know their way around a NAS. Earlier copy was written for someone
who struggles with a desktop computer. That was wrong. This section overrides every older audience
statement: the "newcomer" walk in `redesign-rethink.md` P.1 and P.4, "no Linux knowledge assumed"
in specs, and plain-word names in the catalogue.

**What the reader knows:** NAS, disk, partition, file system (EXT4, Btrfs, XFS), RAID levels and
ZFS layouts, SMB, NFS, SSH, rsync, shares, users and groups, permissions, IP addresses, DHCP, DNS,
gateway, MTU, VLAN, device paths such as `/dev/sda`, and mount points.

**What the reader may not know:** Linux internals. That is systemd units, `fstab`, `mdadm`, `zpool`
commands, `smb.conf` options, NFS export options such as `no_root_squash`, POSIX ACLs and cron
syntax. It is also how openmediavault works: saving and then applying, and what an apply restarts
or cuts.

1. **Use the standard term as the name.** SMB, NFS, SSH, Rsync, RAID 1, RAID-Z2, EXT4, DHCP, MTU,
   share, user, group. Do not put a plain-word name in front of it: "SMB", not "Windows and Mac
   sharing (SMB)". Add a short gloss after the term only where the term alone does not say what a
   choice does: "RAID 5 (single parity)".
2. **Show identity values on the first view.** The device, the file system type, the mount point,
   the address. They identify the thing, so they are not hidden behind a "technical" switch.
3. **Explain only what the reader cannot know.** The save-and-apply loop, what a change cuts, what an
   option does when its name hides it, and behaviour internal to Linux. Do not explain what SMB, RAID 1
   or DHCP is. Put such explanations behind the (i), as before.
4. **Competent is not careless.** Destructive actions still say exactly what is lost. Warnings and
   consequences stay in view, and a wipe still names the disk and its serial number.
5. **Do not talk down.** No reassurance where nothing is at risk ("Nothing changes until you press
   Create"). No "Which should I choose?" for standard choices. No describing a well-known client
   ("Kodi and other media players use it").
6. **STE still applies.** It was made for maintenance technicians. Plain sentence structure does not
   mean plain vocabulary.

**Guided, not taught** (owner, 2026-12-11, approving the sample below): the reader knows NAS boxes
but may need a little guidance through this one. Make it easy, convenient and obvious to navigate.
Guidance means the next step is plain to see: a clear primary action, a link to where a fix lives,
a status that says what to do. It does not mean explaining the terms.

**Sample for the competent reader** (approved by the owner, 2026-12-11):

| Before                                                                                       | After                                                                    |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Windows and Mac sharing (SMB)                                                                | SMB                                                                      |
| Linux sharing (NFS)                                                                          | NFS                                                                      |
| Copy jobs (rsync)                                                                            | Rsync jobs                                                               |
| Mirror (RAID1)                                                                               | RAID 1 (mirror)                                                          |
| Standard (EXT4), recommended                                                                 | EXT4 (recommended)                                                       |
| The way Windows and Mac computers open shared folders (SMB). Linux computers can use it too. | (cut: the reader knows SMB)                                              |
| Share with Linux computers and media players / Kodi and other media players use it (NFS).    | Share over NFS (no hint)                                                 |
| Share with Windows and Mac computers                                                         | Share over SMB                                                           |
| Windows and Mac computers cannot open it because sharing has stopped.                        | SMB clients cannot open it because the SMB service has stopped.          |
| Windows and Mac computers cannot open it after you apply. The files stay.                    | SMB clients lose access when you apply. The files stay.                  |
| 3 people can read and change files.                                                          | 3 users can read and write.                                              |
| Only the built-in admin account can sign in. Add people and then give them access here.      | Only admin can sign in. Add users and then give them access here.        |
| Only people with a key can sign in. Add your key before you apply.                           | Only users with a public key can sign in. Add your key before you apply. |
| A "Technical columns" switch hides the device, the file system type and the address          | The columns show at once. The switch goes                                |

### 11.1 Read it as the user

These come first. A string that passes every other rule and fails one of these is wrong.

1. **Write a sentence a person would say.** Read it aloud. If it sounds clipped or you must read it
   twice, rewrite it. Join two short sentences when one is the reason for the other ("It is turned
   on but has stopped, so computers cannot connect to it.").
2. **Lead with the intent: the action or the thing the user cares about.** The main clause comes
   first; a condition, a place or a time comes after it. "Checking the disk health will wake any disk
   that is sleeping", not "Disk health is read only when you ask". "Computers can only read the
   files over NFS", not "Over NFS, computers can only read the files". "All files are lost if one
   disk fails", not "If one disk fails, all files are lost". "Use the classic interface to import a
   pool", not "To import a pool, use the classic interface".
3. **Leave out what is implied or does not change what the user does.** No "this is read-only", no
   "which takes a few seconds", no repeat of the title, the picture or the save bar.
4. **No word that reads two ways.** "Read only when you ask" reads as "read-only". Pick another word.
5. **A technical tone, never a chatty one.** The reader runs a NAS: do not greet them, cheer them
   or talk down to them. Headings name the thing: "System", "Live usage", "System map", "Setup
   checklist", "Account", not "This NAS", "Right now", "Your NAS", "First steps" or "Your account".
   Form sections are nouns ("Name", "Access", "RAID level"), not questions ("What is it called?").
   Say "needs attention", not "needs you". No "Welcome to", "so far", "Show me around".
6. **Few commas.** A comma usually means two ideas share one sentence. Put the result first and
   the cause after it with "because" and no comma: "Computers cannot connect to it because it has
   stopped", not "It has stopped, so computers cannot connect to it". Write "and then" for
   "then", "like" or "such as" with no commas around it, and split a sentence in two rather than
   add a comma clause ("..., which ..."). Keep commas only in lists of three or more and in data
   lines (model, serial number, size).

### 11.2 Limits

The limits are guides that catch rambling text. Never cut a sentence into fragments to meet one.

| Text                              | Limit                                                 |
| --------------------------------- | ----------------------------------------------------- |
| Page answer (the first sentence)  | 1 sentence, about 12 words                            |
| Heading, button, label, menu item | at most 5 words; a button is a verb and its object    |
| Help text under a field           | 1 sentence, about 15 words; none if the label says it |
| Instruction                       | 1 action, about 15 words, imperative                  |
| Description                       | at most 20 words a sentence                           |
| Notice or "What to do now"        | a 1-sentence cause, then numbered steps               |
| Dialog body                       | at most 2 sentences: what is lost, what stays         |
| Error                             | what failed, then what to do                          |

### 11.3 Rules

1. **Active voice, simple tenses.** "Save the changes", not "The changes will be saved". "Will" is
   fine for what happens next ("will wake"). Use "can" and "cannot", not "could not", "is able to"
   or "may".
2. **Imperative for steps.** One action a sentence. Number the steps when there are two or more.
3. **No filler.** Cut "just", "simply", "please", "currently", "any more", "a while", "in order
   to", "note that", and hedges.
4. **No conditions in a sentence where a state can show them.** Show "Off" and its consequence, not
   "If it is off, then ...".
5. **One reassurance, where loss is feared.** "The files stay." once, beside the action that seems
   to delete them. Never in a status line.
6. **The standard term is the name** (11.0, rule 1): "NFS", not "Linux sharing (NFS)". A gloss,
   where one is needed, comes after the term and only once a page.
7. **No idioms, no phrasal verbs where a verb exists**: "start" not "fire up", "find" not "look
   up". "Turn on" and "turn off" are the exceptions (see 11.4).
8. **Sentence case, full stops on sentences, none on labels.**

### 11.4 One word, one meaning

| Use               | For                                    | Not                                   |
| ----------------- | -------------------------------------- | ------------------------------------- |
| turn on, turn off | a service, a feature, a share option   | enable, disable, activate, switch on  |
| start, stop       | a job, a check, a running task         | run (as a noun), fire, kick off       |
| save              | store a change on the NAS              | submit, commit, OK                    |
| apply             | make saved changes take effect         | save (for this), activate, deploy     |
| delete            | data is gone                           | erase, destroy, remove (for data)     |
| remove            | only the setting goes; the data stays  | delete (for this), unlink, detach     |
| wipe              | erase a disk                           | format, clean, delete (for a disk)    |
| disk              | the hardware                           | drive, device (in copy)               |
| file system       | where files are kept on a disk         | drive, volume, partition (in copy)    |
| shared folder     | a folder that the NAS shares           | folder alone, when it is ambiguous    |
| share             | an SMB or NFS share of a shared folder | export (for SMB), mount (for a share) |
| user, group       | an account and a group on the NAS      | person, people, account, member       |
| computer, client  | a computer that connects to the NAS    | machine, device, box                  |
| NAS               | this server                            | server, system, box                   |
| open              | a person or computer reads a folder    | access, reach, mount (for a person)   |
| cannot            | a fact                                 | could not, is unable to, may not      |

### 11.5 Before and after

| Before                                                                                                                                                                                                                                             | After                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Disk health is read only when you ask. It wakes sleeping disks, which takes a few seconds.                                                                                                                                                         | Checking the disk health will wake any disk that is sleeping.                                                           |
| Welcome to nas. / No problems found so far. / Right now                                                                                                                                                                                            | nas / No problems found. / Live usage                                                                                   |
| Over NFS, computers can only read the files.                                                                                                                                                                                                       | Computers can only read the files over NFS.                                                                             |
| It is on, but stopped. Computers cannot use it.                                                                                                                                                                                                    | It is turned on but has stopped, so computers cannot connect to it.                                                     |
| Updates finish when the NAS restarts. Restart it from the power menu of the classic interface.                                                                                                                                                     | Restart the NAS to finish installing updates. Use the power menu in the classic interface.                              |
| After the changes are applied, no shared folder can be reached from Windows or Mac computers: 3 folders are shared now (Films, Music, Photos). The files stay on the NAS, and each folder keeps its sharing options for when you turn it on again. | Windows and Mac computers cannot open Films, Music and Photos after you apply the changes. The files and settings stay. |

### 11.6 How to check

1. Read every changed string on the screen, at 390 px and at desktop width, as the user. Apply
   11.1 first.
2. Run `node tools/copy-check.mjs`. It flags filler words and very long text. It cannot tell if a
   sentence reads well, so a clean result does not mean the copy is done.
