// SPDX-License-Identifier: GPL-3.0-or-later
// The form pattern's pieces as the prototypes use them (rethink spec 3.1 to 3.9). Development only
// (UI-11). The pieces themselves are the library's (FormHeader, FormLayout, FormSection,
// StatementRow, ChoiceCards, MoreOptions, ConsequenceList, ErrorSummary, ActionBar, RunSteps,
// FormReviewSheet); what is here gives them the prototypes' words and model types, since the library
// carries no words of its own. ToggleCard, Help, Tip, Address and SettingRow stay lab-local: Add
// storage does not use them. Styling of the lab-local pieces is forms.css; geometry reaches the CSS
// as custom properties through the CSSOM (UI-1).
import type {
  Consequence,
  RunStep as LibraryRunStep,
  RunStepState,
} from "@omv-webui/react-ui-components";
import {
  Button,
  ChoiceCard,
  ChoiceCardGroup,
  CopyButton,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  FormReviewSheet,
  ActionBar as LibraryActionBar,
  ChoiceCards as LibraryChoiceCards,
  ConsequenceList as LibraryConsequenceList,
  ErrorSummary as LibraryErrorSummary,
  FormHeader as LibraryFormHeader,
  FormLayout as LibraryFormLayout,
  FormSection as LibraryFormSection,
  MoreOptions as LibraryMoreOptions,
  RunSteps as LibraryRunSteps,
  StatementRow as LibraryStatementRow,
  Switch,
} from "@omv-webui/react-ui-components";
import type { ReactNode, RefObject } from "react";
import { useId, useState } from "react";
import type { FormIconName } from "./FormIcon.tsx";
import { FormIcon } from "./FormIcon.tsx";
import type { Sentence } from "./model.ts";

const SHORTCUT = { apple: "⌘ Enter", other: "Ctrl Enter" };

// ─── Header and layout ────────────────────────────────────────────────────────────────────────

/**
 * The page's title and one sentence on what it makes, the page it belongs to one link above (the
 * lab never navigates, so the parent is drawn as a link and goes nowhere).
 */
export function FormHeader({
  title,
  line,
  parent,
  icon,
}: {
  title: string;
  line: string;
  parent: string;
  icon?: FormIconName;
}) {
  return (
    <LibraryFormHeader
      className="lf-head"
      title={title}
      line={line}
      icon={icon ? <FormIcon name={icon} size={24} /> : undefined}
      parent={
        <nav aria-label="Breadcrumbs" className="lf-crumbs">
          <span className="lf-crumb-parent">{parent}</span>
        </nav>
      }
    />
  );
}

/** The library's FormLayout, its rail named "What this does". */
export function FormLayout({
  layoutRef,
  wide,
  questions,
  rail,
  bar,
  busy,
}: {
  layoutRef: RefObject<HTMLDivElement | null>;
  wide: boolean;
  questions: ReactNode;
  rail: ReactNode;
  bar: ReactNode;
  busy: boolean;
}) {
  return (
    <LibraryFormLayout
      ref={layoutRef}
      wide={wide}
      busy={busy}
      railLabel="What this does"
      questions={questions}
      rail={rail}
      bar={bar}
    />
  );
}

// ─── Questions ────────────────────────────────────────────────────────────────────────────────

/** One question, its words as the heading. No number: the order is not the content. */
export function FormSection({
  question,
  help,
  children,
  flagged,
}: {
  question: string;
  help?: ReactNode;
  children: ReactNode;
  flagged?: boolean;
}) {
  return (
    <LibraryFormSection
      question={question}
      help={help}
      data-flagged={flagged || undefined}
    >
      {children}
    </LibraryFormSection>
  );
}

/** A choice of one is a statement, not a radio (3.3). "Change" only when there is something to change to. */
export function StatementRow({
  icon,
  children,
  fact,
}: {
  icon: FormIconName;
  children: ReactNode;
  fact?: ReactNode;
}) {
  return (
    <LibraryStatementRow
      icon={<FormIcon name={icon} size={20} />}
      action={fact}
    >
      {children}
    </LibraryStatementRow>
  );
}

export interface ChoiceOption<V extends string> {
  value: V;
  title: string;
  line: string;
  /** A fact in tabular figures: "412 GiB free of 931 GiB". */
  fact?: ReactNode;
  /** A usage bar under the fact, 0 to 1. */
  used?: number;
  /** The technical term, in secondary text after the title (N5): "EXT4". */
  term?: string;
  recommended?: boolean;
  /** Kept visible, not choosable; the reason replaces the line (3.6). */
  unavailable?: string;
  /** A small drawing at the row's end that shows the choice: the arrangement glyph of a way. */
  glyph?: ReactNode;
  /** The line in the warning shape: what the choice risks ("One failing disk loses everything"). */
  warn?: string;
}

/** A choice of a few (3.6), as the library's radio ChoiceCards. */
export function ChoiceCards<V extends string>({
  label,
  name,
  value,
  options,
  onChange,
}: {
  label: string;
  name: string;
  value: V;
  options: readonly ChoiceOption<V>[];
  onChange: (value: V) => void;
}) {
  return (
    <LibraryChoiceCards<V>
      aria-label={label}
      name={name}
      value={value}
      onValueChange={onChange}
    >
      {options.map((option) => (
        <ChoiceCard
          key={option.value}
          value={option.value}
          title={option.title}
          term={option.term}
          line={option.line}
          fact={option.fact}
          used={option.used}
          warning={option.warn}
          recommended={option.recommended ? "Recommended" : undefined}
          unavailable={option.unavailable}
          glyph={option.glyph}
        />
      ))}
    </LibraryChoiceCards>
  );
}

export interface DriveOption {
  value: string;
  /** The drawing: the disk as its kind, or the array's icon. Decorative; the words say the kind. */
  picture: ReactNode;
  /** "8.0 GiB", set large: how people tell their disks apart first. */
  size: string;
  /** "hard disk", "SSD", "RAID array". */
  kind: string;
  model?: string;
  /** "/dev/sdb", in mono. */
  device: string;
  serial?: string;
  /** What is on it now, in the body colour: "Holds the file system old-pc (NTFS, 8.0 GiB)…". */
  holds?: string;
}

export interface DriveGroup {
  id: string;
  /** A short heading for the group: "Empty", "RAID arrays", "Holds something: erased if you choose it". */
  heading: string;
  options: readonly DriveOption[];
}

/**
 * The devices to choose from (redesign-add-storage 1.3), as the library's ChoiceCards in their
 * groups: radio cards for one disk, checkbox cards for several, each with the disk drawn as its kind,
 * its size large, its model, its device in mono and its serial number.
 */
export function DriveCards({
  label,
  name,
  multiple,
  groups,
  value,
  onChange,
  flagged,
  errorId,
}: {
  label: string;
  name: string;
  multiple: boolean;
  groups: readonly DriveGroup[];
  value: readonly string[];
  onChange: (value: string[]) => void;
  flagged?: boolean;
  /** The error under the list, so the choice is described by it. */
  errorId?: string;
}) {
  const cards = groups.map((group) => (
    <ChoiceCardGroup key={group.id} heading={group.heading}>
      {group.options.map((option) => (
        <ChoiceCard
          key={option.value}
          value={option.value}
          title={option.size}
          term={option.kind}
          titleSize="large"
          picture={option.picture}
          line={option.model}
        >
          <span className="lf-drive-ids">
            <code className="lf-drive-device">{option.device}</code>
            {option.serial ? (
              <span className="lf-drive-serial">
                Serial number <span className="lf-mono">{option.serial}</span>
              </span>
            ) : null}
          </span>
          {option.holds ? (
            <span className="lf-drive-holds">{option.holds}</span>
          ) : null}
        </ChoiceCard>
      ))}
    </ChoiceCardGroup>
  ));
  return multiple ? (
    <LibraryChoiceCards
      type="checkbox"
      aria-label={label}
      aria-describedby={errorId}
      invalid={flagged}
      name={name}
      value={value}
      onValueChange={onChange}
    >
      {cards}
    </LibraryChoiceCards>
  ) : (
    <LibraryChoiceCards
      aria-label={label}
      aria-describedby={errorId}
      invalid={flagged}
      name={name}
      value={value[0] ?? null}
      onValueChange={(next) => {
        onChange([next]);
      }}
    >
      {cards}
    </LibraryChoiceCards>
  );
}

/**
 * A way in, on or off (3.11 question 4): a row with the way's icon and name, and a switch whose
 * position and word say the state, not colour alone. A real checkbox with the switch role, so it is
 * named by its row and toggled by Space.
 */
export function ToggleCard({
  icon,
  title,
  term,
  line,
  checked,
  onChange,
  children,
}: {
  icon: FormIconName;
  title: string;
  term: string;
  line: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="lf-toggle" data-checked={checked || undefined}>
      <label className="lf-toggle-label" htmlFor={id}>
        <span className="lf-card-icon" aria-hidden="true">
          <FormIcon name={icon} size={24} />
        </span>
        <span className="lf-card-title">
          {title}
          <span className="lf-term"> {term}</span>
        </span>
        <span className="lf-card-line">{line}</span>
        <span className="lf-toggle-state" aria-hidden="true">
          <span className="lf-toggle-track">
            <span className="lf-toggle-thumb" />
          </span>
          {checked ? "On" : "Off"}
        </span>
        <input
          id={id}
          type="checkbox"
          role="switch"
          className="lf-card-input"
          checked={checked}
          onChange={(event) => {
            onChange(event.target.checked);
          }}
        />
      </label>
      {children ? <div className="lf-toggle-more">{children}</div> : null}
    </div>
  );
}

/** Pro options for one question (3.5), named for what is inside, saying when it hides a change. */
export function MoreOptions({
  what,
  changed,
  open,
  onOpenChange,
  children,
}: {
  what: string;
  changed: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <LibraryMoreOptions
      label={`More options: ${what}`}
      changed={changed}
      changedLabel={`, ${String(changed)} changed`}
      open={open}
      onOpenChange={onOpenChange}
    >
      {children}
    </LibraryMoreOptions>
  );
}

/**
 * Help on demand (G3, P.3): with tips on, a question-named disclosure; with tips off, the same
 * content behind a (?) icon with the same name, so the section is a line shorter.
 */
export function Help({
  tips,
  question,
  children,
}: {
  tips: boolean;
  question: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  if (tips) {
    return (
      <Disclosure open={open} onOpenChange={setOpen} className="lf-help">
        <DisclosureTrigger variant="inline">{question}</DisclosureTrigger>
        <DisclosurePanel>
          <div className="lf-help-body">{children}</div>
        </DisclosurePanel>
      </Disclosure>
    );
  }
  return (
    <span className="lf-help-q">
      <button
        type="button"
        className="lf-help-icon"
        aria-label={question}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <FormIcon name="help" />
      </button>
      <span id={panelId} hidden={!open} className="lf-help-pop">
        {children}
      </span>
    </span>
  );
}

/**
 * A one-line first-time tip (G2), dismissible; never shown with tips off. It sits on the page
 * ground: a small lightbulb, the tip in secondary text and "Got it" as a plain text button. No box,
 * fill or outline round it (generated-look rule 7: a tip is not a unit the person handles).
 */
export function Tip({
  children,
  onDismiss,
}: {
  children: ReactNode;
  onDismiss: () => void;
}) {
  return (
    <p className="lf-tip">
      <FormIcon name="tip" size={16} className="lf-tip-icon" />
      <span className="lf-tip-words">{children}</span>
      <Button
        variant="plain"
        size="sm"
        className="lf-tip-close"
        onClick={onDismiss}
      >
        Got it
      </Button>
    </p>
  );
}

// ─── The rail ─────────────────────────────────────────────────────────────────────────────────

const SENTENCE_ICON: Record<Sentence["icon"], FormIconName> = {
  made: "create-shared-folder",
  people: "group",
  smb: "smb",
  nfs: "nfs",
  nas: "info",
  warning: "warning",
  effect: "takes-effect",
  survive: "survive",
  level: "level",
  tag: "tag",
  mount: "mount",
};

function SentenceWords({ parts }: { parts: string[] }) {
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <strong key={`b${String(i)}:${part}`}>{part}</strong>
        ) : (
          <span key={`p${String(i)}:${part}`}>{part}</span>
        ),
      )}
    </>
  );
}

/** The model's sentences as the library's consequences: odd parts are the object names, in bold. */
function consequences(
  sentences: readonly Sentence[],
  iconFor?: Partial<Record<Sentence["icon"], FormIconName>>,
): Consequence[] {
  return sentences.map((s) => ({
    id: s.id,
    words: s.parts.join(""),
    content: <SentenceWords parts={s.parts} />,
    tone: s.tone ?? "default",
    icon: <FormIcon name={iconFor?.[s.icon] ?? SENTENCE_ICON[s.icon]} />,
    action: s.copy ? (
      <CopyButton
        text={s.copy.text}
        label={s.copy.label}
        copiedLabel="Copied"
        selectedLabel="Selected. Press Ctrl+C to copy."
        size="icon-sm"
      />
    ) : undefined,
  }));
}

/** The live consequence summary (3.7), from the model's sentences. */
export function ConsequenceList({
  sentences,
  iconFor,
}: {
  sentences: Sentence[];
  /** Icons that differ from the shared ones for this form. */
  iconFor?: Partial<Record<Sentence["icon"], FormIconName>>;
}) {
  return (
    <LibraryConsequenceList
      aria-label="What pressing the button does"
      items={consequences(sentences, iconFor)}
    />
  );
}

/** The error summary (3.8), its count in words. */
export function ErrorSummary({
  problems,
  attempt,
  onGo,
}: {
  problems: { field: string; text: string }[];
  /** Each press of the primary: the summary is focused again. */
  attempt: number;
  onGo: (field: string) => void;
}) {
  return (
    <LibraryErrorSummary
      title={
        problems.length === 1
          ? "There is 1 thing to fix."
          : `There are ${String(problems.length)} things to fix.`
      }
      problems={problems.map((p) => ({ id: p.field, message: p.text }))}
      attempt={attempt}
      onGo={onGo}
    />
  );
}

/** The primary with its keyboard shortcut shown in it (A7), and Cancel as a text button. */
export function ActionBar({
  primary,
  onPrimary,
  onCancel,
  disabled,
  narrow,
}: {
  primary: string;
  onPrimary: () => void;
  onCancel: () => void;
  disabled?: boolean;
  narrow?: { first: ReactNode; onReview: () => void };
}) {
  return (
    <LibraryActionBar
      primaryLabel={primary}
      onPrimary={onPrimary}
      cancelLabel="Cancel"
      onCancel={onCancel}
      shortcut={SHORTCUT}
      pending={disabled}
      {...(narrow
        ? {
            placement: "bar" as const,
            summary: narrow.first,
            reviewLabel: "Review",
            onReview: narrow.onReview,
            role: "region",
            "aria-label": "Create",
          }
        : {})}
    />
  );
}

// ─── The run and its end ──────────────────────────────────────────────────────────────────────

export type StepState = RunStepState;

export interface RunStep extends LibraryRunStep {
  label: string;
}

const STEP_WORD = {
  waiting: "Waiting",
  running: "Running",
  done: "Done",
  failed: "Failed",
} as const;

/**
 * The run in place of the summary (3.9), a checklist rather than a numbered stepper. With `accent`
 * the step in progress takes the accent ring and word (redesign-add-storage 1.6); without it, Sky.
 */
export function RunSteps({
  steps,
  stepMs,
  accent,
}: {
  steps: RunStep[];
  stepMs: number;
  accent?: boolean;
}) {
  return (
    <LibraryRunSteps
      aria-label="Steps"
      steps={steps}
      stateWords={STEP_WORD}
      stepMs={stepMs}
      ring={accent ? "accent" : "selected"}
    />
  );
}

export function Address({
  label,
  value,
  copyLabel,
}: {
  label: string;
  value: string;
  copyLabel: string;
}) {
  return (
    <div className="lf-address">
      <span className="lf-address-label">{label}</span>
      <code className="lf-address-value">{value}</code>
      <CopyButton
        text={value}
        label={copyLabel}
        copiedLabel="Copied"
        selectedLabel="Selected. Press Ctrl+C to copy."
        size="icon-sm"
      />
    </div>
  );
}

/** A rarely set option as a settings row: the words on the left, the switch on the right. */
export function SettingRow({
  label,
  hint,
  checked,
  onChange,
  warn,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Its consequence when on, with the warning shape (3.5: nothing that can surprise is hidden). */
  warn?: string;
}) {
  const id = useId();
  return (
    <div className="lf-setting" data-warn={warn ? true : undefined}>
      <div className="lf-setting-words">
        <label htmlFor={id} className="lf-setting-label">
          {label}
        </label>
        <p id={`${id}-hint`} className="lf-setting-hint">
          {hint}
        </p>
        {warn ? (
          <p className="lf-setting-warn lf-arrive">
            <FormIcon name="warning" />
            {warn}
          </p>
        ) : null}
      </div>
      <Switch
        id={id}
        aria-describedby={`${id}-hint`}
        checked={checked}
        onCheckedChange={onChange}
      />
    </div>
  );
}

/**
 * The full summary on a narrow screen (3.7: "Review opens the full summary as a sheet"), the same
 * way on every form: the picture, the sentences and the action bar, in the library's sheet.
 */
export function ReviewSheet({
  open,
  onOpenChange,
  picture,
  sentences,
  iconFor,
  primary,
  onPrimary,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  picture: ReactNode;
  sentences: Sentence[];
  iconFor?: Partial<Record<Sentence["icon"], FormIconName>>;
  primary: string;
  onPrimary: () => void;
}) {
  return (
    <FormReviewSheet
      open={open}
      onOpenChange={onOpenChange}
      title="What this does"
      className="lf-sheet"
    >
      {picture}
      <ConsequenceList sentences={sentences} iconFor={iconFor} />
      <ActionBar
        primary={primary}
        onPrimary={() => {
          onOpenChange(false);
          onPrimary();
        }}
        onCancel={() => {
          onOpenChange(false);
        }}
      />
    </FormReviewSheet>
  );
}
