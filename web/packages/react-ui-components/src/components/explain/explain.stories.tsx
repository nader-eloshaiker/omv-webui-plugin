// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { CheckboxField } from "../checkbox-field/checkbox-field";
import { Field, FieldControl, FieldHint, FieldLabel } from "../field/field";
import { Explain } from "./explain";

const meta = {
  title: "Guidance/Explain",
  component: Explain,
  parameters: { layout: "padded" },
  args: {
    label: "More about Port",
    children: <p>SSH programs connect to this port. The usual port is 22.</p>,
  },
} satisfies Meta<typeof Explain>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The (i) on its own. Pointing at it or pressing it opens the sentence; nothing on the page moves. */
export const Alone: Story = {};

/** A field's hint is tucked behind its label's (i) by itself, and stays linked to the control. */
export const TuckedHint: Story = {
  render: () => (
    <div className="flex max-w-md flex-col gap-5">
      <Field>
        <FieldLabel>Port</FieldLabel>
        <FieldControl width="number" defaultValue="22" />
        <FieldHint>
          SSH programs connect to this port. The usual port is 22.
        </FieldHint>
      </Field>
      <CheckboxField
        label="Allow key sign-in"
        hint="A key file on your computer proves who you are."
        defaultChecked
      />
      <Field>
        <FieldLabel>Name</FieldLabel>
        <FieldControl width="name" defaultValue="media" />
        <FieldHint visible>3 of 20 characters.</FieldHint>
      </Field>
    </div>
  ),
};
