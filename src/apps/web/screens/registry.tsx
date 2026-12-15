"use client";

import type { ScreenDef } from "@smart-collab/ui";
import {
  AppWindowIcon,
  BoxesIcon,
  ComponentIcon,
  ContactRoundIcon,
  FactoryIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  PaletteIcon,
  ScrollTextIcon,
  ReceiptIcon,
  SettingsIcon,
  ShieldCheckIcon,
  StoreIcon,
  UsersIcon,
  TruckIcon,
  WalletIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useCan, useInstalled } from "@/lib/permissions";
import { AppStoreScreen } from "./AppStoreScreen";
import { ComponentsScreen } from "./ComponentsScreen";
import { CustomersScreen } from "./customers/CustomersScreen";
import { DashboardScreen } from "./DashboardScreen";
import { PlannedScreen } from "./PlannedScreen";
import { ProductsScreen } from "./products/ProductsScreen";
import { SettingsScreen } from "./SettingsScreen";
import { SuppliersScreen } from "./suppliers/SuppliersScreen";
import { requestSettingsPage } from "./settings/SettingsNav";
import { SetupWizardScreen } from "./SetupWizardScreen";

/** Lot prévu pour chaque module de démonstration (02_SPECIFICATIONS/13_PLAN_LOTS.md). */
const PLANNED = { sales: 5, stock: 2, purchases: 4, pos: 3, finance: 7 } as const;

/**
 * Écrans de l'application de démonstration. Chaque écran est écrit une fois et
 * affiché par le cadre en page (mode Liste) ou en fenêtre (mode Mosaïque).
 * `icon` : Lucide (menu, onglets, fenêtres) ; `moduleIcon` : icône illustrée des tuiles.
 */
/** Droit nécessaire ; une liste veut dire « l'un de ces droits suffit » */
type GatedScreen = ScreenDef & { needs?: string | string[] };

/** Paramètres : un droit sur l'une de ses rubriques suffit (décisions du 03/12 et du 05/12) */
const SETTINGS_NEEDS = ["core.settings.view", "core.users.view", "core.roles.view", "core.audit.view"];

/** Droit nécessaire pour voir un écran (sert aussi à proposer la première fenêtre d'un profil) */
export const SCREEN_NEEDS: Record<string, string | string[]> = { apps: "core.apps.view", settings: SETTINGS_NEEDS, people: "core.users.view", roles: "core.roles.view", audit: "core.audit.view", personalization: "core.settings.view", suppliers: "partners.view", customers: "partners.view" };

export function useScreens(): ScreenDef[] {
  const t = useTranslations("apps");
  const d = useTranslations("screens.descriptions");
  const can = useCan();
  const installed = useInstalled();
  return useMemo(() => {
    const planned = (key: keyof typeof PLANNED) =>
      function Planned() {
        return <PlannedScreen name={t(key)} lot={PLANNED[key]} />;
      };
    const list: GatedScreen[] = [
      { key: "dashboard", label: t("dashboard"), description: d("dashboard"), icon: <LayoutDashboardIcon />, moduleIcon: "dashboard", render: () => <DashboardScreen /> },
      { key: "sales", label: t("sales"), description: d("sales"), icon: <ReceiptIcon />, moduleIcon: "sales", render: planned("sales"), app: "sales" },
      { key: "stock", label: t("stock"), description: d("stock"), icon: <BoxesIcon />, moduleIcon: "stock", render: () => <ProductsScreen />, app: "inventory" },
      // Fournisseurs (lot 2, étape 2) : caissier et vendeur n'y ont pas accès (droit partners.view)
      { key: "suppliers", label: t("suppliers"), description: d("suppliers"), icon: <FactoryIcon />, moduleIcon: "partners", render: () => <SuppliersScreen />, app: "partners", needs: "partners.view" },
      // Clients (lot 2, étape 3) : réservé à partners.view tant que les marges ne sont pas masquées (caissier et vendeur au branchement)
      { key: "customers", label: t("customers"), description: d("customers"), icon: <ContactRoundIcon />, moduleIcon: "crm", render: () => <CustomersScreen />, app: "partners", needs: "partners.view" },
      { key: "purchases", label: t("purchases"), description: d("purchases"), icon: <TruckIcon />, moduleIcon: "purchases", render: planned("purchases"), app: "purchase" },
      { key: "pos", label: t("pos"), description: d("pos"), icon: <StoreIcon />, moduleIcon: "pos", render: planned("pos"), app: "pos" },
      { key: "finance", label: t("finance"), description: d("finance"), icon: <WalletIcon />, moduleIcon: "finance", render: planned("finance"), app: "finance" },
      { key: "apps", label: t("apps"), description: d("apps"), icon: <AppWindowIcon />, moduleIcon: "apps", render: () => <AppStoreScreen />, needs: "core.apps.view" },
      { key: "settings", label: t("settings"), description: d("settings"), icon: <SettingsIcon />, moduleIcon: "settings", render: () => <SettingsScreen />,
        // Décisions du 03/12 et du 05/12 : un droit sur une rubrique suffit (ex. Journal d'audit donné à un autre profil) ;
        // Paramètres ne montre alors que les tuiles permises, et le serveur vérifie chaque action
        needs: SETTINGS_NEEDS },
      // Rubriques de Paramètres (décisions G5 et du 05/12/2026) : ni menu, ni tuile ; leur adresse, la recherche et les actions
      // rapides ouvrent la fenêtre Paramètres sur la rubrique, jamais une fenêtre à leur nom
      { key: "people", label: t("people"), description: d("people"), icon: <UsersIcon />, hidden: true, render: () => <SettingsScreen />, opensIn: { screen: "settings", onOpen: () => requestSettingsPage("people") }, needs: "core.users.view" },
      { key: "roles", label: t("roles"), description: d("roles"), icon: <ShieldCheckIcon />, hidden: true, render: () => <SettingsScreen />, opensIn: { screen: "settings", onOpen: () => requestSettingsPage("roles") }, needs: "core.roles.view" },
      // Personnalisation (décision du 05/12/2026) : ouverte par la tuile de Paramètres, ni menu ni tuile de la mosaïque
      { key: "personalization", label: t("personalization"), description: d("personalization"), icon: <PaletteIcon />, hidden: true, render: () => <SettingsScreen />, opensIn: { screen: "settings", onOpen: () => requestSettingsPage("personalization") }, needs: "core.settings.view" },
      { key: "audit", label: t("audit"), description: d("audit"), icon: <ScrollTextIcon />, hidden: true, render: () => <SettingsScreen />, opensIn: { screen: "settings", onOpen: () => requestSettingsPage("audit") }, needs: "core.audit.view" },
      { key: "setup", label: t("setup"), description: d("setup"), icon: <ListChecksIcon />, hidden: true, render: () => <SetupWizardScreen /> },
      { key: "components", label: t("components"), description: d("components"), icon: <ComponentIcon />, moduleIcon: "components", hidden: true, render: () => <ComponentsScreen /> },
    ];
    return list
      // Un écran sans le droit nécessaire n'existe pas pour la personne : ni menu, ni tuile, ni ouverture par l'adresse
      .filter((s) => (!s.needs || [s.needs].flat().some((n) => can(n))) && (!s.app || installed(s.app)))
      .map(({ needs: _needs, ...s }) => s as ScreenDef);
  }, [t, d, can, installed]);
}
