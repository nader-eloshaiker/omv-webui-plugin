// SPDX-License-Identifier: GPL-3.0-or-later
// Flow A's words (phase 5 file-systems design 6.4, 6.5, 6.6, 7.2): each device named exactly, as the
// wipe confirmation names it (device, model, serial number, size with the size on its label), what is
// on a disk that will be erased, and the step labels. Add storage's own form words are in
// useAddStorageWords; the RAID and ZFS pages use the device lines here.
// Server values sit in our sentences as text, each isolated (Slotted, UI-2).
import type { DiskDevice } from "@atrium-ui/react-api-omv/generated";
import { Identifier } from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Slotted } from "../components/atoms/Slotted.tsx";
import type { FsRef } from "../disks/diskUse.ts";
import { labelSize } from "../disks/diskWords.ts";
import {
  targetDevice,
  type FlowChoices,
  type PlanStep,
  type Target,
} from "../filesystems/flowRun.ts";
import { fsName } from "../filesystems/fsModel.ts";
import { formatBytes, parseByteCount } from "../format/format.ts";
import { useFsWords } from "./useFsWords.ts";

export function useFlowWords() {
  const { t } = useTranslation();
  const words = useFsWords();

  const sizes = (size: string) => {
    const bytes = parseByteCount(size);
    const label = labelSize(bytes);
    return {
      size: bytes === null ? "" : formatBytes(bytes),
      label: label === null ? "" : t("format.sizeDecimal", label),
    };
  };

  /** "Holds the file system old-pc (NTFS, 931.5 GiB), not used on this NAS." */
  const holdsText = (holds: readonly FsRef[]): string[] =>
    holds.length === 0
      ? [t("addStorage.holds.unknown")]
      : holds.map((fs) => {
          const name = words.nameOf(
            fsName({
              label: fs.label,
              type: fs.type,
              canonicaldevicefile: fs.device,
              devicefile: fs.device,
            }),
          );
          return fs.size === null
            ? t("addStorage.holds.fsUnusedNoSize", {
                name,
                type: words.typeWord(fs.type),
              })
            : t("addStorage.holds.fsUnused", {
                name,
                type: words.typeWord(fs.type),
                size: formatBytes(fs.size),
              });
        });

  /** The radio or checkbox option of a disk: "/dev/sdb, Example HDD 4TB, 3.6 TiB". */
  const diskOption = (disk: DiskDevice): ReactNode => {
    const model = disk.model.trim();
    const { size } = sizes(disk.size);
    return model === "" ? (
      <Slotted
        sentence={(tokens) =>
          t("addStorage.optionNoModel", { ...tokens, size })
        }
        values={{ device: <Identifier>{disk.canonicaldevicefile}</Identifier> }}
      />
    ) : (
      <Slotted
        sentence={(tokens) => t("addStorage.option", { ...tokens, size })}
        values={{
          device: <Identifier>{disk.canonicaldevicefile}</Identifier>,
          model,
        }}
      />
    );
  };

  /** One disk's summary line: erased with what is lost, or used whole (6.5). */
  const diskLine = (target: Extract<Target, { kind: "disk" }>): ReactNode => {
    const { disk } = target;
    const { size, label } = sizes(disk.size);
    const common = {
      device: <Identifier>{disk.canonicaldevicefile}</Identifier>,
      model: disk.model.trim(),
      serial: <Identifier>{disk.serialnumber}</Identifier>,
    };
    return target.group === "reuse" ? (
      <Slotted
        sentence={(tokens) =>
          t("addStorage.sum.erase", { ...tokens, size, label })
        }
        values={{ ...common, what: holdsText(target.holds).join(" ") }}
      />
    ) : (
      <Slotted
        sentence={(tokens) =>
          t("addStorage.sum.useWhole", { ...tokens, size, label })
        }
        values={common}
      />
    );
  };

  const formatWord = (choices: FlowChoices) => words.typeWord(choices.format);

  /** A step's label, as the step list says it (6.6, 7.3). */
  const stepLabel = (step: PlanStep, choices: FlowChoices): string => {
    const first = choices.targets[0];
    switch (step.kind) {
      case "check":
        return choices.kind === "multi"
          ? t("addStorage.multi.step.check")
          : t("addStorage.step.check", {
              device: first === undefined ? "" : targetDevice(first),
            });
      case "erase":
        return t("addStorage.step.erase", { device: step.device ?? "" });
      case "create":
        return choices.kind === "multi"
          ? t("addStorage.multi.step.create")
          : t("addStorage.step.create", { format: formatWord(choices) });
      case "find":
        return t("addStorage.step.find");
      case "setUp":
        return t("addStorage.step.setUp");
      case "mount":
        return t("addStorage.step.mount");
      case "verify":
        return t("addStorage.step.verify");
    }
  };

  return { diskOption, diskLine, holdsText, stepLabel, sizes };
}
