// SPDX-License-Identifier: GPL-3.0-or-later
// The words of a copy job's When (phase 5 services design 5.2 field 6, 6), for the library's
// ScheduleField on Add a job and on a job's page: every label, the weekday and month names, the
// clock line ("Times are the NAS's clock, Europe/Berlin.") and, for a stored schedule that fits no
// choice, the line that says it is kept until a select is changed.
import type { ScheduleFieldValue } from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { scheduleFields } from "../services/jobSchedule.ts";
import { differsFromNas, useJobWords } from "./useJobWords.ts";
import { monthText, weekdayShortText, weekdayText } from "./useSmartWords.ts";

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function useJobScheduleField(nasZone: string | undefined) {
  const { t } = useTranslation();
  const words = useJobWords(nasZone);
  const zone = differsFromNas(nasZone) ? nasZone : undefined;
  const labels = {
    legend: t("addJob.when"),
    manual: t("addJob.whenManual"),
    schedule: t("addJob.whenSchedule"),
    frequency: t("addJob.howOften"),
    frequencies: {
      hourly: t("addJob.howOftenOption.hourly"),
      daily: t("addJob.howOftenOption.daily"),
      weekly: t("addJob.howOftenOption.weekly"),
      monthly: t("addJob.howOftenOption.monthly"),
      custom: t("addJob.howOftenOption.custom"),
    },
    at: t("addJob.at"),
    hour: t("addJob.atHour"),
    minute: t("addJob.atMinute"),
    weekday: t("addJob.on"),
    day: t("addJob.onDay"),
    dayNote: t("addJob.onDayHigh"),
    minutesPast: t("addJob.minutesPast"),
    custom: {
      minute: t("addJob.custom.minute"),
      hour: t("addJob.custom.hour"),
      day: t("addJob.custom.day"),
      month: t("addJob.custom.month"),
      weekday: t("addJob.custom.weekday"),
    },
    every: {
      minute: t("addJob.custom.every.minute"),
      hour: t("addJob.custom.every.hour"),
      day: t("addJob.custom.every.day"),
      month: t("addJob.custom.every.month"),
      weekday: t("addJob.custom.every.weekday"),
    },
    customNote: t("addJob.custom.either"),
  };
  return {
    labels,
    weekdayNames: WEEKDAYS.map(weekdayText),
    weekdayShortNames: WEEKDAYS.map(weekdayShortText),
    monthNames: MONTHS.map(monthText),
    clock: t("addJob.nasClock", {
      zone: zone === undefined ? "" : t("addJob.nasClockZone", { zone }),
    }),
    /** The line for a stored schedule kept as it is, or undefined. */
    storedNote: (value: ScheduleFieldValue, initial: ScheduleFieldValue) =>
      value.stored
        ? t("addJob.custom.stored", {
            when: words.when({ ...scheduleFields(initial), enable: true }),
          })
        : undefined,
    /** The schedule in words: "Every day at 03:00", or "Only when started here". */
    whenText: (value: ScheduleFieldValue) =>
      value.mode === "manual"
        ? t("jobs.when.manual")
        : words.when({ ...scheduleFields(value), enable: true }),
  };
}
