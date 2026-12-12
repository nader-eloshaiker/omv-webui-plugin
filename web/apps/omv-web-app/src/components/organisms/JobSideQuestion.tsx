// SPDX-License-Identifier: GPL-3.0-or-later
// One side of a copy job as a question (redesign-services 9 questions 1 and 2, 8.4; phase 5 services
// design 5.3), shared by Add a job and a job's page, where "Change…" opens it in place: two cards, "A
// shared folder on this NAS" and "A folder on another computer" (unavailable while the other side
// is one, with its reason), then the shared folders as choice cards with their file system and free
// space, or the other computer's fields. For the destination, folders on another file system than
// the source's come first, and one on the same file system warns that a failing disk loses both.
// A folder that cannot be reached, or the other side's own folder, cannot be chosen, with the reason.
//
// The remote side: "How the NAS connects" as two cards (SSH with one of the NAS's keys, or the other
// computer's rsync server with its no-encryption warning), then the fields sized to their content,
// and for SSH the NAS's keys as cards with the public key one disclosure away. The help that matters
// only the first time waits behind the (i). The password for an rsync server is a field here only
// when the page asks for it (Add a job); it is held only while typed and passed up, never stored
// (0.8, UI-6). Every name is text (UI-2).
import type { SharedFolder } from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  ChoiceCard,
  ChoiceCards,
  CopyButton,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Explain,
  ExplainText,
  ExternalLink,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  Identifier,
  NumberField,
  SecretField,
} from "@atrium-ui/react-ui-components";
import { useId, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes, parseByteCount } from "../../format/format.ts";
import { inertBidi } from "../../format/isolate.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import type { JobFormReads } from "../../hooks/useJobFormReads.ts";
import type { SideErrors } from "../../hooks/useJobRefusals.tsx";
import { CLASSIC } from "../../navigation/navigation.ts";
import {
  emptyRemote,
  RSYNCD_PORT,
  SSH_PORT,
  type RemoteChoice,
  type RemoteField,
  type SideChoice,
} from "../../services/jobModel.ts";
import { usedOf } from "../../sharedFolders/addForm.ts";
import { folderFs, folderState } from "../../sharedFolders/shareActions.ts";
import { shownFsName } from "../../sharedFolders/shownNames.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";

const NUMBER = /^\d+$/u;

/** The password field of an rsync server side, only where the page asks for it here. */
export interface SidePassword {
  /** The stored job has a password: the hint says to type it again (0.8). */
  stored: boolean;
  onChange: (password: string) => void;
  /** A new value empties the field (after a request). */
  resetKey: number;
}

export function JobSideQuestion({
  which,
  value,
  other,
  reads,
  busy = false,
  errors = {},
  password,
  labelledBy,
  onChange,
}: {
  which: "from" | "to";
  value: SideChoice;
  other: SideChoice;
  reads: JobFormReads;
  busy?: boolean;
  errors?: SideErrors;
  password?: SidePassword;
  /** The id of the question's heading. */
  labelledBy?: string;
  onChange: (value: SideChoice) => void;
}) {
  const { t } = useTranslation();
  const otherRemote = other.kind === "remote";
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ChoiceCards<"folder" | "remote">
        {...(labelledBy === undefined
          ? { "aria-label": t(`addJob.${which}`) }
          : { "aria-labelledby": labelledBy })}
        name={`job-${which}-kind`}
        value={value.kind}
        onValueChange={(kind) => {
          if (busy || kind === value.kind) {
            return;
          }
          if (kind === "folder") {
            onChange({ kind: "folder", uuid: "" });
          } else if (!otherRemote) {
            onChange({
              kind: "remote",
              remote: emptyRemote(reads.keysFailed ? "rsyncd" : "ssh"),
            });
          }
        }}
      >
        <ChoiceCard value="folder" title={t("addJob.side.folder")} />
        <ChoiceCard
          value="remote"
          title={t("addJob.side.remote")}
          unavailable={otherRemote ? t("addJob.side.oneRemote") : undefined}
        />
      </ChoiceCards>
      {value.kind === "folder" ? (
        <>
          <FolderCards
            which={which}
            value={value.uuid}
            other={other}
            reads={reads}
            busy={busy}
            error={errors.folder}
            onChange={(uuid) => onChange({ kind: "folder", uuid })}
          />
          {which === "to" && value.uuid !== "" && reads.isShared(value.uuid) ? (
            <p className="max-w-prose text-sm text-muted-foreground">
              <Trans
                i18nKey="addJob.destShared"
                components={{
                  dest: (
                    <FolderNameText
                      value={
                        reads.folders?.find((f) => f.uuid === value.uuid)
                          ?.name ?? ""
                      }
                    />
                  ),
                }}
              />
            </p>
          ) : null}
        </>
      ) : (
        <RemoteFields
          which={which}
          value={value.remote}
          reads={reads}
          busy={busy}
          errors={errors.remote ?? new Set()}
          classicRefused={errors.classic === true}
          password={password}
          onChange={(remote) => onChange({ kind: "remote", remote })}
        />
      )}
    </div>
  );
}

/** The shared folders as choice cards: the file system and its free space, the reason when not. */
function FolderCards({
  which,
  value,
  other,
  reads,
  busy,
  error,
  onChange,
}: {
  which: "from" | "to";
  value: string;
  other: SideChoice;
  reads: JobFormReads;
  busy: boolean;
  error: ReactNode;
  onChange: (uuid: string) => void;
}) {
  const { t } = useTranslation();
  const fsWords = useFsWords();
  const errorId = useId();
  const folders = reads.folders ?? [];
  const otherFolder =
    other.kind === "folder" && other.uuid !== ""
      ? folders.find((f) => f.uuid === other.uuid)
      : undefined;
  // The destination: folders on another file system than the source's first (redesign 9).
  const sameFs = (f: SharedFolder) =>
    which === "to" &&
    otherFolder !== undefined &&
    f.uuid !== otherFolder.uuid &&
    f.mntentref === otherFolder.mntentref;
  const ordered =
    which === "to" && otherFolder !== undefined
      ? [...folders].sort((a, b) => Number(sameFs(a)) - Number(sameFs(b)))
      : folders;
  if (reads.folders === undefined) {
    return (
      <p role="status" aria-busy="true" className="text-muted-foreground">
        {reads.foldersFailed
          ? t("addJob.err.reads")
          : t("addJob.folderLoading")}
      </p>
    );
  }
  if (folders.length === 0) {
    return (
      <p className="text-muted-foreground">{t("addJob.folderNoFolders")}</p>
    );
  }
  const bytes = (text: string | undefined) => {
    const n = text === undefined ? null : parseByteCount(text);
    return n === null ? null : formatBytes(n);
  };
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <ChoiceCards<string>
        aria-label={t(`addJob.folders.${which}`)}
        aria-describedby={error ? errorId : undefined}
        invalid={error ? true : undefined}
        name={`job-${which}-folder`}
        value={value === "" ? null : value}
        onValueChange={(uuid) => {
          if (!busy) {
            onChange(uuid);
          }
        }}
      >
        {ordered.map((folder) => {
          const fs =
            reads.fileSystems === undefined
              ? undefined
              : folderFs(folder, reads.fileSystems);
          const state =
            reads.fileSystems === undefined
              ? { pill: "ok" as const }
              : folderState(folder, fs);
          const reason =
            otherFolder?.uuid === folder.uuid
              ? t("addJob.err.same")
              : state.pill === "ok"
                ? null
                : state.pill === "critical" &&
                    (state.reason === "fsNotMounted" ||
                      state.reason === "fsMissing")
                  ? t("addJob.folderReason.notMounted")
                  : t("addJob.folderReason.notOk");
          const free = bytes(fs?.available);
          const size = bytes(fs?.size);
          const fsText =
            fs === undefined ? folder.device : fsWords.nameOf(shownFsName(fs));
          return (
            <ChoiceCard
              key={folder.uuid}
              value={folder.uuid}
              title={<bdi dir="auto">{inertBidi(folder.name)}</bdi>}
              line={
                fsText === ""
                  ? undefined
                  : t("addJob.folderOn", { fs: inertBidi(fsText) })
              }
              fact={
                free === null
                  ? undefined
                  : size === null
                    ? t("addJob.folderFreeOnly", { free })
                    : t("addJob.folderFree", { free, size })
              }
              used={fs === undefined ? undefined : usedOf(fs)}
              warning={
                reason === null && sameFs(folder) && otherFolder !== undefined
                  ? t("addJob.sameDrive", { src: inertBidi(otherFolder.name) })
                  : undefined
              }
              unavailable={reason ?? undefined}
            />
          );
        })}
      </ChoiceCards>
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-critical-label">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const portText = (remote: RemoteChoice) =>
  Number.isNaN(remote.port) ? "" : String(remote.port);

/** Another computer (5.3): how the NAS connects, then its fields; the address is built from them. */
function RemoteFields({
  which,
  value,
  reads,
  busy,
  errors,
  classicRefused,
  password,
  onChange,
}: {
  which: "from" | "to";
  value: RemoteChoice;
  reads: JobFormReads;
  busy: boolean;
  errors: ReadonlySet<RemoteField>;
  classicRefused: boolean;
  password: SidePassword | undefined;
  onChange: (remote: RemoteChoice) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const keyLabelId = `${id}-key`;
  const [port, setPort] = useState(() => portText(value));
  const set = (change: Partial<RemoteChoice>) =>
    onChange({ ...value, ...change });
  const err = (field: RemoteField) =>
    errors.has(field) ? t(`addJob.err.${field}`) : undefined;
  const key = reads.keys?.find((k) => k.uuid === value.key);
  const sshUnavailable = reads.keysFailed;
  const text = (
    field: "host" | "user" | "path" | "module" | "inside",
    label: string,
    width: "name" | "address" | "wide",
    hint?: string,
    placeholder?: string,
  ) => (
    <Field invalid={errors.has(field) ? true : undefined}>
      <FieldLabel>{label}</FieldLabel>
      <FieldControl
        width={width}
        dir="ltr"
        className="font-mono"
        autoComplete="off"
        spellCheck={false}
        autoCapitalize="off"
        readOnly={busy}
        placeholder={placeholder}
        value={value[field]}
        onValueChange={(next) => set({ [field]: next.trim() })}
      />
      {hint ? <FieldHint>{hint}</FieldHint> : null}
      {err(field) ? <FieldError>{err(field)}</FieldError> : null}
    </Field>
  );

  if (value.keep !== "") {
    return (
      <div className="flex flex-col gap-2">
        <p className="flex flex-wrap items-center gap-2">
          <Identifier>{inertBidi(value.keep)}</Identifier>
          <span className="text-sm text-muted-foreground">
            {t("changeJob.classicValue", { value: "" }).trim()}
          </span>
        </p>
        {classicRefused ? (
          <p role="alert" className="text-sm text-critical-label">
            {t("addJob.err.classicAddress")}
          </p>
        ) : null}
        <div>
          <Button
            type="button"
            variant="neutral"
            disabled={busy}
            onClick={() => {
              setPort(String(value.via === "ssh" ? SSH_PORT : RSYNCD_PORT));
              onChange({ ...emptyRemote(value.via), key: value.key });
            }}
          >
            {t("changeJob.writeAgain")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p id={`${id}-how`} className="font-medium text-foreground">
          {t("addJob.how")}
        </p>
        <ChoiceCards<"ssh" | "rsyncd">
          aria-labelledby={`${id}-how`}
          name={`job-${which}-via`}
          value={value.via}
          onValueChange={(via) => {
            if (
              busy ||
              via === value.via ||
              (via === "ssh" && sshUnavailable)
            ) {
              return;
            }
            const next = via === "ssh" ? SSH_PORT : RSYNCD_PORT;
            setPort(String(next));
            set({ via, port: next });
          }}
        >
          <ChoiceCard
            value="ssh"
            title={t("addJob.howSsh")}
            recommended={sshUnavailable ? undefined : t("addJob.recommended")}
            unavailable={
              sshUnavailable ? t("addJob.howSshUnavailable") : undefined
            }
          />
          <ChoiceCard
            value="rsyncd"
            title={t("addJob.howRsyncd")}
            warning={t("addJob.noEncryption")}
          />
        </ChoiceCards>
      </div>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        {text(
          "host",
          t("addJob.host"),
          "name",
          undefined,
          "backup.example.org",
        )}
        <NumberField
          label={value.via === "ssh" ? t("addJob.sshPort") : t("addJob.port")}
          value={port}
          readOnly={busy}
          onValueChange={(next: string) => {
            setPort(next);
            set({ port: NUMBER.test(next) ? Number(next) : NaN });
          }}
          error={err("port")}
        />
        {text("user", t("addJob.user"), "address")}
      </div>
      {value.via === "ssh" ? (
        <>
          {text(
            "path",
            t("addJob.path"),
            "wide",
            t("addJob.pathHint"),
            "/srv/copies",
          )}
          <div className="flex flex-col gap-2">
            <span className="inline-flex items-center gap-1">
              <span id={keyLabelId} className="font-medium text-foreground">
                {t("addJob.key")}
              </span>
              <Explain nameId={keyLabelId}>
                <KeyHelp remote={value} />
              </Explain>
            </span>
            <ExplainText>
              <KeyHelp remote={value} link={false} />
            </ExplainText>
            {reads.keys === undefined ? (
              <p
                role="status"
                aria-busy="true"
                className="text-muted-foreground"
              >
                {t("addJob.keyLoading")}
              </p>
            ) : reads.keys.length === 0 ? (
              <p className="text-muted-foreground">{t("addJob.keyNoKeys")}</p>
            ) : (
              <ChoiceCards<string>
                aria-labelledby={keyLabelId}
                invalid={errors.has("key") ? true : undefined}
                name={`job-${which}-key`}
                value={value.key === "" ? null : value.key}
                onValueChange={(next) => {
                  if (!busy) {
                    set({ key: next });
                  }
                }}
              >
                {reads.keys.map((k) => (
                  <ChoiceCard
                    key={k.uuid}
                    value={k.uuid}
                    title={
                      <bdi dir="auto">
                        {inertBidi(k.comment === "" ? k.uuid : k.comment)}
                      </bdi>
                    }
                  />
                ))}
              </ChoiceCards>
            )}
            {err("key") ? (
              <p role="alert" className="text-sm text-critical-label">
                {err("key")}
              </p>
            ) : null}
            {key === undefined ? null : (
              <Disclosure>
                <DisclosureTrigger>{t("addJob.showKey")}</DisclosureTrigger>
                <DisclosurePanel>
                  <span className="flex items-start gap-1">
                    <Identifier className="break-all whitespace-pre-wrap">
                      {key.publickey}
                    </Identifier>
                    <CopyButton
                      text={key.publickey}
                      label={t("addJob.copyKey")}
                      copiedLabel={t("common.copied")}
                      selectedLabel={t("common.copySelected")}
                      size="icon-sm"
                    />
                  </span>
                </DisclosurePanel>
              </Disclosure>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
            {text("module", t("addJob.module"), "name", undefined, "photos")}
            {text("inside", t("addJob.inside"), "name", t("addJob.pathHint"))}
          </div>
          {password === undefined ? null : (
            <SecretField
              key={password.resetKey}
              id={`${id}-password`}
              label={t("addJob.password")}
              hint={password.stored ? t("addJob.passwordAgain") : undefined}
              revealLabel={t("password.show")}
              disabled={busy}
              onChange={(event) => password.onChange(event.target.value)}
            />
          )}
        </>
      )}
    </div>
  );
}

/** 5.3's line under the key, behind the (i): add the public key there, and the host key's first time. */
function KeyHelp({
  remote,
  link = true,
}: {
  remote: RemoteChoice;
  /** The classic link, left out where the words are for assistive technology only. */
  link?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <>
      <span>
        <Trans
          i18nKey="addJob.keyHelp"
          components={{
            user: <IdentifierText value={inertBidi(remote.user || "…")} />,
            host: <IdentifierText value={inertBidi(remote.host || "…")} />,
          }}
        />
      </span>
      {link ? (
        <>
          {" "}
          <ExternalLink
            href={CLASSIC.sshCertificates}
            newTabLabel={t("app.newTab")}
          >
            {t("addJob.keyLink")}
          </ExternalLink>
        </>
      ) : null}
    </>
  );
}
