// SPDX-License-Identifier: GPL-3.0-or-later
// Why an array is in its state (phase 5 RAID design 0.2; redesign-raid 2): the reason as text (never in
// a tooltip) and, while the kernel works on it, a filled progress bar with the figures in words under
// it ("45%, about 1 hour left"). The status word itself is drawn by the caller, beside or above this.
// A check whose percentage is not known draws an indeterminate bar.
import type { MdArray } from "@omv-webui/react-api-omv/generated";
import { ProgressBar } from "@omv-webui/react-ui-components";
import { useRaidWords } from "../../hooks/useRaidWords.tsx";
import type { ArrayState } from "../../raid/raidModel.ts";
import { isWorking } from "../../raid/raidPages.ts";

export function RaidStateView({
  row,
  state,
}: {
  row: Pick<MdArray, "level" | "numdevices" | "devicefile">;
  state: ArrayState;
}) {
  const words = useRaidWords();
  const reason = words.stateReason(row, state);
  const working = isWorking(state);
  if (reason === null && !working) {
    return null;
  }
  return (
    <span className="flex max-w-[19rem] flex-col gap-pair text-sm">
      {reason === null ? null : <span>{reason}</span>}
      {working ? (
        <ProgressBar
          size="compact"
          aria-label={words.workLabel(state, row.devicefile)}
          value={state.progress?.percent ?? null}
          valueText={words.progressShort(state.progress)}
          className="w-full max-w-48"
        />
      ) : null}
    </span>
  );
}
