"use client";

import { RotateCcwIcon, Settings2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSegmentColors } from "../../hooks/use-segment-colors";
import { type Customer, SEGMENTS, SEGMENT_COLORS, SEGMENT_RULES, type Segment, type SegmentColor, segmentStats } from "../../lib/customers";
import { units } from "../products/parts";
import { Button } from "../ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Card } from "../suppliers/parts";
import { COLOR_STYLE, ExampleTag, SegmentPill, rowKey, useSegmentStyle } from "./parts";

/**
 * Segmentation (maquette validée le 15/12/2026) : répartition des clients et du CA par segment, règles en vigueur
 * (valeurs proposées, réglables par l'entreprise au lot 5), tableau des segments ; une ligne ouvre le répertoire filtré.
 * 8 segments, dont « Occasionnel » toujours visible (décision du 19/12/2026) ; couleurs des étiquettes personnalisables.
 */
export function CustomersSegmentation({ customers, canCustomize, onDirectory }: { customers: Customer[]; canCustomize: boolean; onDirectory: (s: Segment) => void }) {
  const t = useTranslations("ui.customers");
  const s = useTranslations("ui.customers.segmentation");
  const style = useSegmentStyle();
  const stats = segmentStats(customers.filter((c) => c.active));
  const totalCount = stats.reduce((a, x) => a + x.count, 0) || 1;
  const totalRevenue = stats.reduce((a, x) => a + x.revenue, 0) || 1;
  const r = SEGMENT_RULES;
  const rule = (seg: Segment) => s(`rule.${seg}`, { vip: r.vipVisits, loyal: r.loyalVisits, regular: r.regularVisits, occasionalMax: r.regularVisits - 1, newDays: r.newDays, atRisk: r.atRiskDays, dormant: r.dormantDays });
  const split = (key: "count" | "revenue", label: string) => (
    <div className="flex h-4 overflow-hidden rounded-full" role="img" aria-label={label}>
      {stats
        .filter((x) => x[key] > 0)
        .map((x) => (
          <span key={x.segment} className={style(x.segment).bar} style={{ flex: x[key] }} title={`${t(`segment.${x.segment}`)} · ${key === "count" ? x.count : units(x.revenue)}`} />
        ))}
    </div>
  );

  return (
    <div className="flex flex-col gap-4" data-testid="customers-segmentation">
      <div>
        <h2 className="text-xl font-semibold">{s("title")}</h2>
        <p className="text-sm text-muted-foreground">{s("subtitle")}</p>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card
          title={s("split")}
          subtitle={
            <>
              {s("splitHint")}
              <ExampleTag />
            </>
          }
          testId="segmentation-split"
        >
          <span className="text-sm text-muted-foreground">{s("customers")}</span>
          {split("count", s("splitCustomersAria"))}
          <span className="text-sm text-muted-foreground">{s("revenue")}</span>
          {split("revenue", s("splitRevenueAria"))}
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {stats.map((x) => (
              <li key={x.segment} className="flex items-center gap-1.5">
                <i className={`size-2.5 rounded-sm ${style(x.segment).bar}`} />
                {t(`segment.${x.segment}`)} <b>{Math.round((x.count / totalCount) * 100)} %</b>
              </li>
            ))}
          </ul>
        </Card>
        <Card title={s("rules")} subtitle={s("rulesHint")} testId="segmentation-rules">
          <ul className="flex flex-col">
            {stats.map((x) => (
              <li key={x.segment} className="flex items-center gap-3 border-t py-1.5 text-sm first:border-0">
                <span className="w-24 shrink-0">
                  <SegmentPill segment={x.segment} />
                </span>
                <span>{rule(x.segment)}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground" data-testid="segmentation-demo-values">
            {s("demoValues")}
          </p>
          <div>
            <Button variant="outline" disabled title={s("editRulesHint")}>
              <Settings2Icon />
              {s("editRules")}
            </Button>
          </div>
        </Card>
      </div>
      <SegmentColorSettings canCustomize={canCustomize} />
      <Card title={s("table")} subtitle={s("tableHint")} testId="segmentation-table">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-sm [&_td]:whitespace-nowrap">
            <thead className="border-b text-muted-foreground">
              <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
                <th className="text-left">{s("col.segment")}</th>
                <th className="text-left">{s("col.definition")}</th>
                <th className="text-right">{s("col.customers")}</th>
                <th className="text-right">{s("col.revenue")}</th>
                <th className="text-right">{s("col.share")}</th>
                <th className="text-right">{s("col.basket")}</th>
                <th className="text-right">{s("col.recency")}</th>
                <th className="text-left">{s("col.action")}</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((x) => (
                <tr
                  key={x.segment}
                  tabIndex={0}
                  onClick={() => onDirectory(x.segment)}
                  onKeyDown={rowKey(() => onDirectory(x.segment))}
                  className="cursor-pointer border-b last:border-0 hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none"
                  data-segment={x.segment}
                >
                  <td className="px-2 py-2">
                    <SegmentPill segment={x.segment} />
                  </td>
                  <td className="px-2 py-2">{s(`definition.${x.segment}`)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{x.count}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{units(x.revenue)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{Math.round((x.revenue / totalRevenue) * 100)} %</td>
                  <td className="px-2 py-2 text-right tabular-nums">{x.basket ? units(x.basket) : "—"}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{x.recency === null ? "—" : t("daysShort", { n: x.recency })}</td>
                  <td className="px-2 py-2">{s(`action.${x.segment}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/** Couleurs des étiquettes : une couleur par segment, couleurs par défaut de la maquette (décision du 19/12/2026) */
export function SegmentColorSettings({ canCustomize }: { canCustomize: boolean }) {
  const s = useTranslations("ui.customers.segmentation.colors");
  const seg = useTranslations("ui.customers.segment");
  const { colors, setColor, reset, isDefault } = useSegmentColors();
  return (
    <Card title={s("title")} subtitle={canCustomize ? s("hint") : s("readOnly")} testId="segmentation-colors">
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {SEGMENTS.map((x) => (
          <li key={x} className="flex items-center justify-between gap-2 rounded-lg border p-2" data-segment-color={x}>
            <SegmentPill segment={x} />
            <Select value={colors[x]} onValueChange={(v) => setColor(x, v as SegmentColor)} disabled={!canCustomize}>
              <SelectTrigger size="sm" className="w-32" aria-label={s("pick", { segment: seg(x) })}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SEGMENT_COLORS.map((c) => (
                  <SelectItem key={c} value={c}>
                    <i aria-hidden className={`size-3 rounded-full ${COLOR_STYLE[c].bar}`} />
                    {s(`name.${c}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </li>
        ))}
      </ul>
      {SEGMENT_COLORS.map((c) => SEGMENTS.filter((x) => colors[x] === c))
        .filter((xs) => xs.length > 1)
        .map((xs) => (
          <p key={xs.join()} role="status" className="text-sm text-amber-strong" data-testid="segment-colors-duplicate">
            {s("duplicate", { segments: xs.map((x) => seg(x)).join(", ") })}
          </p>
        ))}
      {canCustomize && (
        <div>
          <Button variant="outline" onClick={reset} disabled={isDefault} data-testid="segment-colors-reset">
            <RotateCcwIcon />
            {s("reset")}
          </Button>
        </div>
      )}
    </Card>
  );
}
