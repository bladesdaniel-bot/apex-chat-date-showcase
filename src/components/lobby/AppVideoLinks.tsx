import { useState } from "react";
import { Maximize2, Minimize2, PlayCircle, X } from "lucide-react";
import iphone from "@/assets/videos/add_to_home_screen_iphone_v2.mp4.asset.json";
import android from "@/assets/videos/add_to_home_screen_android_v2.mp4.asset.json";

const VIDEOS = [
  { key: "iphone", label: "iPhone how-to", url: iphone.url },
  { key: "android", label: "Android how-to", url: android.url },
];

export function AppVideoLinks() {
  const [open, setOpen] = useState<(typeof VIDEOS)[number] | null>(null);
  const [big, setBig] = useState(false);

  return (
    <>
      <div className="mt-1 flex justify-center gap-2">
        {VIDEOS.map((v) => (
          <button key={v.key} type="button" onClick={() => { setBig(false); setOpen(v); }}
            className="flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm text-muted-foreground hover:text-foreground">
            <PlayCircle className="h-4 w-4" /> {v.label}
          </button>
        ))}
      </div>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 p-4" onClick={() => setOpen(null)}>
          <div onClick={(e) => e.stopPropagation()}
            className={`flex flex-col overflow-hidden rounded-2xl border border-border-strong bg-card ${big ? "h-full w-full" : "w-full max-w-[300px]"}`}>
            <div className="flex items-center justify-between px-3 py-1">
              <span className="text-sm font-medium">{open.label}</span>
              <div className="flex">
                <button type="button" aria-label={big ? "Make smaller" : "Make bigger"} onClick={() => setBig((b) => !b)} className="flex h-11 w-11 items-center justify-center">
                  {big ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </button>
                <button type="button" aria-label="Close video" onClick={() => setOpen(null)} className="flex h-11 w-11 items-center justify-center">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <video src={open.url} controls autoPlay playsInline className={`w-full bg-background ${big ? "min-h-0 flex-1 object-contain" : ""}`} />
          </div>
        </div>
      )}
    </>
  );
}
