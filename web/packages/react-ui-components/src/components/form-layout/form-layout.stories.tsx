// SPDX-License-Identifier: GPL-3.0-or-later
// The form pattern composed (rethink 3; redesign-add-storage 1): Add storage with one disk, its
// questions, the rail with the summary and the action bar, the narrow bar with Review, and the run.
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Gauge, Info } from "lucide-react";
import * as React from "react";
import { ActionBar } from "../action-bar/action-bar";
import { BreadcrumbItem, Breadcrumbs } from "../breadcrumbs/breadcrumbs";
import { Button } from "../button/button";
import {
  ChoiceCard,
  ChoiceCardGroup,
  ChoiceCards,
} from "../choice-cards/choice-cards";
import {
  ConsequenceList,
  type Consequence,
} from "../consequence-list/consequence-list";
import { DrivePicture } from "../drive-picture/drive-picture";
import { ErrorSummary } from "../error-summary/error-summary";
import { Field, FieldControl, FieldHint, FieldLabel } from "../field/field";
import { FormHeader } from "../form-header/form-header";
import { FormSection } from "../form-section/form-section";
import { Icon } from "../icon/icon";
import { MoreOptions } from "../more-options/more-options";
import { RunSteps, type RunStep } from "../run-steps/run-steps";
import { StatementRow } from "../statement-row/statement-row";
import { FormLayout, FormReviewSheet } from "./form-layout";
import { useFormLayoutWide } from "./use-form-layout-wide";

const meta = {
  title: "Components/Form/Form layout",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const DISKS = [
  { id: "sdb", kind: "hdd", term: "hard disk", serial: "EXAMPLE-SERIAL-0002" },
  { id: "sdc", kind: "ssd", term: "SSD", serial: "EXAMPLE-SERIAL-0003" },
] as const;

const STEP_WORDS = {
  waiting: "Waiting",
  running: "Running",
  done: "Done",
  failed: "Failed",
} as const;

function sentences(disk: string | null, tags: string): Consequence[] {
  const all: (Consequence | null)[] = [
    disk
      ? {
          id: "loss",
          tone: "warning" as const,
          words: `Erases ${disk}, an empty 8.0 GiB disk. Anything left on it is overwritten.`,
          content: (
            <>
              <strong>Erases {disk}</strong>, an empty 8.0 GiB disk. Anything
              left on it is overwritten.
            </>
          ),
        }
      : null,
    {
      id: "made",
      icon: <Icon name="file-system" mark="create" size={16} motion="none" />,
      words: disk
        ? "Makes new storage with about 7.8 GiB for shared folders."
        : "Makes new storage on the disk you choose.",
    },
    tags
      ? {
          id: "tags",
          icon: <Info />,
          words: `Tags it ${tags}.`,
        }
      : null,
    {
      id: "level",
      icon: <Gauge />,
      words: "Warns you when it is 85% full.",
    },
    {
      id: "effect",
      icon: <Info />,
      words: "Takes effect when you press Erase and add.",
    },
  ];
  return all.filter((s): s is Consequence => s !== null);
}

function AddStorage({
  initialDisk = null,
  initialAttempt = 0,
  running = false,
  reviewOpen = false,
}: {
  initialDisk?: string | null;
  initialAttempt?: number;
  running?: boolean;
  reviewOpen?: boolean;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(ref);
  const id = React.useId();
  const [disk, setDisk] = React.useState<string | null>(initialDisk);
  const [tags, setTags] = React.useState("");
  const [attempt, setAttempt] = React.useState(initialAttempt);
  const [review, setReview] = React.useState(reviewOpen);
  const items = sentences(disk, tags);
  const primary = disk ? `Erase ${disk} and add storage` : "Add storage";
  const press = () => {
    if (!disk) {
      setAttempt(attempt + 1);
    }
  };
  const problems =
    attempt > 0 && !disk ? [{ id: "disk", message: "Choose a disk." }] : [];
  const summary = (
    <ErrorSummary
      title="There is 1 thing to fix."
      problems={problems}
      attempt={problems.length > 0 ? attempt : 0}
      onGo={() => {
        document
          .getElementById(`${id}-disks`)
          ?.querySelector<HTMLElement>("[data-slot=choice-card-control]")
          ?.focus();
      }}
    />
  );
  const actions = (placement: "rail" | "bar") => (
    <ActionBar
      placement={placement}
      primaryLabel={primary}
      onPrimary={press}
      cancelLabel="Cancel"
      onCancel={() => undefined}
      shortcut={{ apple: "⌘ Enter", other: "Ctrl Enter" }}
      summary={items[0]?.words}
      reviewLabel="Review"
      onReview={() => {
        setReview(true);
      }}
      {...(placement === "bar"
        ? { role: "region", "aria-label": "Add storage" }
        : {})}
    />
  );
  const steps: RunStep[] = [
    { id: "erase", label: `Erasing ${disk ?? "sdb"}`, state: "done" },
    { id: "format", label: "Making the file system", state: "running" },
    { id: "mount", label: "Mounting it", state: "waiting" },
  ];
  return (
    <div className="flex flex-col gap-8">
      <FormHeader
        parent={
          <Breadcrumbs aria-label="Breadcrumb">
            <BreadcrumbItem href="#">File systems</BreadcrumbItem>
          </Breadcrumbs>
        }
        title="Add storage"
        line="Turn a disk into space for shared folders."
        icon={<Icon name="file-system" mark="create" size={24} motion="none" />}
      />
      <FormLayout
        ref={ref}
        wide={wide}
        busy={running}
        railLabel="What this does"
        questions={
          <div>
            {wide ? null : summary}
            <FormSection question="Which disk?">
              <div id={`${id}-disks`}>
                <ChoiceCards
                  aria-label="Disk"
                  value={disk}
                  onValueChange={setDisk}
                  invalid={problems.length > 0}
                >
                  <ChoiceCardGroup heading="Empty">
                    {DISKS.map((d) => (
                      <ChoiceCard
                        key={d.id}
                        value={d.id}
                        title="8.0 GiB"
                        term={d.term}
                        titleSize="large"
                        picture={<DrivePicture kind={d.kind} size="tile" />}
                      >
                        <span>VMware Virtual SATA Hard Drive</span>
                        <span className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
                          <code className="font-mono font-semibold text-foreground">
                            /dev/{d.id}
                          </code>
                          <span>
                            Serial number{" "}
                            <span className="font-mono text-xs">
                              {d.serial}
                            </span>
                          </span>
                        </span>
                      </ChoiceCard>
                    ))}
                  </ChoiceCardGroup>
                </ChoiceCards>
              </div>
            </FormSection>
            <FormSection question="How should it keep files?">
              <StatementRow
                icon={<Icon name="file-system" size={20} motion="none" />}
                action={
                  <Button variant="plain" size="sm">
                    Change
                  </Button>
                }
              >
                <strong className="font-semibold">Standard</strong>{" "}
                <span className="text-xs font-medium text-tertiary-foreground">
                  EXT4
                </span>
                . Works well for almost everything.
              </StatementRow>
              <MoreOptions
                label="More options: tags, warning level"
                changed={tags ? 1 : 0}
                changedLabel=", 1 changed"
              >
                <Field>
                  <FieldLabel>Tags</FieldLabel>
                  <FieldControl
                    width="name"
                    value={tags}
                    placeholder="For example: Media"
                    onChange={(event) => {
                      setTags(event.target.value);
                    }}
                  />
                  <FieldHint>
                    Words that help you recognise it, such as Media or Backups.
                  </FieldHint>
                </Field>
              </MoreOptions>
            </FormSection>
          </div>
        }
        rail={
          running ? (
            <>
              <h2 className="text-section text-foreground">
                Adding storage on {disk ?? "sdb"}
              </h2>
              <RunSteps
                aria-label="Steps"
                stateWords={STEP_WORDS}
                steps={steps}
              />
            </>
          ) : (
            <>
              {wide ? summary : null}
              <h2 className="text-section text-foreground">What this does</h2>
              <ConsequenceList
                aria-label="What pressing the button does"
                items={items}
              />
              {wide ? actions("rail") : null}
            </>
          )
        }
        bar={running ? undefined : actions("bar")}
      />
      <FormReviewSheet
        open={review}
        onOpenChange={setReview}
        title="What this does"
      >
        <ConsequenceList
          aria-label="What pressing the button does"
          items={items}
        />
        <ActionBar
          primaryLabel={primary}
          onPrimary={() => {
            setReview(false);
            press();
          }}
          cancelLabel="Cancel"
          onCancel={() => {
            setReview(false);
          }}
        />
      </FormReviewSheet>
    </div>
  );
}

/** Wide: the questions at 640px, the rail beside them, sticky. Ctrl Enter presses the primary. */
export const Wide: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <div className="bg-page p-6">
      <AddStorage />
    </div>
  ),
};

/** A disk chosen: the loss comes first, in the warning shape; the act names it. */
export const DiskChosen: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <div className="bg-page p-6">
      <AddStorage initialDisk="sdb" />
    </div>
  ),
};

/** Pressed with nothing chosen: the error summary at the top of the rail, the list's edges critical. */
export const Refused: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <div className="bg-page p-6">
      <AddStorage initialAttempt={1} />
    </div>
  ),
};

/** Narrow: the rail follows the questions; the bar holds the first sentence, Review and the act. */
export const Narrow: Story = {
  render: () => (
    <div className="w-[390px] max-w-full px-4">
      <AddStorage initialDisk="sdb" />
    </div>
  ),
};

/** Running: the questions read-only and dimmed, the rail shows the steps. */
export const Running: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <div className="bg-page p-6">
      <AddStorage initialDisk="sdb" running />
    </div>
  ),
};

/** Review on a narrow page: the full summary as a sheet. */
export const ReviewSheet: Story = {
  parameters: { matrix: false },
  render: () => (
    <div className="w-[390px] max-w-full px-4">
      <AddStorage initialDisk="sdb" reviewOpen />
    </div>
  ),
};
