// SPDX-License-Identifier: GPL-3.0-or-later
// The service page pattern (docs/design/redesign-services.md 2), shared by the Windows and Mac, Linux,
// rsync server and SSH prototypes: the header (the service icon on its plate, the plain name and the
// technical term), the answer, the door switch, "Read at" and Refresh, the jump links, the door picture
// on its plate, "What to do now" when it is not running, the section heads, the settings rows, the
// loading and unread states, and the one save bar. Development only (UI-11): every button only changes
// the page's state, shows a note or opens its dialog; nothing is read or written (UI-4).
import {
  Button,
  EmptyState,
  ExternalLink,
  Field,
  FieldError,
  FieldLabel,
  type FieldWidth,
  HelpDisclosure,
  Icon,
  type IconName,
  Input,
  Page,
  PageAnswerHeadlineSkeleton,
  PageHeader,
  panelClass,
  Skeleton,
  type Status,
  StatusIcon,
  Switch,
  Table,
  TableBody,
  TableSkeletonRows,
} from "@atrium-ui/react-ui-components";
import { Check, LoaderCircle, TriangleAlert } from "lucide-react";
import { type ReactNode, useEffect, useId, useState } from "react";
import { NowNotice } from "../../components/molecules/NowNotice.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { type Note, ReadAt } from "../users/groupParts.tsx";
import { DoorPicture, type DoorPictureProps } from "./DoorPicture.tsx";

export type { Note };

// ---- The header (2.1) ----------------------------------------------------------------------

/** The picture on its plate: large beside the answer, compact on a narrow screen. */
export function DoorPlate(props: Omit<DoorPictureProps, "size">) {
  return (
    <div className={panelClass({ ground: "plate", className: "ls-plate" })}>
      <div className="ls-at-large">
        <DoorPicture {...props} size="large" />
      </div>
      <div className="ls-at-compact">
        <DoorPicture {...props} size="compact" />
      </div>
    </div>
  );
}

export function ServiceHeader({
  icon,
  name,
  term,
  picture,
  children,
}: {
  icon: IconName;
  name: string;
  term: string;
  picture?: ReactNode;
  children: ReactNode;
}) {
  return (
    <PageHeader
      title={
        <div className="lzp-title">
          <span className="lzp-plate" aria-hidden="true">
            <Icon name={icon} size={24} />
          </span>
          <span className="ls-title-words">
            <h1 className="text-title text-foreground">{name}</h1>
            {term ? <span className="ls-term">{term}</span> : null}
          </span>
        </div>
      }
      aside={picture}
    >
      {children}
    </PageHeader>
  );
}

/** The state said once (2.1): its icon and word, then one sentence at the answer size. */
export function Answer({
  status,
  word,
  children,
  after,
}: {
  /** Null for a state with no status of its own (turned on, not applied: the pending mark). */
  status: Status | null;
  word: string;
  children: ReactNode;
  /** Lines under the sentence: a warning, "It listens on port 873." */
  after?: ReactNode;
}) {
  return (
    <div role="status" className="lzp-answer-block ls-answer-block">
      <p className="lzp-answer">
        {status ? (
          <span className="lzp-answer-word ls-answer-word" data-status={status}>
            <StatusIcon status={status} className="size-5" />
            {word}
            <span className="sr-only">.</span>
          </span>
        ) : (
          <span className="lzs-pending ls-answer-pending">{word}</span>
        )}{" "}
        {children}
      </p>
      {after}
    </div>
  );
}

/** A line under the answer in the warning shape, on the page's ground: its icon, then the words. */
export function WarnLine({
  children,
  icon,
  plain = false,
}: {
  children: ReactNode;
  icon?: ReactNode;
  /** The warning shape on the neutral surface: the warning icon, the words in the body ink. */
  plain?: boolean;
}) {
  return (
    <p className="ls-warn-line" data-tone={plain ? "plain" : undefined}>
      {icon ?? <TriangleAlert aria-hidden="true" className="size-4" />}
      <span>{children}</span>
    </p>
  );
}

/**
 * The door switch (2.1): one settings row on the page ground at the section title's size, its label
 * the door, its line the consequence of the other position. A change counted by the save bar.
 */
export function DoorSwitch({
  label,
  line,
  checked,
  onChange,
  unavailable,
  changed,
}: {
  label: string;
  line: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  /** Why it cannot be turned on now, with its link; the switch is unavailable. */
  unavailable?: ReactNode;
  changed?: boolean;
}) {
  const id = useId();
  return (
    <div className="ls-door" data-changed={changed || undefined}>
      <div className="ls-door-words">
        <label htmlFor={id} className="ls-door-label">
          {label}
        </label>
        <p id={`${id}-line`} className="ls-door-line">
          {unavailable ?? line}
        </p>
      </div>
      <span className="ls-door-control">
        <Switch
          id={id}
          aria-describedby={`${id}-line`}
          checked={checked}
          disabled={unavailable !== undefined}
          onCheckedChange={onChange}
        />
        <span className="ls-door-state" aria-hidden="true">
          {checked ? "On" : "Off"}
        </span>
      </span>
    </div>
  );
}

/** "Read at" and Refresh, then the jump links to the page's sections. */
export function HeaderFoot({
  what,
  jumps,
  onNote,
}: {
  what: string;
  jumps: readonly (readonly [string, string])[];
  onNote: Note;
}) {
  return (
    <div className="ls-head-foot">
      <ReadAt what={what} onNote={onNote} />
      <nav aria-label="On this page">
        <ul className="lzp-jump">
          {jumps.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className={routerLinkClass}>
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/** On, not running (2.1): "What to do now" in the critical family, its link as the button. */
export function NotRunningCard({
  sentence,
  button,
  onNote,
}: {
  sentence: string;
  button: string;
  onNote: Note;
}) {
  return (
    <NowNotice tone="critical" heading="It is not running">
      <p className="lzp-prose">{sentence}</p>
      <div>
        <Button
          variant="primary"
          onClick={() => {
            onNote(`${button}.`);
          }}
        >
          {button}
        </Button>
      </div>
    </NowNotice>
  );
}

/** A section heading's pending mark: saved, and waiting for Apply. */
export function Pending() {
  return <span className="lzs-pending lzs-heading-mark">Not applied yet</span>;
}

/** A shared folder's name as the link to its page, its icon on a plate and a line under it. */
export function FolderCell({
  name,
  line,
  lineTone,
  onNote,
}: {
  name: string;
  line?: string;
  lineTone?: "muted" | "warning";
  onNote: Note;
}) {
  return (
    <span className="lzp-identity">
      <span className="lg-row-plate" aria-hidden="true">
        <Icon name="shared-folder" size={20} motion="none" />
      </span>
      <span className="lzp-identity-words">
        <button
          type="button"
          className="lzp-name"
          aria-label={`Open shared folder ${name}`}
          onClick={() => {
            onNote(`Opens the shared folder ${name}.`);
          }}
        >
          {name}
        </button>
        {line ? (
          <span className="ls-cell-line" data-tone={lineTone}>
            {line}
          </span>
        ) : null}
      </span>
    </span>
  );
}

/** A settings row with a field (2.3): the label and its help left, the control sized to its content. */
export function FieldRow({
  label,
  help,
  hint,
  value,
  onChange,
  width,
  error,
  inputMode,
}: {
  label: string;
  help: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  width: FieldWidth;
  error?: string;
  inputMode?: "numeric";
}) {
  return (
    <div className="ls-setting">
      <div className="ls-setting-words">
        <span className="ls-setting-label" aria-hidden="true">
          {label}
        </span>
        <p className="ls-setting-help">{help}</p>
        {hint ? <p className="ls-setting-help">{hint}</p> : null}
      </div>
      <Field className="ls-setting-field" invalid={error !== undefined}>
        <FieldLabel className="sr-only">{label}</FieldLabel>
        <Input
          width={width}
          value={value}
          inputMode={inputMode}
          onChange={(event) => {
            onChange(event.target.value);
          }}
        />
        {error ? <FieldError match>{error}</FieldError> : null}
      </Field>
    </div>
  );
}

/** The options left to the classic interface: one line and its link (2.3). */
export function ClassicLine({
  line,
  link,
  href,
}: {
  line: string;
  link: string;
  href: string;
}) {
  return (
    <p className="ls-classic">
      <span className="lzp-muted">{line}</span>{" "}
      <ExternalLink href={href} newTabLabel="(opens in a new tab)">
        {link}
      </ExternalLink>
    </p>
  );
}

/** A row that goes to another page: its icon, the words and the link. */
export function GoRow({
  icon,
  link,
  line,
  onNote,
}: {
  icon: ReactNode;
  link: string;
  line?: string;
  onNote: Note;
}) {
  return (
    <p className="ls-go">
      <span className="ls-go-icon" aria-hidden="true">
        {icon}
      </span>
      <span>
        <button
          type="button"
          className={routerLinkClass}
          onClick={() => {
            onNote(`Opens ${link}.`);
          }}
        >
          {link}
        </button>
        {line ? <span className="lzp-muted"> {line}</span> : null}
      </span>
    </p>
  );
}

/** What the service is, once, as the intro paragraph goes (2.1). */
export function WhatIs({
  question,
  children,
}: {
  question: string;
  children: ReactNode;
}) {
  return <HelpDisclosure question={question}>{children}</HelpDisclosure>;
}

/** Nothing comes through yet (2.2): the door's empty column as a ghost, the sentence and the add action. */
export function NothingYet({
  title,
  line,
  action,
  people,
}: {
  title: string;
  line: string;
  action: ReactNode;
  people?: boolean;
}) {
  return (
    <div className="lzp-empty">
      <div className="lzp-empty-picture" aria-hidden="true">
        <svg viewBox="0 0 200 80" width={200} height={80} className="ls-ghost">
          <rect x={14} y={8} width={64} height={64} rx={12} />
          <path d="M34 58V27a2 2 0 0 1 2-2h20a2 2 0 0 1 2 2v31M29 58h34M39 58V29l9 3v28Z" />
          <path d="M78 40H118" />
          {people ? (
            <>
              <circle cx={146} cy={40} r={18} />
              <circle cx={146} cy={35} r={5} />
              <path d="M136 50a10 10 0 0 1 20 0" />
            </>
          ) : (
            <path d="M126 26H142L147 31H182a3 3 0 0 1 3 3V54a3 3 0 0 1-3 3H126a3 3 0 0 1-3-3V29a3 3 0 0 1 3-3Z" />
          )}
        </svg>
      </div>
      <div className="lzp-empty-words">
        <p className="lzp-empty-title">{title}</p>
        <p>{line}</p>
        <div className="lzp-empty-action">{action}</div>
      </div>
    </div>
  );
}

// ---- Loading and read failures (2.5) ----------------------------------------------------------

export function LoadingPage({
  icon,
  name,
  term,
  loading,
  columns,
}: {
  icon: IconName;
  name: string;
  term: string;
  loading: string;
  columns: number;
}) {
  return (
    <Page className="max-w-5xl" aria-busy="true">
      <ServiceHeader icon={icon} name={name} term={term}>
        <p className="sr-only" role="status">
          {loading}
        </p>
        <PageAnswerHeadlineSkeleton />
        <Skeleton className="ls-skeleton-switch" />
      </ServiceHeader>
      <section className="ls-section">
        <Table aria-label={name} frameLabel={name}>
          <TableBody>
            <TableSkeletonRows rows={3} columns={columns} />
          </TableBody>
        </Table>
      </section>
    </Page>
  );
}

export function UnreadPage({
  icon,
  name,
  term,
  sentence,
  onNote,
}: {
  icon: IconName;
  name: string;
  term: string;
  sentence: string;
  onNote: Note;
}) {
  return (
    <Page className="max-w-5xl">
      <ServiceHeader icon={icon} name={name} term={term}>
        <EmptyState
          variant="error"
          title={sentence}
          serverMessage={{
            label: "The server said",
            text: "Failed to connect to socket: Connection refused",
          }}
          action={
            <Button
              variant="neutral"
              onClick={() => {
                onNote("Reads the settings again.");
              }}
            >
              Try again
            </Button>
          }
        >
          Nothing on this page can be shown or changed until it is read.
        </EmptyState>
      </ServiceHeader>
    </Page>
  );
}

// ---- One save bar for the page (2.4) ----------------------------------------------------------

export interface SaveWrite {
  /** While it runs and after: "Windows and Mac sharing's settings". */
  what: string;
}

/**
 * The service page's save bar (2.4): sticky at the foot while anything is changed, the count and
 * what changed, what turning a door off cuts, then Discard and Save. Saving shows each write as a
 * line while it runs, in a fixed order; done, the page marks what it saved as pending.
 */
export function ServiceSaveBar({
  count: n,
  words,
  cuts = [],
  writes,
  onDiscard,
  onSaved,
}: {
  count: number;
  words: string;
  /** What a change cuts or risks, each in the warning shape. */
  cuts?: readonly { id: string; text: ReactNode }[];
  writes: readonly SaveWrite[];
  onDiscard: () => void;
  onSaved: () => void;
}) {
  const [done, setDone] = useState<number | null>(null);
  useEffect(() => {
    if (done === null) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (done + 1 >= writes.length) {
        setDone(null);
        onSaved();
      } else {
        setDone(done + 1);
      }
    }, 700);
    return () => {
      window.clearTimeout(timer);
    };
  }, [done, writes.length, onSaved]);
  if (n === 0) {
    return null;
  }
  const saving = done !== null;
  return (
    <div
      className="lzs-savebar ls-savebar"
      role="region"
      aria-label="Changes not saved"
    >
      <div className="lzs-savebar-words ls-savebar-words" aria-live="polite">
        <span className="lzs-savebar-count">
          {n} {n === 1 ? "change" : "changes"} not saved
        </span>
        <span className="lzs-savebar-what">{words}.</span>
        {saving ? (
          <ul className="ls-writes" aria-label="Saving">
            {writes.map((w, i) => (
              <li
                key={w.what}
                data-state={
                  i < done ? "done" : i === done ? "running" : "waiting"
                }
              >
                {i < done ? (
                  <Check aria-hidden="true" className="size-4" />
                ) : i === done ? (
                  <LoaderCircle aria-hidden="true" className="size-4 ls-spin" />
                ) : (
                  <span className="ls-write-wait" aria-hidden="true" />
                )}
                {i < done
                  ? `Saved ${w.what}`
                  : i === done
                    ? `Saving ${w.what}…`
                    : w.what}
              </li>
            ))}
          </ul>
        ) : (
          cuts.map((cut) => <WarnLine key={cut.id}>{cut.text}</WarnLine>)
        )}
      </div>
      <div className="lzs-savebar-buttons">
        <Button variant="neutral" disabled={saving} onClick={onDiscard}>
          Discard
        </Button>
        <Button
          variant="primary"
          disabled={saving}
          onClick={() => {
            setDone(0);
          }}
        >
          {saving
            ? "Saving…"
            : n === 1
              ? "Save the change"
              : `Save ${String(n)} changes`}
        </Button>
      </div>
    </div>
  );
}
