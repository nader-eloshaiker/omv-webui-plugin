// SPDX-License-Identifier: GPL-3.0-or-later
// The questions of "Add a group" (redesign-users 7; phase 5 users design 10, 0.6, 9.3): What is it
// called? (the name, focused, users 0.6's group rules, with the description under "More options"), Who
// is in it? (6.2's rows, nobody chosen), and What can they open? (6.3's folder rows, every one at No
// access unless an entry left by a deleted group of that name is still there, A5). A name's length and
// characters are said once it is left; the rest when the primary is pressed. While a run lasts the
// questions show what it was started with, and nothing in them can be changed. Server text as text.
import type { UserAccount } from "@atrium-ui/react-api-omv/generated";
import {
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  FormSection,
  MoreOptions,
} from "@atrium-ui/react-ui-components";
import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import type { AddGroupDraft } from "../../groups/addGroupFlow.ts";
import type { Access } from "../../sharedFolders/accessModel.ts";
import {
  GroupAccessPicker,
  type GroupAccessRead,
} from "./GroupAccessSection.tsx";
import { GroupMembersPicker } from "./GroupMembersSection.tsx";

export function AddGroupQuestions({
  draft,
  onChange,
  onMemberChange,
  onAccessChange,
  users,
  access,
  nameError,
  commentError,
  attempt,
  moreOpen,
  onMoreOpen,
  running,
  you,
  refs,
}: {
  draft: AddGroupDraft;
  onChange: (patch: Partial<AddGroupDraft>) => void;
  onMemberChange: (name: string, on: boolean) => void;
  onAccessChange: (ids: readonly string[], value: Access) => void;
  users: readonly UserAccount[];
  access: GroupAccessRead;
  /** The name's problem in words, or null. */
  nameError: string | null;
  commentError: string | null;
  /** Each press that found problems: the errors are said again. */
  attempt: number;
  moreOpen: boolean;
  onMoreOpen: (open: boolean) => void;
  /** A run lasts: the answers are shown, and cannot be changed. */
  running: boolean;
  you: string | null;
  refs: {
    name: RefObject<HTMLInputElement | null>;
    comment: RefObject<HTMLInputElement | null>;
  };
}) {
  const { t } = useTranslation();
  return (
    <>
      <FormSection question={t("addGroup.q.name")}>
        <Field
          invalid={nameError === null ? undefined : true}
          className="max-w-160"
        >
          <FieldLabel>{t("addPerson.name.label")}</FieldLabel>
          <FieldControl
            ref={refs.name}
            width="name"
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            dir="auto"
            required
            readOnly={running}
            placeholder={t("addGroup.name.placeholder")}
            value={draft.name}
            onChange={(event) => onChange({ name: event.target.value })}
          />
          {nameError === null ? (
            <FieldHint>{t("addGroup.name.hint")}</FieldHint>
          ) : (
            <FieldError key={attempt} match>
              {nameError}
            </FieldError>
          )}
        </Field>
        <MoreOptions
          label={t("addShare.more.name")}
          changed={draft.comment === "" ? 0 : 1}
          changedLabel={t("addShare.moreChanged", {
            count: draft.comment === "" ? 0 : 1,
          })}
          open={moreOpen || commentError !== null}
          onOpenChange={onMoreOpen}
        >
          <Field invalid={commentError === null ? undefined : true}>
            <FieldLabel>{t("group.description.label")}</FieldLabel>
            <FieldControl
              ref={refs.comment}
              autoComplete="off"
              dir="auto"
              readOnly={running}
              value={draft.comment}
              onChange={(event) => onChange({ comment: event.target.value })}
            />
            {commentError === null ? (
              <FieldHint>{t("group.description.hint")}</FieldHint>
            ) : (
              <FieldError key={attempt} match>
                {commentError}
              </FieldError>
            )}
          </Field>
        </MoreOptions>
      </FormSection>

      <FormSection question={t("addGroup.q.who")}>
        <p className="max-w-prose text-sm">{t("addGroup.members.intro")}</p>
        <GroupMembersPicker
          group={draft.name.trim()}
          users={{
            data: users,
            failed: false,
            error: null,
            retry: () => undefined,
          }}
          mainGroup={[]}
          // A form has no saved state: nothing is marked as changed.
          saved={draft.members}
          members={draft.members}
          onChange={onMemberChange}
          // The form layout makes the questions inert while a run lasts: no line on every row.
          saving={false}
          you={you}
          label={t("addGroup.q.who")}
        />
      </FormSection>

      <FormSection question={t("addGroup.q.open")}>
        <p className="max-w-prose text-sm">{t("addGroup.access.intro")}</p>
        <GroupAccessPicker
          group={draft.name.trim()}
          read={access}
          choices={draft.access}
          onChange={onAccessChange}
          members={draft.members}
          // The form layout makes the questions inert while a run lasts: no line on every row.
          saving={false}
          form
          label={t("addGroup.q.open")}
        />
      </FormSection>
    </>
  );
}
