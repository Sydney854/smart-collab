"use client";

import { DownloadIcon, PlusIcon, SendIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type Customer, type FollowUpTask, OLD_PURCHASE_DAYS, type Priority, TARGETS, type Target, type TaskStatus, daysBefore, inTarget, segmentOf } from "../../lib/customers";
import { useIsoDate } from "../../lib/dates";
import { money, units } from "../products/parts";
import { Button } from "../ui/button";
import { Card, compact } from "../suppliers/parts";
import { LastPurchase, SegmentPill } from "./parts";

const TARGET_TONE: Record<Target, string> = {
  atRisk: "border-t-amber",
  dormantHigh: "border-t-primary",
  newToConfirm: "border-t-green",
  unusedWallet: "border-t-teal",
  prospects: "border-t-purple",
  birthdays: "border-t-blue",
};
const PRIORITY_TONE: Record<Priority, string> = { high: "bg-red-l text-red-strong", medium: "bg-amber-l text-amber-strong", low: "bg-muted text-ink-2" };
const STATUS_TONE: Record<TaskStatus, string> = { todo: "bg-muted text-ink-2", doing: "bg-amber-l text-amber-strong", done: "bg-green-l text-green-strong" };

type Props = {
  customers: Customer[];
  tasks: FollowUpTask[];
  target: Target;
  today: string;
  month: number;
  canEdit: boolean;
  onTarget: (t: Target) => void;
  onToggle: (id: number) => void;
  onNewTask: () => void;
  onOpen: (c: Customer) => void;
};

/**
 * Relances et tâches (maquette validée le 15/12/2026) : 6 cibles prêtes pour une action, tâches commerciales,
 * clients de la cible choisie avec leurs consentements. L'envoi des messages viendra avec le module Marketing.
 */
export function CustomersFollowUps({ customers, tasks, target, today, month, canEdit, onTarget, onToggle, onNewTask, onOpen }: Props) {
  const t = useTranslations("ui.customers");
  const f = useTranslations("ui.customers.followups");
  const dmy = useIsoDate();
  const active = customers.filter((c) => c.active);
  const of = (tg: Target) => active.filter((c) => inTarget(c, tg, month));
  const list = of(target);
  const consents = (c: Customer) => {
    const xs = [c.consentSms && f("channel.sms"), c.consentWhatsapp && f("channel.whatsapp"), c.consentEmail && f("channel.email")].filter(Boolean);
    return xs.length ? xs.join(" · ") : f("channel.none");
  };

  return (
    <div className="flex flex-col gap-4" data-testid="customers-followups">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h2 className="text-xl font-semibold">{f("title")}</h2>
          <p className="text-sm text-muted-foreground">{f("subtitle")}</p>
        </div>
        {canEdit && (
          <Button onClick={onNewTask} data-testid="task-new">
            <PlusIcon />
            {f("newTask")}
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="followup-targets">
        {TARGETS.map((tg) => {
          const xs = of(tg);
          const revenue = xs.reduce((a, c) => a + c.revenue, 0);
          const visits = xs.reduce((a, c) => a + c.visits, 0);
          return (
            <div key={tg} className={`flex flex-col gap-1.5 rounded-xl border border-t-4 bg-card p-4 shadow-card ${TARGET_TONE[tg]} ${target === tg ? "ring-1 ring-primary" : ""}`} data-target={tg}>
              <strong className="text-base">{f(`target.${tg}.title`)}</strong>
              <span className="text-sm text-muted-foreground">{f(`target.${tg}.hint`)}</span>
              <b className="text-2xl tabular-nums">
                {xs.length} <span className="text-sm font-medium text-muted-foreground">{f("customersWord", { count: xs.length })}</span>
              </b>
              <div className="text-sm">
                <div className="flex justify-between gap-3 py-0.5">
                  <span className="text-muted-foreground">{f("targetRevenue")}</span>
                  <b className="tabular-nums">{compact(revenue)}</b>
                </div>
                <div className="flex justify-between gap-3 py-0.5">
                  <span className="text-muted-foreground">{f("targetBasket")}</span>
                  <b className="tabular-nums">{visits ? money(Math.round(revenue / visits / 500) * 500) : "—"}</b>
                </div>
              </div>
              <div className="mt-1 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" aria-pressed={target === tg} onClick={() => onTarget(tg)}>
                  {f("seeCustomers")}
                </Button>
                <Button size="sm" variant="outline" disabled title={f("campaignHint")}>
                  <SendIcon />
                  {f("campaign")}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <Card title={f("tasks")} subtitle={f("tasksHint")} testId="followup-tasks">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[50rem] text-sm [&_td]:whitespace-nowrap">
            <thead className="border-b text-muted-foreground">
              <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
                <th className="text-left">{f("col.task")}</th>
                <th className="text-left">{f("col.target")}</th>
                <th className="text-left">{f("col.owner")}</th>
                <th className="text-left">{f("col.due")}</th>
                <th className="text-left">{f("col.priority")}</th>
                <th className="text-left">{f("col.status")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {tasks.map((k) => (
                <tr key={k.id} className={`border-b last:border-0 ${k.status === "done" ? "text-muted-foreground" : ""}`} data-task={k.id}>
                  <td className={`px-2 py-2 font-semibold ${k.status === "done" ? "line-through" : ""}`}>{k.custom ? k.title : f(`task.${k.title}`)}</td>
                  <td className="px-2 py-2">
                    {f(`target.${k.target}.title`)} · {of(k.target).length}
                  </td>
                  <td className="px-2 py-2">{k.owner}</td>
                  <td className="px-2 py-2">{dmy(daysBefore(today, -k.dueInDays))}</td>
                  <td className="px-2 py-2">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${PRIORITY_TONE[k.priority]}`}>{f(`priority.${k.priority}`)}</span>
                  </td>
                  <td className="px-2 py-2">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONE[k.status]}`} data-status={k.status}>
                      {f(`status.${k.status}`)}
                    </span>
                  </td>
                  <td className="px-2 py-2 text-right">
                    {canEdit && (
                      <Button size="sm" variant="outline" onClick={() => onToggle(k.id)} data-testid={`task-toggle-${k.id}`}>
                        {k.status === "done" ? f("reopen") : f("finish")}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title={f("listTitle", { target: f(`target.${target}.title`).toLowerCase() })} subtitle={f("listHint", { count: list.length })} testId="followup-list">
        <div className="flex justify-end">
          <Button variant="outline" disabled title={t("soonStep")}>
            <DownloadIcon />
            {f("exportList")}
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[52rem] text-sm [&_td]:whitespace-nowrap">
            <thead className="border-b text-muted-foreground">
              <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
                <th className="text-left">{f("col.customer")}</th>
                <th className="text-left">{f("col.segment")}</th>
                <th className="text-left">{f("col.last")}</th>
                <th className="text-right">{f("col.revenue")}</th>
                <th className="text-left">{f("col.phone")}</th>
                <th className="text-left">{f("col.family")}</th>
                <th className="text-left">{f("col.consent")}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="border-b last:border-0" data-customer={c.code}>
                  <td className="px-2 py-2">
                    <button type="button" className="font-medium text-primary hover:underline" onClick={() => onOpen(c)}>
                      {c.name}
                    </button>
                    <div className="text-xs text-muted-foreground">{c.code}</div>
                  </td>
                  <td className="px-2 py-2">
                    <SegmentPill segment={segmentOf(c)} />
                  </td>
                  <td className="px-2 py-2">
                    <LastPurchase days={c.lastDays} today={today} limit={OLD_PURCHASE_DAYS} />
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">{units(c.revenue)}</td>
                  <td className="px-2 py-2">{c.phone || "—"}</td>
                  <td className="px-2 py-2">{c.visits ? c.family : "—"}</td>
                  <td className="px-2 py-2">{consents(c)}</td>
                </tr>
              ))}
              {!list.length && (
                <tr>
                  <td colSpan={7} className="px-2 py-6 text-center text-muted-foreground">
                    {f("empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
