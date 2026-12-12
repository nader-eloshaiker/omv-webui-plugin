// SPDX-License-Identifier: GPL-3.0-or-later
// Services > SSH (docs/design/redesign-services.md 2 and 6, names per style guide 11.0), for
// administrators: who can sign in to the NAS itself, and how. The header says the state once (its
// status, how many users can sign in and the port, a warning line when nobody can) with the cable
// picture beside it, which stands still and says Blocked behind the firewall or No way in with both
// ways of signing in off; it holds the switch. Warning cards follow for root signing in with a
// password ("Turn off root sign-in" puts the change in the bar) and for a firewall that blocks SSH for
// every computer (phase 5 network design 13.4). Then who can sign in, the two ways of signing in as
// cards, and the settings as rows with Advanced's extra lines. A normal user who types the address gets
// the "only administrators" page, and nothing is called first (UI-4).
//
// One save bar replaces the form's Save and Discard: every field changed counts, turning SSH off or
// leaving no way in says what it cuts there. Saving is one write, read-change-write (services 0.11):
// SSH.get just before, then SSH.set with that whole reply and only the changed fields replaced. The
// port is the one check that stops it (phase 3 design 3.3). While the page holds changes nothing reads
// again on focus, and leaving asks first.
import {
  getSshGetQueryKey,
  getSshGetQueryOptions,
  useSshGet,
  useSshSet,
  type ServiceStatus,
  type SshSettings,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  Page,
  PageSection,
  Skeleton,
  Switch,
  TextareaField,
  useToast,
} from "@atrium-ui/react-ui-components";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { KeyRound, RectangleEllipsis } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useServiceSaveFlow } from "../../hooks/useServiceSaveFlow.ts";
import { useServiceWords } from "../../hooks/useServiceWords.ts";
import {
  useShareServices,
  useSharesSystem,
  useUserAccounts,
} from "../../hooks/useSharesReads.ts";
import { useSshFirewallBlocks } from "../../hooks/useSshFirewall.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import {
  linesSet,
  pagePort,
  portProblem,
  sshWarnings,
  toDraft,
  type PortProblem,
  type SshDraft,
} from "../../ssh/sshForm.ts";
import {
  noWayIn,
  rootWithPassword,
  SSH_MODULE,
  sshChanged,
  sshSaveRequest,
  sshState,
  type Read,
  type SshField,
  type SshState,
} from "../../ssh/sshPage.ts";
import { sshPeople } from "../../ssh/sshPeople.ts";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { NowNotice } from "../molecules/NowNotice.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import type { PictureState } from "../molecules/ServicePicture.tsx";
import { ServiceSettingRow } from "../molecules/ServiceSettingRow.tsx";
import { ServiceSwitch } from "../molecules/ServiceSwitch.tsx";
import { ServiceWarnLine } from "../molecules/ServiceWarnLine.tsx";
import { SshWayCard } from "../molecules/SshWayCard.tsx";
import { ServiceHeader } from "../organisms/ServiceHeader.tsx";
import { ServiceLoadingPage } from "../organisms/ServiceLoadingPage.tsx";
import { ServiceSaveBar } from "../organisms/ServiceSaveBar.tsx";
import { ServiceUnreadPage } from "../organisms/ServiceUnreadPage.tsx";
import { SshPeopleList } from "../organisms/SshPeopleList.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function SshPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("ssh.title")} />;
  }
  return <Ssh />;
}

const usersLink = <Link to="/usermgmt/users" className={routerLinkClass} />;

function Ssh() {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<SshDraft | null>(null);
  // While the page holds changes, nothing reads again on focus: the reader's work stays.
  const focus = draft === null;
  const ssh = useSshGet({ query: { refetchOnWindowFocus: focus } });

  if (ssh.data === undefined) {
    if (ssh.isError) {
      return (
        <ServiceUnreadPage
          title={t("ssh.title")}
          about={t("ssh.about")}
          service="ssh"
          error={ssh.error}
          onRetry={() => void ssh.refetch()}
          retrying={ssh.isFetching}
        >
          {t("ssh.unread")}
        </ServiceUnreadPage>
      );
    }
    return (
      <ServiceLoadingPage
        title={t("ssh.title")}
        service="ssh"
        loading={t("ssh.loading")}
        table={t("ssh.who.title")}
        columns={2}
      />
    );
  }
  return (
    <SshView saved={ssh.data} draft={draft} setDraft={setDraft} focus={focus} />
  );
}

/** The bar's words for a changed field: "SSH turned off", "the port changed". */
const SAVE_WORD = {
  enable: { on: "ssh.save.enableOn", off: "ssh.save.enableOff" },
  pubkeyauthentication: { on: "ssh.save.keyOn", off: "ssh.save.keyOff" },
  passwordauthentication: {
    on: "ssh.save.passwordOn",
    off: "ssh.save.passwordOff",
  },
  permitrootlogin: { on: "ssh.save.rootOn", off: "ssh.save.rootOff" },
  port: { on: "ssh.save.port", off: "ssh.save.port" },
  tcpforwarding: {
    on: "ssh.save.forwardingOn",
    off: "ssh.save.forwardingOff",
  },
  compression: {
    on: "ssh.save.compressionOn",
    off: "ssh.save.compressionOff",
  },
  extraoptions: { on: "ssh.save.extra", off: "ssh.save.extra" },
} as const satisfies Record<SshField, { on: string; off: string }>;

function SshView({
  saved,
  draft,
  setDraft,
  focus,
}: {
  saved: SshSettings;
  draft: SshDraft | null;
  setDraft: (draft: SshDraft | null) => void;
  focus: boolean;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const sshSet = useSshSet();
  const toast = useToast();
  const words = useServiceWords();
  const save = useServiceSaveFlow();
  const services = useShareServices({ focus });
  const users = useUserAccounts({ focus });
  const system = useSharesSystem();
  const blocks = useSshFirewallBlocks();
  const portId = useId();
  const rootId = useId();
  const forwardingId = useId();
  const compressionId = useId();
  const [checked, setChecked] = useState(false);
  const pending = system.pending ?? [];
  const sshPending = pending.includes(SSH_MODULE);
  // Pending when the page opened: what it shows is saved but not in effect yet.
  const [pendingOnArrival] = useState(sshPending);
  const webPort = pagePort(window.location);

  const values = draft ?? toDraft(saved);
  const changed = sshChanged(saved, values);
  const warnings = sshWarnings(saved, values);
  const servicesRead: Read<ServiceStatus[]> = {
    data: services.data?.data,
    failed: services.isError && services.data === undefined,
    error: services.error,
  };
  const state = sshState(saved, servicesRead, pending);
  const userRows = users.data?.data;
  const people = userRows === undefined ? undefined : sshPeople(userRows);
  const firewallBlocks = saved.enable && blocks;
  const nobodyIn = noWayIn(saved);

  const edit = (patch: Partial<SshDraft>) => {
    save.reset();
    const next = { ...values, ...patch };
    setDraft(sshChanged(saved, next).length === 0 ? null : next);
  };

  // ---- The picture (1.1): the stored state, still with its word when nothing gets through ----
  const picture: PictureState | undefined =
    state.kind === "off"
      ? "off"
      : state.kind === "down"
        ? "notRunning"
        : state.kind === "pendingOn"
          ? "pending"
          : state.kind === "on"
            ? nobodyIn
              ? "noWay"
              : firewallBlocks
                ? "blocked"
                : "running"
            : undefined;

  // ---- The answer (2.1, 6) ----
  const after: ReactNode[] = [];
  if (saved.enable && nobodyIn) {
    after.push(
      <ServiceWarnLine key="noWay">{t("ssh.state.noWay")}</ServiceWarnLine>,
    );
  } else if (saved.enable && people?.count === 0) {
    after.push(
      <ServiceWarnLine key="nobody">{t("ssh.state.nobody")}</ServiceWarnLine>,
    );
  }
  if (pendingOnArrival && sshPending) {
    after.push(
      <p key="waiting" className="text-sm text-muted-foreground">
        {t("ssh.state.waiting")}
      </p>,
    );
  }
  const answer = (
    <Answer
      state={state}
      blocked={firewallBlocks}
      port={saved.port}
      count={people?.count}
      pending={sshPending}
      after={after}
    />
  );

  // ---- The save (2.4) ----
  const portMessage = (problem: PortProblem) =>
    problem === "required"
      ? t("ssh.settings.portRequired")
      : problem === "range"
        ? t("ssh.settings.portRange")
        : t("ssh.settings.portInUse", { port: values.port.trim() });
  const problem = changed.includes("port")
    ? portProblem(values.port, webPort)
    : null;

  const onSave = () => {
    setChecked(true);
    void save.save({
      problems:
        problem === null
          ? []
          : [{ id: "port", message: portMessage(problem), fieldId: portId }],
      steps: [{ id: "settings", label: t("ssh.save.step") }],
      write: async () => {
        // Read just before the write (0.11): only the fields changed here are replaced.
        const now = await queryClient.fetchQuery({
          ...getSshGetQueryOptions(),
          staleTime: 0,
          retry: false,
        });
        const stored = await sshSet.mutateAsync({
          data: sshSaveRequest(now, values, changed),
        });
        queryClient.setQueryData(getSshGetQueryKey(), stored);
        // Read again after the save, so the page says what is stored now.
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: getSshGetQueryKey() }),
          services.refetch(),
        ]).catch(() => undefined);
      },
      onSaved: () => {
        setDraft(null);
        setChecked(false);
        toast.show({ title: t("services.save.saved") });
      },
    });
  };

  const sentence = words.list(
    changed.map((field) => {
      const word = SAVE_WORD[field];
      const on =
        field === "port" || field === "extraoptions" ? true : values[field];
      return t(on ? word.on : word.off);
    }),
    { isolate: false },
  );
  const cuts: { id: string; text: string }[] = [];
  if (warnings.turningOff) {
    cuts.push({ id: "off", text: t("ssh.save.offCut") });
  }
  if (
    warnings.noMethod &&
    (changed.includes("passwordauthentication") ||
      changed.includes("pubkeyauthentication"))
  ) {
    cuts.push({ id: "noWay", text: t("ssh.save.noWay") });
  }

  const extraLines = linesSet(values.extraoptions);
  const portBad = checked && problem !== null;

  return (
    <Page className="pb-section">
      <ServiceHeader
        title={t("ssh.title")}
        about={t("ssh.about")}
        service="ssh"
        picture={picture}
      >
        {answer}
        <ServiceSwitch
          label={t("ssh.switch")}
          checked={values.enable}
          changed={changed.includes("enable")}
          onCheckedChange={(enable) => edit({ enable })}
        />
      </ServiceHeader>

      {state.kind === "down" ? (
        <NowNotice tone="critical" heading={t("ssh.down.title")}>
          <p>
            <Link to="/diagnostics/services/ssh" className={routerLinkClass}>
              {t("ssh.down.open")}
            </Link>
          </p>
        </NowNotice>
      ) : null}

      {rootWithPassword(saved) ? (
        <NowNotice tone="warning" heading={t("ssh.root.title")}>
          <p className="max-w-prose">{t("ssh.root.body")}</p>
          {values.permitrootlogin ? (
            <div>
              <Button
                variant="primary"
                onClick={() => edit({ permitrootlogin: false })}
              >
                {t("ssh.root.turnOff")}
              </Button>
            </div>
          ) : null}
        </NowNotice>
      ) : null}

      {firewallBlocks ? (
        <NowNotice tone="warning" heading={t("ssh.firewall.title")}>
          <p>
            <Link to="/network/firewall" className={routerLinkClass}>
              {t("ssh.firewall.open")}
            </Link>
          </p>
        </NowNotice>
      ) : null}

      <PageSection heading={t("ssh.who.title")} lead={t("ssh.who.about")}>
        <SshPeopleList
          users={userRows}
          failed={
            users.isError && userRows === undefined
              ? {
                  error: users.error,
                  onRetry: () => void users.refetch(),
                  retrying: users.isFetching,
                }
              : null
          }
        />
      </PageSection>

      <PageSection heading={t("ssh.how.title")}>
        <div className="grid max-w-3xl gap-group sm:grid-cols-2">
          <SshWayCard
            glyph={<KeyRound className="size-5" />}
            title={t("ssh.how.key")}
            about={t("ssh.how.keyAbout")}
            checked={values.pubkeyauthentication}
            onCheckedChange={(pubkeyauthentication) =>
              edit({ pubkeyauthentication })
            }
          >
            <p className="text-sm text-muted-foreground">
              <Trans
                i18nKey="ssh.how.keyHint"
                components={{ users: usersLink }}
              />
            </p>
          </SshWayCard>
          <SshWayCard
            glyph={<RectangleEllipsis className="size-5" />}
            title={t("ssh.how.password")}
            about={t("ssh.how.passwordAbout")}
            checked={values.passwordauthentication}
            onCheckedChange={(passwordauthentication) =>
              edit({ passwordauthentication })
            }
          >
            {warnings.keysOnly ? (
              <ServiceWarnLine>{t("ssh.how.keysOnly")}</ServiceWarnLine>
            ) : null}
          </SshWayCard>
        </div>
      </PageSection>

      <PageSection heading={t("ssh.settings.title")}>
        <div className="flex max-w-3xl flex-col">
          <ServiceSettingRow
            label={t("ssh.settings.root")}
            about={t("ssh.settings.rootAbout")}
            labelFor={rootId}
            warning={
              warnings.rootPassword && !rootWithPassword(saved)
                ? t("ssh.settings.rootWarn")
                : undefined
            }
          >
            <Switch
              id={rootId}
              checked={values.permitrootlogin}
              onCheckedChange={(permitrootlogin) => edit({ permitrootlogin })}
            />
          </ServiceSettingRow>
          <ServiceSettingRow
            label={t("ssh.settings.port")}
            about={t("ssh.settings.portAbout")}
          >
            <Field invalid={portBad ? true : undefined}>
              <FieldLabel className="sr-only">
                {t("ssh.settings.port")}
              </FieldLabel>
              <FieldControl
                id={portId}
                width="number"
                name="port"
                inputMode="numeric"
                autoComplete="off"
                readOnly={save.running}
                value={values.port}
                className="tabular-nums"
                onChange={(event) => edit({ port: event.target.value })}
                onBlur={() => setChecked(true)}
              />
              {portBad ? <FieldError>{portMessage(problem)}</FieldError> : null}
            </Field>
          </ServiceSettingRow>
          <ServiceSettingRow
            label={t("ssh.settings.forwarding")}
            about={t("ssh.settings.forwardingAbout")}
            labelFor={forwardingId}
          >
            <Switch
              id={forwardingId}
              checked={values.tcpforwarding}
              onCheckedChange={(tcpforwarding) => edit({ tcpforwarding })}
            />
          </ServiceSettingRow>
          <ServiceSettingRow
            label={t("ssh.settings.compression")}
            about={t("ssh.settings.compressionAbout")}
            labelFor={compressionId}
          >
            <Switch
              id={compressionId}
              checked={values.compression}
              onCheckedChange={(compression) => edit({ compression })}
            />
          </ServiceSettingRow>
        </div>
        <Disclosure
          defaultOpen={saved.extraoptions.trim() !== ""}
          className="max-w-3xl"
        >
          <DisclosureTrigger>
            {extraLines > 0
              ? t("ssh.settings.advancedSet", { count: extraLines })
              : t("ssh.settings.advanced")}
          </DisclosureTrigger>
          <DisclosurePanel>
            <TextareaField
              label={t("ssh.settings.extra")}
              hint={t("ssh.settings.extraHint")}
              mono
              rows={4}
              maxRows={12}
              readOnly={save.running}
              value={values.extraoptions}
              onChange={(event) => edit({ extraoptions: event.target.value })}
            />
          </DisclosurePanel>
        </Disclosure>
      </PageSection>

      <ServiceSaveBar
        count={changed.length}
        words={
          sentence === ""
            ? null
            : `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`
        }
        cuts={cuts}
        flow={save.flow}
        onSave={onSave}
        onDiscard={() => {
          save.reset();
          setChecked(false);
          setDraft(null);
        }}
      />

      <LeaveGuard
        when={changed.length > 0}
        words={{
          title: t("services.unsaved.title"),
          body: t("services.unsaved.leaveBody"),
          confirm: t("services.unsaved.leave"),
          cancel: t("services.unsaved.keep"),
        }}
      />
    </Page>
  );
}

/** The status once (2.1): its word, how many users can sign in on which port, and the lines under it. */
function Answer({
  state,
  blocked,
  port,
  count,
  pending,
  after,
}: {
  state: SshState;
  blocked: boolean;
  port: number;
  /** How many users can sign in; undefined while the users are read. */
  count: number | undefined;
  pending: boolean;
  after: ReactNode[];
}) {
  const { t } = useTranslation();
  const lines = after.length === 0 ? undefined : after;
  switch (state.kind) {
    case "off":
      return (
        <ServiceAnswer
          status="disabled"
          word={t("ssh.state.off")}
          pending={pending}
          after={lines}
        />
      );
    case "pendingOn":
      return (
        <ServiceAnswer
          status="pending"
          word={t("ssh.state.pendingOn")}
          after={lines}
        />
      );
    case "down":
      return (
        <ServiceAnswer
          status="critical"
          word={t("ssh.state.down")}
          after={lines}
        />
      );
    case "unread":
      return (
        <ServiceAnswer status="unknown" word={t("ssh.state.unknown")}>
          {t("ssh.state.unknownWords")}
        </ServiceAnswer>
      );
    case "loading":
      return (
        <p role="status" className="flex items-center gap-3">
          <span className="sr-only">{t("ssh.loading")}</span>
          <Skeleton aria-hidden="true" className="h-6 w-56" />
        </p>
      );
    case "on":
      return (
        <ServiceAnswer
          status={blocked ? "warning" : "ok"}
          word={blocked ? t("ssh.state.blocked") : t("ssh.state.on")}
          pending={pending}
          after={lines}
        >
          {count === undefined || count === 0
            ? t("ssh.state.port", { port })
            : t("ssh.state.users", { count, port })}
        </ServiceAnswer>
      );
  }
}
