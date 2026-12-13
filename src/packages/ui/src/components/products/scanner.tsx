"use client";

import { CameraOffIcon, ScanBarcodeIcon, SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";

/** Lecteur de codes-barres du navigateur (Chrome, Edge, Android) ; absent de certains navigateurs */
type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorClass = new (options: { formats: string[] }) => Detector;

type CameraState = "starting" | "live" | "noReader" | "denied" | "none";

/**
 * Scanner (retour du 13/12/2026) : ouvre la caméra arrière du téléphone ou la webcam, lit le code-barres
 * avec le lecteur intégré au navigateur, sans outil ajouté. L'image reste sur l'appareil : rien n'est envoyé.
 * Si le navigateur ne sait pas lire les codes-barres ou si la caméra est refusée, on tape le code.
 */
export function ScannerDialog({ open, onOpenChange, onCode }: { open: boolean; onOpenChange: (open: boolean) => void; onCode: (code: string) => boolean }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Le contenu n'existe que fenêtre ouverte : la caméra s'allume à l'ouverture et s'éteint à la fermeture */}
      {open && <ScannerBody onCode={onCode} />}
    </Dialog>
  );
}

function ScannerBody({ onCode }: { onCode: (code: string) => boolean }) {
  const t = useTranslations("ui.products.scanner");
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<CameraState>("starting");
  const [typed, setTyped] = useState("");
  const [missing, setMissing] = useState("");
  // Dernière fonction reçue, sans rallumer la caméra à chaque affichage
  const handler = useRef(onCode);
  useEffect(() => {
    handler.current = onCode;
  }, [onCode]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let stopped = false;
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setState("none");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      } catch (e) {
        return setState(e instanceof DOMException && e.name === "NotAllowedError" ? "denied" : "none");
      }
      if (stopped) return stream.getTracks().forEach((tr) => tr.stop());
      const el = video.current;
      if (!el) return;
      el.srcObject = stream;
      await el.play().catch(() => undefined);
      const Reader = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
      if (!Reader) return setState("noReader");
      setState("live");
      const reader = new Reader({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39"] });
      let busy = false;
      timer = setInterval(async () => {
        // Une seule lecture à la fois : pas d'empilement sur un téléphone lent
        if (busy) return;
        busy = true;
        const found = await reader.detect(el).catch(() => []);
        busy = false;
        const code = found[0]?.rawValue?.trim();
        if (code && !stopped) {
          // Code lu mais inconnu : on le signale et la lecture continue
          if (handler.current(code)) stopped = true;
          else setMissing(code);
        }
      }, 300);
    };
    void start();
    // Fenêtre fermée : la caméra s'éteint
    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const submit = () => {
    const code = typed.trim();
    if (code) setMissing(onCode(code) ? "" : code);
  };

  return (
    <DialogContent className="sm:max-w-md" data-testid="scanner" data-camera={state}>
      <DialogTitle className="flex items-center gap-2">
        <ScanBarcodeIcon className="size-4" />
        {t("title")}
      </DialogTitle>
      <DialogDescription>{t(`state.${state}`)}</DialogDescription>
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg border bg-muted">
        <video ref={video} muted playsInline className={`size-full object-cover ${state === "live" || state === "noReader" ? "" : "hidden"}`} data-testid="scanner-video" />
        {(state === "denied" || state === "none") && (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            <CameraOffIcon className="size-8" />
            {t("noCamera")}
          </span>
        )}
        {state === "live" && <span aria-hidden className="absolute inset-x-8 top-1/2 h-0.5 bg-selection/80" />}
      </div>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="flex flex-1 flex-col gap-1 text-sm">
          <span className="font-medium">{t("typeCode")}</span>
          <Input value={typed} onChange={(e) => setTyped(e.target.value.replace(/[^0-9A-Za-z-]/g, "").slice(0, 40))} placeholder={t("placeholder")} data-testid="scanner-input" />
        </label>
        <Button type="submit" disabled={!typed.trim()} data-testid="scanner-search">
          <SearchIcon />
          {t("search")}
        </Button>
      </form>
      {missing && (
        <p role="alert" className="text-sm text-red-strong" data-testid="scanner-missing">
          {t("notFound", { code: missing })}
        </p>
      )}
    </DialogContent>
  );
}
