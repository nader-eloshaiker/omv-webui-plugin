// SPDX-License-Identifier: GPL-3.0-or-later
// A line of an outcome picture (rethink 3.2; redesign-add-storage 1.4): a faint dashed track that is
// always there, and the drawn stroke over it, which draws along its length when the answer it shows
// is given and retracts when it is taken back. Under reduced motion it fades instead of travelling.
// Decorative: the picture is aria-hidden and the summary says the same in words.
import { cn } from "@atrium-ui/react-ui-components";

export function PictureLine({ d, on }: { d: string; on: boolean }) {
  return (
    <g data-on={on || undefined}>
      <path
        d={d}
        className="fill-none stroke-art-faint stroke-[1.5] [stroke-dasharray:2_4]"
      />
      <path
        d={d}
        pathLength={1}
        strokeLinecap="round"
        className={cn(
          "fill-none stroke-art-path stroke-2 [stroke-dasharray:1]",
          "transition-[stroke-dashoffset,opacity] motion-reduce:[stroke-dashoffset:0] motion-reduce:duration-fast",
          on
            ? "[stroke-dashoffset:0] duration-slow ease-standard"
            : "[stroke-dashoffset:1] duration-base ease-exit motion-reduce:opacity-0",
        )}
      />
    </g>
  );
}
