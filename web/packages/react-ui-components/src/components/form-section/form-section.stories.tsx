// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
} from "../disclosure/disclosure";
import { Field, FieldControl, FieldHint, FieldLabel } from "../field/field";
import { FormSection } from "./form-section";

const meta = {
  title: "Components/Form/Form section",
  component: FormSection,
} satisfies Meta<typeof FormSection>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Questions in the person's order, apart by space and a hairline; no numbers (style guide 10). */
export const Questions: Story = {
  args: { question: "What is it called?" },
  render: () => (
    <div className="max-w-160">
      <FormSection question="What is it called?">
        <Field>
          <FieldLabel>Name</FieldLabel>
          <FieldControl width="name" defaultValue="Photos" />
          <FieldHint>Computers show this name when they open it.</FieldHint>
        </Field>
      </FormSection>
      <FormSection
        question="Who can open it?"
        help={
          <Disclosure>
            <DisclosureTrigger variant="inline">
              Which should I choose?
            </DisclosureTrigger>
            <DisclosurePanel>
              <p className="text-sm text-muted-foreground">
                Everyone here suits a household of up to ten people. Choose the
                people for anything private.
              </p>
            </DisclosurePanel>
          </Disclosure>
        }
      >
        <p className="text-muted-foreground">
          Everyone here can read and change files.
        </p>
      </FormSection>
    </div>
  ),
};

/** A question inside another one takes the third level. */
export const SubQuestion: Story = {
  args: {
    question: "How should it keep files?",
    headingLevel: 3,
    children: (
      <p className="text-muted-foreground">
        Standard (EXT4). Works well for almost everything.
      </p>
    ),
  },
};
