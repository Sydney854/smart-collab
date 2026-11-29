"use client";

import { endOfDay, endOfMonth, endOfQuarter, endOfYear, startOfDay, startOfMonth, startOfQuarter, startOfYear, subDays, subMonths, subQuarters } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useDateLocale, useFormatDate } from "../lib/dates";
import { Button } from "./ui/button";
import { Calendar } from "./ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

/** Raccourcis du calendrier global (décision du 28/11/2026) */
export const RANGE_PRESETS = ["today", "yesterday", "last7", "last30", "thisMonth", "lastMonth", "thisQuarter", "lastQuarter", "thisYear"] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];
export type RangeValue = { preset: RangePreset | "custom"; from: Date; to: Date };

/** Dates d'un raccourci, calculées par rapport à aujourd'hui (fin de journée incluse). */
export function presetRange(preset: RangePreset, today: Date = new Date()): { from: Date; to: Date } {
  const end = endOfDay(today);
  switch (preset) {
    case "today":
      return { from: startOfDay(today), to: end };
    case "yesterday": {
      const y = subDays(today, 1);
      return { from: startOfDay(y), to: endOfDay(y) };
    }
    case "last7":
      return { from: startOfDay(subDays(today, 6)), to: end };
    case "last30":
      return { from: startOfDay(subDays(today, 29)), to: end };
    case "thisMonth":
      return { from: startOfMonth(today), to: end };
    case "lastMonth": {
      const m = subMonths(today, 1);
      return { from: startOfMonth(m), to: endOfMonth(m) };
    }
    case "thisQuarter":
      return { from: startOfQuarter(today), to: end };
    case "lastQuarter": {
      const q = subQuarters(today, 1);
      return { from: startOfQuarter(q), to: endOfQuarter(q) };
    }
    case "thisYear":
      return { from: startOfYear(today), to: end > endOfYear(today) ? endOfYear(today) : end };
  }
}

/** Champ de date : un bouton, et un calendrier d'un seul mois qui se referme dès qu'on choisit le jour. */
function DayField({ label, value, onPick, disabled, testId }: { label: string; value: Date; onPick: (d: Date) => void; disabled: (d: Date) => boolean; testId: string }) {
  const t = useTranslations("ui.range");
  const locale = useDateLocale();
  const formatDate = useFormatDate();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
      <span aria-hidden>{label}</span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="min-w-36 justify-between bg-card font-medium text-foreground tabular-nums data-[state=open]:border-primary" aria-label={t("dateLabel", { label, date: formatDate(value, "dd/MM/yyyy") })} data-testid={testId}>
            {formatDate(value, "dd/MM/yyyy")}
            <CalendarIcon aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" collisionPadding={8} className="w-auto p-0">
          <Calendar
            mode="single"
            required
            locale={locale}
            selected={value}
            defaultMonth={value}
            disabled={disabled}
            showOutsideDays={false}
            formatters={{
              // Nom du mois avec une majuscule, jours en une lettre (L M M J V S D)
              formatCaption: (d) => {
                const s = formatDate(d, "LLLL yyyy");
                return s.charAt(0).toUpperCase() + s.slice(1);
              },
              formatWeekdayName: (d) => formatDate(d, "EEEEE").toUpperCase(),
            }}
            onSelect={(d) => {
              if (!d) return;
              onPick(d);
              setOpen(false);
            }}
            className="p-3 [--cell-size:--spacing(9)]"
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

/**
 * Calendrier global d'un module (proposition 3 validée le 29/11/2026) : un raccourci dans une liste,
 * puis deux champs « Du » et « Au ». Chaque choix s'applique tout de suite ; le module décide où retenir la période.
 */
export function DateRangePicker({ value, onChange }: { value: RangeValue; onChange: (value: RangeValue) => void }) {
  const t = useTranslations("ui.range");
  const today = endOfDay(new Date());
  return (
    <div className="flex flex-wrap items-end gap-2" data-testid="range-picker" role="group" aria-label={t("label")}>
      <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
        {t("shortcut")}
        <select
          value={value.preset === "custom" ? "" : value.preset}
          onChange={(e) => {
            const p = e.target.value as RangePreset | "";
            if (p) onChange({ preset: p, ...presetRange(p) });
          }}
          data-testid="range-shortcut"
          className="h-8 rounded-md border bg-card px-2.5 text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">{t("choose")}</option>
          {RANGE_PRESETS.map((p) => (
            <option key={p} value={p}>
              {t(p)}
            </option>
          ))}
        </select>
      </label>
      <DayField
        label={t("from")}
        value={value.from}
        testId="range-from"
        disabled={(d) => d > today}
        onPick={(d) => {
          const from = startOfDay(d);
          // Si la date de début dépasse la date de fin, la fin suit
          onChange({ preset: "custom", from, to: from > value.to ? endOfDay(d) : value.to });
        }}
      />
      <DayField
        label={t("to")}
        value={value.to}
        testId="range-to"
        disabled={(d) => d < startOfDay(value.from) || d > today}
        onPick={(d) => onChange({ preset: "custom", from: value.from, to: endOfDay(d) })}
      />
    </div>
  );
}
