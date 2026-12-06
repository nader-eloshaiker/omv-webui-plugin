// SPDX-License-Identifier: GPL-3.0-or-later
// Placeholder for the prototype (docs/design/redesign-users.md). Development only (UI-11).
import { Page, PageHeader } from "@omv-webui/react-ui-components";

export function GroupLab({
  state,
}: {
  state: string;
  onNote: (text: string) => void;
}) {
  return (
    <Page>
      <PageHeader title="GroupLab" subtitle={`Not built yet (${state}).`} />
    </Page>
  );
}
