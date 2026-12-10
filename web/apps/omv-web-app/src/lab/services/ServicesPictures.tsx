// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: the cable picture of each service page (redesign-services 1.1 and 11) in every state it
// can show, one short caption each, so the states can be compared side by side. Running, packets
// travel and the lights flicker; in every other state the cable lies still and says why. Development
// only (UI-11).
import { Page, PageHeader, PageSection } from "@atrium-ui/react-ui-components";
import {
  ServiceFlow,
  type ServiceKind,
  type ServiceRun,
} from "./servicePage.tsx";

const CAPTION: Record<ServiceRun, string> = {
  running: "Switch on, working",
  off: "Switch off",
  notRunning: "Switch on, service stopped",
  pending: "Saved, waiting for Apply",
  blocked: "A firewall rule",
  nobody: "Key and password off",
};

const KINDS: readonly {
  kind: ServiceKind;
  name: string;
  runs: readonly ServiceRun[];
}[] = [
  {
    kind: "smb",
    name: "Windows and Mac sharing",
    runs: ["running", "off", "notRunning", "pending"],
  },
  {
    kind: "nfs",
    name: "Linux sharing",
    runs: ["running", "off", "notRunning", "pending"],
  },
  {
    kind: "rsync",
    name: "Rsync server",
    runs: ["running", "off", "notRunning", "pending"],
  },
  {
    kind: "ssh",
    name: "SSH",
    runs: ["running", "off", "notRunning", "pending", "blocked", "nobody"],
  },
];

export function ServicesPictures() {
  return (
    <Page className="max-w-6xl">
      <PageHeader
        title={<h1 className="text-title text-foreground">Service pictures</h1>}
      />
      {KINDS.map((k) => (
        <PageSection key={k.kind} heading={k.name}>
          <div className="ls-gallery">
            {k.runs.map((run) => (
              <figure key={run} className="ls-gallery-item">
                <ServiceFlow kind={k.kind} run={run} />
                <figcaption>{CAPTION[run]}</figcaption>
              </figure>
            ))}
          </div>
        </PageSection>
      ))}
    </Page>
  );
}
