// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";
import { cn } from "../../utils";

interface FormSectionProps extends Omit<
  React.ComponentProps<"section">,
  "title"
> {
  /** The person's question, as the section's heading: "Which disk?", "Who can open it?". */
  question: React.ReactNode;
  /** Beside the question on its line: a question-named help disclosure or its (?) button. */
  help?: React.ReactNode;
  /** 2 under the form's title (the default); 3 for a question inside another one. */
  headingLevel?: 2 | 3;
}

/**
 * One question of a form (rethink 3.1, 3.3), named by its heading. No number and no disc: the order
 * is not the content (style guide 10, rule 9). Sections stand apart by space and a hairline, not by
 * cards; the first has neither.
 */
function FormSection({
  question,
  help,
  headingLevel = 2,
  className,
  children,
  ...props
}: FormSectionProps) {
  const id = React.useId();
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <section
      data-slot="form-section"
      aria-labelledby={id}
      className={cn(
        "border-t border-border py-7 first-of-type:border-t-0 first-of-type:pt-0 compact:py-5",
        className,
      )}
      {...props}
    >
      <div className="mb-4 flex flex-wrap items-center gap-3 compact:mb-3">
        <Heading
          id={id}
          className="text-section [overflow-wrap:anywhere] text-foreground"
        >
          {question}
        </Heading>
        {help}
      </div>
      <div className="flex flex-col gap-4 compact:gap-3">{children}</div>
    </section>
  );
}

export { FormSection };
export type { FormSectionProps };
