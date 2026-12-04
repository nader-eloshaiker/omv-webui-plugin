// SPDX-License-Identifier: GPL-3.0-or-later
// A disk's serial number in a translated sentence, through a `<Trans>` slot: in code type, as text
// (UI-2), and never broken at its hyphens, since it is read and compared as one word.
import { Identifier } from "@omv-webui/react-ui-components";

export function SerialText({ value }: { value: string }) {
  return <Identifier className="whitespace-nowrap">{value}</Identifier>;
}
