"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CameraIcon, CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ImageUpIcon, PlusIcon, PrinterIcon, Trash2Icon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useId, useState } from "react";
import { type UseFormReturn, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { type Genre, GENRES, type Product, type ProductCreationKind, VAT_RATES, DEFAULT_VAT, marginOf, unique } from "../../lib/products";
import { formatMoney } from "../../format";
import { useToast } from "../Toast";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { DateField, ProductThumb, money, useProductsData } from "./parts";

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

export const PRODUCT_UNITS = ["piece", "pair", "lot", "meter", "kg", "liter"] as const;

/**
 * Déclinaison saisie librement : attribut (Taille, Couleur…), valeur et quantité exprimée dans l'unité du produit
 * (ex. 1,5 pour un litre). Ce n'est pas du stock : le stock de départ entre par un mouvement d'ouverture.
 */
const variantSchema = z.object({ name: z.string().max(40), value: z.string().max(40), qty: z.string().trim().regex(/^$|^\d+([.,]\d+)?$/) });
export type VariantRow = z.output<typeof variantSchema>;

const fields = z.object({
  name: z.string().trim().min(1),
  reference: z.string().trim(),
  category: z.string().min(1),
  subCategory: z.string(),
  genre: z.enum(GENRES as [Genre, ...Genre[]]),
  supplier: z.string().min(1),
  supply: z.enum(["firm", "consignment"]),
  description: z.string(),
  unit: z.string().min(1),
  // Prix d'achat obligatoire (décision du 13/12/2026)
  purchase: z.coerce.number<string | number>().positive(),
  coefficient: z.string(),
  coefAdjusted: z.boolean(),
  sale: z.coerce.number<string | number>().positive(),
  vat: z.coerce.number<string | number>(),
  promo: z.coerce.number<string | number>().min(0),
  promoFrom: z.string(),
  promoTo: z.string(),
  threshold: z.coerce.number<string | number>().int().min(0),
  /** Stock maximum (facultatif) : au-dessus, le produit est signalé en surstock */
  maxStock: z.string().trim().regex(/^$|^\d+$/),
  received: z.coerce.number<string | number>().int().min(0),
  receivedSite: z.coerce.number<string | number>().int().min(0),
  variants: z.array(variantSchema),
  status: z.enum(["active", "draft"]),
});
const maxOk = (x: { maxStock: string; threshold: number }) => x.maxStock === "" || Number(x.maxStock) >= x.threshold;
const schema = fields.refine(maxOk, { path: ["maxStock"] });
/** Sans le droit de voir le coût, le prix d'achat n'est ni affiché ni demandé (il reste à 0, saisi plus tard par un responsable) */
const schemaCostHidden = fields.extend({ purchase: z.coerce.number<string | number>().min(0) }).refine(maxOk, { path: ["maxStock"] });
export type NewProduct = z.output<typeof schema>;
type FormIn = z.input<typeof schema>;
type Form = UseFormReturn<FormIn, unknown, NewProduct>;

/** Texte d'une déclinaison pour la fiche : « Taille : M », suivi de la quantité dans l'unité du produit si elle est saisie */
export function variantLabel(v: VariantRow, productUnit: string, unitName: (u: string) => string): string {
  const base = v.name.trim() ? `${v.name.trim()} : ${v.value.trim()}` : v.value.trim();
  const qty = v.qty.trim();
  return qty ? `${base} · ${qty} ${unitName(productUnit).toLowerCase()}` : base;
}

const round100 = (x: number) => Math.round(x / 100) * 100;
const STEP_FIELDS: (keyof FormIn)[][] = [[], ["name", "category", "supplier", "unit"], ["purchase", "sale", "vat", "promo"], ["threshold", "maxStock", "received"]];

type Props = {
  kind: ProductCreationKind;
  products: Product[];
  sites: string[];
  nextReference: string;
  /** Codes-barres prévus pour les déclinaisons (un par ligne), attribués à l'enregistrement */
  variantBarcode: (i: number) => string;
  company: string;
  today: string;
  onCreate: (p: NewProduct, print: boolean) => void;
  onCancel: () => void;
  /**
   * Vraies données : listes de l'entreprise, et saisie libre d'une nouvelle famille, sous-famille ou d'un
   * nouveau fournisseur (une entreprise qui démarre n'en a aucun). Sans ce réglage : listes tirées des produits fictifs.
   */
  choices?: ProductChoices;
};
export type ProductChoices = { families: string[]; subFamilies: Record<string, string[]>; suppliers: string[] };

/**
 * Création d'un produit (8e tour), 3 façons au choix de l'administrateur (Paramètres → Personnalisation) :
 * assistant en 4 étapes, écran court avec aperçu en direct, page complète (par défaut).
 * Mêmes cases partout ; le code-barres n'est pas saisi, il est attribué à l'enregistrement.
 */
export function ProductCreate(props: Props) {
  const { costHidden } = useProductsData();
  const form = useForm<FormIn, unknown, NewProduct>({
    resolver: zodResolver(costHidden ? schemaCostHidden : schema),
    defaultValues: {
      name: "",
      reference: props.nextReference,
      category: "",
      subCategory: "",
      genre: "none",
      supplier: "",
      supply: "firm",
      description: "",
      unit: "piece",
      purchase: "",
      coefficient: "",
      coefAdjusted: false,
      sale: "",
      vat: DEFAULT_VAT,
      promo: 0,
      promoFrom: "",
      promoTo: "",
      threshold: 4,
      maxStock: "",
      received: 0,
      receivedSite: 0,
      variants: [],
      status: "active",
    },
    mode: "onTouched",
  });
  if (props.kind === "wizard") return <WizardLayout form={form} {...props} />;
  if (props.kind === "short") return <ShortLayout form={form} {...props} />;
  return <PageLayout form={form} {...props} />;
}

/* ------------------------------------------------------------------ */
/* Cases communes                                                      */
/* ------------------------------------------------------------------ */

function useFields(form: Form, products: Product[], variantBarcode: (i: number) => string, choices?: ProductChoices) {
  const t = useTranslations("ui.products.create");
  const p = useTranslations("ui.products");
  const { costHidden } = useProductsData();
  const { register, setValue, control, formState } = form;
  const v = useWatch({ control });
  const families = choices ? choices.families : unique(products.map((x) => x.family));
  const suppliers = choices ? choices.suppliers : unique(products.map((x) => x.supplier));
  const subFamilies = choices ? (choices.subFamilies[v.category ?? ""] ?? []) : unique(products.filter((x) => x.family === v.category).map((x) => x.subFamily));
  const listId = useId();
  /** Saisie libre avec propositions (vraies données) : on choisit dans la liste ou on tape un nouveau nom */
  const free = (name: "category" | "subCategory" | "supplier", options: string[]) => (
    <>
      <Input
        {...register(name, {
          onChange: () => {
            if (name === "category") setValue("subCategory", "");
          },
        })}
        list={`${listId}-${name}`}
        autoComplete="off"
        placeholder={t("chooseOrType")}
        aria-invalid={Boolean(formState.errors[name])}
        aria-label={t(`fields.${name}`)}
        data-field={name}
      />
      <datalist id={`${listId}-${name}`}>
        {options.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </>
  );
  const purchase = Number(v.purchase) || 0;
  const sale = Number(v.sale) || 0;
  const m = marginOf(purchase, sale, Number(v.vat));
  const known = purchase > 0 && sale > 0;
  const unitName = (u: string) => (PRODUCT_UNITS as readonly string[]).includes(u) ? t(`units.${u}`) : u;
  const err = (k: keyof FormIn) => (formState.errors[k] ? <span className="text-xs text-red-strong">{t(`errors.${k}`)}</span> : null);

  const label = (text: string, required: boolean, children: ReactNode, hint?: string, wide?: boolean) => (
    <label className={`flex flex-col gap-1 text-sm ${wide ? "sm:col-span-2" : ""}`}>
      <span className="font-medium">
        {text}
        {required && <span className="text-red-strong"> *</span>}
      </span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
  const select = (name: "category" | "subCategory" | "genre" | "supplier" | "supply" | "unit" | "vat" | "receivedSite" | "status", options: [string, string][], placeholder?: string) => (
    <Select
      value={v[name] === undefined || v[name] === "" ? undefined : String(v[name])}
      onValueChange={(x) => {
        setValue(name, x as never, { shouldValidate: true, shouldTouch: true });
        // La sous-catégorie dépend de la catégorie
        if (name === "category") setValue("subCategory", "");
      }}
    >
      <SelectTrigger className="w-full" aria-invalid={Boolean(formState.errors[name])} aria-label={t(`fields.${name}`)} data-field={name}>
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
  const money0 = (n: number) => (known ? money(n) : "—");

  /** Prix d'achat, coefficient (calculé ou ajusté), prix de vente, TVA, marge HT et taux */
  const coefShown = v.coefAdjusted ? (v.coefficient ?? "") : known ? (sale / purchase).toFixed(2) : "";
  const prices = (
    <div className="grid gap-3 sm:grid-cols-3" data-testid="price-fields">
      {!costHidden && label(
        t("fields.purchase"),
        true,
        <>
        <Input
          type="number"
          min={0}
          step={100}
          {...register("purchase", {
            onChange: (e) => {
              const pa = Number(e.target.value) || 0;
              const k = Number(v.coefficient) || 0;
              if (v.coefAdjusted && pa > 0 && k > 0) setValue("sale", round100(pa * k), { shouldValidate: true });
            },
          })}
          aria-invalid={Boolean(formState.errors.purchase)}
        />
        {err("purchase")}
        </>,
        t("inFcfa"),
      )}
      {!costHidden && (
      <label className="flex flex-col gap-1 text-sm">
        <span className="flex items-center gap-1.5 font-medium">
          {t("coefficient")}
          <span className={`rounded-full px-1.5 text-[11px] font-semibold ${v.coefAdjusted ? "bg-amber-l text-amber" : "bg-blue-l text-blue"}`} data-testid="coef-tag">
            {v.coefAdjusted ? t("coefAdjusted") : t("coefAuto")}
          </span>
        </span>
        <Input
          type="number"
          min={0}
          step={0.05}
          value={coefShown}
          aria-label={t("coefficient")}
          data-field="coefficient"
          onChange={(e) => {
            const k = e.target.value;
            setValue("coefficient", k);
            setValue("coefAdjusted", true);
            if (purchase > 0 && Number(k) > 0) setValue("sale", round100(purchase * Number(k)), { shouldValidate: true });
          }}
        />
        <span className="text-xs text-muted-foreground">{t("coefHint")}</span>
      </label>
      )}
      {label(
        t("fields.sale"),
        true,
        <>
          <Input
            type="number"
            min={0}
            step={100}
            aria-invalid={Boolean(formState.errors.sale)}
            {...register("sale", {
              onChange: () => {
                setValue("coefAdjusted", false);
                setValue("coefficient", "");
              },
            })}
          />
          {err("sale")}
        </>,
        t("inFcfa"),
      )}
      {label(t("fields.vat"), false, select("vat", VAT_RATES.map((r) => [String(r), r === 0 ? t("exempt") : `${r} %`])))}
      {!costHidden && (
      <>
      <div className="flex flex-col gap-1 text-sm">
        <span className="font-medium">{t("marginHt")}</span>
        <span className={`flex h-9 items-center rounded-md px-3 font-semibold tabular-nums ${!known ? "bg-muted text-muted-foreground" : m.unit < 0 ? "bg-red-l text-red-strong" : "bg-green-l text-green-strong"}`} data-testid="margin-box">
          {money0(m.unit)}
        </span>
        <span className="text-xs text-muted-foreground">{t("marginHint")}</span>
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <span className="font-medium">{t("rate")}</span>
        <span className="flex h-9 items-center rounded-md bg-muted px-3 font-semibold tabular-nums" data-testid="rate-box">
          {known ? `${m.rate} %` : "—"}
        </span>
        <span className="text-xs text-muted-foreground">{t("rateHint")}</span>
      </div>
      </>
      )}
    </div>
  );

  /** Prix promotionnel et sa période (dates à venir permises) */
  const promo = (
    <div className="grid gap-3 sm:grid-cols-3">
      {label(t("fields.promo"), false, <Input type="number" min={0} step={100} {...register("promo")} />, t("promoHint"))}
      <div className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span className="font-medium">{t("promoPeriod")}</span>
        <div className="grid grid-cols-2 gap-2">
          <DateField future value={v.promoFrom ?? ""} max={v.promoTo || undefined} label={t("fields.promoFrom")} testId="promo-from" onChange={(d) => setValue("promoFrom", d, { shouldTouch: true })} />
          <DateField future value={v.promoTo ?? ""} min={v.promoFrom || undefined} label={t("fields.promoTo")} testId="promo-to" onChange={(d) => setValue("promoTo", d, { shouldTouch: true })} />
        </div>
        <span className="text-xs text-muted-foreground">{t("promoPeriodHint")}</span>
      </div>
    </div>
  );

  const name = label(t("fields.name"), true, <><Input {...register("name")} aria-invalid={Boolean(formState.errors.name)} />{err("name")}</>, undefined, true);
  const reference = label(t("fields.reference"), false, <Input {...register("reference")} />, t("referenceHint"));
  // Code-barres du produit seulement sans déclinaison : sinon chaque ligne de déclinaison porte le sien (13/12/2026)
  const barcode = (v.variants?.length ?? 0) > 0 ? null : label(t("fields.barcode"), false, <Input readOnly disabled placeholder={t("barcodeAuto")} aria-label={t("fields.barcode")} />, t("barcodeHint"));
  const category = label(t("fields.category"), true, <>{choices ? free("category", families) : select("category", families.map((f) => [f, f]))}{err("category")}</>);
  const subCategory = label(t("fields.subCategory"), false, choices ? free("subCategory", subFamilies) : select("subCategory", subFamilies.map((f) => [f, f]), v.category ? undefined : t("chooseCategoryFirst")));
  const genre = label(t("fields.genre"), false, select("genre", GENRES.map((g) => [g, p(`genre.${g}`)])));
  const supplier = label(t("fields.supplier"), true, <>{choices ? free("supplier", suppliers) : select("supplier", suppliers.map((s) => [s, p("fictitious", { name: s })]))}{err("supplier")}</>);
  const supply = label(t("fields.supply"), false, select("supply", [["firm", p("supply.firm")], ["consignment", p("supply.consignment")]]));
  const description = label(t("fields.description"), false, <Textarea rows={2} placeholder={t("optional")} {...register("description")} />, undefined, true);
  const threshold = (
    <>
      {label(t("fields.threshold"), false, <Input type="number" min={0} {...register("threshold")} />, t("thresholdHint"))}
      {label(t("fields.maxStock"), false, <><Input type="number" min={0} placeholder={t("optional")} {...register("maxStock")} aria-invalid={Boolean(formState.errors.maxStock)} />{err("maxStock")}</>, t("maxStockHint"))}
    </>
  );
  const unitAndVariants = <UnitVariants form={form} select={select} variantBarcode={variantBarcode} />;
  return { t, v, sale, prices, promo, name, reference, barcode, category, subCategory, genre, supplier, supply, description, threshold, unitAndVariants, select, label, register, unitName };
}

/**
 * Unité et déclinaisons dans le même bloc (demande du 8e tour, revue le 13/12/2026) : « Ajouter une déclinaison »
 * ajoute une ligne modifiable (attribut, valeur, quantité dans l'unité du produit) avec son code-barres sur la même ligne.
 * Les exemples affichés dans les cases suivent l'unité choisie.
 */
function UnitVariants({ form, select, variantBarcode }: { form: Form; select: (name: "unit", options: [string, string][]) => ReactNode; variantBarcode: (i: number) => string }) {
  const t = useTranslations("ui.products.create");
  const { setValue, control } = form;
  const unit = useWatch({ control, name: "unit" });
  const rows = (useWatch({ control, name: "variants" }) ?? []) as VariantRow[];
  const set = (next: VariantRow[]) => setValue("variants", next, { shouldTouch: true });
  const patch = (i: number, p: Partial<VariantRow>) => set(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const known = (PRODUCT_UNITS as readonly string[]).includes(unit);
  const hint = (k: "name" | "value" | "qty") => t(`variantHints.${known ? unit : "piece"}.${k}`);
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3 sm:col-span-2" data-testid="unit-variants">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">
            {t("fields.unit")}
            <span className="text-red-strong"> *</span>
          </span>
          {select("unit", PRODUCT_UNITS.map((u) => [u, t(`units.${u}`)]))}
          <span className="text-xs text-muted-foreground">{t("unitHint")}</span>
        </label>
      </div>
      <span className="mt-1 text-sm font-medium">{t("fields.variants")}</span>
      {rows.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label={t("fields.variants")}>
          {rows.map((r, i) => (
            <li key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 sm:grid-cols-[1fr_1fr_11rem_auto]" data-variant={i}>
              <label className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                {t("variantName")}
                <Input value={r.name} placeholder={hint("name")} onChange={(e) => patch(i, { name: e.target.value })} aria-label={`${t("variantName")} ${i + 1}`} />
              </label>
              <label className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                {t("variantValue")}
                <Input value={r.value} placeholder={hint("value")} onChange={(e) => patch(i, { value: e.target.value })} aria-label={`${t("variantValue")} ${i + 1}`} />
              </label>
              {/* Pas de quantité ici : elle entre par le bon de livraison (retour du 13/12/2026) */}
              <label className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                {t("fields.barcode")}
                <Input readOnly tabIndex={-1} value={variantBarcode(i)} className="bg-muted font-mono tabular-nums" aria-label={`${t("fields.barcode")} ${i + 1}`} data-testid="variant-barcode" />
              </label>
              <Button type="button" size="icon" variant="ghost" className="row-start-1 self-end sm:row-start-auto" aria-label={t("removeVariant", { n: i + 1 })} onClick={() => set(rows.filter((_, j) => j !== i))}>
                <Trash2Icon />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div>
        <Button type="button" size="sm" variant="outline" data-testid="add-variant" onClick={() => set([...rows, { name: rows.at(-1)?.name ?? "", value: "", qty: "" }])}>
          <PlusIcon />
          {t("addVariant")}
        </Button>
      </div>
      <span className="text-xs text-muted-foreground">{t("variantsHint")}</span>
    </div>
  );
}

function useSubmit(form: Form, onCreate: Props["onCreate"], onInvalid?: (fields: string[]) => void) {
  return (print: boolean) =>
    void form.handleSubmit(
      (values) => onCreate(values, print),
      (errors) => onInvalid?.(Object.keys(errors)),
    )();
}

function Head({ title, hint, children }: { title: string; hint: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="mr-auto min-w-0">
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {children}
    </div>
  );
}
const Card = ({ title, children, testId }: { title?: string; children: ReactNode; testId?: string }) => (
  <section className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-card" data-testid={testId}>
    {title && <h3 className="font-semibold">{title}</h3>}
    {children}
  </section>
);

/* ------------------------------------------------------------------ */
/* Option 1 : assistant en 4 étapes                                    */
/* ------------------------------------------------------------------ */

function WizardLayout({ form, products, variantBarcode, sites, onCreate, onCancel, choices }: Props & { form: Form }) {
  const f = useFields(form, products, variantBarcode, choices);
  const { t } = f;
  const [step, setStep] = useState(0);
  const submit = useSubmit(form, onCreate, (fields) => {
    const first = STEP_FIELDS.findIndex((fs) => fs.some((x) => fields.includes(x)));
    if (first >= 0) setStep(first);
  });
  async function next() {
    if (await form.trigger(STEP_FIELDS[step])) setStep((s) => Math.min(3, s + 1));
  }
  const steps = [t("steps.photo"), t("steps.info"), t("steps.prices"), t("steps.stock")];
  return (
    <div className="flex flex-col gap-3" data-testid="create-wizard" data-create="wizard">
      <Head title={t("title")} hint={t("wizardHint")}>
        <Button variant="outline" onClick={onCancel}>
          <XIcon />
          {t("cancel")}
        </Button>
      </Head>
      <StepWizard
        steps={steps}
        current={step}
        onStep={setStep}
        footer={
          <>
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
          <div className="flex flex-col gap-3">
            <div className="flex flex-col items-center gap-4 rounded-xl border-2 border-dashed px-4 py-10 text-center">
              <CameraIcon className="size-10 text-muted-foreground" />
              <b>{t("photoTitle")}</b>
              <p className="max-w-md text-sm text-muted-foreground">{t("photoHint")}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <PhotoPicker />
                <Button variant="outline" onClick={() => setStep(1)}>
                  {t("withoutPhoto")}
                  <ChevronRightIcon />
                </Button>
              </div>
            </div>
            <p className="rounded-lg bg-blue-l px-3 py-2 text-xs text-blue">{t("barcodeInfo")}</p>
          </div>
        )}
        {step === 1 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {f.name}
            {f.reference}
            {f.barcode}
            {f.category}
            {f.subCategory}
            {f.supplier}
            {f.supply}
            {f.genre}
            {f.description}
          </div>
        )}
        {step === 2 && (
          <div className="flex flex-col gap-4">
            {f.prices}
            <h4 className="font-semibold">{t("promoTitle")}</h4>
            {f.promo}
          </div>
        )}
        {step === 3 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {f.threshold}
            <div className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{t("fields.received")}</span>
              <div className="flex gap-2">
                <Input type="number" min={0} {...f.register("received")} aria-label={t("fields.received")} />
                {sites.length > 1 && f.select("receivedSite", sites.map((s, i) => [String(i), s]))}
              </div>
              <span className="text-xs text-muted-foreground">{t("openingHint")}</span>
            </div>
            {f.unitAndVariants}
          </div>
        )}
      </StepWizard>
    </div>
  );
}

/** Photo du produit : choisie sur l'appareil, montrée ici seulement (démonstration, rien n'est envoyé) */
function PhotoPicker({ drop }: { drop?: boolean }) {
  const t = useTranslations("ui.products.create");
  const id = useId();
  const [url, setUrl] = useState("");
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  const input = (
    <input
      id={id}
      type="file"
      accept="image/*"
      className="sr-only"
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) setUrl(URL.createObjectURL(file));
      }}
    />
  );
  if (!drop)
    return (
      <>
        {input}
        <Button asChild>
          <label htmlFor={id} className="cursor-pointer">
            <ImageUpIcon />
            {t("choosePhoto")}
          </label>
        </Button>
      </>
    );
  return (
    <label htmlFor={id} className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border-2 border-dashed text-center text-sm text-muted-foreground hover:bg-muted/50" data-testid="photo-drop">
      {input}
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={t("photoAlt")} className="size-full object-cover" />
      ) : (
        <>
          <ImageUpIcon className="size-8" />
          {t("dropPhoto")}
        </>
      )}
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Option 2 : écran court avec aperçu en direct                        */
/* ------------------------------------------------------------------ */

function ShortLayout({ form, products, variantBarcode, nextReference, company, today, onCreate, onCancel, choices }: Props & { form: Form }) {
  const f = useFields(form, products, variantBarcode, choices);
  const { t, v } = f;
  const toast = useToast();
  const [more, setMore] = useState(false);
  const submit = useSubmit(form, onCreate, (fields) => {
    if (fields.some((x) => ["unit", "threshold", "maxStock", "promo"].includes(x))) setMore(true);
  });
  // Doublon possible : un produit existant qui partage un mot de la désignation
  const words = (v.name ?? "").toLowerCase().split(/\s+/).filter((w) => w.length >= 4);
  const duplicate = words.length ? products.find((x) => words.some((w) => x.name.toLowerCase().includes(w))) : undefined;
  const fake = { ...products[0], id: 0, name: v.name || t("previewName"), family: v.category || "—", hue: 3 } as Product;
  const dd = today.split("-").reverse().join("/");
  return (
    <div
      className="flex flex-col gap-3"
      data-testid="create-short"
      data-create="short"
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          submit(false);
        }
      }}
    >
      <Head title={t("title")} hint={t("shortHint")}>
        <Button variant="outline" onClick={onCancel}>
          <XIcon />
          {t("cancel")}
        </Button>
        <Button onClick={() => submit(false)}>
          <CheckIcon />
          {t("createShort")}
          <kbd className="ml-1 rounded border border-current/30 px-1 text-[10px] opacity-80">{t("ctrlEnter")}</kbd>
        </Button>
      </Head>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <Card>
          <div className="grid gap-3 sm:grid-cols-2">
            {f.name}
            {f.category}
            {f.subCategory}
            {f.supplier}
          </div>
          <h4 className="font-semibold">{t("steps.prices")}</h4>
          {f.prices}
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex items-center gap-1 self-start rounded-md py-1 text-sm font-semibold text-blue hover:underline" data-testid="more-options">
            {more ? <ChevronDownIcon className="size-4" /> : <ChevronRightIcon className="size-4" />}
            {t("moreOptions")}
          </button>
          {more && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {f.barcode}
                {f.threshold}
                {f.reference}
                {f.supply}
                {f.genre}
                {f.unitAndVariants}
              </div>
              <h4 className="font-semibold">{t("promoTitle")}</h4>
              {f.promo}
            </>
          )}
          <p className="rounded-lg bg-blue-l px-3 py-2 text-xs text-blue">{t("shortInfo")}</p>
        </Card>
        <div className="flex flex-col gap-4">
          <Card title={t("livePreview")} testId="live-preview">
            <p className="-mt-2 text-xs text-muted-foreground">{t("livePreviewHint")}</p>
            <div className="flex items-center gap-2.5 rounded-lg border p-2">
              <ProductThumb product={fake} size="sm" />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-sm">{fake.name}</b>
                <span className="text-xs text-muted-foreground">
                  {v.reference || nextReference} · {fake.family}
                </span>
              </span>
              <b className="text-sm tabular-nums">{f.sale ? money(f.sale) : "—"}</b>
            </div>
            <div className="flex w-52 flex-col gap-0.5 rounded-md border bg-card p-2 text-[10px] text-foreground">
              <b className="uppercase">{company}</b>
              <span className="truncate">{fake.name}</span>
              <span aria-hidden className="my-1 h-6 bg-[repeating-linear-gradient(90deg,currentColor_0_1px,transparent_1px_3px,currentColor_3px_5px,transparent_5px_6px)]" />
              <span className="flex justify-between">
                <span>{dd}</span>
                <b className="text-xs">{f.sale ? formatMoney(f.sale, "F") : "—"}</b>
              </span>
            </div>
          </Card>
          {duplicate && (
            <Card title={t("duplicate")} testId="duplicate">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 text-sm">
                  <b className="block truncate">{duplicate.name}</b>
                  <span className="text-xs text-muted-foreground">
                    {duplicate.code} · {duplicate.supplier === v.supplier ? t("sameSupplier") : duplicate.family}
                  </span>
                </span>
                <Button size="sm" variant="outline" onClick={() => toast.info(t("asVariant", { code: duplicate.code }))}>
                  {t("createVariant")}
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Option 3 : page complète (par défaut)                               */
/* ------------------------------------------------------------------ */

function PageLayout({ form, products, variantBarcode, onCreate, onCancel, choices }: Props & { form: Form }) {
  const f = useFields(form, products, variantBarcode, choices);
  const { t } = f;
  const p = useTranslations("ui.products");
  const submit = useSubmit(form, onCreate);
  return (
    <div className="flex flex-col gap-3" data-testid="create-page" data-create="page">
      <nav aria-label={p("breadcrumb")} className="flex items-center gap-1 text-sm text-muted-foreground">
        <button type="button" onClick={onCancel} className="hover:text-foreground hover:underline">
          {p("nav.catalog")}
        </button>
        <ChevronRightIcon className="size-3.5" />
        <span className="text-foreground">{t("newCrumb")}</span>
      </nav>
      <Head title={t("title")} hint={t("pageHint")}>
        <Button variant="outline" onClick={onCancel}>
          <XIcon />
          {t("cancel")}
        </Button>
        <Button onClick={() => submit(false)}>
          <CheckIcon />
          {t("save")}
        </Button>
      </Head>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_18rem]">
        <div className="flex flex-col gap-4">
          <Card title={t("basics")}>
            <div className="grid gap-3 sm:grid-cols-2">
              {f.name}
              {f.reference}
              {f.barcode}
              {f.category}
              {f.subCategory}
              {f.supplier}
              {f.supply}
              {f.genre}
              {f.description}
            </div>
          </Card>
          <Card title={t("steps.prices")}>{f.prices}</Card>
          <Card title={t("promoTitle")}>{f.promo}</Card>
          <Card title={t("steps.stock")}>
            <div className="grid gap-3 sm:grid-cols-2">
              {f.threshold}
              {f.unitAndVariants}
            </div>
            <p className="rounded-lg bg-blue-l px-3 py-2 text-xs text-blue">{t("openingInfo")}</p>
          </Card>
        </div>
        <div className="flex flex-col gap-4">
          <Card title={t("photo")}>
            <PhotoPicker drop />
          </Card>
          <Card title={t("fields.status")}>
            {f.select("status", [
              ["active", t("statusActive")],
              ["draft", t("statusDraft")],
            ])}
          </Card>
        </div>
      </div>
    </div>
  );
}
