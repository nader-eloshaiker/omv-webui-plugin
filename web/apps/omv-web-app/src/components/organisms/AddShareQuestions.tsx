// SPDX-License-Identifier: GPL-3.0-or-later
// The questions of "Add a shared folder" (redesign-shares 4), in the person's order:
// 1. What is it called? The name, 0.5's rules as it is typed; the description under More options.
// 2. Where are its files kept? One storage as a statement; several as cards with their space, most
//    free first, those that cannot hold one with 0.6's reason, the system drive last; "Folder on the
//    drive" under More options.
// 3. Who can open it? ShareAccessChoice: the three cards and the rows they set.
// 4. How will computers reach it? Two toggle cards. Linux asks "Which computers?" (3.5; 7.4: the NAS's
//    own network first), then Read and change or Read only; the network list, read only and guest
//    access under More options.
// Questions only: the answers, the summary and the run are AddShareDecisions'.
import {
  CheckboxField,
  ChoiceCard,
  ChoiceCards,
  ExternalLink,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  FormSection,
  Icon,
  InlineAlert,
  MoreOptions,
  SegmentedChoice,
  StatementRow,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useId, type ReactNode, type Ref } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes, parseByteCount } from "../../format/format.ts";
import { inertBidi } from "../../format/isolate.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import type { AccessChoice } from "../../services/nfsModel.ts";
import type { AccessModel } from "../../sharedFolders/accessModel.ts";
import {
  changedOptions,
  storageCards,
  usedOf,
  type AddShareForm,
  type AddShareProblem,
  type NfsReach,
} from "../../sharedFolders/addForm.ts";
import { nameProblem } from "../../sharedFolders/nameRules.ts";
import type { FsChoices, FsOffered } from "../../sharedFolders/shareActions.ts";
import { shownFsName } from "../../sharedFolders/shownNames.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { GuestAccessField } from "../molecules/GuestAccessField.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ShareWayToggles } from "../molecules/ShareWayToggles.tsx";
import { ShareAccessChoice } from "./ShareAccessChoice.tsx";

const STRONG = "font-semibold text-foreground";
const TERM = "text-xs font-medium text-tertiary-foreground";

/** A name in a translated sentence: Trans gives it no children, so the text comes as a prop. */
function StrongText({ text }: { text: string }) {
  return <strong className={STRONG}>{text}</strong>;
}

/** What Linux sharing is, as read: its reads may fail without stopping the rest of the form. */
export type NfsFacts =
  | { state: "loading" }
  | { state: "failed"; error: unknown; retry: () => void; retrying: boolean }
  | { state: "known"; enabled: boolean; versionsOk: boolean };

export interface MoreOpen {
  name: boolean;
  where: boolean;
  how: boolean;
}

export interface QuestionRefs {
  name: Ref<HTMLInputElement>;
  storage: Ref<HTMLDivElement>;
  path: Ref<HTMLInputElement>;
  comment: Ref<HTMLInputElement>;
  who: Ref<HTMLDivElement>;
  nfs: Ref<HTMLDivElement>;
  computer: Ref<HTMLInputElement>;
}

export function AddShareQuestions({
  form,
  onChange,
  choices,
  folders,
  model,
  handedOver,
  problems,
  attempt,
  more,
  onMore,
  smb,
  nfs,
  home,
  refs,
}: {
  form: AddShareForm;
  onChange: (patch: Partial<AddShareForm>) => void;
  choices: FsChoices;
  /** The existing shared folders, for the name taken (checked as it is typed). */
  folders: readonly { name: string }[];
  model: AccessModel;
  /** The storage Flow A handed over, by devicefile. */
  handedOver: string | null;
  /** What the last press of the primary refused; empty before one. */
  problems: readonly AddShareProblem[];
  attempt: number;
  more: MoreOpen;
  onMore: (patch: Partial<MoreOpen>) => void;
  smb: {
    enabled: boolean;
    /** The NAS's name forbids turning it on (4.4). */
    blocked: { host: string; length: number } | null;
  };
  nfs: NfsFacts;
  /** The NAS's own network, or null. */
  home: string | null;
  refs: QuestionRefs;
}) {
  const { t } = useTranslation();
  const fsWords = useFsWords();
  const baseId = useId();
  const whoId = `${baseId}-who`;
  const whoErrorId = `${baseId}-who-error`;
  const changed = changedOptions(form);
  const name = form.name.trim();
  const has = (field: AddShareProblem["field"]) =>
    problems.find((p) => p.field === field);

  // 0.5's rules as they type: a name that breaks one says so at once; an empty one only after a press.
  const live = form.name === "" ? null : nameProblem(form.name, folders);
  const nameShown = has("name");
  const nameError =
    nameShown?.field === "name"
      ? form.name === ""
        ? t("addShare.name.empty")
        : t(nameShown.problem.key, nameShown.problem)
      : live === null
        ? null
        : t(live.key, live);
  const pathShown = has("path");
  const pathError =
    pathShown?.field === "path"
      ? t(pathShown.problem.key, pathShown.problem)
      : null;

  // ---- 2. Where -------------------------------------------------------------------------------
  const typeOf = (o: FsOffered) => fsWords.typeWord(o.fs.type);
  const fsName = (fs: FsOffered["fs"]) =>
    inertBidi(fsWords.nameOf(shownFsName(fs)));
  const bytes = (text: string) => {
    const n = parseByteCount(text);
    return n === null ? null : formatBytes(n);
  };
  const offered = choices.offered;
  let storage: ReactNode;
  if (offered.length === 1 && offered[0] !== undefined) {
    const o = offered[0];
    const free = bytes(o.fs.available);
    const size = bytes(o.fs.size);
    storage = (
      <StatementRow icon={<Icon name="file-system" size={20} motion="none" />}>
        <Trans
          i18nKey={
            free === null || size === null
              ? "addShare.where.oneNoSize"
              : "addShare.where.one"
          }
          values={{ type: typeOf(o), free, size }}
          components={{
            fs: <StrongText text={fsName(o.fs)} />,
            term: <span className={TERM} />,
          }}
        />
      </StatementRow>
    );
  } else {
    const fsError = has("fs");
    storage = (
      <div ref={refs.storage} className="flex flex-col gap-2">
        <ChoiceCards
          aria-label={t("addShare.where.label")}
          aria-describedby={fsError ? `${baseId}-fs-error` : undefined}
          invalid={fsError !== undefined}
          value={form.fs}
          onValueChange={(fs) => {
            onChange({ fs });
          }}
        >
          {storageCards(choices).map((card) => {
            if (card.kind === "cannot") {
              return (
                <ChoiceCard
                  key={card.fs.devicefile}
                  value={card.fs.devicefile}
                  title={fsName(card.fs)}
                  term={fsWords.typeWord(card.fs.type)}
                  unavailable={t(`addShare.fs.reason.${card.reason}`)}
                />
              );
            }
            const o = card.offered;
            const free = bytes(o.fs.available);
            const size = bytes(o.fs.size);
            const full = o.usage === "warning" || o.usage === "critical";
            return (
              <ChoiceCard
                key={o.fs.devicefile}
                value={o.fs.devicefile}
                title={fsName(o.fs)}
                term={typeOf(o)}
                line={
                  o.fs.devicefile === handedOver
                    ? t("addShare.where.handedOver")
                    : undefined
                }
                fact={
                  free === null
                    ? undefined
                    : size === null
                      ? t("addShare.pic.free", { free })
                      : t("addShare.where.free", { free, size })
                }
                used={usedOf(o.fs)}
                warning={
                  full && free !== null
                    ? t("addShare.where.full", { free })
                    : undefined
                }
              />
            );
          })}
        </ChoiceCards>
        {fsError ? (
          <p
            id={`${baseId}-fs-error`}
            key={attempt}
            className="text-sm font-medium text-critical-label"
          >
            {t("addShare.where.choose")}
          </p>
        ) : null}
      </div>
    );
  }

  // ---- 4. How: Linux's own questions --------------------------------------------------------------
  const nfsAfter = (): ReactNode => {
    if (nfs.state === "loading") {
      return null;
    }
    if (nfs.state === "failed") {
      return (
        <ReadFailed
          error={nfs.error}
          onRetry={nfs.retry}
          retrying={nfs.retrying}
        >
          {t("addShare.how.nfsUnread")}
        </ReadFailed>
      );
    }
    const computerError = has("nfsComputer");
    const reach: NfsReach = form.nfsReach;
    return (
      <div
        ref={refs.nfs}
        tabIndex={-1}
        className="flex flex-col gap-group outline-hidden"
      >
        {has("nfsSpace") ? (
          <p key={attempt} className="text-sm font-medium text-critical-label">
            {t("addShare.nfs.space")}
          </p>
        ) : null}
        {!nfs.enabled && nfs.versionsOk ? (
          <p className="max-w-prose text-sm">{t("addShare.how.nfsOff")}</p>
        ) : null}
        <div className="flex flex-col gap-2">
          <p id={`${baseId}-which`} className="font-semibold text-foreground">
            {t("addShare.nfs.which")}
          </p>
          <ChoiceCards<NfsReach>
            aria-labelledby={`${baseId}-which`}
            value={reach}
            onValueChange={(nfsReach) => {
              onChange({ nfsReach });
            }}
          >
            <ChoiceCard
              value="home"
              title={
                home === null
                  ? t("addShare.nfs.homeTitle")
                  : t("addShare.nfs.home", { range: home })
              }
              line={
                home === null
                  ? undefined
                  : t("addShare.nfs.homeLine", { range: home })
              }
              unavailable={
                home === null ? t("addShare.nfs.homeUnknown") : undefined
              }
              recommended={
                home === null ? undefined : t("addShare.who.recommended")
              }
            />
            <ChoiceCard
              value="one"
              title={t("addShare.nfs.one")}
              line={t("addShare.nfs.oneLine")}
            />
            <ChoiceCard
              value="any"
              title={t("addShare.nfs.any")}
              line={t("addShare.nfs.anyLine")}
            />
          </ChoiceCards>
          {reach === "one" ? (
            <Field invalid={computerError ? true : undefined} className="ps-1">
              <FieldLabel>{t("addShare.nfs.oneField")}</FieldLabel>
              <FieldControl
                ref={refs.computer}
                width="wide"
                className="font-mono"
                autoComplete="off"
                spellCheck={false}
                autoCapitalize="off"
                dir="ltr"
                placeholder={t("addShare.nfs.onePlaceholder")}
                value={form.nfsComputer}
                onChange={(event) => {
                  onChange({ nfsComputer: event.target.value });
                }}
              />
              {computerError ? (
                <FieldError key={attempt} match>
                  {t("addShare.nfs.computer")}
                </FieldError>
              ) : (
                <FieldHint>{t("folderNfs.form.nameHint")}</FieldHint>
              )}
            </Field>
          ) : null}
          {reach === "any" ? (
            <InlineAlert tone="neutral" icon="warning">
              <Trans
                i18nKey="folderNfs.form.anyWarn"
                components={{
                  folder:
                    name === "" ? (
                      <span>{t("addShare.pic.folderNew")}</span>
                    ) : (
                      <FolderNameText value={form.name} />
                    ),
                }}
              />
            </InlineAlert>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <p
            id={`${baseId}-nfs-access`}
            className="font-semibold text-foreground"
          >
            {t("addShare.nfs.access")}
          </p>
          <SegmentedChoice<AccessChoice>
            aria-label={t("addShare.nfs.access")}
            options={[
              { value: "rw", label: t("addShare.nfs.rw") },
              { value: "ro", label: t("addShare.nfs.ro") },
            ]}
            value={form.nfsAccess}
            onValueChange={(nfsAccess) => {
              onChange({ nfsAccess });
            }}
            className="max-w-sm"
          />
        </div>
        <p className="max-w-prose text-sm text-muted-foreground">
          {t("folderNfs.noPassword")} {t("folderNfs.accessNotUsed")}
        </p>
      </div>
    );
  };

  const nfsUnavailable =
    nfs.state === "known" && !nfs.enabled && !nfs.versionsOk ? (
      <span className="flex flex-col items-start gap-1">
        <span>{t("addShare.how.nfsVersions")}</span>
        <Link to="/services/nfs" className={routerLinkClass}>
          {t("addShare.how.nfsVersionsLink")}
        </Link>
      </span>
    ) : undefined;

  const smbUnavailable =
    smb.blocked === null ? undefined : (
      <span>
        <Trans
          i18nKey="folderSmb.form.hostTooLong"
          values={{ count: smb.blocked.length }}
          components={{
            host: <IdentifierText value={inertBidi(smb.blocked.host)} />,
          }}
        />{" "}
        <ExternalLink
          href={CLASSIC.networkGeneral}
          newTabLabel={t("app.newTab")}
        >
          {t("folderSmb.form.hostLink")}
        </ExternalLink>
      </span>
    );

  return (
    <>
      <FormSection question={t("addShare.q.name")}>
        <Field
          invalid={nameError === null ? undefined : true}
          className="max-w-160"
        >
          <FieldLabel>{t("addShare.name.label")}</FieldLabel>
          <FieldControl
            ref={refs.name}
            width="name"
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="off"
            dir="auto"
            required
            placeholder={t("addShare.name.placeholder")}
            value={form.name}
            onChange={(event) => {
              onChange({ name: event.target.value });
            }}
          />
          {nameError === null ? (
            <FieldHint>{t("addShare.name.hint")}</FieldHint>
          ) : (
            <FieldError key={attempt} match>
              {nameError}
            </FieldError>
          )}
        </Field>
        <MoreOptions
          label={t("addShare.more.name")}
          changed={changed.name}
          changedLabel={t("addShare.moreChanged", { count: changed.name })}
          open={more.name || has("comment") !== undefined}
          onOpenChange={(open) => {
            onMore({ name: open });
          }}
        >
          <Field invalid={has("comment") ? true : undefined}>
            <FieldLabel>{t("sharedFolder.description.label")}</FieldLabel>
            <FieldControl
              ref={refs.comment}
              autoComplete="off"
              dir="auto"
              value={form.comment}
              onChange={(event) => {
                onChange({ comment: event.target.value });
              }}
            />
            {has("comment") ? (
              <FieldError key={attempt} match>
                {t("sharedFolder.description.tooLong")}
              </FieldError>
            ) : (
              <FieldHint>{t("sharedFolder.description.hint")}</FieldHint>
            )}
          </Field>
        </MoreOptions>
      </FormSection>

      <FormSection question={t("addShare.q.where")}>
        {storage}
        <MoreOptions
          label={t("addShare.more.where")}
          changed={changed.where}
          changedLabel={t("addShare.moreChanged", { count: changed.where })}
          open={more.where || pathError !== null}
          onOpenChange={(open) => {
            onMore({ where: open });
          }}
        >
          <Field
            invalid={pathError === null || form.whole ? undefined : true}
            disabled={form.whole}
          >
            <FieldLabel>{t("addShare.path.label")}</FieldLabel>
            <FieldControl
              ref={refs.path}
              className="font-mono"
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="off"
              dir="auto"
              disabled={form.whole}
              placeholder={
                name === ""
                  ? t("addShare.path.placeholderEmpty")
                  : t("addShare.path.placeholder", { name: inertBidi(name) })
              }
              value={form.whole ? "/" : form.path}
              onChange={(event) => {
                onChange({ path: event.target.value });
              }}
            />
            {pathError === null || form.whole ? (
              <FieldHint>{t("addShare.path.addHint")}</FieldHint>
            ) : (
              <FieldError key={attempt} match>
                {pathError}
              </FieldError>
            )}
          </Field>
          <CheckboxField
            label={t("addShare.path.whole")}
            hint={t("addShare.path.wholeHint")}
            checked={form.whole}
            onCheckedChange={(whole: boolean) => {
              onChange({ whole });
            }}
            error={form.whole ? (pathError ?? undefined) : undefined}
          />
        </MoreOptions>
      </FormSection>

      <FormSection question={<span id={whoId}>{t("addShare.q.who")}</span>}>
        <ShareAccessChoice
          model={model}
          value={{ who: form.who, picked: form.picked, table: form.table }}
          onChange={(value) => {
            onChange(value);
          }}
          labelledBy={whoId}
          invalid={has("who") !== undefined}
          error={has("who") ? t("addShare.who.nobody") : undefined}
          errorId={whoErrorId}
          cardsRef={refs.who}
          guests={form.smb && form.guest}
        />
      </FormSection>

      <FormSection question={t("addShare.q.how")}>
        <ShareWayToggles
          label={t("addShare.how.label")}
          onWord={t("addShare.how.on")}
          offWord={t("addShare.how.off")}
          ways={[
            {
              id: "smb",
              title: t("addShare.how.smb"),
              term: "SMB",
              line: t("addShare.how.smbLine"),
              checked: form.smb,
              unavailable: smbUnavailable,
              onChange: (on) => {
                onChange({ smb: on });
              },
              after:
                form.smb && !smb.enabled ? (
                  <p className="max-w-prose text-sm">
                    {t("addShare.how.smbOff")}
                  </p>
                ) : undefined,
            },
            {
              id: "nfs",
              title: t("addShare.how.nfs"),
              term: "NFS",
              line: t("addShare.how.nfsLine"),
              checked: form.nfs,
              unavailable: nfsUnavailable,
              onChange: (on) => {
                onChange({ nfs: on });
              },
              after: form.nfs ? nfsAfter() : undefined,
            },
          ]}
        />
        {form.smb ? (
          <MoreOptions
            label={t("addShare.more.how")}
            changed={changed.how}
            changedLabel={t("addShare.moreChanged", { count: changed.how })}
            open={more.how}
            onOpenChange={(open) => {
              onMore({ how: open });
            }}
          >
            <CheckboxField
              label={t("folderSmb.form.browseable")}
              hint={t("folderSmb.form.browseableHint")}
              checked={form.browseable}
              onCheckedChange={(browseable: boolean) => {
                onChange({ browseable });
              }}
            />
            <CheckboxField
              label={t("folderSmb.form.readonly")}
              hint={t("folderSmb.form.readonlyHint")}
              checked={form.readonly}
              onCheckedChange={(readonly: boolean) => {
                onChange({ readonly });
              }}
            />
            <GuestAccessField
              checked={form.guest}
              onCheckedChange={(guest) => {
                onChange({ guest });
              }}
              folder={form.name}
            />
          </MoreOptions>
        ) : null}
      </FormSection>
    </>
  );
}
