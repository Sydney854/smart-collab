"use client";

import { AppShell, type LayoutMode, StorageScopeContext, clearRecentSearches } from "@smart-collab/ui";
import { PackageIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { type FirstScreenChoices, LAST_SCREEN_COOKIE, pickFirstScreen } from "@/lib/first-screen";
import { clearAuditMemory } from "@/lib/audit/memory";
import { signOut } from "@/lib/auth/actions";
import { type InstalledApps, InstalledAppsContext, type Permissions, PermissionsContext } from "@/lib/permissions";
import { toast } from "sonner";
import { LAYOUT_COOKIE, writeCookie } from "@/lib/preferences";
import { useScreens } from "@/screens/registry";
import { pendingSettingsPage } from "@/screens/settings/SettingsNav";
import { AccountContext } from "@/lib/account";
import { HeaderControls } from "./HeaderControls";

/** Cadre de l'application de démonstration (entreprise et utilisatrice fictives). */
export type Account = { name: string; email: string; company: string; domain: string; companies?: number; scope?: string; simpleHome?: boolean };

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

/**
 * Cadre de l'application. Avec une connexion : personne et entreprise réelles, déconnexion active.
 * Sans connexion (démonstration du lot 0 seulement) : entreprise et utilisatrice fictives.
 */
export function Workspace({
  initialMode,
  initialScreen,
  sidebarOpen,
  account,
  permissions,
  installedApps,
  firstScreens,
  lastScreen = null,
}: {
  initialMode: LayoutMode;
  initialScreen?: string;
  sidebarOpen: boolean;
  account: Account | null;
  permissions: Permissions;
  installedApps: InstalledApps;
  /** Première fenêtre (étape 6) : absent quand l'adresse désigne déjà un écran */
  firstScreens?: FirstScreenChoices;
  lastScreen?: string | null;
}) {
  return (
    <PermissionsContext.Provider value={permissions}>
      <InstalledAppsContext.Provider value={installedApps}>
        <StorageScopeContext.Provider value={account?.scope ?? "demo"}>
          <WorkspaceInner initialMode={initialMode} initialScreen={initialScreen} sidebarOpen={sidebarOpen} account={account} firstScreens={firstScreens} lastScreen={lastScreen} />
        </StorageScopeContext.Provider>
      </InstalledAppsContext.Provider>
    </PermissionsContext.Provider>
  );
}

function WorkspaceInner({
  initialMode,
  initialScreen,
  sidebarOpen,
  account,
  firstScreens,
  lastScreen,
}: { initialMode: LayoutMode; initialScreen?: string; sidebarOpen: boolean; account: Account | null; firstScreens?: FirstScreenChoices; lastScreen: string | null }) {
  const router = useRouter();
  const tAuth = useTranslations("auth");
  const t = useTranslations("dashboard");
  const tHeader = useTranslations("header");
  const screens = useScreens();
  const accountInfo = {
    firstName: (account?.name ?? "").split(/\s+/)[0] ?? "",
    simpleHome: Boolean(account?.simpleHome),
    shortcuts: screens.filter((s) => !s.hidden && s.app).map((s) => ({ key: s.key, label: s.label, moduleIcon: s.moduleIcon })),
  };
  const tSearch = useTranslations("search");
  const tFirst = useTranslations("firstScreen");
  const tApps = useTranslations("apps");

  // Première fenêtre (étape 6) : parmi les écrans permis et installés ; un écran réglé mais indisponible est signalé une fois
  const [start] = useStateOnce(() => {
    if (!firstScreens) return { key: initialScreen, skipped: null as string | null };
    const visible = screens.filter((s) => !s.hidden).map((s) => s.key);
    const pick = pickFirstScreen(firstScreens, lastScreen, visible);
    // Mosaïque sans rien de réglé : pas de fenêtre, le bureau des tuiles est l'accueil (décision du 28/11/2026)
    return initialMode === "mosaic" && pick.byDefault && !pick.skipped ? { key: undefined, skipped: null } : pick;
  });
  const told = useRef(false);
  useEffect(() => {
    if (told.current || !start.skipped) return;
    told.current = true;
    const name = (k: string) => screens.find((s) => s.key === k)?.label ?? (tApps.has(k) ? tApps(k) : tFirst("removed"));
    toast.info(tFirst("skipped", { screen: name(start.skipped), instead: name(start.key ?? "dashboard") }));
  }, [start, screens, tFirst, tApps]);

  // L'adresse suit l'écran courant (/?ecran=…), sans recharger la page
  const syncUrl = useCallback((key: string | null) => {
    const url = new URL(window.location.href);
    if (key) url.searchParams.set("ecran", key);
    else url.searchParams.delete("ecran");
    // La rubrique de Paramètres n'est dans l'adresse que tant que Paramètres est l'écran courant (décision A3)
    const rubrique = key === "settings" ? pendingSettingsPage() : null;
    if (rubrique) url.searchParams.set("rubrique", rubrique);
    else url.searchParams.delete("rubrique");
    window.history.replaceState(window.history.state, "", url);
    // Dernier écran ouvert, pour la prochaine connexion sur cet appareil (personne et entreprise) ;
    // bureau vide (Mosaïque, tout replié) : on le retrouve vide
    writeCookie(LAST_SCREEN_COOKIE, `${account?.scope ?? "demo"}|${key ?? ""}`);
  }, [account?.scope]);

  return (
    <AccountContext.Provider value={accountInfo}>
    <AppShell
      screens={screens}
      initialMode={initialMode}
      initialScreen={start.key}
      defaultSidebarOpen={sidebarOpen}
      company={
        account
          ? { name: account.company, detail: tAuth.has(`domains.${account.domain}`) ? tAuth(`domains.${account.domain}`) : account.domain, logo: <PackageIcon className="size-4" /> }
          : { name: t("company"), detail: t("plan"), logo: <PackageIcon className="size-4" /> }
      }
      section={account ? account.company : t("section")}
      user={
        account
          ? { name: account.name, role: account.email, initials: initialsOf(account.name) }
          : { name: tHeader("demoUser"), role: tHeader("demoRole"), initials: "AK" }
      }
      headerRight={<HeaderControls />}
      onModeChange={(mode) => writeCookie(LAYOUT_COOKIE, mode)}
      onScreenChange={syncUrl}
      userActions={{ onSignOut: account
          ? async () => {
              // Poste partagé : l'historique de recherche de la personne part avec elle
              clearRecentSearches(account.scope ?? "demo");
              clearAuditMemory();
              const result = await signOut();
              if (result.redirect) {
                router.replace(result.redirect);
                router.refresh();
              }
            }
          : undefined,
      }}
      // La recherche ouvre déjà écrans et actions ; la recherche dans les données arrive avec les modules
      onSearch={(q) => toast.info(tSearch("dataLater", { query: q }))}
      searchActions={[
        { key: "settings", screen: "settings", label: tSearch("actions.settings") },
        { key: "install", screen: "apps", label: tSearch("actions.install"), keywords: tSearch("actions.installKeywords") },
        { key: "invite", screen: "people", label: tSearch("actions.invite"), keywords: tSearch("actions.inviteKeywords") },
        { key: "role", screen: "roles", label: tSearch("actions.role"), keywords: tSearch("actions.roleKeywords") },
      ]}
      onSwitchCompany={account && (account.companies ?? 1) > 1 ? () => router.push("/connexion/entreprise") : undefined}
    />
    </AccountContext.Provider>
  );
}

/** Valeur calculée une seule fois au premier affichage (la première fenêtre ne change plus ensuite) */
function useStateOnce<T>(init: () => T): [T] {
  const ref = useRef<{ v: T } | null>(null);
  // eslint-disable-next-line react-hooks/refs -- calcul unique et stable, lu pendant l'affichage
  if (!ref.current) ref.current = { v: init() };
  // eslint-disable-next-line react-hooks/refs -- idem
  return [ref.current.v];
}
