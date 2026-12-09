// SPDX-License-Identifier: GPL-3.0-or-later
// The copy job's questions, shared by Add a copy job (docs/design/redesign-services.md 9) and a job's
// page, where a side opens the same question in place (8.4): which side (a shared folder on this NAS
// or a folder on another computer), the folder as choice rows or the other computer's fields
// (services 5.3), and what happens to files that are only at the destination (5.4). Every value is
// local state; nothing is read or written (UI-4). A password is never pre-filled or shown (UI-6).
// Development only (UI-11).
import {
  ChoiceCard,
  ChoiceCards,
  CopyButton,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  ExternalLink,
  Field,
  FieldControl,
  FieldHint,
  FieldLabel,
  Identifier,
  InlineAlert,
  SecretField,
} from "@atrium-ui/react-ui-components";
import { ChoiceCards as LabChoiceCards } from "../forms/parts.tsx";
import type { SideChoice } from "./choice.ts";
import { type ComputerSide, folderNamed, FOLDERS, SSH_KEYS } from "./data.ts";

export function SideQuestion({
  which,
  value,
  other,
  onChange,
  passwordHint,
}: {
  which: "from" | "to";
  value: SideChoice;
  other: SideChoice;
  onChange: (value: SideChoice) => void;
  /** On a job's page: the rsync password must be typed again to save (services 0.8). */
  passwordHint?: string;
}) {
  const otherRemote = other.kind === "computer";
  const source =
    which === "to" && other.kind === "folder" ? other.folder : null;
  const sourceDrive = source ? folderNamed(source).drive : null;
  const folders =
    which === "to" && sourceDrive
      ? [...FOLDERS].sort(
          (a, b) =>
            Number(a.drive === sourceDrive) - Number(b.drive === sourceDrive),
        )
      : FOLDERS;
  return (
    <div className="lzj-question">
      <LabChoiceCards<"folder" | "computer">
        label={
          which === "from" ? "What should be copied" : "Where the copy goes"
        }
        name={`${which}-kind`}
        value={value.kind}
        onChange={(kind) => {
          onChange({ ...value, kind });
        }}
        options={[
          {
            value: "folder",
            title: "A shared folder on this NAS",
            line:
              which === "from"
                ? "Its files are copied somewhere else."
                : "The copies are kept in a shared folder here.",
          },
          {
            value: "computer",
            title: "A folder on another computer",
            line:
              which === "from"
                ? "The NAS fetches the files from it."
                : "The NAS sends the files to it.",
            unavailable: otherRemote
              ? "One side must be a shared folder on this NAS."
              : undefined,
          },
        ]}
      />
      {value.kind === "folder" ? (
        <LabChoiceCards<string>
          label={
            which === "from"
              ? "The folder to copy"
              : "The folder the copy goes into"
          }
          name={`${which}-folder`}
          value={value.folder ?? ""}
          onChange={(folder) => {
            onChange({ ...value, folder });
          }}
          options={folders.map((f) => ({
            value: f.name,
            title: f.name,
            line: `On ${f.drive}`,
            fact: `${f.free} free of ${f.size}`,
            used: f.used,
            unavailable:
              (which === "to" && f.name === source) ||
              (which === "from" &&
                other.kind === "folder" &&
                f.name === other.folder)
                ? "Choose two different folders."
                : undefined,
            warn:
              which === "to" &&
              f.name !== source &&
              sourceDrive !== null &&
              f.drive === sourceDrive
                ? `On the same drive as ${source ?? ""}: if the drive fails, both copies are lost with it.`
                : undefined,
          }))}
        />
      ) : (
        <RemoteFields
          which={which}
          remote={value.remote}
          passwordHint={passwordHint}
          onChange={(remote) => {
            onChange({ ...value, remote });
          }}
        />
      )}
    </div>
  );
}

function RemoteFields({
  which,
  remote: r,
  onChange,
  passwordHint,
}: {
  which: "from" | "to";
  remote: ComputerSide;
  onChange: (remote: ComputerSide) => void;
  passwordHint?: string;
}) {
  const set = (patch: Partial<ComputerSide>) => {
    onChange({ ...r, ...patch });
  };
  const ssh = r.via === "ssh";
  const host = r.host.trim() || "the other computer";
  const user = r.user.trim() || "the account";
  return (
    <div className="lzj-remote">
      <p className="lf-sub">How the NAS reaches it</p>
      <LabChoiceCards<"ssh" | "rsyncd">
        label="How the NAS reaches it"
        name={`${which}-via`}
        value={r.via}
        onChange={(via) => {
          set({ via, port: via === "ssh" ? 22 : 873 });
        }}
        options={[
          {
            value: "ssh",
            title: "Over SSH, with one of the NAS's keys",
            line: "The other computer lets the NAS sign in with a key. The files travel encrypted.",
            recommended: true,
          },
          {
            value: "rsyncd",
            title: "Through its rsync server",
            line: "The other computer offers folders to copy with rsync.",
            warn: "An rsync server does not encrypt. The files and the password cross the network as they are. Use it only on a network you trust.",
          },
        ]}
      />
      <div className="lzj-fields">
        <Field className="lf-field">
          <FieldLabel>Computer</FieldLabel>
          <FieldControl
            width="name"
            className="lf-mono"
            autoComplete="off"
            spellCheck={false}
            placeholder="backup.example.org"
            value={r.host}
            onChange={(event) => {
              set({ host: event.target.value });
            }}
          />
        </Field>
        <Field className="lf-field">
          <FieldLabel>{ssh ? "SSH port" : "Port"}</FieldLabel>
          <FieldControl
            width="number"
            inputMode="numeric"
            value={String(r.port)}
            onChange={(event) => {
              set({ port: Number(event.target.value) || 0 });
            }}
          />
        </Field>
        <Field className="lf-field">
          <FieldLabel>
            {ssh ? "Sign in as" : "Sign in as (optional)"}
          </FieldLabel>
          <FieldControl
            width="address"
            className="lf-mono"
            autoComplete="off"
            spellCheck={false}
            placeholder="backup"
            value={r.user}
            onChange={(event) => {
              set({ user: event.target.value });
            }}
          />
        </Field>
      </div>
      {ssh ? (
        <Field className="lf-field">
          <FieldLabel>Folder</FieldLabel>
          <FieldControl
            width="wide"
            className="lf-mono"
            autoComplete="off"
            spellCheck={false}
            placeholder="/srv/copies/photos"
            value={r.path}
            onChange={(event) => {
              set({ path: event.target.value });
            }}
          />
          <FieldHint>
            No spaces: a copy job cannot use a folder whose name has a space.
          </FieldHint>
        </Field>
      ) : (
        <div className="lzj-fields">
          <Field className="lf-field">
            <FieldLabel>Folder offered by its rsync server</FieldLabel>
            <FieldControl
              width="name"
              className="lf-mono"
              autoComplete="off"
              spellCheck={false}
              placeholder="music"
              value={r.path}
              onChange={(event) => {
                set({ path: event.target.value });
              }}
            />
          </Field>
          <Field className="lf-field">
            <FieldLabel>Folder inside it (optional)</FieldLabel>
            <FieldControl
              width="name"
              className="lf-mono"
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
        </div>
      )}
      {ssh ? (
        <>
          <p className="lf-sub">Key</p>
          <ChoiceCards<string>
            aria-label="The NAS's SSH key"
            name={`${which}-key`}
            value={r.key ?? null}
            onValueChange={(key) => {
              set({ key });
            }}
          >
            {SSH_KEYS.map((k) => (
              <ChoiceCard
                key={k.comment}
                value={k.comment}
                title={k.comment}
                line={
                  k.comment === "example-key"
                    ? "Made for copy jobs"
                    : "Made in the classic interface"
                }
              />
            ))}
          </ChoiceCards>
          <Disclosure>
            <DisclosureTrigger variant="inline">
              Show the public key
            </DisclosureTrigger>
            <DisclosurePanel>
              <PublicKey comment={r.key ?? "example-key"} />
            </DisclosurePanel>
          </Disclosure>
          <p className="lzj-help">
            Add this public key to the account {user} on {host} before the job
            first runs. If the trial run then fails with &quot;Host key
            verification failed&quot;, the NAS has not connected to {host}{" "}
            before; copying the key from the classic interface&apos;s SSH keys
            page (System &gt; Certificates &gt; SSH) connects it.{" "}
            <ExternalLink
              href="/#/system/certificates/ssh"
              newTabLabel="(opens in a new tab)"
            >
              SSH keys in the classic interface
            </ExternalLink>
          </p>
        </>
      ) : (
        <>
          <SecretField
            label="Password (optional)"
            hint={passwordHint}
            revealLabel="Show password"
          />
          <InlineAlert tone="neutral" icon="warning">
            An rsync server does not encrypt. The files and the password cross
            the network as they are. Use it only on a network you trust.
          </InlineAlert>
        </>
      )}
    </div>
  );
}

/** A public key is not a secret: shown in Identifier with its copy button (services 0.2). */
export function PublicKey({ comment }: { comment: string }) {
  const key =
    SSH_KEYS.find((k) => k.comment === comment)?.publicKey ??
    SSH_KEYS[0].publicKey;
  return (
    <span className="lzj-key">
      <Identifier>{key}</Identifier>
      <CopyButton
        text={key}
        label={`Copy the public key of ${comment}`}
        copiedLabel="Copied"
        selectedLabel="Selected. Press Ctrl+C to copy."
        size="icon-sm"
      />
    </span>
  );
}

/** What about files that are only there? (redesign 9 question 3; services 5.4's three lines.) */
export function DeletionQuestion({
  deletes,
  src,
  dest,
  onChange,
  trialLine = true,
}: {
  deletes: boolean;
  src: string;
  dest: string;
  onChange: (deletes: boolean) => void;
  /** Whether saving makes the job trial-only first: in the add form, or when deletion is newly chosen. */
  trialLine?: boolean;
}) {
  return (
    <div className="lzj-question">
      <LabChoiceCards<"keep" | "delete">
        label="Files that are only at the destination"
        name="only-there"
        value={deletes ? "delete" : "keep"}
        onChange={(v) => {
          onChange(v === "delete");
        }}
        options={[
          {
            value: "keep",
            title: "Keep them",
            line: `Files already in ${dest} stay. Files with the same name are replaced by the version from ${src}.`,
          },
          {
            value: "delete",
            title: `Delete them, so ${dest} is an exact copy`,
            line: `Use this only for a folder that holds nothing but this copy.`,
          },
        ]}
      />
      {deletes ? (
        <InlineAlert tone="neutral" icon="warning" className="lzj-delete-warn">
          <p>
            Each run deletes every file in {dest} that is not in {src}. On the
            first run, that is everything {dest} holds now that did not come
            from {src}.
          </p>
          <p>
            If {dest} is the wrong folder, or the job runs the wrong way round,
            those files are lost. A copy job keeps no earlier versions to get
            them back from.
          </p>
          {trialLine ? (
            <p>
              So the job is saved for trial runs only. You see what it would
              delete before it deletes anything.
            </p>
          ) : null}
        </InlineAlert>
      ) : null}
    </div>
  );
}
