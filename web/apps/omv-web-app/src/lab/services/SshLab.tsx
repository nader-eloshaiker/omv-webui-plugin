// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: SSH, redesigned (docs/design/redesign-services.md 6). The answer and the door switch with
// the door picture beside them (your computer, the two gates Key and Password, the door, the people
// who may sign in); the cases the form warns of today, each in its family; who may sign in; how people
// sign in as two cards side by side; the root account; the connection. One save bar replaces the
// form's Save and Discard. Development only (UI-11): every button only changes this page's state,
// shows a note or opens its dialog; nothing is read or written (UI-4).
import {
  Button,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Page,
  PageSection,
  Switch,
  TextareaField,
} from "@atrium-ui/react-ui-components";
import { KeyRound, RectangleEllipsis, Users } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { NowNotice } from "../../components/molecules/NowNotice.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { SettingRow } from "../forms/parts.tsx";
import { SSH_GROUP, SSH_PEOPLE, sshDoor } from "./serviceData.ts";
import {
  Answer,
  DoorPlate,
  DoorSwitch,
  FieldRow,
  GoRow,
  HeaderFoot,
  type Note,
  NothingYet,
  Pending,
  ServiceHeader,
  ServiceSaveBar,
  WarnLine,
  WhatIs,
} from "./servicePage.tsx";
import { count, listWords } from "./words.ts";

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

function waysWords(s: Settings): string {
  if (s.key && s.password) {
    return "with a key or a password";
  }
  return s.key ? "with a key only" : "with a password";
}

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
  const [pending, setPending] = useState(false);
  const [light, setLight] = useState(0);
  const set = (patch: Partial<Settings>) => {
    setNow((n) => ({ ...n, ...patch }));
  };
  const changed = (Object.keys(LABELS) as (keyof Settings)[]).filter(
    (k) => now[k] !== saved[k],
  );
  const people = f.people;
  const anyWay = now.key || now.password;
  const rootRisk = now.enable && now.root && now.password;

  const items = SSH_PEOPLE.filter((p) => people.includes(p.name));
  const pic = sshDoor(
    { key: now.key, password: now.password },
    items,
    rootRisk,
  );
  const notApplied = pending || changed.length > 0;
  const picture = {
    ...pic,
    port: `Port ${now.port}`,
    state: !now.enable
      ? ("off" as const)
      : !anyWay
        ? ("nobody" as const)
        : f.firewall
          ? ("blocked" as const)
          : ("running" as const),
    stateWord: !now.enable
      ? "Off"
      : !anyWay
        ? "Nobody can sign in"
        : f.firewall
          ? "Blocked by the firewall"
          : pending
            ? "Not applied yet"
            : "Running",
    pending: pending && now.enable && anyWay && !f.firewall,
    light,
  };

  const pendingLine =
    notApplied && pending ? (
      <p className="lzs-pending">Saved settings are waiting to be applied.</p>
    ) : null;

  let answer: ReactNode;
  if (!saved.enable) {
    answer = (
      <Answer status="disabled" word="Off" after={pendingLine}>
        Nobody can sign in to the NAS over SSH.
      </Answer>
    );
  } else {
    const warnings: ReactNode[] = [];
    if (people.length === 0) {
      warnings.push(
        <WarnLine key="nobody">
          Nobody may sign in over SSH yet: allow it on a person&apos;s page.{" "}
          <button
            type="button"
            className={routerLinkClass}
            onClick={() => {
              onNote("Opens Users, filtered to who may sign in over SSH.");
            }}
          >
            Choose people
          </button>
        </WarnLine>,
      );
    }
    if (!saved.key && !saved.password) {
      warnings.push(
        <WarnLine key="no-way">
          With both ways of signing in turned off, nobody can sign in.
        </WarnLine>,
      );
    }
    answer = (
      <Answer
        status="ok"
        word="On"
        after={
          <>
            {warnings}
            {pendingLine}
          </>
        }
      >
        {people.length === 0
          ? `SSH is on, on port ${saved.port}.`
          : `${count(people.length, "person", "people")} may sign in over SSH, ${listWords(people)}, ${waysWords(saved)}, on port ${saved.port}.`}
      </Answer>
    );
  }

  const cuts: { id: string; text: string }[] = [];
  if (saved.enable && !now.enable) {
    cuts.push({
      id: "off",
      text: "New SSH connections are refused after you apply this. Anything that connects over SSH, such as a backup from another computer, stops working.",
    });
  }
  if (now.enable && saved.password && !now.password && now.key) {
    cuts.push({
      id: "keys",
      text: "Only people with a key on their account can sign in now. Check that yours is added before you apply.",
    });
  }
  if (now.enable && !anyWay && (saved.key || saved.password)) {
    cuts.push({
      id: "none",
      text: "With both ways of signing in turned off, nobody can sign in over SSH. To stop SSH, turn it off at the top instead.",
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
        picture={<DoorPlate {...picture} />}
      >
        {answer}
        <DoorSwitch
          label="Let people sign in over SSH"
          checked={now.enable}
          changed={now.enable !== saved.enable}
          onChange={(enable) => {
            set({ enable });
          }}
          line={
            now.enable
              ? "When it is off, nobody can sign in to the NAS over SSH."
              : people.length > 0
                ? `When it is on, ${listWords(people)} can sign in again.`
                : "When it is on, the people you allow can sign in."
          }
        />
        <HeaderFoot
          what="the SSH settings"
          onNote={onNote}
          jumps={[
            ["ssh-who", "Who may sign in"],
            ["ssh-how", "How people sign in"],
            ["ssh-root", "The root account"],
            ["ssh-connection", "Connection"],
          ]}
        />
        <WhatIs question="What is SSH?">
          <p>
            SSH lets you sign in to the NAS from another computer and type
            commands. It is for advanced tasks; most people never need it.
          </p>
        </WhatIs>
      </ServiceHeader>

      {saved.enable && saved.root && saved.password ? (
        <NowNotice
          tone="warning"
          heading="The root account can sign in with only a password"
        >
          <p className="lzp-prose">
            Anyone who guesses it controls the NAS. Turn off root sign-in, or
            allow keys only.
          </p>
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
          heading="The firewall blocks SSH for every computer"
        >
          <p className="lzp-prose">
            A rule in the NAS&apos;s firewall refuses connections to port{" "}
            {saved.port}, so nobody can sign in over SSH, whatever is set here.
          </p>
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

      <PageSection id="ssh-who" heading="Who may sign in">
        {people.length === 0 ? (
          <NothingYet
            people
            title="Nobody may sign in over SSH yet."
            line="Who may sign in is chosen on each person's page."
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
            <p className="ls-section-lead">
              Who may sign in is chosen on each person&apos;s page.
            </p>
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
              link="See them all in Users"
              onNote={onNote}
            />
          </div>
        )}
      </PageSection>

      <PageSection id="ssh-how" heading="How people sign in">
        <div className="ls-section-body">
          <div className="ls-ways">
            <WayCard
              glyph={<KeyRound className="size-5" />}
              title="With a key"
              line="A file on their computer proves who they are. There is nothing to guess."
              checked={now.key}
              onChange={(key) => {
                set({ key });
              }}
            >
              <p className="ls-way-line">
                Keys are added to each account under{" "}
                <button
                  type="button"
                  className={routerLinkClass}
                  onClick={() => {
                    onNote("Opens Users.");
                  }}
                >
                  Users
                </button>
                .
              </p>
            </WayCard>
            <WayCard
              glyph={<RectangleEllipsis className="size-5" />}
              title="With a password"
              line="They type their password for this NAS."
              checked={now.password}
              onChange={(password) => {
                set({ password });
              }}
            >
              {now.key && !now.password && saved.password ? (
                <WarnLine>
                  Only people with a key on their account can sign in now. Check
                  that yours is added before you apply.
                </WarnLine>
              ) : null}
            </WayCard>
          </div>
          {now.enable && !anyWay ? (
            <WarnLine>
              With both ways of signing in turned off, nobody can sign in.
            </WarnLine>
          ) : null}
        </div>
      </PageSection>

      <PageSection id="ssh-root" heading="The root account">
        <div className="ls-settings">
          <SettingRow
            label="Let the root account sign in"
            hint="root is the built-in account with full control of the NAS. It is safer to leave this off and sign in with your own account."
            checked={now.root}
            onChange={(root) => {
              set({ root });
            }}
            {...(rootRisk && !(saved.enable && saved.root && saved.password)
              ? {
                  warn: "The root account can sign in with only a password. Anyone who guesses it controls the NAS.",
                }
              : {})}
          />
        </div>
      </PageSection>

      <PageSection
        id="ssh-connection"
        heading={<>Connection{pending ? <Pending /> : null}</>}
      >
        <div className="ls-section-body">
          <div className="ls-settings">
            <FieldRow
              label="Port"
              help="The number SSH programs connect to. The usual one is 22; if you change it, tell your SSH program the new number."
              width="number"
              inputMode="numeric"
              value={now.port}
              error={error}
              onChange={(port) => {
                set({ port });
              }}
            />
            <SettingRow
              label="Allow port forwarding"
              hint="Lets someone signed in pass other network traffic through the NAS. Leave it off unless you use it."
              checked={now.forwarding}
              onChange={(forwarding) => {
                set({ forwarding });
              }}
            />
            <SettingRow
              label="Compress data"
              hint="Can speed up slow connections, at the cost of some processor time."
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
                hint="These lines are added as they are to the SSH server's configuration file. A mistake can stop SSH from starting, so leave this empty unless you know you need it."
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
          setPending(true);
          if (now.enable && anyWay) {
            setLight((n) => n + 1);
          }
          onNote(
            "Saved. The page wrote the SSH settings (SSH.set, the whole object, read-change-write)",
          );
        }}
      />
    </Page>
  );
}

/** A way of signing in (6): its glyph, its words and a switch; the warning it carries under them. */
function WayCard({
  glyph,
  title,
  line,
  checked,
  onChange,
  children,
}: {
  glyph: ReactNode;
  title: string;
  line: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="ls-way" data-on={checked || undefined}>
      <div className="ls-way-head">
        <span className="ls-way-glyph" aria-hidden="true">
          {glyph}
        </span>
        <label htmlFor={id} className="ls-way-title">
          {title}
        </label>
        <Switch
          id={id}
          aria-describedby={`${id}-line`}
          checked={checked}
          onCheckedChange={onChange}
        />
      </div>
      <p id={`${id}-line`} className="ls-way-line">
        {line}
      </p>
      {children}
    </div>
  );
}
