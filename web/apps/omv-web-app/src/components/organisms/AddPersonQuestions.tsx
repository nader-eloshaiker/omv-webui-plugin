// SPDX-License-Identifier: GPL-3.0-or-later
// The questions of "Add a person" (redesign-users 4; phase 5 users design 6.2, 0.6, 0.7), in the
// person's order:
// 1. Who is it? The name, users 0.6's rules as it is typed; who they are (the description); the email
//    address under More options.
// 2. How will they sign in? The password typed twice (NewPasswordFields), its strength line under it
//    (advice only: no minimum, it never refuses a password OMV accepts), "Suggest a strong password"
//    (made in the browser, filled into both fields, read with the reveal toggle), and the line about
//    an unencrypted connection (0.7).
// 3. What can they open? The group switches, each saying what it opens, then the shared folders, every
//    one at No access; a folder a group switched on opens shows "through family" and its level.
// 4. What may they change? The two role cards, "Uses shared folders" chosen; SSH under More options.
// Nothing is preselected that gives access or power. Questions only: the answers, the summary and the
// run are AddPersonDecisions'. The password is never kept here: the caller holds it (UI-6).
import type {
  ConfiguredFilesystem,
  UserGroup,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  FormSection,
  MoreOptions,
  NewPasswordFields,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { useState, type ReactNode, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { isolateName } from "../../format/isolate.ts";
import type { Access } from "../../sharedFolders/accessModel.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import type { AddPersonDraft } from "../../users/addPersonFlow.ts";
import {
  passwordStrength,
  suggestPassword,
  type StrengthWord,
} from "../../users/passwordStrength.ts";
import type { PersonFolder } from "../../users/personAccess.ts";
import type { GroupCheck, SshLine } from "../../users/personPage.ts";
import { RoleCards, SshSetting } from "../molecules/PersonPowerFields.tsx";
import { PersonFolderRows } from "./PersonFolderRows.tsx";
import { PersonGroupRows } from "./PersonGroupsSection.tsx";

/** The fields a press can refuse, in the order of the form. */
export type AddPersonField =
  "name" | "comment" | "email" | "password" | "again";

export interface AddPersonRefs {
  name: Ref<HTMLInputElement>;
  comment: Ref<HTMLInputElement>;
  email: Ref<HTMLInputElement>;
  password: Ref<HTMLInputElement>;
  again: Ref<HTMLInputElement>;
}

export interface MoreOpen {
  email: boolean;
  ssh: boolean;
}

/** The line's fill in twelfths: classes written out whole, so no width is set in a style. */
const FILL = [
  "w-0",
  "w-1/12",
  "w-2/12",
  "w-3/12",
  "w-4/12",
  "w-5/12",
  "w-6/12",
  "w-7/12",
  "w-8/12",
  "w-9/12",
  "w-10/12",
  "w-11/12",
  "w-full",
] as const;

/**
 * The strength line (redesign-users 4, 9 point 2): filled, never outlined (journal 2026-11-26), with
 * its word and the length as text. Advice only: no word here refuses anything.
 */
function StrengthLine({ password }: { password: string }) {
  const { t } = useTranslation();
  const measured = passwordStrength(password);
  const fill = FILL[Math.round(measured.fraction * 12)] ?? "w-0";
  const word = (w: StrengthWord) => t(`addPersonForm.strength.${w}`);
  return (
    <span className="mt-1 flex flex-col gap-1" data-strength={measured.word}>
      <span
        aria-hidden="true"
        className="block h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-usage-empty"
      >
        <span
          className={`block h-full rounded-full bg-usage transition-[width] duration-glide ease-standard ${fill}`}
        />
      </span>
      <span aria-live="polite" className="text-sm">
        {password === "" ? (
          t("addPersonForm.strength.empty")
        ) : (
          <span className="font-medium text-foreground">
            {t("addPersonForm.strength.line", {
              word: word(measured.word),
              count: measured.length,
            })}
          </span>
        )}
      </span>
    </span>
  );
}

export function AddPersonQuestions({
  draft,
  onChange,
  password,
  again,
  onPassword,
  onAgain,
  errors,
  attempt,
  more,
  onMore,
  groups,
  folders,
  fileSystems,
  adminGroup,
  sshGroup,
  sshLine,
  notice,
  busy,
  saving,
  refs,
  foldersRef,
}: {
  draft: AddPersonDraft;
  onChange: (patch: Partial<AddPersonDraft>) => void;
  password: string;
  again: string;
  onPassword: (value: string) => void;
  onAgain: (value: string) => void;
  /** Each field's words when it is refused, live or after a press. */
  errors: Partial<Record<AddPersonField, string>>;
  attempt: number;
  more: MoreOpen;
  onMore: (patch: Partial<MoreOpen>) => void;
  groups: readonly UserGroup[];
  /** The folder rows, without any stored entry of the new name (a new person has none). */
  folders: readonly PersonFolder[];
  fileSystems: readonly ConfiguredFilesystem[] | undefined;
  adminGroup: GroupCheck;
  sshGroup: GroupCheck;
  sshLine: SshLine;
  /** The unencrypted-connection line, when the page is not on HTTPS (0.7). */
  notice: ReactNode;
  /** A run is under way: every answer is read only. */
  busy: boolean;
  /** A write is under way: the rows say "Saving...". Otherwise a run keeps them read only, as sent. */
  saving: boolean;
  refs: AddPersonRefs;
  foldersRef: Ref<HTMLDivElement>;
}) {
  const { t } = useTranslation();
  const [suggested, setSuggested] = useState(false);
  const name = draft.name;
  const shownName = name === "" ? t("addPerson.thisPerson") : name;
  const state = { choices: draft.access, groups: draft.groups };
  const locked: boolean | string = saving
    ? true
    : busy
      ? t("addPersonForm.asSent")
      : false;

  const setAccess = (uuids: readonly string[], value: Access) => {
    // A new person stores nothing: only a value other than No access is a choice.
    const next = Object.fromEntries(
      Object.entries(draft.access).filter(([uuid]) => !uuids.includes(uuid)),
    );
    onChange({
      access:
        value === "none"
          ? next
          : {
              ...next,
              ...Object.fromEntries(uuids.map((uuid) => [uuid, value])),
            },
    });
  };

  return (
    <>
      <FormSection question={t("addPersonForm.q.who")}>
        <Field
          invalid={errors.name === undefined ? undefined : true}
          className="max-w-160"
        >
          <FieldLabel>{t("addPerson.name.label")}</FieldLabel>
          <FieldControl
            ref={refs.name}
            width="name"
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            required
            readOnly={busy}
            placeholder={t("addPerson.name.placeholder")}
            value={name}
            onChange={(event) => {
              onChange({ name: event.target.value });
            }}
          />
          {errors.name === undefined ? (
            <FieldHint>
              {name === ""
                ? t("addPerson.name.hintEmpty")
                : t("addPerson.name.hint", { name: isolateName(name) })}
            </FieldHint>
          ) : (
            <FieldError key={attempt} match>
              {errors.name}
            </FieldError>
          )}
        </Field>
        <Field
          invalid={errors.comment === undefined ? undefined : true}
          className="max-w-160"
        >
          <FieldLabel>{t("addPersonForm.who.label")}</FieldLabel>
          <FieldControl
            ref={refs.comment}
            autoComplete="off"
            dir="auto"
            readOnly={busy}
            placeholder={t("addPersonForm.who.placeholder")}
            value={draft.comment}
            onChange={(event) => {
              onChange({ comment: event.target.value });
            }}
          />
          {errors.comment === undefined ? (
            <FieldHint>{t("person.details.descriptionHint")}</FieldHint>
          ) : (
            <FieldError key={attempt} match>
              {errors.comment}
            </FieldError>
          )}
        </Field>
        <MoreOptions
          label={t("addPersonForm.more.email")}
          changed={draft.email.trim() === "" ? 0 : 1}
          changedLabel={t("addShare.moreChanged", { count: 1 })}
          open={more.email || errors.email !== undefined}
          onOpenChange={(open) => {
            onMore({ email: open });
          }}
        >
          <Field invalid={errors.email === undefined ? undefined : true}>
            <FieldLabel>{t("person.details.email")}</FieldLabel>
            <FieldControl
              ref={refs.email}
              type="email"
              width="wide"
              autoComplete="off"
              spellCheck={false}
              readOnly={busy}
              value={draft.email}
              onChange={(event) => {
                onChange({ email: event.target.value });
              }}
            />
            {errors.email === undefined ? (
              <FieldHint>{t("users.term.email")}</FieldHint>
            ) : (
              <FieldError key={attempt} match>
                {errors.email}
              </FieldError>
            )}
          </Field>
        </MoreOptions>
      </FormSection>

      <FormSection question={t("addPersonForm.q.signIn")}>
        <NewPasswordFields
          className="max-w-160"
          password={{
            label: t("addPerson.password.label"),
            hint: (
              <>
                <span className="block">{t("addPerson.password.hint")}</span>
                <StrengthLine password={password} />
              </>
            ),
            error: errors.password,
            value: password,
            onValueChange: (value) => {
              setSuggested(false);
              onPassword(value);
            },
            inputRef: refs.password,
          }}
          confirmation={{
            label: t("addPerson.password.again"),
            error: errors.again,
            value: again,
            onValueChange: (value) => {
              setSuggested(false);
              onAgain(value);
            },
            inputRef: refs.again,
          }}
          revealLabels={{ show: t("password.show"), hide: t("password.hide") }}
          notice={notice}
          disabled={busy}
        />
        <div className="flex flex-col items-start gap-1.5">
          <Button
            variant="neutral"
            disabled={busy}
            onClick={() => {
              const made = suggestPassword();
              onPassword(made);
              onAgain(made);
              setSuggested(true);
            }}
          >
            <Sparkles aria-hidden="true" />
            {t("addPersonForm.suggest")}
          </Button>
          {suggested ? (
            <p role="status" className="max-w-prose text-sm">
              {t("addPersonForm.suggested")}
            </p>
          ) : null}
        </div>
      </FormSection>

      <FormSection question={t("addPersonForm.q.open")}>
        <div className="flex flex-col gap-pair">
          <p className="flex flex-col gap-0.5">
            <span className="font-semibold text-foreground">
              {t("addPersonForm.groupsHead")}
            </span>
            <span className="max-w-prose text-sm text-muted-foreground">
              {t("shares.term.group")} {t("personGroups.noPowers")}
            </span>
          </p>
          <PersonGroupRows
            name={shownName}
            groups={{
              data: groups,
              failed: false,
              error: null,
              retry: () => undefined,
            }}
            folders={folders}
            value={draft.groups}
            initialValue={[]}
            onChange={(next) => {
              onChange({ groups: next });
            }}
            saving={locked}
            links={false}
          />
        </div>
        <div className="flex flex-col gap-pair">
          <p className="flex flex-col gap-0.5">
            <span className="font-semibold text-foreground">
              {t("addPersonForm.foldersHead")}
            </span>
            <span className="max-w-prose text-sm text-muted-foreground">
              {t("addPersonForm.foldersIntro")}
            </span>
          </p>
          {folders.length === 0 ? (
            <p className="max-w-prose text-sm">
              {t("personAccess.empty")}{" "}
              <Link
                to="/storage/shared-folders/add"
                className={routerLinkClass}
              >
                {t("personAccess.emptyLink")}
              </Link>
            </p>
          ) : (
            <PersonFolderRows
              name={shownName}
              folders={folders}
              fileSystems={fileSystems}
              state={state}
              initialOf={() => "none"}
              onChange={(uuid, value) => {
                setAccess([uuid], value);
              }}
              onChangeMany={setAccess}
              saving={locked}
              links={false}
              listRef={foldersRef}
            />
          )}
        </div>
      </FormSection>

      <FormSection question={t("addPersonForm.q.change")}>
        <RoleCards
          name={shownName}
          admin={draft.admin}
          initialAdmin={false}
          onChange={(admin) => {
            onChange({ admin });
          }}
          adminGroup={adminGroup}
          self="other"
          saving={locked}
        />
        <MoreOptions
          label={t("addPersonForm.more.ssh")}
          changed={draft.ssh ? 1 : 0}
          changedLabel={t("addShare.moreChanged", { count: 1 })}
          open={more.ssh}
          onOpenChange={(open) => {
            onMore({ ssh: open });
          }}
        >
          <SshSetting
            name={shownName}
            ssh={draft.ssh}
            initialSsh={false}
            onChange={(ssh) => {
              onChange({ ssh });
            }}
            sshGroup={sshGroup}
            sshLine={sshLine}
            inRoot={false}
            saving={locked}
          />
        </MoreOptions>
      </FormSection>
    </>
  );
}
