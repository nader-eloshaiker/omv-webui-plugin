// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";

/**
 * What a `FormLayout` offers the `ActionBar` inside it: a place to register what Ctrl Enter (Cmd
 * Enter on a Mac) presses. The bar registers its primary while it is mounted; the layout calls it
 * when the keys are pressed anywhere inside it.
 */
interface FormLayoutContextValue {
  /** Registers the primary's press; returns the function that removes it again. */
  registerPrimary: (press: () => void) => () => void;
}

const FormLayoutContext = React.createContext<FormLayoutContextValue | null>(
  null,
);

/** Whether the key event is the form's shortcut for its primary: Ctrl Enter, or Cmd Enter. */
function isPrimaryShortcut(event: React.KeyboardEvent) {
  return (
    event.key === "Enter" &&
    (event.ctrlKey || event.metaKey) &&
    !event.altKey &&
    !event.shiftKey &&
    !event.nativeEvent.isComposing
  );
}

export { FormLayoutContext, isPrimaryShortcut };
export type { FormLayoutContextValue };
