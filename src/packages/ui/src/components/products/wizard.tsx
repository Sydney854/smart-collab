"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CameraIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, KeyboardIcon, PrinterIcon, ScanBarcodeIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { type FieldPath, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { type Genre, GENRES, type Product, VAT_RATES, DEFAULT_VAT, marginOf, unique } from "../../lib/products";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { DateField, money } from "./parts";

/** En-tête d'assistant : étapes numérotées, chacune cliquable, coche sur les étapes passées */
export function StepWizard({ steps, current, onStep, children, footer }: { steps: string[]; current: number; onStep: (i: number) => void; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-wrap gap-2">
        {steps.map((s, i) => (
          <li key={s} className="min-w-0 flex-1 basis-40">
            <button
              type="button"
              onClick={() => onStep(i)}
              aria-current={i === current ? "step" : undefined}
              className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm hover:bg-muted aria-[current=step]:border-primary aria-[current=step]:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i < current ? "bg-green text-on-strong" : i === current ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                {i < current ? <CheckIcon className="size-3.5" /> : i + 1}
              </span>
              <span className="truncate font-medium">{s}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="rounded-xl border bg-card p-4 shadow-card">{children}</div>
      <div className="flex flex-wrap items-center gap-2">{footer}</div>
    </div>
  );
}

const schema = z.object({
  name: z.string().trim().min(1),
  reference: z.string().trim(),
  barcode: z.string().trim(),
  category: z.string().min(1),
  subCategory: z.string(),
  genre: z.enum(GENRES as [Genre, ...Genre[]]),
  supplier: z.string().min(1),
  supply: z.enum(["firm", "consignment"]),
  unit: z.string().min(1),
  purchase: z.coerce.number<string | number>().min(0),
  sale: z.coerce.number<string | number>().positive(),
  vat: z.coerce.number<string | number>(),
  promo: z.coerce.number<string | number>().min(0),
  promoFrom: z.string(),
  promoTo: z.string(),
  threshold: z.coerce.number<string | number>().int().min(0),
  received: z.coerce.number<string | number>().int().min(0),
  receivedSite: z.coerce.number<string | number>().int().min(0),
  variants: z.array(z.string()),
});
export type NewProduct = z.output<typeof schema>;
type FormIn = z.input<typeof schema>;

const STEP_FIELDS: FieldPath<FormIn>[][] = [[], ["name", "category", "supplier", "supply", "unit"], ["purchase", "sale", "vat", "promo"], ["threshold", "received"]];
const VARIANT_CHOICES = ["S", "M", "L", "XL"];
const UNITS = ["piece", "pair", "lot", "kg", "liter"] as const;

/**
 * Création d'un produit en 4 étapes (écran universel) : scanner ou photographier, informations,
 * prix et marge (taux et coefficient calculés), stock et déclinaisons.
 */
export function ProductCreateWizard({ products, sites, nextReference, onCreate, onCancel }: { products: Product[]; sites: string[]; nextReference: string; onCreate: (p: NewProduct, print: boolean) => void; onCancel: () => void }) {
  const t = useTranslations("ui.products.create");
  const p = useTranslations("ui.products");
  const [step, setStep] = useState(0);
  const families = unique(products.map((x) => x.family));
  const suppliers = unique(products.map((x) => x.supplier));
  const form = useForm<FormIn, unknown, NewProduct>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", reference: nextReference, barcode: "", category: "", subCategory: "", genre: "none", supplier: "", supply: "firm", unit: "piece", purchase: "", sale: "", vat: DEFAULT_VAT, promo: 0, promoFrom: "", promoTo: "", threshold: 4, received: 0, receivedSite: 0, variants: [] },
    mode: "onTouched",
  });
  const { register, setValue, control, formState } = form;
  const v = useWatch({ control });
  const subFamilies = unique(products.filter((x) => x.family === v.category).map((x) => x.subFamily));
  const purchase = Number(v.purchase) || 0;
  const sale = Number(v.sale) || 0;
  const m = marginOf(purchase, sale, Number(v.vat));
  const err = (k: keyof FormIn) => (formState.errors[k] ? <span className="text-xs text-red-strong">{t(`errors.${k}`)}</span> : null);

  async function next() {
    if (await form.trigger(STEP_FIELDS[step])) setStep((s) => Math.min(3, s + 1));
  }
  function submit(print: boolean) {
    void form.handleSubmit(
      (values) => onCreate(values, print),
      (errors) => {
        const first = STEP_FIELDS.findIndex((fs) => fs.some((f) => f in errors));
        if (first >= 0) setStep(first);
      },
    )();
  }

  const label = (text: string, required?: boolean, children?: ReactNode) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">
        {text}
        {required && <span className="text-red-strong"> *</span>}
      </span>
      {children}
    </label>
  );
  const select = (name: "category" | "subCategory" | "genre" | "supplier" | "supply" | "unit" | "vat" | "receivedSite", options: [string, string][], placeholder?: string) => (
    <Select value={v[name] === undefined || v[name] === "" ? undefined : String(v[name])} onValueChange={(x) => setValue(name, x as never, { shouldValidate: true, shouldTouch: true })}>
      <SelectTrigger className="w-full" aria-invalid={Boolean(formState.errors[name])} aria-label={t(`fields.${name}`)}>
        <SelectValue placeholder={placeholder ?? t("choose")} />
      </SelectTrigger>
      <SelectContent>
        {options.map(([value, text]) => (
          <SelectItem key={value} value={value}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const steps = [t("steps.scan"), t("steps.info"), t("steps.prices"), t("steps.stock")];
  return (
    <StepWizard
      steps={steps}
      current={step}
      onStep={setStep}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            <XIcon />
            {t("cancel")}
          </Button>
          <span className="flex-1" />
          {step > 0 && (
            <Button variant="outline" onClick={() => setStep(step - 1)}>
              <ChevronLeftIcon />
              {t("back")}
            </Button>
          )}
          {step < 3 ? (
            <Button onClick={() => void next()}>
              {t("continue")}
              <ChevronRightIcon />
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => submit(true)}>
                <PrinterIcon />
                {t("createAndPrint")}
              </Button>
              <Button onClick={() => submit(false)}>
                <CheckIcon />
                {t("create")}
              </Button>
            </>
          )}
        </>
      }
    >
      {step === 0 && (
        <div className="flex flex-col items-center gap-4 rounded-xl border-2 border-dashed px-4 py-10 text-center">
          <ScanBarcodeIcon className="size-10 text-muted-foreground" />
          <p className="max-w-md text-sm text-muted-foreground">{t("scanHint")}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="outline" disabled title={p("later")}>
              <CameraIcon />
              {t("openCamera")}
            </Button>
            <Button onClick={() => setStep(1)}>
              <KeyboardIcon />
              {t("manual")}
            </Button>
          </div>
        </div>
      )}
      {step === 1 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {label(t("fields.name"), true, <><Input {...register("name")} aria-invalid={Boolean(formState.errors.name)} />{err("name")}</>)}
          {label(t("fields.reference"), false, <Input {...register("reference")} />)}
          {label(t("fields.barcode"), false, <Input {...register("barcode")} inputMode="numeric" />)}
          {label(t("fields.category"), true, <>{select("category", families.map((f) => [f, f]))}{err("category")}</>)}
          {label(t("fields.subCategory"), false, select("subCategory", subFamilies.map((f) => [f, f]), v.category ? undefined : t("chooseCategoryFirst")))}
          {label(t("fields.genre"), false, select("genre", GENRES.map((g) => [g, p(`genre.${g}`)])))}
          {label(t("fields.supplier"), true, <>{select("supplier", suppliers.map((s) => [s, p("fictitious", { name: s })]))}{err("supplier")}</>)}
          {label(t("fields.supply"), true, select("supply", [["firm", p("supply.firm")], ["consignment", p("supply.consignment")]]))}
          {label(t("fields.unit"), true, select("unit", UNITS.map((u) => [u, t(`units.${u}`)])))}
        </div>
      )}
      {step === 2 && (
        <div className="flex flex-col gap-4">
          <div className="grid items-stretch gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
            <div className="flex flex-col gap-1 rounded-lg border p-3">
              {label(t("fields.purchase"), false, <Input type="number" min={0} step={100} {...register("purchase")} />)}
            </div>
            <span className="self-center text-center text-muted-foreground">→</span>
            <div className="flex flex-col gap-2 rounded-lg border p-3">
              {label(t("fields.sale"), true, <><Input type="number" min={0} step={100} {...register("sale")} aria-invalid={Boolean(formState.errors.sale)} />{err("sale")}</>)}
              {label(t("fields.vat"), false, select("vat", VAT_RATES.map((r) => [String(r), r === 0 ? t("exempt") : `${r} %`])))}
            </div>
            <span className="self-center text-center text-muted-foreground">=</span>
            <div className={`flex flex-col justify-center gap-1 rounded-lg p-3 ${m.unit < 0 ? "bg-red-l text-red-strong" : "bg-green-l text-green-strong"}`} data-testid="margin-box">
              <span className="text-xs">{t("marginHt")}</span>
              <b className="text-xl tabular-nums">{purchase && sale ? money(m.unit) : "—"}</b>
              <span className="text-xs">
                {t("rate")} {purchase && sale ? `${m.rate} %` : "—"} · {t("coefficient")} {purchase && sale ? `× ${m.coefficient.toFixed(2).replace(".", ",")}` : "—"}
              </span>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {label(t("fields.promo"), false, <Input type="number" min={0} step={100} {...register("promo")} />)}
            {label(t("fields.promoFrom"), false, <DateField value={v.promoFrom ?? ""} max={v.promoTo || undefined} label={t("fields.promoFrom")} className="w-full" onChange={(d) => setValue("promoFrom", d, { shouldTouch: true })} />)}
            {label(t("fields.promoTo"), false, <DateField value={v.promoTo ?? ""} min={v.promoFrom || undefined} label={t("fields.promoTo")} className="w-full" onChange={(d) => setValue("promoTo", d, { shouldTouch: true })} />)}
          </div>
          <p className="text-xs text-muted-foreground">{t("calculated")}</p>
        </div>
      )}
      {step === 3 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {label(t("fields.threshold"), false, <Input type="number" min={0} {...register("threshold")} />)}
          <div className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{t("fields.received")}</span>
            <div className="flex gap-2">
              <Input type="number" min={0} {...register("received")} aria-label={t("fields.received")} />
              {sites.length > 1 && select("receivedSite", sites.map((s, i) => [String(i), s]))}
            </div>
            <span className="text-xs text-muted-foreground">{t("openingHint")}</span>
          </div>
          <div className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="font-medium">{t("fields.variants")}</span>
            <div className="flex flex-wrap gap-1.5">
              {VARIANT_CHOICES.map((x) => {
                const on = (v.variants ?? []).includes(x);
                return (
                  <button
                    key={x}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setValue("variants", on ? (v.variants ?? []).filter((y) => y !== x) : [...(v.variants ?? []), x])}
                    className="rounded-full border px-3 py-1 text-xs font-medium aria-pressed:border-primary aria-pressed:bg-primary/15"
                  >
                    {p("size", { v: x })}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </StepWizard>
  );
}
