// SPDX-License-Identifier: GPL-3.0-or-later
// A name in bold placed in a translated sentence through a `<Trans>` slot (a pool, a file system).
// The value is a prop, not children: `<Trans>` replaces a component's children with the slot's own
// (empty) content. Rendered as text (UI-2).
export function StrongText({ value }: { value: string }) {
  return (
    <strong className="font-semibold text-foreground" dir="auto">
      {value}
    </strong>
  );
}
