// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { Field, FieldControl, FieldHint, FieldLabel } from "../field/field";
import { MoreOptions } from "./more-options";

const meta = {
  title: "Components/Form/More options",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function TagsAndLevel({
  initialTags = "",
  initialLevel = "85",
  defaultOpen = false,
}: {
  initialTags?: string;
  initialLevel?: string;
  defaultOpen?: boolean;
}) {
  const [tags, setTags] = React.useState(initialTags);
  const [level, setLevel] = React.useState(initialLevel);
  const changed = (tags ? 1 : 0) + (level === "85" ? 0 : 1);
  return (
    <MoreOptions
      label="More options: tags, warning level"
      changed={changed}
      changedLabel={`, ${String(changed)} changed`}
      defaultOpen={defaultOpen}
    >
      <Field>
        <FieldLabel>Tags</FieldLabel>
        <FieldControl
          width="name"
          placeholder="For example: Media"
          value={tags}
          onChange={(event) => {
            setTags(event.target.value);
          }}
        />
        <FieldHint>
          Words that help you recognise it, such as Media or Backups.
        </FieldHint>
      </Field>
      <Field>
        <FieldLabel>Warn when it is this full (%)</FieldLabel>
        <FieldControl
          width="number"
          inputMode="numeric"
          value={level}
          onChange={(event) => {
            setLevel(event.target.value);
          }}
        />
        <FieldHint>
          Past it, the NAS emails you and the dashboard marks it Warning.
        </FieldHint>
      </Field>
    </MoreOptions>
  );
}

/** Closed, nothing changed: named for what is inside. */
export const Closed: Story = {
  render: () => <TagsAndLevel />,
};

/** Closed, hiding a change: it says so. Type in the open one to see the count arrive. */
export const OneChanged: Story = {
  render: () => <TagsAndLevel initialLevel="90" />,
};

/** Open: the fields indented under the trigger, no edge drawn round them. */
export const Open: Story = {
  render: () => <TagsAndLevel initialTags="Media" defaultOpen />,
};
