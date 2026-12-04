// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { Button } from "../button/button";
import { Field, FieldControl, FieldError, FieldLabel } from "../field/field";
import { ErrorSummary } from "./error-summary";

const meta = {
  title: "Components/Form/Error summary",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function Form({ problems }: { problems: 1 | 2 }) {
  const id = React.useId();
  const [attempt, setAttempt] = React.useState(1);
  const list = [
    { id: "name", message: "Give it a name.", fieldId: `${id}-name` },
    ...(problems === 2
      ? [
          {
            id: "path",
            message: "Choose a folder on the drive that is not in use.",
            fieldId: `${id}-path`,
          },
        ]
      : []),
  ];
  return (
    <div className="flex max-w-100 flex-col gap-4">
      <ErrorSummary
        title={
          list.length === 1
            ? "There is 1 thing to fix."
            : `There are ${String(list.length)} things to fix.`
        }
        problems={list}
        attempt={attempt}
      />
      <Field invalid>
        <FieldLabel>Name</FieldLabel>
        <FieldControl id={`${id}-name`} width="name" />
        <FieldError>Give it a name.</FieldError>
      </Field>
      {problems === 2 ? (
        <Field invalid>
          <FieldLabel>Folder on the drive</FieldLabel>
          <FieldControl id={`${id}-path`} width="name" defaultValue="media/" />
          <FieldError>
            Choose a folder on the drive that is not in use.
          </FieldError>
        </Field>
      ) : null}
      <div>
        <Button
          variant="primary"
          onClick={() => {
            setAttempt(attempt + 1);
          }}
        >
          Create shared folder
        </Button>
      </div>
    </div>
  );
}

/** One problem, after pressing the primary; its link moves focus to the field. */
export const OneThing: Story = {
  parameters: { matrix: false },
  render: () => <Form problems={1} />,
};

/** Two problems; each press focuses the summary again. */
export const TwoThings: Story = {
  parameters: { matrix: false },
  render: () => <Form problems={2} />,
};
