"use client";

import { Settings2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type Customer, SEGMENT_RULES, type Segment, segmentStats } from "../../lib/customers";
import { units } from "../products/parts";
import { Button } from "../ui/button";
import { Card } from "../suppliers/parts";
import { ExampleTag, SEGMENT_STYLE, SegmentPill, rowKey } from "./parts";

/**
 * Segmentation (maquette validée le 15/12/2026) : répartition des clients et du CA par segment, règles en vigueur
 * (valeurs proposées, réglables par l'entreprise au lot 5), tableau des segments ; une ligne ouvre le répertoire filtré.
 * Le segment « Occasionnel » n'apparaît que s'il compte des clients (aucune des 7 règles ne s'applique à eux).
 */
export function CustomersSegmentation({ customers, onDirectory }: { customers: Customer[]; onDirectory: (s: Segment) => void }) {
  const t = useTranslations("ui.customers");
  const s = useTranslations("ui.customers.segmentation");
  const stats = segmentStats(customers.filter((c) => c.active)).filter((x) => x.segment !== "occasional" || x.count > 0);
  const totalCount = stats.reduce((a, x) => a + x.count, 0) || 1;
  const totalRevenue = stats.reduce((a, x) => a + x.revenue, 0) || 1;
  const r = SEGMENT_RULES;
  const rule = (seg: Segment) => s(`rule.${seg}`, { vip: r.vipVisits, loyal: r.loyalVisits, regular: r.regularVisits, newDays: r.newDays, atRisk: r.atRiskDays, dormant: r.dormantDays });
  const split = (key: "count" | "revenue", label: string) => (
    <div className="flex h-4 overflow-hidden rounded-full" role="img" aria-label={label}>
      {stats
        .filter((x) => x[key] > 0)
        .map((x) => (
          <span key={x.segment} className={SEGMENT_STYLE[x.segment].bar} style={{ flex: x[key] }} title={`${t(`segment.${x.segment}`)} · ${key === "count" ? x.count : units(x.revenue)}`} />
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
                <i className={`size-2.5 rounded-sm ${SEGMENT_STYLE[x.segment].bar}`} />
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
          <div>
            <Button variant="outline" disabled title={s("editRulesHint")}>
              <Settings2Icon />
              {s("editRules")}
            </Button>
          </div>
        </Card>
      </div>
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
