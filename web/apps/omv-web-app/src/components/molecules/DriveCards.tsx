// SPDX-License-Identifier: GPL-3.0-or-later
// The devices to choose from (docs/design/redesign-add-storage.md 1.3), as the library's choice
// cards in their groups ("Empty", "RAID arrays", "Holds something: erased if you choose it"): radio
// cards for one disk, checkbox cards for several. Each card draws the disk as its kind, sets its size
// large, and names it by model, device (in code type) and serial number, as the confirmation does.
// Every value is given as text or as a node holding text (UI-2).
import {
  ChoiceCard,
  ChoiceCardGroup,
  ChoiceCards,
  Identifier,
} from "@omv-webui/react-ui-components";
import type { ReactNode } from "react";

export interface DriveOption {
  /** The choice's key. */
  value: string;
  /** The disk drawn as its kind, or the array's icon. Decorative: `kind` says it in words. */
  picture: ReactNode;
  /** "8.0 GiB": how people tell their disks apart first. */
  size: string;
  /** "hard disk", "SSD", "RAID array". */
  kind: string;
  /** "/dev/sdb": in code type on the card, and the end of the control's name. */
  device: string;
  /** The disk's model, or what an array is made of. */
  line?: ReactNode;
  /** "Serial number EXAMPLE-SERIAL-0003". */
  serial?: ReactNode;
  /** What is on it now, or what to know about an array, each a line in the body colour. */
  notes?: readonly { id: string; text: ReactNode }[];
}

export interface DriveGroup {
  id: string;
  heading: string;
  options: readonly DriveOption[];
}

function Cards({ groups }: { groups: readonly DriveGroup[] }) {
  return groups.map((group) => (
    <ChoiceCardGroup key={group.id} heading={group.heading}>
      {group.options.map((option) => (
        <ChoiceCard
          key={option.value}
          value={option.value}
          title={option.size}
          titleSize="large"
          // The device ends the control's name, so two disks of one size are told apart by ear.
          term={
            <>
              {option.kind}
              <span className="sr-only">, {option.device}</span>
            </>
          }
          picture={option.picture}
          line={option.line}
        >
          <span className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-sm text-muted-foreground">
            <Identifier className="font-semibold text-foreground">
              {option.device}
            </Identifier>
            {option.serial ? (
              <span className="[overflow-wrap:anywhere]">{option.serial}</span>
            ) : null}
          </span>
          {option.notes?.map((note) => (
            <span
              key={note.id}
              className="mt-1 block max-w-[52ch] text-sm text-foreground"
              dir="auto"
            >
              {note.text}
            </span>
          ))}
        </ChoiceCard>
      ))}
    </ChoiceCardGroup>
  ));
}

export function DriveCards({
  label,
  multiple,
  groups,
  value,
  onChange,
  invalid,
  errorId,
}: {
  /** Names the choice: "Disk", "Disks to combine". */
  label: string;
  multiple: boolean;
  groups: readonly DriveGroup[];
  value: readonly string[];
  onChange: (value: string[]) => void;
  /** A press of the primary refused the choice. */
  invalid?: boolean;
  /** The error under the cards, so the choice is described by it. */
  errorId?: string;
}) {
  return multiple ? (
    <ChoiceCards
      type="checkbox"
      aria-label={label}
      aria-describedby={errorId}
      invalid={invalid}
      value={value}
      onValueChange={onChange}
    >
      <Cards groups={groups} />
    </ChoiceCards>
  ) : (
    <ChoiceCards
      aria-label={label}
      aria-describedby={errorId}
      invalid={invalid}
      value={value[0] ?? null}
      onValueChange={(next) => {
        onChange([next]);
      }}
    >
      <Cards groups={groups} />
    </ChoiceCards>
  );
}
