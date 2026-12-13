"use client";

/**
 * Cadre de l'application à 2 modes d'affichage (décision du 25/11/2026) :
 *  - Liste : bloc shadcn « sidebar-07 » (menu latéral repliable en icônes), modules à gauche,
 *    écran à droite, onglets des écrans ouverts ;
 *  - Mosaïque : une tuile par module ; chaque écran s'ouvre dans une fenêtre déplaçable,
 *    redimensionnable, agrandissable et réductible (react-rnd). Fenêtres réduites dans les onglets ;
 *    plein écran sur téléphone ; 6 écrans ouverts au maximum.
 * Chaque écran (ScreenDef.render) est écrit une seule fois et affiché en page ou en fenêtre.
 * Le menu ne montre que les applications installées (EF-APP-04).
 */

import {
  ArrowLeftIcon,
  CheckIcon,
  LogOutIcon,
  MinusIcon,
  MoreHorizontalIcon,
  PaletteIcon,
  PictureInPicture2Icon,
  SettingsIcon,
  UserIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { toast } from "sonner";
import { useAppearance } from "../appearance";
import { useScTheme } from "../context";
import { ACCENT_PRESETS, type AccentPreset } from "../tokens";
import { useIsMobile } from "../hooks/use-mobile";
import { ModuleIcon } from "./ModuleIcon";
import { type SearchAction, SearchDialog, type SearchScope, ShellSearchContext, useStorageKey } from "./SearchDialog";
import { Avatar, AvatarFallback } from "./ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Separator } from "./ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "./ui/sidebar";
import { LayoutModeContext, OpenScreenContext, ScreenContainerContext } from "./workspace/context";
import { ScreenKeyContext, hasUnsaved } from "./workspace/unsaved";
import { stepBack } from "./workspace/back";
import { ConfirmDialog } from "./ConfirmDialog";
import { MinimizedBar } from "./workspace/MinimizedBar";
import { ModeSwitch } from "./workspace/ModeSwitch";
import { MosaicTiles } from "./workspace/MosaicTiles";
import { ScreenWindow } from "./workspace/ScreenWindow";
import { type LayoutMode, MAX_OPEN, canOpen, cascadeRect, initialWorkspace, workspaceReducer } from "./workspace/state";
import { isTyping, screenForLetter, shortcutFor } from "./workspace/keyboard";

/** Délai entre le relâchement d'Alt et l'ouverture de la fenêtre choisie : immédiat (décision du 02/12/2026, tour 2) */
const SWITCH_DELAY_MS = 0;
import { PreviewPicker, ShortcutsHelp, WindowSwitcher, WindowsOverview } from "./workspace/KeyboardOverlays";
import { type LayoutKind, type LayoutSide, arrangeRects, layoutPlan } from "./workspace/layouts";
import { LayoutHover } from "./workspace/LayoutMenu";
import { safeBgImage } from "../icon-settings";
import type { Rect } from "./workspace/state";
import { TabsBar } from "./workspace/TabsBar";
import type { ScreenDef } from "./workspace/types";

export type ShellUser = { name: string; role: string; initials: string };
/** Actions du menu utilisateur (profil, paramètres, déconnexion) */
export type UserActions = { onProfile?: () => void; onSettings?: () => void; onSignOut?: () => void };
export type ShellCompany = { name: string; detail: string; logo: ReactNode };

function UserMenuContent({ user, side, actions }: { user: ShellUser; side: "bottom" | "right"; actions: UserActions }) {
  const t = useTranslations("ui.shell");
  return (
    <DropdownMenuContent className="min-w-56" side={side} align="end" sideOffset={4}>
      <DropdownMenuLabel className="font-normal">
        <span className="block font-medium text-foreground">{user.name}</span>
        <span className="block text-xs text-muted-foreground">{user.role}</span>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        {/* « Mon profil » seulement quand l'écran Profil existe (pas de bouton « bientôt ») */}
        {actions.onProfile && (
          <DropdownMenuItem onSelect={actions.onProfile}>
            <UserIcon /> {t("profile")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={actions.onSettings}>
          <SettingsIcon /> {t("settings")}
        </DropdownMenuItem>
        {/* Couleur principale : déplacée de la barre du haut vers le profil (décision du 28/11/2026) */}
        <ColorsSubMenu />
      </DropdownMenuGroup>
      {/* Déconnexion seulement quand une personne est connectée */}
      {actions.onSignOut && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={actions.onSignOut}>
            <LogOutIcon /> {t("signOut")}
          </DropdownMenuItem>
        </>
      )}
    </DropdownMenuContent>
  );
}

function ColorsSubMenu() {
  const tt = useTranslations("ui.theme");
  const { accent, setAccent, mode } = useScTheme();
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <PaletteIcon className="size-4 text-muted-foreground" /> {tt("color")}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="p-2">
        <div className="flex gap-2" role="radiogroup" aria-label={tt("color")}>
          {(Object.keys(ACCENT_PRESETS) as AccentPreset[]).map((key) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={accent === key}
              aria-label={tt(`accents.${key}`)}
              title={tt(`accents.${key}`)}
              onClick={() => setAccent(key)}
              style={mode === "dark" ? { background: ACCENT_PRESETS[key].dark, color: ACCENT_PRESETS[key].onDark } : { background: ACCENT_PRESETS[key].accent, color: ACCENT_PRESETS[key].on }}
              className="flex size-7 items-center justify-center rounded-full ring-offset-2 ring-offset-popover outline-none focus-visible:ring-2 focus-visible:ring-foreground"
            >
              {accent === key && <CheckIcon className="size-4" aria-hidden />}
            </button>
          ))}
        </div>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

/** Profil, à droite de la barre du haut, dans les deux modes (maquette validée le 28/11/2026) */
function HeaderUserMenu({ user, actions }: { user: ShellUser; actions: UserActions }) {
  const t = useTranslations("ui.shell");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={t("userMenu")} title={user.name} className="shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:ring-2 data-[state=open]:ring-foreground">
          <Avatar className="size-[34px]">
            <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">{user.initials}</AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <UserMenuContent user={user} side="bottom" actions={actions} />
    </DropdownMenu>
  );
}

/** Entreprise en mode Mosaïque (pas de menu latéral) : « ··· » pour voir le détail ou en changer */
function CompanyMenu({ company, onSwitch }: { company: ShellCompany; onSwitch?: () => void }) {
  const t = useTranslations("ui.shell");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("companyMenu", { name: company.name })}
          className="flex min-w-0 items-center gap-2 rounded-lg border bg-card p-0.5 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:py-1 sm:pr-2 sm:pl-1"
        >
          <span className="grid size-6 shrink-0 place-items-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground [&_svg]:size-3.5">{company.logo}</span>
          <span className="hidden truncate sm:inline">{company.name}</span>
          <MoreHorizontalIcon className="hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        <DropdownMenuLabel className="font-normal">
          <span className="block font-medium text-foreground">{company.name}</span>
          <span className="block text-xs text-muted-foreground">{company.detail}</span>
        </DropdownMenuLabel>
        {onSwitch && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onSwitch}>{t("switchCompany")}</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function CompanyBadge({ company, onSidebar }: { company: ShellCompany; onSidebar: boolean }) {
  return (
    <>
      <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">{company.logo}</div>
      {/* En-tête du mode Mosaïque sur téléphone : logo seul, faute de place */}
      <div className={`min-w-0 flex-1 text-left text-sm leading-tight ${onSidebar ? "grid" : "hidden sm:grid"}`}>
        <span className={`truncate font-semibold ${onSidebar ? "text-sidebar-accent-foreground" : ""}`}>{company.name}</span>
        {/* Menu : la ligne « métier · abonnement » passe au survol (décision du 01/12/2026) */}
        {!onSidebar && <span className="truncate text-xs text-muted-foreground">{company.detail}</span>}
      </div>
    </>
  );
}

function AppNav({ screens, current, onOpen }: { screens: ScreenDef[]; current: string | null; onOpen: (key: string) => void }) {
  const t = useTranslations("ui.shell");
  const { isMobile, setOpenMobile } = useSidebar();
  // Les modules gardent dans le menu leur icône illustrée, au style choisi dans Paramètres → Apparence (décision du 28/11/2026)
  const { iconStyle } = useAppearance();
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{t("apps")}</SidebarGroupLabel>
      <SidebarMenu>
        {screens.filter((s) => !s.hidden).map((s) => (
          <SidebarMenuItem key={s.key}>
            <SidebarMenuButton
              tooltip={s.label}
              isActive={s.key === current}
              // Écran actif en or, comme dans le prototype
              className="data-[active=true]:bg-selection data-[active=true]:font-medium data-[active=true]:text-selection-foreground"
              onClick={() => {
                onOpen(s.key);
                if (isMobile) setOpenMobile(false);
              }}
            >
              {s.moduleIcon ? (
                <ModuleIcon module={s.moduleIcon} iconStyle={iconStyle} data-nav-icon className="!size-5 shrink-0" />
              ) : (
                s.icon
              )}
              <span>{s.label}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}

export function AppShell({
  screens,
  initialMode,
  initialScreen,
  company,
  user,
  // section : ancien fil d'Ariane, remplacé par la barre du haut (28/11/2026)
  headerRight,
  banner,
  defaultSidebarOpen = true,
  onModeChange,
  onScreenChange,
  userActions = {},
  onSearch,
  searchActions = [],
  onSwitchCompany,
}: {
  /** Écrans des applications installées (EF-APP-04) */
  screens: ScreenDef[];
  initialMode: LayoutMode;
  /** Écran ouvert au chargement (par défaut : le premier) */
  initialScreen?: string;
  company: ShellCompany;
  user: ShellUser;
  /** Premier élément du fil d'Ariane (ex. nom de l'entreprise) */
  section?: string;
  headerRight?: ReactNode;
  banner?: ReactNode;
  /** Menu ouvert ou réduit au chargement (cookie `sidebar_state` de shadcn/ui) */
  defaultSidebarOpen?: boolean;
  /** Appelé quand l'utilisateur change de mode (pour retenir son choix) */
  onModeChange?: (mode: LayoutMode) => void;
  /** Appelé quand l'écran courant change (ex. pour mettre à jour l'adresse) */
  onScreenChange?: (key: string | null) => void;
  userActions?: UserActions;
  /** Recherche globale : appelée quand on lance une recherche (limitée ou non à un module) */
  onSearch?: (query: string, scope: SearchScope | null) => void;
  /** Actions rapides de la recherche (ex. inviter une personne) */
  searchActions?: SearchAction[];
  /** Changer d'entreprise (personne rattachée à plusieurs entreprises) */
  onSwitchCompany?: () => void;
}) {
  const t = useTranslations("ui.shell");
  const tw = useTranslations("ui.workspace");
  const isMobile = useIsMobile();
  const fallback = screens[0]?.key ?? "";
  // Un écran affiché dans un autre (opensIn) ouvre celui qui le contient : jamais de fenêtre à son nom
  const host = (key: string | null | undefined) => {
    const target = screens.find((s) => s.key === key)?.opensIn?.screen ?? key;
    return target && screens.some((s) => s.key === target) ? target : null;
  };
  const start = host(initialScreen) ?? fallback;
  const [state, dispatch] = useReducer(workspaceReducer, undefined, () => initialWorkspace(initialMode, initialMode === "list" ? start : host(initialScreen)));
  // Adresse directe d'une rubrique (ex. ?ecran=audit) : une fois l'écran hôte affiché, on lui demande la rubrique
  const initialRef = useRef(initialScreen);
  useEffect(() => {
    screens.find((s) => s.key === initialRef.current)?.opensIn?.onOpen();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule fois, au premier affichage
  }, []);
  const desktopRef = useRef<HTMLDivElement>(null);
  // Fenêtre ouverte par défaut (Mosaïque) : centrée sur le bureau réel, mesuré au premier affichage (décision du 08/12/2026)
  useLayoutEffect(() => {
    const desk = desktopRef.current;
    const first = state.open[0];
    if (!desk || state.mode !== "mosaic" || state.open.length !== 1 || first.maximized) return;
    dispatch({ type: "place", key: first.key, rect: cascadeRect(0, { w: desk.clientWidth, h: desk.clientHeight }) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule fois, au premier affichage
  }, []);
  const screen = (key: string | null) => screens.find((s) => s.key === key);
  // Modifications non enregistrées (décision du 05/12/2026, E3) : fermer l'écran demande confirmation
  const [pendingClose, setPendingClose] = useState<string | null>(null);
  const [pendingMode, setPendingMode] = useState<{ mode: LayoutMode; keep?: string } | null>(null);
  const [pendingSignOut, setPendingSignOut] = useState(false);
  const closeScreen = (key: string) => (hasUnsaved(key) ? setPendingClose(key) : dispatch({ type: "close", key, fallback }));
  const tu = useTranslations("ui.unsaved");

  const deskSize = () => ({ w: desktopRef.current?.clientWidth ?? window.innerWidth - 32, h: desktopRef.current?.clientHeight ?? window.innerHeight - 160 });

  const current = state.current;
  useEffect(() => {
    onScreenChange?.(current);
  }, [current, onScreenChange]);

  function open(requested: string) {
    const inner = screen(requested)?.opensIn;
    const key = host(requested);
    if (!key) return; // écran hôte non permis (ex. Journal d'audit sans le droit de voir Paramètres) : rien ne s'ouvre
    if (!canOpen(state, key)) {
      toast.warning(tw("tooMany", { count: MAX_OPEN }));
      return;
    }
    dispatch({ type: "open", key, desk: deskSize() });
    inner?.onOpen();
  }

  // Dispositions (menu du bouton agrandir, 02/12/2026) ; après Diviser ou Partiel, on choisit la fenêtre de l'autre côté
  const [assist, setAssist] = useState<{ key: string; rect: Rect | null; behind: boolean; deskW: number } | null>(null);
  function layout(key: string, kind: LayoutKind, side?: LayoutSide) {
    const plan = layoutPlan(kind, side, deskSize());
    const win = state.open.find((o) => o.key === key);
    setAssist(null);
    if (plan.maximize) {
      if (!win?.maximized) dispatch({ type: "toggleMaximize", key });
      dispatch({ type: "focus", key });
      return;
    }
    const others = state.open.filter((o) => o.key !== key);
    if (plan.behind) {
      // Superposer : la fenêtre la plus récente passe en plein écran derrière ; celle-ci, petite, en bas à droite par-dessus
      const back = others.filter((o) => !o.minimized).sort((a, b) => b.z - a.z)[0];
      if (back) {
        dispatch({ type: "place", key: back.key, rect: { maximized: true } });
        dispatch({ type: "focus", key: back.key });
      } else if (others.length) setAssist({ key, rect: null, behind: true, deskW: deskSize().w });
    }
    dispatch({ type: "place", key, rect: { ...plan.rect, maximized: false, snapped: true } });
    dispatch({ type: "focus", key });
    if (plan.other && others.length) setAssist({ key, rect: plan.other, behind: false, deskW: deskSize().w });
  }
  // Échap ferme « Choisissez une fenêtre pour ce côté », où que soit le focus ; le focus va sur les aperçus
  useEffect(() => {
    if (!assist) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAssist(null);
    };
    window.addEventListener("keydown", onKey);
    const id = requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-testid=layout-assist] [role=listbox]")?.focus());
    return () => {
      window.removeEventListener("keydown", onKey);
      cancelAnimationFrame(id);
    };
  }, [assist]);
  function pickForAssist(other: string) {
    if (!assist) return;
    if (assist.behind) {
      dispatch({ type: "place", key: other, rect: { maximized: true } });
      dispatch({ type: "focus", key: other });
      dispatch({ type: "focus", key: assist.key });
    } else {
      dispatch({ type: "place", key: other, rect: { ...assist.rect, maximized: false, snapped: true } });
      dispatch({ type: "focus", key: other });
    }
    setAssist(null);
  }

  function setMode(mode: LayoutMode, keep?: string) {
    // Changer d'affichage reconstruit les écrans : confirmation s'il reste des modifications non enregistrées (E3)
    if (mode !== state.mode && hasUnsaved()) {
      setPendingMode({ mode, keep });
      return;
    }
    applyMode(mode, keep);
  }
  function applyMode(mode: LayoutMode, keep?: string) {
    dispatch({ type: "setMode", mode, desk: deskSize(), fallback, keep });
    onModeChange?.(mode);
  }

  const { iconStyle } = useAppearance();
  // Même icône partout pour un écran : tuile, menu, barre, fenêtre (icône illustrée du module au style choisi)
  const iconOf = (key: string) => {
    const s = screen(key);
    return s?.moduleIcon ? <ModuleIcon module={s.moduleIcon} iconStyle={iconStyle} className="!size-4 shrink-0" /> : s?.icon;
  };
  const tabs = state.open.map((o) => ({
    key: o.key,
    label: screen(o.key)?.label ?? o.key,
    icon: iconOf(o.key),
    active: o.key === state.current && !o.minimized,
    minimized: state.mode === "mosaic" && o.minimized,
  }));

  // Barre des écrans ouverts : en haut ou en bas selon Paramètres → Apparence (décision du 28/11/2026)
  const { barPosition, overviewVeil } = useAppearance();
  // Image d'arrière-plan de la vue Alt + Entrée : choisie dans Paramètres, retenue sur cet appareil (par personne)
  const overviewBgKey = useStorageKey("sc-overview-bg");
  const [overviewImg, setOverviewImg] = useState<string | null>(null);

  // Disposition intelligente, toujours automatique (décision du 02/12/2026, tour 3) :
  // à chaque ouverture, fermeture ou réduction, les fenêtres visibles se rangent seules, la plus récente d'abord
  function arrangeAll() {
    const list = state.open.filter((o) => !o.minimized).sort((a, b) => b.z - a.z);
    const rects = arrangeRects(list.length, deskSize());
    list.forEach((o, i) => dispatch({ type: "place", key: o.key, rect: { ...rects[i], maximized: false, snapped: true } }));
  }
  const visibleSig = state.mode === "mosaic" && !isMobile ? state.open.filter((o) => !o.minimized).map((o) => o.key).join("|") : "";
  const seen = useRef<string[]>([]);
  useEffect(() => {
    const prev = seen.current;
    const now = visibleSig ? visibleSig.split("|") : [];
    seen.current = now;
    const added = now.filter((k) => !prev.includes(k));
    const removed = prev.filter((k) => !now.includes(k));
    if (added.length === 0 && removed.length === 0) return;
    // Une seule fenêtre ouverte reste grande au centre ; dès qu'il y en a deux, ou qu'il en reste une après une fermeture, on range
    if (now.length >= 2 || (removed.length > 0 && now.length === 1)) arrangeAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- réagit seulement aux fenêtres visibles
  }, [visibleSig]);
  // Mode Liste : un seul écran ouvert → pas de barre ; l'écran affiché vient en premier
  const openScreensBar = tabs.length > 1 && <TabsBar
          position={barPosition}
          items={[...tabs].sort((a, b) => Number(b.active) - Number(a.active))}
          closable={tabs.length > 1}
          onSelect={(key) => dispatch({ type: "focus", key })}
          onClose={closeScreen}
        />;
  const twin = useTranslations("ui.window");
  const tl = useTranslations("ui.layout");
  // Fenêtre agrandie au premier plan (ordinateur) : sa barre d'outils s'affiche sous le profil
  const topOpen = state.mode === "mosaic" && !isMobile ? state.open.find((o) => o.key === state.current && !o.minimized && o.maximized) : undefined;
  const maximizedTop = topOpen?.key ?? null;
  const maximizedLabel = topOpen ? (screen(topOpen.key)?.label ?? topOpen.key) : "";
  const minimizedBar = (
    <MinimizedBar
          position={barPosition}
          items={state.open.map((o) => ({
            key: o.key,
            label: screen(o.key)?.label ?? o.key,
            icon: iconOf(o.key),
            maximized: o.maximized,
            state: o.minimized ? ("minimized" as const) : o.key === state.current ? ("front" as const) : ("open" as const),
          }))}
          onRestore={(key) => {
            // Comme une barre des tâches : fenêtre au premier plan → elle se replie ; sinon elle revient au premier plan
            // dans son dernier format, agrandie ou en fenêtre (décision du 28/11/2026)
            if (key === state.current) dispatch({ type: "minimize", key });
            else dispatch({ type: "focus", key });
          }}
          onClose={closeScreen}
        />
  );

  // Recherche globale (maquette validée le 28/11/2026) : loupe de l'en-tête ou Ctrl + K
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Fenêtres au clavier, proposition B4 validée le 02/12/2026 (workspace/keyboard.ts) ; pas sur téléphone
  const tk = useTranslations("ui.keys");
  const [helpOpen, setHelpOpen] = useState(false);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [overviewW, setOverviewW] = useState(320);
  // Taille des aperçus (Alt + Entrée et Alt + N, la même) : 3 par rangée au plus, pour tenir dans l'écran
  const previewWidth = (count: number) => {
    const n = Math.max(count, 1);
    const perRow = Math.min(3, n);
    const rows = Math.ceil(n / perRow);
    return Math.max(180, Math.min(420, Math.floor((window.innerWidth - 120) / perRow) - 24, Math.floor(((window.innerHeight - 160) / rows - 40) / 0.625)));
  };
  // Alt maintenu + N : fenêtres de la plus récente à la plus ancienne ; relâcher Alt ouvre la sélection après 0,15 s (02/12/2026)
  const [switcher, setSwitcher] = useState<{ order: string[]; i: number } | null>(null);
  const switchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const live = useRef({ state, screens, open, isMobile, overlay: false, switcher });
  useEffect(() => {
    live.current = { state, screens, open, isMobile, overlay: helpOpen || overviewOpen, switcher };
  });
  useEffect(() => {
    const onUp = (e: KeyboardEvent) => {
      const sw = live.current.switcher;
      if (!sw || (e.key !== "Alt" && e.key !== "AltGraph")) return;
      const key = sw.order[sw.i];
      clearTimeout(switchTimer.current);
      switchTimer.current = setTimeout(() => {
        setSwitcher(null);
        dispatch({ type: "focus", key });
      }, SWITCH_DELAY_MS);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && live.current.switcher) {
        e.preventDefault();
        setSwitcher(null);
      }
    };
    window.addEventListener("keyup", onUp);
    window.addEventListener("keydown", onEsc);
    return () => {
      clearTimeout(switchTimer.current);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("keydown", onEsc);
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { state: st, screens: all, open: openScreen, isMobile: phone, overlay } = live.current;
      if (phone || e.defaultPrevented) return;
      const action = shortcutFor(
        { key: e.key, code: e.code, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, altGraph: e.getModifierState?.("AltGraph") },
        isTyping(e.target),
      );
      if (!action) return;
      // Aide ou vue des fenêtres ouverte : seules ces deux touches agissent (rien ne se ferme derrière)
      if (overlay && action.type !== "overview" && action.type !== "help") return;
      e.preventDefault();
      const cur = st.current;
      const mosaic = st.mode === "mosaic";
      switch (action.type) {
        case "minimize":
          if (!mosaic) toast.info(tk("listOnly"));
          else if (cur) dispatch({ type: "minimize", key: cur });
          break;
        case "close":
          if (cur && hasUnsaved(cur)) setPendingClose(cur);
          else if (cur) dispatch({ type: "close", key: cur, fallback });
          break;
        case "maximize":
          if (!mosaic) toast.info(tk("listOnly"));
          else if (cur) dispatch({ type: "toggleMaximize", key: cur });
          break;
        case "next": {
          // Réappui pendant le court délai d'ouverture : on reste dans le sélecteur
          clearTimeout(switchTimer.current);
          const sw = live.current.switcher;
          if (sw) setSwitcher({ ...sw, i: (sw.i + 1) % sw.order.length });
          else {
            const order = [...st.open].sort((a, b) => b.z - a.z).map((o) => o.key);
            // Si la fenêtre courante n'est pas la plus récente (bureau), on part de la plus récente
            const start = order[0] === cur ? 1 : 0;
            // Aperçus à la même taille que la vue Alt + Entrée (décision du 02/12/2026, tour 3)
            setOverviewW(previewWidth(order.length));
            if (order.length > 0) setSwitcher({ order, i: start % order.length });
          }
          break;
        }
        case "overview": {
          setHelpOpen(false);
          setOverviewW(previewWidth(st.open.length));
          try {
            setOverviewImg(safeBgImage(window.localStorage.getItem(overviewBgKey)));
          } catch {
            setOverviewImg(null);
          }
          setOverviewOpen((v) => !v);
          break;
        }
        case "help":
          setOverviewOpen(false);
          setHelpOpen((v) => !v);
          break;
        case "letter": {
          const key = screenForLetter(all.filter((s) => !s.hidden), action.letter, cur);
          if (key) openScreen(key);
          else toast.info(tk("noLetter", { letter: action.letter.toUpperCase() }));
          break;
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fallback, tk, overviewBgKey]);
  // Aperçus : le vrai contenu de chaque écran ouvert, réduit (seulement quand une vue est affichée)
  const previewItems = (order?: string[]) =>
    (order ?? state.open.map((o) => o.key))
      .map((k) => state.open.find((o) => o.key === k))
      .filter((o) => o !== undefined)
      .map((o) => ({ key: o.key, label: screen(o.key)?.label ?? o.key, icon: iconOf(o.key), minimized: state.mode === "mosaic" && o.minimized, content: screen(o.key)?.render() }));
  const keyboardOverlays = (
    <>
      <ConfirmDialog
        open={pendingClose !== null}
        onOpenChange={(v) => !v && setPendingClose(null)}
        title={tu("title")}
        description={tu("description", { name: screen(pendingClose)?.label ?? "" })}
        confirmLabel={tu("confirm")}
        danger
        onConfirm={() => {
          if (pendingClose) dispatch({ type: "close", key: pendingClose, fallback });
          setPendingClose(null);
        }}
      />
      <ConfirmDialog
        open={pendingMode !== null}
        onOpenChange={(v) => !v && setPendingMode(null)}
        title={tu("title")}
        description={tu("mode")}
        confirmLabel={tu("modeConfirm")}
        danger
        onConfirm={() => {
          if (pendingMode) applyMode(pendingMode.mode, pendingMode.keep);
          setPendingMode(null);
        }}
      />
      <ConfirmDialog
        open={pendingSignOut}
        onOpenChange={setPendingSignOut}
        title={tu("title")}
        description={tu("signOut")}
        confirmLabel={tu("signOutConfirm")}
        danger
        onConfirm={() => {
          setPendingSignOut(false);
          userActions.onSignOut?.();
        }}
      />
      <ShortcutsHelp open={helpOpen} onOpenChange={setHelpOpen} />
      <WindowsOverview
        open={overviewOpen}
        onOpenChange={setOverviewOpen}
        current={state.current}
        items={overviewOpen ? previewItems() : []}
        cardWidth={overviewW}
        veil={overviewVeil}
        image={overviewImg}
        onPick={(key) => {
          setOverviewOpen(false);
          dispatch({ type: "focus", key });
        }}
        onClose={closeScreen}
      />
      {switcher && <WindowSwitcher items={previewItems(switcher.order)} selected={switcher.order[switcher.i]} width={overviewW} />}
    </>
  );
  const visibleScreens = screens.filter((s) => !s.hidden);
  const searchDialog = (
    <SearchDialog
      open={searchOpen}
      onOpenChange={setSearchOpen}
      // « Je recherche » : seulement les modules installés (les écrans affichés dans le menu)
      scopes={visibleScreens.filter((s) => s.app).map((s) => ({ key: s.key, label: s.label }))}
      screens={screens.map((s) => ({ key: `screen:${s.key}`, label: s.label, keywords: s.description, icon: iconOf(s.key), run: () => open(s.key) }))}
      // Actions rapides : seulement celles dont l'écran est permis à la personne (droits lus côté serveur)
      actions={searchActions
        .filter((a) => !a.screen || screen(a.screen))
        .map((a) => (a.screen ? { ...a, icon: a.icon ?? iconOf(a.screen), run: () => open(a.screen as string) } : a))}
      onSearch={(q, scope) => onSearch?.(q, scope)}
    />
  );
  // Paramètres du menu du profil : ouvre l'écran Paramètres s'il est disponible
  const actions: UserActions = {
    ...userActions,
    onSettings: userActions.onSettings ?? (screen("settings") ? () => open("settings") : undefined),
    // Se déconnecter avec des modifications non enregistrées : confirmation d'abord (décision E3 du 05/12/2026)
    onSignOut: userActions.onSignOut && (() => (hasUnsaved() ? setPendingSignOut(true) : userActions.onSignOut?.())),
  };

  // Barre du haut en carte arrondie : à droite réseau, recherche, langue, nuit / jour, cloche (headerRight), puis le profil
  const right = (
    <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-2">
      {headerRight}
      <Separator orientation="vertical" className="mx-0.5 data-vertical:h-6 data-vertical:self-auto" />
      <HeaderUserMenu user={user} actions={actions} />
    </div>
  );
  const topBar = (left: ReactNode) => (
    <div className="shrink-0 px-2 pt-2 sm:px-3 sm:pt-3 md:px-4">
      <header className="flex h-14 items-center gap-1 rounded-xl border bg-card px-2 shadow-card sm:gap-2 md:px-3" data-testid="top-bar">
        {left}
        {right}
      </header>
    </div>
  );

  // ----- Mode Mosaïque -----
  if (state.mode === "mosaic") {
    return (
      <OpenScreenContext.Provider value={open}>
      <ShellSearchContext.Provider value={() => setSearchOpen(true)}>
      <LayoutModeContext.Provider value={{ mode: state.mode, set: setMode }}>
      <div className="flex h-dvh flex-col bg-background" data-layout="mosaic">
        {topBar(
          <>
            <ModeSwitch mode={state.mode} onChange={setMode} />
            <Separator orientation="vertical" className="mx-0.5 data-vertical:h-6 data-vertical:self-auto" />
            <CompanyMenu company={company} onSwitch={onSwitchCompany} />
          </>,
        )}
        {/* Pas de barre d'onglets en Mosaïque (décision du 26/11/2026) : les fenêtres réduites vont dans la barre du bas */}
        {banner && <div className="shrink-0 px-4 pt-4 md:px-6">{banner}</div>}
        {barPosition === "top" && minimizedBar}
        <main ref={desktopRef} className="relative min-h-0 flex-1 overflow-hidden" aria-label={tw("desktop")}>
          <div className="absolute inset-0 overflow-auto p-4 md:p-6">
            <MosaicTiles screens={screens} openKeys={state.open.map((o) => o.key)} onOpen={open} />
          </div>
          {state.open.map((o) => {
            const s = screen(o.key);
            if (!s) return null;
            return (
              <ScreenWindow
                key={o.key}
                win={o}
                title={s.label}
                icon={iconOf(o.key)}
                active={o.key === state.current}
                fullScreen={isMobile}
                // Ne rien renvoyer : pour react-rnd, « false » annulerait le déplacement
                onFocus={() => {
                  if (o.key !== state.current) dispatch({ type: "focus", key: o.key });
                }}
                onMinimize={() => dispatch({ type: "minimize", key: o.key })}
                // Flèche de retour : étape précédente de l'écran, puis la fenêtre se réduit (demande du 13/12/2026)
                onBack={() => stepBack(o.key) || dispatch({ type: "minimize", key: o.key })}
                onToggleMaximize={() => dispatch({ type: "toggleMaximize", key: o.key })}
                onClose={() => closeScreen(o.key)}
                onPlace={(rect) => dispatch({ type: "place", key: o.key, rect })}
                onLayout={(kind, side) => layout(o.key, kind, side)}
              >
                <ScreenKeyContext.Provider value={o.key}>{s.render()}</ScreenKeyContext.Provider>
              </ScreenWindow>
            );
          })}
          {/* Choisir la fenêtre de l'autre côté (Diviser, Partiel) ou celle en plein écran derrière (Superposer) */}
          {assist && !isMobile && (() => {
            const others = state.open.filter((o) => o.key !== assist.key);
            const r = assist.rect;
            const boxW = r ? r.w : assist.deskW;
            const cardW = Math.max(120, Math.min(240, Math.floor((boxW - 64) / Math.min(2, Math.max(others.length, 1))) - 12));
            return (
              <div
                data-testid="layout-assist"
                className="absolute z-[9000] flex flex-col items-center justify-center gap-4 rounded-xl bg-nav-1/85 p-4 text-on-nav backdrop-blur-sm"
                style={r ? { left: r.x + 6, top: r.y + 6, width: r.w - 12, height: r.h - 12 } : { inset: 6 }}
              >
                <PreviewPicker
                  items={previewItems(others.map((o) => o.key))}
                  width={cardW}
                  label={tl(assist.behind ? "assistBehind" : "assist")}
                  onPick={pickForAssist}
                  onCancel={() => setAssist(null)}
                />
                <div className="flex items-center gap-3 rounded-full bg-card px-4 py-1.5 text-sm text-card-foreground shadow">
                  {tl(assist.behind ? "assistBehind" : "assist")}
                  <button type="button" className="font-semibold text-gold-strong hover:underline" onClick={() => setAssist(null)}>
                    {tl("skip")}
                  </button>
                </div>
              </div>
            );
          })()}
          {/* Disposition proposée à l'ouverture d'une fenêtre (Paramètres → Apparence : « Proposée ») */}
          {/* Fenêtre agrandie : petite barre d'outils sous le profil (accueil, replier, fenêtre surgissante, fermer) */}
          {maximizedTop && (
            <div
              role="toolbar"
              aria-label={twin("maximizedTools")}
              data-testid="maximized-tools"
              className="absolute top-2 right-3 z-[9999] flex flex-col gap-1.5 rounded-full border bg-card/90 p-1 shadow-card backdrop-blur"
            >
              {/* Retour : d'abord en arrière dans l'écran (rubriques), puis l'écran d'accueil (demande du 08/12/2026) */}
              <button type="button" title={twin("home")} aria-label={twin("home")} data-testid="maximized-back" onClick={() => stepBack(maximizedTop) || dispatch({ type: "minimize", key: maximizedTop })}
                className="grid size-8 place-items-center rounded-full bg-primary/15 text-gold-strong outline-none hover:bg-primary/25 focus-visible:ring-2 focus-visible:ring-ring">
                <ArrowLeftIcon className="size-4" />
              </button>
              <button type="button" title={twin("minimize", { name: maximizedLabel })} aria-label={twin("minimize", { name: maximizedLabel })} onClick={() => dispatch({ type: "minimize", key: maximizedTop })}
                className="grid size-8 place-items-center rounded-full bg-amber-l text-amber outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring">
                <MinusIcon className="size-4" />
              </button>
              <LayoutHover title={maximizedLabel} placement="left" onPick={(kind, side) => layout(maximizedTop, kind, side)}>
                <button type="button" title={twin("float", { name: maximizedLabel })} aria-label={twin("float", { name: maximizedLabel })} aria-haspopup="menu" onClick={() => dispatch({ type: "toggleMaximize", key: maximizedTop })}
                  className="grid size-8 place-items-center rounded-full bg-blue-l text-blue outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring">
                  <PictureInPicture2Icon className="size-4" />
                </button>
              </LayoutHover>
              <button type="button" title={twin("close", { name: maximizedLabel })} aria-label={twin("close", { name: maximizedLabel })} onClick={() => closeScreen(maximizedTop)}
                className="grid size-8 place-items-center rounded-full bg-red-l text-red-strong outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring">
                <XIcon className="size-4" />
              </button>
            </div>
          )}
        </main>
        {barPosition === "bottom" && minimizedBar}
      </div>
      {searchDialog}
      {keyboardOverlays}
      </LayoutModeContext.Provider>
      </ShellSearchContext.Provider>
      </OpenScreenContext.Provider>
    );
  }

  // ----- Mode Liste -----
  return (
    <OpenScreenContext.Provider value={open}>
    <ShellSearchContext.Provider value={() => setSearchOpen(true)}>
      <LayoutModeContext.Provider value={{ mode: state.mode, set: setMode }}>
    <SidebarProvider defaultOpen={defaultSidebarOpen} data-layout="list">
      <Sidebar collapsible="icon" aria-label={t("navigation")}>
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem title={`${company.name} · ${company.detail}`}>
              <SidebarMenuButton size="lg" className="pointer-events-none">
                <CompanyBadge company={company} onSidebar />
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <AppNav screens={screens} current={state.current} onOpen={open} />
        </SidebarContent>
        {/* Libellé traduit (le composant shadcn d'origine dit « Toggle Sidebar ») */}
        <SidebarRail aria-label={t("menuEdge")} title={t("menuEdge")} />
      </Sidebar>
      <SidebarInset className="min-w-0">
        <div className="sticky top-0 z-10 bg-background">
          {topBar(
            <>
              <SidebarTrigger aria-label={t("toggleMenu")} className="size-8" />
              <Separator orientation="vertical" className="mx-0.5 data-vertical:h-6 data-vertical:self-auto" />
              <ModeSwitch mode={state.mode} onChange={setMode} />
            </>,
          )}
        </div>
        {barPosition === "top" && openScreensBar}
        {banner && <div className="px-4 pt-4 md:px-6">{banner}</div>}
        <main className="@container min-w-0 flex-1 p-4 md:p-6">
          {/* Tous les écrans ouverts restent montés (saisie conservée) ; seul l'onglet actif est visible */}
          <ScreenContainerContext.Provider value="page">
            {state.open.map((o) => (
              <div key={o.key} data-screen={o.key} hidden={o.key !== state.current}>
                <ScreenKeyContext.Provider value={o.key}>{screen(o.key)?.render()}</ScreenKeyContext.Provider>
              </div>
            ))}
          </ScreenContainerContext.Provider>
        </main>
        {/* Écrans ouverts : en bas, dans le style de la barre de la Mosaïque (plus de barre d'onglets en haut) */}
        {barPosition === "bottom" && openScreensBar}
      </SidebarInset>
    </SidebarProvider>
    {searchDialog}
    {keyboardOverlays}
    </LayoutModeContext.Provider>
      </ShellSearchContext.Provider>
    </OpenScreenContext.Provider>
  );
}
