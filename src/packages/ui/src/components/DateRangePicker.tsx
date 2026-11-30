"use client";

import {
  endOfDay,
  endOfMonth,
  endOfQuarter,
  endOfYear,
  startOfDay,
  startOfMonth,
  startOfQuarter,
  startOfYear,
  subDays,
  subMonths,
  subQuarters,
} from "date-fns";
import { CalendarIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useAppearance } from "../appearance";
import { PERIOD_SHORTCUTS, type PeriodShortcut, parsePeriodShortcuts } from "../icon-settings";
import { useDateLocale, useFormatDate } from "../lib/dates";
import { Button } from "./ui/button";
import { Calendar } from "./ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

/** Raccourcis du calendrier global (liste complète ; ceux affichés se choisissent dans Paramètres → Apparence) */
export const RANGE_PRESETS = PERIOD_SHORTCUTS;
export type RangePreset = PeriodShortcut;
export type RangeValue = { preset: RangePreset | "custom"; from: Date; to: Date };

const QUARTERS = { q1: 0, q2: 3, q3: 6, q4: 9 } as const;
const YEARS_BACK = 9;

/** Dates d'un raccourci, calculées par rapport à aujourd'hui (jamais au-delà d'aujourd'hui). */
export function presetRange(preset: RangePreset, today: Date = new Date()): { from: Date; to: Date } {
  const end = endOfDay(today);
  const upToToday = (d: Date) => (d > end ? end : d);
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
    case "q1":
    case "q2":
    case "q3":
    case "q4": {
      // Trimestres 1 à 4 de l'année en cours (demande du 30/11/2026) ; un trimestre pas encore commencé
      // (raccourci retenu d'une année sur l'autre) prend celui de l'année précédente, jamais une période à l'envers
      let start = new Date(today.getFullYear(), QUARTERS[preset], 1);
      if (start > end) start = new Date(today.getFullYear() - 1, QUARTERS[preset], 1);
      return { from: start, to: upToToday(endOfQuarter(start)) };
    }
    case "thisYear":
      return { from: startOfYear(today), to: upToToday(endOfYear(today)) };
  }
}

/** Un trimestre pas encore commencé n'est pas proposé */
const available = (p: RangePreset, today: Date) => !(p in QUARTERS) || new Date(today.getFullYear(), QUARTERS[p as keyof typeof QUARTERS], 1) <= today;

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Champ de date : un bouton, et un calendrier d'un mois qui se referme dès qu'on choisit le jour.
 * En tête (demande du 30/11/2026) : l'année au-dessus du mois (liste déroulante des années) ;
 * un clic sur le nom du mois affiche les 12 mois de l'année.
 */
function DayField({ label, value, onPick, min, testId }: { label: string; value: Date; onPick: (d: Date) => void; min?: Date; testId: string }) {
  const t = useTranslations("ui.range");
  const locale = useDateLocale();
  const formatDate = useFormatDate();
  const { weekStart } = useAppearance();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(startOfMonth(value));
  const [showMonths, setShowMonths] = useState(false);
  const today = new Date();
  const lastMonth = startOfMonth(today);
  const firstYear = today.getFullYear() - YEARS_BACK;
  const goTo = (d: Date) => setMonth(d > lastMonth ? lastMonth : d < new Date(firstYear, 0, 1) ? new Date(firstYear, 0, 1) : d);

  return (
    <div className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground">
      <span aria-hidden>{label}</span>
      <Popover
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (o) {
            setMonth(startOfMonth(value));
            setShowMonths(false);
          }
        }}
      >
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="h-7 min-w-28 justify-between gap-1.5 bg-card px-2 text-xs font-medium text-foreground tabular-nums data-[state=open]:border-primary [&_svg]:size-3.5" aria-label={t("dateLabel", { label, date: formatDate(value, "dd/MM/yyyy") })} data-testid={testId}>
            {formatDate(value, "dd/MM/yyyy")}
            <CalendarIcon aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" collisionPadding={8} className="w-auto p-0" data-testid={`${testId}-calendar`}>
          <div className="flex flex-col items-center gap-0.5 px-2 pt-2">
            {/* Année au-dessus du mois : un clic ouvre la liste des années */}
            <span className="relative inline-flex items-center">
              <select
                aria-label={t("year")}
                value={month.getFullYear()}
                onChange={(e) => goTo(new Date(Number(e.target.value), month.getMonth(), 1))}
                className="cursor-pointer appearance-none rounded-md bg-transparent py-0.5 pr-6 pl-2 text-xs font-semibold text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                {Array.from({ length: YEARS_BACK + 1 }, (_, i) => today.getFullYear() - i).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <ChevronDownIcon className="pointer-events-none absolute right-1 size-3.5 text-muted-foreground" aria-hidden />
            </span>
            <div className="flex w-full items-center justify-between gap-2">
              <Button variant="ghost" size="icon" className="size-7" aria-label={t("prevMonth")} disabled={showMonths || month <= new Date(firstYear, 0, 1)} onClick={() => goTo(subMonths(month, 1))}>
                <ChevronLeftIcon />
              </Button>
              <button
                type="button"
                aria-expanded={showMonths}
                aria-label={t("chooseMonth", { month: capital(formatDate(month, "LLLL")) })}
                onClick={() => setShowMonths(!showMonths)}
                className="rounded-md px-2 py-0.5 text-sm font-semibold text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-primary/15"
                data-testid={`${testId}-month-title`}
              >
                {capital(formatDate(month, "LLLL"))}
              </button>
              <Button variant="ghost" size="icon" className="size-7" aria-label={t("nextMonth")} disabled={showMonths || month >= lastMonth} onClick={() => goTo(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
                <ChevronRightIcon />
              </Button>
            </div>
          </div>
          {showMonths ? (
            // Les 12 mois de l'année affichée ; mois à venir grisés, mois en cours encadré
            <div className="grid grid-cols-3 gap-1.5 p-2" role="group" aria-label={t("months", { year: month.getFullYear() })} data-testid={`${testId}-months`}>
              {Array.from({ length: 12 }, (_, m) => {
                const d = new Date(month.getFullYear(), m, 1);
                const current = d.getFullYear() === today.getFullYear() && m === today.getMonth();
                return (
                  <button
                    key={m}
                    type="button"
                    disabled={d > lastMonth}
                    aria-current={m === month.getMonth() || undefined}
                    aria-label={formatDate(d, "LLLL yyyy")}
                    data-today={current || undefined}
                    onClick={() => {
                      setMonth(d);
                      setShowMonths(false);
                    }}
                    className="h-8 w-[4.5rem] rounded-md border text-xs font-semibold outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-border data-[today]:ring-2 data-[today]:ring-foreground data-[today]:ring-inset aria-[current]:border-primary aria-[current]:bg-primary aria-[current]:text-primary-foreground"
                  >
                    {capital(formatDate(d, "MMM"))}
                  </button>
                );
              })}
            </div>
          ) : (
            <Calendar
              mode="single"
              required
              locale={locale}
              weekStartsOn={weekStart === "sunday" ? 0 : 1}
              selected={value}
              month={month}
              onMonthChange={goTo}
              hideNavigation
              disabled={(d) => d > endOfDay(today) || (min ? d < startOfDay(min) : false)}
              showOutsideDays={false}
              classNames={{ month_caption: "hidden" }}
              formatters={{ formatWeekdayName: (d) => formatDate(d, "EEEEE").toUpperCase() }}
              onSelect={(d) => {
                if (!d) return;
                onPick(d);
                setOpen(false);
              }}
              className="p-2 pt-0.5 text-xs [--cell-size:--spacing(7)]"
            />
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}

/**
 * Calendrier global d'un module (proposition 3 validée le 29/11/2026) : un raccourci dans une liste,
 * puis deux champs « Du » et « Au ». Chaque choix s'applique tout de suite ; le module décide où retenir la période.
 * Raccourcis affichés et premier jour de la semaine : Paramètres → Apparence.
 */
export function DateRangePicker({ value, onChange }: { value: RangeValue; onChange: (value: RangeValue) => void }) {
  const t = useTranslations("ui.range");
  const { periodShortcuts } = useAppearance();
  const today = new Date();
  const shown = parsePeriodShortcuts(periodShortcuts).filter((p) => available(p, today));
  const quarters = shown.filter((p) => p in QUARTERS);
  // Ordre validé le 30/11 : …, Mois dernier, trimestres, puis Cette année
  const others = shown.filter((p) => !(p in QUARTERS) && p !== "thisYear");
  const after = shown.filter((p) => p === "thisYear");
  return (
    <div className="flex max-w-full flex-nowrap items-end gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible" data-testid="range-picker" role="group" aria-label={t("label")}>
      <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground">
        {t("shortcut")}
        <select
          value={value.preset !== "custom" && shown.includes(value.preset) ? value.preset : ""}
          onChange={(e) => {
            const p = e.target.value as RangePreset | "";
            if (p) onChange({ preset: p, ...presetRange(p) });
          }}
          data-testid="range-shortcut"
          className="h-7 w-36 rounded-md border bg-card px-2 text-xs font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">{t("choose")}</option>
          {others.map((p) => (
            <option key={p} value={p}>
              {t(p)}
            </option>
          ))}
          {quarters.length > 0 && (
            <optgroup label={t("quarters", { year: today.getFullYear() })}>
              {quarters.map((p) => (
                <option key={p} value={p}>
                  {t(p)}
                </option>
              ))}
            </optgroup>
          )}
          {after.map((p) => (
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
        onPick={(d) => {
          const from = startOfDay(d);
          // Si la date de début dépasse la date de fin, la fin suit
          onChange({ preset: "custom", from, to: from > value.to ? endOfDay(d) : value.to });
        }}
      />
      <DayField label={t("to")} value={value.to} testId="range-to" min={value.from} onPick={(d) => onChange({ preset: "custom", from: value.from, to: endOfDay(d) })} />
    </div>
  );
}
