"use client";

import {
  AlarmClock, Archive, ArrowLeftRight, ArrowRight, AtSign, BadgeCheck, Ban, Banknote, Barcode, Bell, BellRing, Boxes, Calendar, CalendarClock, CalendarX,
  CircleAlert, CircleCheck, CircleHelp, CircleMinus, CirclePlus, CircleX, ClipboardCheck, Clock, CloudCheck, Coins, CreditCard, Download, ExternalLink, Eye,
  FileCheck, FilePen, Files, FileText, FileX, Flag, HandCoins, Heart, History, Hourglass, Info, Key, Landmark, Loader, Lock, LockOpen, LogIn, LogOut, type LucideIcon, Mail,
  MessageSquare, MousePointer, OctagonAlert, OctagonX, Package, PackageX, Percent, Phone, PiggyBank, Printer, Receipt, RefreshCw, ScanLine, Send, Shield, ShieldAlert,
  ShieldCheck, ShoppingCart, SlidersHorizontal, Smartphone, Sparkles, Star, Store, Tag, ThumbsUp, Timer, TriangleAlert, Truck, Undo2, Upload, User, UserCheck,
  UserPlus, Users, UserX, Wallet, Warehouse, WifiOff, Zap,
} from "lucide-react";
import { createContext, type CSSProperties, useContext } from "react";
import { DEFAULT_EVENT_THEME, EVENTS, type EventIconKey, type EventIconStyle, type EventKey, type EventRole, type EventTheme, eventIcon } from "../events";
import { cn } from "cn";
import { onColor } from "../tokens";

/** Bibliothèque d'icônes des événements : uniquement Lucide (seule famille d'icônes de l'interface) */
export const EVENT_ICON_COMPONENTS: Record<EventIconKey, LucideIcon> = {
  "circle-check": CircleCheck, "circle-x": CircleX, "triangle-alert": TriangleAlert, info: Info, "circle-alert": CircleAlert, "octagon-alert": OctagonAlert,
  "octagon-x": OctagonX, "badge-check": BadgeCheck, "circle-help": CircleHelp, ban: Ban, star: Star, flag: Flag, heart: Heart, "thumbs-up": ThumbsUp,
  clock: Clock, hourglass: Hourglass, "alarm-clock": AlarmClock, "calendar-x": CalendarX, calendar: Calendar, "calendar-clock": CalendarClock, timer: Timer, history: History, loader: Loader,
  "user-plus": UserPlus, "user-check": UserCheck, "user-x": UserX, user: User, users: Users, "at-sign": AtSign, "message-square": MessageSquare, mail: Mail, send: Send, phone: Phone,
  "file-pen": FilePen, "file-text": FileText, "file-check": FileCheck, "file-x": FileX, files: Files, archive: Archive, download: Download, upload: Upload, printer: Printer, "clipboard-check": ClipboardCheck,
  receipt: Receipt, banknote: Banknote, "credit-card": CreditCard, smartphone: Smartphone, percent: Percent, undo: Undo2, wallet: Wallet, coins: Coins, "piggy-bank": PiggyBank, landmark: Landmark, "hand-coins": HandCoins, tag: Tag,
  package: Package, "package-x": PackageX, truck: Truck, warehouse: Warehouse, "arrow-left-right": ArrowLeftRight, barcode: Barcode, "shopping-cart": ShoppingCart, boxes: Boxes, "scan-line": ScanLine, store: Store,
  bell: Bell, "bell-ring": BellRing, lock: Lock, "lock-open": LockOpen, key: Key, shield: Shield, "shield-check": ShieldCheck, "shield-alert": ShieldAlert, "log-in": LogIn, "log-out": LogOut,
  refresh: RefreshCw, "wifi-off": WifiOff, "cloud-check": CloudCheck, sliders: SlidersHorizontal, zap: Zap, sparkles: Sparkles, eye: Eye,
  "arrow-right": ArrowRight, pointer: MousePointer, external: ExternalLink, "circle-plus": CirclePlus, "circle-minus": CircleMinus,
};

/** Réglage des événements de l'entreprise, en vigueur dans l'application (fourni par l'application) */
export type EventThemeValue = EventTheme & { set: (theme: EventTheme) => void };
export const EventThemeContext = createContext<EventThemeValue>({ ...DEFAULT_EVENT_THEME, set: () => {} });
export const useEventTheme = () => useContext(EventThemeContext);

type DrawProps = { role: EventRole; icon: EventIconKey; iconStyle: EventIconStyle; className?: string; label?: string; colors?: { text: string; icon: string } };

/**
 * Dessine une icône d'événement dans le style choisi : Trait, Pastille douce, Pastille pleine, Carré plein.
 * Couleur : variables --sc-evi-<rôle> (ou couleurs passées pour un aperçu).
 */
export function EventGlyph({ role, icon, iconStyle, className = "size-6", label, colors }: DrawProps) {
  const Icon = EVENT_ICON_COMPONENTS[icon];
  const c = colors?.icon ?? `var(--sc-evi-${role})`;
  const solid = iconStyle === "plein" || iconStyle === "carre";
  const style: CSSProperties =
    iconStyle === "trait"
      ? { color: c }
      : { color: solid ? (colors ? onColor(colors.icon) : `var(--sc-evon-${role})`) : c, background: solid ? c : `color-mix(in srgb, ${c} 15%, transparent)` };
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-event-icon={icon}
      data-icon-style={iconStyle}
      style={style}
      className={cn(
        // Taille donnée par className (size-…) ; le dessin occupe 64 % d'une pastille (une marge en % suivrait la largeur du parent)
        "inline-grid shrink-0 place-items-center",
        // Trait : même taille de dessin que dans les pastilles, 64 % de la case, sans fond (demande du 08/12/2026)
        "[&>svg]:size-[64%]",
        iconStyle === "carre" ? "rounded-[26%]" : "rounded-full",
        className,
      )}
    >
      <Icon strokeWidth={2.2} />
    </span>
  );
}

/** Icône d'un événement, avec le réglage de l'entreprise */
export function EventIcon({ event, className, label, icon }: { event: EventKey; className?: string; label?: string; icon?: EventIconKey }) {
  const theme = useEventTheme();
  return <EventGlyph role={EVENTS[event][1]} icon={icon ?? eventIcon(theme, event)} iconStyle={theme.iconStyle} className={className} label={label} />;
}

/**
 * Étiquette d'événement : icône + texte dans la couleur du type de message (l'icône accompagne toujours la couleur).
 * icon : icône propre à un écran (ex. Création / Modification du journal d'audit), la couleur restant celle du type de message.
 */
export function EventBadge({ event, children, className, icon }: { event: EventKey; children: React.ReactNode; className?: string; icon?: EventIconKey }) {
  const role = EVENTS[event][1];
  return (
    <span
      data-event={event}
      className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold", className)}
      style={{ color: `var(--sc-ev-${role})`, background: `color-mix(in srgb, var(--sc-ev-${role}) 12%, transparent)` }}
    >
      <EventIcon event={event} icon={icon} className="size-4" />
      {children}
    </span>
  );
}
