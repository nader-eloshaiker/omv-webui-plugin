// SPDX-License-Identifier: GPL-3.0-or-later
// The few words the library says by itself, where no caller passes a label: the name of the (i)
// button that shows an explanation. The app gives them from its catalogue through `UiProvider`.
import { createContext, use } from "react";

export interface UiWords {
  /** The (i) button's name before the thing it explains, so it reads "More about Port". */
  explainAbout: string;
  /** The (i) button's name when the thing it explains has no plain name. */
  explainMore: string;
  /** The (i) beside a page's title. */
  explainPage: string;
}

const ENGLISH: UiWords = {
  explainAbout: "More about",
  explainMore: "More information",
  explainPage: "About this page",
};

export const UiWordsContext = createContext<UiWords>(ENGLISH);

export function uiWordsWith(words: Partial<UiWords> | undefined): UiWords {
  return words ? { ...ENGLISH, ...words } : ENGLISH;
}

/** The library's own words, from the enclosing `UiProvider`. */
export function useUiWords(): UiWords {
  return use(UiWordsContext);
}
