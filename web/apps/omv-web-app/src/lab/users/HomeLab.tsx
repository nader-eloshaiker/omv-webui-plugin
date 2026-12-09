// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Users > Settings as the page "Home folders" (docs/design/redesign-users.md 8; users 12),
// composed as a folder's page: the answer with the home folders picture beside it on its plate; off,
// "Where should home folders be kept?" as choice cards and Turn on with users 12.5's dialog; on, the
// Turn off row with users 12.6's dialog, the move line and the Windows and Mac line; the folder's drive
// not mounted, the critical answer and What to do now. Development only (UI-11): every button only
// changes this page's state, shows a note or opens its confirmation; nothing is read or written (UI-4).
import {
  Button,
  ChoiceCard,
  ChoiceCardGroup,
  ChoiceCards,
  ConfirmDialog,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  ExternalLink,
  HelpDisclosure,
  HomesPicture,
  Icon,
  Page,
  PageHeader,
  PageSection,
  panelClass,
  StatusIcon,
} from "@atrium-ui/react-ui-components";
import { CircleAlert } from "lucide-react";
import { useState } from "react";
import {
  NowNotice,
  NowStep,
  NowSteps,
} from "../../components/molecules/NowNotice.tsx";
import "../zfs/zfs-pages.css";
import { countPeople, DATA_DRIVE, type LabDrive, PEOPLE } from "./groupData.ts";
import { ActRow, type Note, PendingMark, ReadAt } from "./groupParts.tsx";
import { CANNOT_HOLD, driveOf, HOME_DRIVES, HOMES } from "./homeData.ts";

type Mode = "off" | "on" | "broken" | "none";

const PEOPLE_NAMES = PEOPLE.map((p) => p.name);
const MORE = `and ${String(PEOPLE_NAMES.length - 3)} more`;

export function HomeLab({ state, onNote }: { state: string; onNote: Note }) {
  const [mode, setMode] = useState<Mode>(
    state === "on" || state === "broken" || state === "none" ? state : "off",
  );
  const [chosen, setChosen] = useState<string | null>(
    state === "confirm-on" ? HOMES : null,
  );
  const [asked, setAsked] = useState(false);
  const [dialog, setDialog] = useState<"on" | "off" | null>(
    state === "confirm-on" ? "on" : null,
  );
  const [pending, setPending] = useState(false);
  // Home folders, when on, are kept in Homes on Data drive; broken is that drive not mounted.
  const holding = mode === "on" || mode === "broken" ? HOMES : chosen;
  const drive = holding ? driveOf(holding) : DATA_DRIVE;

  return (
    <Page className="max-w-5xl">
      <PageHeader
        title={
          <div className="lzp-title">
            <span className="lzp-plate" aria-hidden="true">
              <Icon name="home-folder" size={24} motion="none" />
            </span>
            <h1 className="text-title text-foreground">Home folders</h1>
          </div>
        }
        subtitle="User settings"
        aside={
          <div
            className={panelClass({ ground: "plate", className: "lzs-plate" })}
          >
            <HomesPicture
              state={
                mode === "on" ? "on" : mode === "broken" ? "broken" : "off"
              }
              folder={
                holding
                  ? { name: holding, drive: drive.name }
                  : { name: "", placeholder: "A shared folder" }
              }
              people={PEOPLE_NAMES}
              more={MORE}
              offWords="Home folders are off"
              breakWords={["Not", "mounted"]}
            />
          </div>
        }
      >
        <div role="status" className="lzp-answer-block">
          <p className="lzp-answer">
            {mode === "broken" ? (
              <>
                <span className="lzp-answer-word" data-status="critical">
                  <StatusIcon status="critical" className="size-5" />
                  Critical
                  <span className="sr-only">.</span>
                </span>{" "}
                People cannot reach their home folders: {HOMES}’s drive is not
                mounted.
              </>
            ) : mode === "on" ? (
              <>
                Each person has a private home folder in{" "}
                <strong>{HOMES}</strong>, on {drive.name}. Only they can open
                it.
              </>
            ) : (
              "Home folders are off. People have no private folder on the NAS."
            )}
          </p>
          {pending ? (
            <p className="lzs-pending">
              Saved. Windows and Mac computers see the change when you apply it.
            </p>
          ) : null}
        </div>
        <ReadAt what="the home folders setting" onNote={onNote} />
        <HelpDisclosure question="What is a home folder?">
          <p>
            A home folder is a private folder for one person, inside a shared
            folder that holds everyone’s. Only that person can open it.
          </p>
        </HelpDisclosure>
      </PageHeader>

      {mode === "broken" ? (
        <NowNotice tone="critical" heading="Its drive is not mounted">
          <p className="lzp-prose">
            {HOMES} is kept on {drive.name}, and {drive.name} is not mounted, so
            nobody can open their home folder. Their files are not lost.
          </p>
          <NowSteps>
            <NowStep number={1}>
              Check that the disk that holds {drive.name} is connected and
              turned on.
            </NowStep>
            <NowStep
              number={2}
              action={
                <Button
                  variant="primary"
                  onClick={() => {
                    onNote(`Opens ${drive.name}.`);
                  }}
                >
                  Open {drive.name}
                </Button>
              }
            >
              Mount it on its page. Home folders can be opened again as soon as
              it is.
            </NowStep>
          </NowSteps>
        </NowNotice>
      ) : null}

      {mode === "off" ? (
        <PageSection heading="Where should home folders be kept?">
          <div className="lzs-who">
            <p className="lzp-prose">
              Each person gets a folder named after them inside the shared
              folder you choose.
            </p>
            <ChoiceCards<string>
              aria-label="Shared folder for home folders"
              aria-describedby={asked && !chosen ? "lh-choose" : undefined}
              invalid={asked && !chosen}
              name="home-folder"
              value={chosen}
              onValueChange={(next) => {
                setChosen(next);
                setAsked(false);
              }}
            >
              {HOME_DRIVES.map(({ drive: d, folders }) => (
                <ChoiceCardGroup
                  key={d.name}
                  heading={<DriveHeading drive={d} />}
                >
                  {folders.map((f) => (
                    <ChoiceCard
                      key={f.name}
                      value={f.name}
                      title={f.name}
                      line={f.line || undefined}
                    />
                  ))}
                </ChoiceCardGroup>
              ))}
            </ChoiceCards>
            <Disclosure>
              <DisclosureTrigger>
                Cannot hold home folders ({CANNOT_HOLD.length})
              </DisclosureTrigger>
              <DisclosurePanel>
                <ul className="lg-cannot">
                  {CANNOT_HOLD.map((f) => (
                    <li key={f.name}>
                      <span className="lg-cannot-name" dir="auto">
                        {f.name}
                      </span>
                      <span className="lg-cannot-why">{f.why}</span>
                    </li>
                  ))}
                </ul>
              </DisclosurePanel>
            </Disclosure>
            {asked && !chosen ? (
              <p id="lh-choose" className="lzs-flag">
                <CircleAlert aria-hidden="true" className="size-4" />
                Choose the shared folder that will hold home folders.
              </p>
            ) : null}
            <div>
              <Button
                variant="primary"
                onClick={() => {
                  if (chosen) {
                    setDialog("on");
                  } else {
                    setAsked(true);
                  }
                }}
              >
                <Icon name="home-folder" size={16} motion="none" />
                {chosen
                  ? `Turn on home folders in ${chosen}…`
                  : "Turn on home folders…"}
              </Button>
            </div>
          </div>
        </PageSection>
      ) : null}

      {mode === "none" ? (
        <PageSection heading="Where should home folders be kept?">
          <div className="lzs-who">
            <p className="lzp-prose">
              No shared folder can hold home folders yet. They are kept inside a
              shared folder, so add one first.
            </p>
            <div>
              <Button
                variant="primary"
                onClick={() => {
                  onNote("Opens Add a shared folder.");
                }}
              >
                <Icon name="home-folder" size={16} motion="none" />
                Add a shared folder for home folders
              </Button>
            </div>
          </div>
        </PageSection>
      ) : null}

      {mode === "on" || mode === "broken" ? (
        <PageSection
          heading={<>Where they are kept{pending ? <PendingMark /> : null}</>}
        >
          <div className="lzs-who">
            <p className="lzp-prose">
              In {HOMES}, on {drive.name}: alex’s is {HOMES} › alex, and so on
              for each person.
            </p>
            <div className="lzs-gone-rows">
              <ActRow
                icon={<Icon name="home-folder" size={20} motion="none" />}
                title="Turn off home folders"
                line={`To stop using home folders, turn them off. Their folders and files stay in ${HOMES}.`}
                button="Turn off…"
                onPress={() => {
                  setDialog("off");
                }}
              />
            </div>
            <p className="lzp-small lzp-muted">
              To keep home folders in another shared folder, use the classic
              interface: the NAS then moves every home folder, with its files,
              which can take a long time.{" "}
              <ExternalLink
                href="/#/usermgmt/settings"
                newTabLabel="(opens in a new tab)"
              >
                User settings in the classic interface
              </ExternalLink>
            </p>
            <p className="lzp-small lzp-muted">
              Windows and Mac computers can open home folders: yes. That is set
              with the advanced SMB options in the classic interface.
            </p>
          </div>
        </PageSection>
      ) : null}

      <ConfirmDialog
        open={dialog === "on"}
        onOpenChange={(open) => {
          setDialog(open ? "on" : null);
        }}
        className="lzp-dialog"
        title={`Turn on home folders in ${chosen ?? HOMES}?`}
        description={`A private folder named after each person is made in ${chosen ?? HOMES} now, for the ${countPeople(PEOPLE.length)} on this NAS, and for everyone you add later. Only that person can open their folder.`}
        confirmLabel="Turn on"
        cancelLabel="Cancel"
        onConfirm={() => {
          setDialog(null);
          setMode("on");
          setPending(true);
          onNote(`Home folders are on, in ${chosen ?? HOMES}.`);
        }}
      >
        <div className="lzp-dialog-picture">
          <HomesPicture
            state="on"
            folder={{
              name: chosen ?? HOMES,
              drive: driveOf(chosen ?? HOMES).name,
            }}
            people={PEOPLE_NAMES}
            more={MORE}
          />
        </div>
        <p className="lzs-dialog-facts">
          If a person already has a home folder elsewhere, its files are moved
          into the new one.
        </p>
        <p className="lzs-dialog-facts">
          This can take a while with many people. Keep this page open.
        </p>
        <p className="lzs-dialog-facts">
          Windows and Mac computers can open their home folders after the
          changes are applied.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === "off"}
        onOpenChange={(open) => {
          setDialog(open ? "off" : null);
        }}
        className="lzp-dialog"
        title="Turn off home folders?"
        description={`People no longer have a home folder on the NAS. The folders and every file in them stay in ${HOMES}, where only each person’s own account could open their folder.`}
        confirmLabel="Turn off"
        cancelLabel="Cancel"
        onConfirm={() => {
          setDialog(null);
          setMode("off");
          setChosen(HOMES);
          setPending(true);
          onNote(`Home folders are off. Their files are still in ${HOMES}.`);
        }}
      >
        <p className="lzs-dialog-facts">
          Windows and Mac computers can no longer open home folders after the
          changes are applied.
        </p>
        <p className="lzs-dialog-facts">
          Programs that keep files in a person’s home folder, such as an add-on,
          stop finding them.
        </p>
      </ConfirmDialog>
    </Page>
  );
}

/** A drive's heading in the choice: its name, its free space and one bar, said once (8). */
function DriveHeading({ drive }: { drive: LabDrive }) {
  const used = Math.min(1, Math.max(0, drive.used ?? 0));
  return (
    <span className="lg-drive">
      <span className="lg-drive-name">{drive.name}</span>
      <span className="sr-only">, </span>
      <span className="lg-drive-free">
        {drive.free ?? ""} free of {drive.size}
      </span>
      <svg
        className="lg-drive-bar"
        viewBox="0 0 256 6"
        width={256}
        height={6}
        aria-hidden="true"
      >
        <rect className="lg-drive-bar-empty" width={256} height={6} rx={3} />
        <rect
          className="lg-drive-bar-used"
          width={used * 256}
          height={6}
          rx={3}
        />
      </svg>
    </span>
  );
}
