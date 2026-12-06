// SPDX-License-Identifier: GPL-3.0-or-later
// Which things in a picture are news, so only those arrive with motion. Internal to the library.
import * as React from "react";

/**
 * Which ids are news: those the picture did not hold once its data was read. Data arriving is simply
 * there; a thing the person added afterwards (a group switched on) arrives with motion. `read` says
 * the data has been read; left out, the first non-empty list is taken as read.
 */
function useFresh(ids: readonly string[], read?: boolean) {
  const isRead = read ?? ids.length > 0;
  const [first, setFirst] = React.useState<ReadonlySet<string> | null>(() =>
    isRead ? new Set(ids) : null,
  );
  if (first === null && isRead) {
    // Settled during this render, before anything is drawn with the motion.
    setFirst(new Set(ids));
  }
  return (id: string) => first !== null && !first.has(id);
}

export { useFresh };
