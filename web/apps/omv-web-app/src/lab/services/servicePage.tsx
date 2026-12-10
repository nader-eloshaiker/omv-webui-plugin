// SPDX-License-Identifier: GPL-3.0-or-later
// The service page pattern (docs/design/redesign-services.md 2), shared by the Windows and Mac, Linux,
// rsync server and SSH prototypes. The page shows before it tells (owner, 2026-12-10: the first pass
// read "like a book"): the cable picture says what the service does and whether it is working, the
// status says it in one or two words, and every sentence that helps only the first time waits behind
// an (i). What stays in view is what must not be missed: a status, a count, a warning, and what a
// change cuts at the moment it is about to happen (the save bar). Development only (UI-11): every
// button only changes the page's state, shows a note or opens its dialog; nothing is read or written
// (UI-4).
import {
  AreaTile,
  Button,
  EmptyState,
  Explain,
  ExternalLink,
  Field,
  FieldError,
  FieldLabel,
  type FieldWidth,
  FlowPicture,
  Icon,
  type IconName,
  Input,
  Page,
  PageAnswerHeadlineSkeleton,
  PageHeader,
  Skeleton,
  type Status,
  StatusLabel,
  Switch,
  Table,
  TableBody,
  TableSkeletonRows,
} from "@atrium-ui/react-ui-components";
import {
  Check,
  Laptop,
  LoaderCircle,
  Monitor,
  SquareTerminal,
  TriangleAlert,
} from "lucide-react";
import {
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useState,
} from "react";
import { NowNotice } from "../../components/molecules/NowNotice.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import type { Note } from "../users/groupParts.tsx";

export type { Note };

// ---- The picture (1.1) ----------------------------------------------------------------------

export type ServiceKind = "smb" | "nfs" | "rsync" | "ssh";

/**
 * How the service stands, as the cable shows it:
 * - `running`: packets travel along the cable and the port lights flicker, for as long as it holds.
 * - `off`, `notRunning`, `pending`, `blocked`, `nobody`: the cable lies still and says why.
 */
export type ServiceRun =
  "running" | "off" | "notRunning" | "pending" | "blocked" | "nobody";

const FROM: Record<ServiceKind, { icon: ReactElement; name: string }> = {
  smb: { icon: <Monitor />, name: "Windows and Mac" },
  nfs: { icon: <SquareTerminal />, name: "Linux computers" },
  rsync: { icon: <Icon name="nas" size={24} />, name: "Another NAS" },
  ssh: { icon: <Laptop />, name: "Your computer" },
};

const STILL_WORD: Record<Exclude<ServiceRun, "running">, string> = {
  off: "Off",
  notRunning: "Not running",
  pending: "Not applied yet",
  blocked: "Blocked",
  nobody: "No way in",
};

/**
 * What the service does, drawn beside the title in place of a sentence: the computers that use it,
 * the cable and what passes along it, and the NAS. The same picture the live service pages draw
 * (ServicePicture), so the redesign keeps the look the owner chose on 2026-12-07.
 */
export function ServiceFlow({
  kind,
  run,
  host = "nas",
}: {
  kind: ServiceKind;
  run: ServiceRun;
  host?: string;
}) {
  const from = FROM[kind];
  const carries = kind === "ssh" ? "commands" : "files";
  const live = run === "running";
  return (
    <FlowPicture
      className="max-w-sm"
      label={`${from.name} and ${host}: ${live ? "working now" : STILL_WORD[run]}`}
      steps={[
        { id: "from", icon: from.icon, name: from.name },
        {
          id: "nas",
          icon: <Icon name="nas" size={24} />,
          name: host,
          current: true,
        },
      ]}
      joins={[live ? (kind === "ssh" ? "Commands" : "Files") : STILL_WORD[run]]}
      both={kind !== "ssh"}
      carries={carries}
      live={live}
    />
  );
}

// ---- The header (2.1) ----------------------------------------------------------------------

export function ServiceHeader({
  icon,
  name,
  term,
  about,
  picture,
  children,
}: {
  icon: IconName;
  name: string;
  term: string;
  /** What the service is: behind the (i) beside the title. */
  about?: ReactNode;
  picture?: ReactNode;
  children: ReactNode;
}) {
  return (
    <PageHeader
      title={
        <div className="flex min-w-0 items-center gap-3.5">
          <AreaTile area="services">
            <Icon name={icon} size={24} />
          </AreaTile>
          <h1 className="text-title text-foreground">{name}</h1>
        </div>
      }
      subtitle={term || undefined}
      about={about}
      aside={picture}
    >
      {children}
    </PageHeader>
  );
}

/** The state in a word or two: its status, then the count or fact that matters. */
export function Answer({
  status,
  word,
  children,
  after,
}: {
  /** Null for a state with no status of its own (turned on, not applied: the pending mark). */
  status: Status | null;
  word: string;
  children?: ReactNode;
  /** Lines under it that must not be missed: a warning. */
  after?: ReactNode;
}) {
  return (
    <div role="status" className="ls-status-block">
      <p className="ls-status">
        {status ? (
          <StatusLabel status={status}>{word}</StatusLabel>
        ) : (
          <span className="lzs-pending ls-answer-pending">{word}</span>
        )}
        {children ? <span className="ls-status-words">{children}</span> : null}
      </p>
      {after}
    </div>
  );
}

/** A line in the warning shape: its icon, then a few words. */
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
 * The service's switch (2.1): a short label and the switch. What turning it off cuts is said by the
 * save bar when it is about to happen, not here all the time.
 */
export function ServiceSwitch({
  label,
  checked,
  onChange,
  unavailable,
  changed,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  /** Why it cannot be turned on now, with its link; the switch is unavailable. */
  unavailable?: ReactNode;
  changed?: boolean;
}) {
  const id = useId();
  return (
    <div className="ls-switch" data-changed={changed || undefined}>
      <label htmlFor={id} className="ls-switch-label">
        {label}
      </label>
      <span className="ls-switch-control">
        <Switch
          id={id}
          aria-describedby={unavailable ? `${id}-why` : undefined}
          checked={checked}
          disabled={unavailable !== undefined}
          onCheckedChange={onChange}
        />
        <span className="ls-switch-state" aria-hidden="true">
          {checked ? "On" : "Off"}
        </span>
      </span>
      {unavailable ? (
        <p id={`${id}-why`} className="ls-switch-why">
          {unavailable}
        </p>
      ) : null}
    </div>
  );
}

/** On, not running (2.1): the critical notice and the one thing to do. */
export function NotRunningCard({
  button,
  onNote,
}: {
  button: string;
  onNote: Note;
}) {
  return (
    <NowNotice tone="critical" heading="Not running">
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

/** A shared folder's name as the link to its page, its icon and a short line under it. */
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

/** A label with its explanation behind an (i). */
export function TipLabel({
  label,
  tip,
  htmlFor,
}: {
  label: string;
  tip?: ReactNode;
  htmlFor?: string;
}) {
  const id = useId();
  return (
    <span className="ls-tip-label">
      {htmlFor ? (
        <label id={id} htmlFor={htmlFor} className="ls-setting-label">
          {label}
        </label>
      ) : (
        <span id={id} className="ls-setting-label">
          {label}
        </span>
      )}
      {tip ? <Explain nameId={id}>{tip}</Explain> : null}
    </span>
  );
}

/** A settings row with a field (2.3): the label and its (i) left, the control sized to its content. */
export function FieldRow({
  label,
  help,
  value,
  onChange,
  width,
  error,
  inputMode,
}: {
  label: string;
  /** Behind the (i). */
  help?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  width: FieldWidth;
  error?: string;
  inputMode?: "numeric";
}) {
  return (
    <div className="ls-setting">
      <div className="ls-setting-words">
        <TipLabel label={label} tip={help} />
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

/** A settings row with a switch: the label and its (i), and a warning in view only while it is on. */
export function SwitchRow({
  label,
  tip,
  checked,
  onChange,
  warn,
}: {
  label: string;
  tip?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Its consequence while on, in the warning shape: it must not be missed. */
  warn?: string;
}) {
  const id = useId();
  return (
    <div className="ls-setting" data-warn={warn ? true : undefined}>
      <div className="ls-setting-words">
        <TipLabel label={label} tip={tip} htmlFor={id} />
        {warn ? <WarnLine>{warn}</WarnLine> : null}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/** The options left to the classic interface: one link. */
export function ClassicLine({ link, href }: { link: string; href: string }) {
  return (
    <p className="ls-classic">
      <ExternalLink href={href} newTabLabel="(opens in a new tab)">
        {link}
      </ExternalLink>
    </p>
  );
}

/** A link to another page with its icon. */
export function GoRow({
  icon,
  link,
  onNote,
}: {
  icon: ReactNode;
  link: string;
  onNote: Note;
}) {
  return (
    <p className="ls-go">
      <span className="ls-go-icon" aria-hidden="true">
        {icon}
      </span>
      <button
        type="button"
        className={routerLinkClass}
        onClick={() => {
          onNote(`Opens ${link}.`);
        }}
      >
        {link}
      </button>
    </p>
  );
}

/** Nothing shared yet (2.2): a faint folder or person, a few words and the add action. */
export function NothingYet({
  title,
  action,
  people,
}: {
  title: string;
  action: ReactNode;
  people?: boolean;
}) {
  return (
    <div className="lzp-empty">
      <div className="lzp-empty-picture" aria-hidden="true">
        <svg viewBox="0 0 96 80" width={96} height={80} className="ls-ghost">
          {people ? (
            <>
              <circle cx={48} cy={30} r={13} />
              <path d="M24 70a24 24 0 0 1 48 0" />
            </>
          ) : (
            <path d="M14 18H38L45 25H82a4 4 0 0 1 4 4V62a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V22a4 4 0 0 1 4-4Z" />
          )}
        </svg>
      </div>
      <div className="lzp-empty-words">
        <p className="lzp-empty-title">{title}</p>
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
          {null}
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
 * what changed, what turning the service off cuts, then Discard and Save. Saving shows each write as
 * a line while it runs, in a fixed order; done, the page marks what it saved as pending.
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
