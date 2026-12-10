// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: SSH, redesigned (docs/design/redesign-services.md 6). The status and the switch in the
// header with the cable picture beside them (your computer, the commands, the NAS; still and saying
// why when the firewall blocks it or both ways of signing in are off); a root password sign-in or a
// firewall block as a notice; who may sign in; the two ways of signing in as cards, each its icon,
// its name and its switch, the explanation behind the (i); then the settings rows. One save bar
// replaces the form's Save and Discard and says what a change cuts. Development only (UI-11): every
// button only changes this page's state, shows a note or opens its dialog; nothing is read or written
// (UI-4).
import {
  Button,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Explain,
  Page,
  PageSection,
  Switch,
  TextareaField,
} from "@atrium-ui/react-ui-components";
import { KeyRound, RectangleEllipsis, Users } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { NowNotice } from "../../components/molecules/NowNotice.tsx";
import { SSH_GROUP } from "./serviceData.ts";
import {
  Answer,
  FieldRow,
  GoRow,
  type Note,
  NothingYet,
  Pending,
  ServiceFlow,
  ServiceHeader,
  ServiceSaveBar,
  ServiceSwitch,
  SwitchRow,
  WarnLine,
} from "./servicePage.tsx";
import { count, listWords } from "./words.ts";

const ABOUT =
  "SSH lets you sign in to the NAS from another computer and type commands. It is for advanced tasks; most people never need it.";

interface Settings {
  enable: boolean;
  port: string;
  key: boolean;
  password: boolean;
  root: boolean;
  forwarding: boolean;
  compression: boolean;
  extra: string;
}

interface Fixture {
  saved: Settings;
  edited?: Partial<Settings>;
  people: readonly string[];
  firewall?: boolean;
}

const ON: Settings = {
  enable: true,
  port: "22",
  key: true,
  password: true,
  root: false,
  forwarding: false,
  compression: false,
  extra: "",
};
const PEOPLE = SSH_GROUP.map((p) => p.name);
const base: Fixture = { saved: ON, people: PEOPLE };

const FIXTURES: Record<string, Fixture> = {
  on: base,
  root: { ...base, saved: { ...ON, root: true } },
  nobody: { ...base, people: [] },
  "keys-only": { ...base, edited: { password: false } },
  "turning-off": { ...base, edited: { enable: false } },
  firewall: { ...base, firewall: true },
  off: { ...base, saved: { ...ON, enable: false } },
};

const LABELS: Record<keyof Settings, string> = {
  enable: "SSH",
  port: "the port",
  key: "signing in with a key",
  password: "signing in with a password",
  root: "root sign-in",
  forwarding: "port forwarding",
  compression: "compression",
  extra: "the extra configuration lines",
};

function portError(port: string): string | undefined {
  if (port.trim() === "") {
    return "Enter a port number. The usual one is 22.";
  }
  const n = Number(port);
  if (!Number.isInteger(n) || n < 1 || n > 65535) {
    return "Enter a whole number from 1 to 65535.";
  }
  return undefined;
}

export function SshLab({ state, onNote }: { state: string; onNote: Note }) {
  const f = FIXTURES[state] ?? base;
  const [saved, setSaved] = useState<Settings>(f.saved);
  const [now, setNow] = useState<Settings>({ ...f.saved, ...f.edited });
  const [pending, setPending] = useState({ enable: false, settings: false });
  const set = (patch: Partial<Settings>) => {
    setNow((n) => ({ ...n, ...patch }));
  };
  const changed = (Object.keys(LABELS) as (keyof Settings)[]).filter(
    (k) => now[k] !== saved[k],
  );
  const people = f.people;
  const anyWay = now.key || now.password;
  const rootRisk = now.enable && now.root && now.password;
  const savedRootRisk = saved.enable && saved.root && saved.password;
  const enableChanged = now.enable !== saved.enable;

  // The picture follows the switches: turning SSH or a way of signing in off shows at once.
  const notApplied = pending.enable || (enableChanged && now.enable);
  const run = !now.enable
    ? "off"
    : !anyWay
      ? "nobody"
      : f.firewall
        ? "blocked"
        : notApplied
          ? "pending"
          : "running";

  let answer: ReactNode;
  if (!saved.enable) {
    answer = <Answer status="disabled" word="Off" />;
  } else if (pending.enable) {
    answer = <Answer status={null} word="Turned on, not applied yet" />;
  } else if (f.firewall) {
    answer = <Answer status="warning" word="Blocked" />;
  } else {
    const warnings: ReactNode[] = [];
    if (!saved.key && !saved.password) {
      warnings.push(
        <WarnLine key="no-way">
          Both ways of signing in are off, so nobody can sign in.
        </WarnLine>,
      );
    } else if (people.length === 0) {
      warnings.push(<WarnLine key="nobody">Nobody may sign in yet.</WarnLine>);
    }
    answer = (
      <Answer status="ok" word="On" after={warnings}>
        {people.length === 0
          ? `Port ${saved.port}`
          : `${count(people.length, "person", "people")} may sign in on port ${saved.port}`}
      </Answer>
    );
  }

  // What a change cuts, said in the save bar as it is about to happen.
  const cuts: { id: string; text: string }[] = [];
  if (saved.enable && !now.enable) {
    cuts.push({
      id: "off",
      text: "New SSH connections are refused. A backup that connects over SSH stops working.",
    });
  }
  if (now.enable && saved.password && !now.password && now.key) {
    cuts.push({
      id: "keys",
      text: "Only people with a key on their account can sign in. Check that yours is added.",
    });
  }
  if (now.enable && !anyWay && (saved.key || saved.password)) {
    cuts.push({
      id: "none",
      text: "Nobody can sign in. To stop SSH, turn off Sign-in at the top instead.",
    });
  }

  const error = portError(now.port);
  const extraLines = now.extra
    .split("\n")
    .filter((l) => l.trim() !== "").length;

  return (
    <Page className="max-w-5xl">
      <ServiceHeader
        icon="service-ssh"
        name="SSH"
        term=""
        about={ABOUT}
        picture={<ServiceFlow kind="ssh" run={run} />}
      >
        {answer}
        <ServiceSwitch
          label="Sign-in"
          checked={now.enable}
          changed={enableChanged}
          onChange={(enable) => {
            set({ enable });
          }}
        />
      </ServiceHeader>

      {savedRootRisk ? (
        <NowNotice
          tone="warning"
          heading="The root account can sign in with a password"
        >
          <p className="lzp-prose">Anyone who guesses it controls the NAS.</p>
          <div>
            <Button
              variant="primary"
              onClick={() => {
                set({ root: false });
              }}
            >
              Turn off root sign-in
            </Button>
          </div>
        </NowNotice>
      ) : null}
      {saved.enable && f.firewall ? (
        <NowNotice
          tone="warning"
          heading={`The firewall blocks port ${saved.port}`}
        >
          <div>
            <Button
              variant="primary"
              onClick={() => {
                onNote("Opens the firewall rules.");
              }}
            >
              Open the firewall rules
            </Button>
          </div>
        </NowNotice>
      ) : null}

      <PageSection
        id="ssh-who"
        heading="Who may sign in"
        lead="Who may sign in is chosen on each person's page, under Users."
      >
        {people.length === 0 ? (
          <NothingYet
            people
            title="Nobody may sign in yet."
            action={
              <Button
                variant="primary"
                onClick={() => {
                  onNote("Opens Users, filtered to who may sign in over SSH.");
                }}
              >
                Choose people
              </Button>
            }
          />
        ) : (
          <div className="ls-section-body">
            <div className="ls-people">
              {SSH_GROUP.filter((p) => people.includes(p.name))
                .slice(0, 5)
                .map((p) => (
                  <div key={p.name} className="ls-person">
                    <span className="ls-avatar" aria-hidden="true">
                      {p.name.slice(0, 2)}
                    </span>
                    <span className="lzp-identity-words">
                      <button
                        type="button"
                        className="lzp-name"
                        aria-label={`Open ${p.name}`}
                        onClick={() => {
                          onNote(`Opens ${p.name}'s page.`);
                        }}
                      >
                        {p.name}
                      </button>
                      <span className="ls-cell-line">{p.line}</span>
                    </span>
                  </div>
                ))}
            </div>
            <GoRow
              icon={<Users className="size-5" />}
              link="All of them in Users"
              onNote={onNote}
            />
          </div>
        )}
      </PageSection>

      <PageSection id="ssh-how" heading="Ways to sign in">
        <div className="ls-ways">
          <WayCard
            glyph={<KeyRound className="size-5" />}
            title="With a key"
            tip="A key file on their computer proves who they are, so there is nothing to guess. Keys are added to each account under Users."
            checked={now.key}
            onChange={(key) => {
              set({ key });
            }}
          />
          <WayCard
            glyph={<RectangleEllipsis className="size-5" />}
            title="With a password"
            tip="They type their password for this NAS."
            checked={now.password}
            onChange={(password) => {
              set({ password });
            }}
          />
        </div>
      </PageSection>

      <PageSection
        id="ssh-settings"
        heading={
          <>
            Settings{pending.settings && !pending.enable ? <Pending /> : null}
          </>
        }
      >
        <div className="ls-section-body">
          <div className="ls-settings">
            <SwitchRow
              label="Root sign-in"
              tip="root is the built-in account with full control of the NAS. It is safer to leave this off and sign in with your own account."
              checked={now.root}
              onChange={(root) => {
                set({ root });
              }}
              warn={
                rootRisk && !savedRootRisk
                  ? "The root account can sign in with only a password."
                  : undefined
              }
            />
            <FieldRow
              label="Port"
              help="The number SSH programs connect to. The usual one is 22. If you change it, tell your SSH program the new number."
              width="number"
              inputMode="numeric"
              value={now.port}
              error={error}
              onChange={(port) => {
                set({ port });
              }}
            />
            <SwitchRow
              label="Port forwarding"
              tip="Lets someone signed in pass other network traffic through the NAS. Leave it off unless you use it."
              checked={now.forwarding}
              onChange={(forwarding) => {
                set({ forwarding });
              }}
            />
            <SwitchRow
              label="Compression"
              tip="Can speed up a slow connection, at the cost of some processor time."
              checked={now.compression}
              onChange={(compression) => {
                set({ compression });
              }}
            />
          </div>
          <Disclosure className="ls-advanced">
            <DisclosureTrigger>
              {extraLines === 0
                ? "Advanced"
                : `Advanced (${count(extraLines, "line", "lines")} set)`}
            </DisclosureTrigger>
            <DisclosurePanel>
              <TextareaField
                label="Extra configuration lines"
                hint="Added as they are to the SSH server's configuration. A mistake can stop SSH from starting."
                mono
                rows={4}
                maxRows={12}
                value={now.extra}
                onChange={(event) => {
                  set({ extra: event.target.value });
                }}
              />
            </DisclosurePanel>
          </Disclosure>
        </div>
      </PageSection>

      <ServiceSaveBar
        count={changed.length}
        words={listWords(
          changed.map((k) =>
            k === "enable"
              ? `SSH turned ${now.enable ? "on" : "off"}`
              : typeof now[k] === "boolean"
                ? `${LABELS[k]} turned ${now[k] ? "on" : "off"}`
                : LABELS[k],
          ),
        ).replace(/^./, (c) => c.toUpperCase())}
        cuts={cuts}
        writes={[{ what: "the SSH settings" }]}
        onDiscard={() => {
          setNow(saved);
        }}
        onSaved={() => {
          setSaved(now);
          setPending((p) => ({
            enable: p.enable || (enableChanged && now.enable),
            settings: true,
          }));
          onNote(
            "Saved. The page wrote the SSH settings (SSH.set, the whole object, read-change-write)",
          );
        }}
      />
    </Page>
  );
}

/** A way of signing in (6): its icon, its name with the (i), and its switch. */
function WayCard({
  glyph,
  title,
  tip,
  checked,
  onChange,
}: {
  glyph: ReactNode;
  title: string;
  tip: ReactNode;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="ls-way" data-on={checked || undefined}>
      <div className="ls-way-head">
        <span className="ls-way-glyph" aria-hidden="true">
          {glyph}
        </span>
        <span className="ls-way-name">
          <label id={`${id}-name`} htmlFor={id} className="ls-way-title">
            {title}
          </label>
          <Explain nameId={`${id}-name`}>{tip}</Explain>
        </span>
        <Switch id={id} checked={checked} onCheckedChange={onChange} />
      </div>
    </div>
  );
}
