import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { AppVideoLinks } from "./AppVideoLinks";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let saved: PromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); saved = e as PromptEvent; listeners.forEach((f) => f()); });
  window.addEventListener("appinstalled", () => { saved = null; listeners.forEach((f) => f()); });
}

type Mode = "hidden" | "prompt" | "ios" | "mac";

function detect(): Mode {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true) return "hidden";
  if (saved) return "prompt";
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) return "ios";
  const safari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/.test(ua);
  if (/Macintosh/.test(ua) && safari) return "mac";
  // Chrome / Edge fire beforeinstallprompt later; show once it arrives. Firefox etc. stay hidden.
  return "hidden";
}

export function AddAppButton({ onDone, variant = "menu" }: { onDone?: () => void; variant?: "menu" | "nav" }) {
  const [mode, setMode] = useState<Mode>("hidden");
  const [popup, setPopup] = useState(false);

  useEffect(() => {
    const update = () => setMode(detect());
    update();
    listeners.add(update);
    return () => { listeners.delete(update); };
  }, []);

  if (mode === "hidden") return variant === "menu" ? <AppVideoLinks /> : null;

  const install = async () => {
    if (mode === "prompt" && saved) {
      await saved.prompt();
      await saved.userChoice;
      saved = null;
      setMode(detect());
      onDone?.();
      return;
    }
    setPopup(true);
  };

  const btn = variant === "nav"
    ? "flex min-h-11 items-center gap-2 rounded-xl border border-border-strong px-4 text-sm font-medium hover:bg-card"
    : "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-border-strong font-medium";

  return (
    <div className={variant === "menu" ? "mt-3" : ""}>
      <button type="button" onClick={install} className={btn}>
        <Download className="h-4 w-4" aria-hidden /> Install app
      </button>
      {variant === "menu" && <AppVideoLinks />}
      {popup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4" onClick={() => setPopup(false)}>
          <div role="dialog" aria-label="Install Apex Chat Date" className="w-full max-w-sm rounded-2xl border border-border-strong bg-card p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Install Apex Chat Date</h2>
              <button type="button" aria-label="Close" onClick={() => setPopup(false)} className="flex h-11 w-11 items-center justify-center rounded-xl"><X className="h-5 w-5" /></button>
            </div>
            {mode === "ios" ? (
              <>
                <ol className="mt-3 space-y-2 text-sm">
                  <li>1. Tap the Share button at the bottom of Safari.</li>
                  <li>2. Tap "Add to Home Screen."</li>
                  <li>3. Tap "Add."</li>
                </ol>
                <p className="mt-3 text-sm text-muted-foreground">Installing also lets you get message alerts on iPhone.</p>
              </>
            ) : (
              <p className="mt-3 text-sm">In Safari's menu bar, click File, then "Add to Dock."</p>
            )}
            <button type="button" onClick={() => setPopup(false)} className="mt-5 flex min-h-12 w-full items-center justify-center rounded-xl bg-primary font-semibold text-primary-foreground">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
