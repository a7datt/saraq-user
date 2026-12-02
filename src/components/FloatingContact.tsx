import React, { useEffect, useRef, useState } from "react";
import { Headphones, MoreHorizontal, X, MessageCircle, Facebook, Instagram, Youtube, Send, Globe, Twitter, Link as LinkIcon, Ghost, Music2 } from "lucide-react";
import { StoreAppearance } from "../types";

interface Props {
  appearance: StoreAppearance;
  whatsappLink: string;
  onSupport: () => void;
}

export const SOCIAL_KINDS: Record<string, { label: string; icon: React.ReactNode; bg: string }> = {
  facebook: { label: "فيسبوك", icon: <Facebook size={18} />, bg: "#1877f2" },
  instagram: { label: "إنستغرام", icon: <Instagram size={18} />, bg: "#d62976" },
  telegram: { label: "تيليجرام", icon: <Send size={18} />, bg: "#229ed9" },
  x: { label: "إكس", icon: <Twitter size={18} />, bg: "#111111" },
  tiktok: { label: "تيك توك", icon: <Music2 size={18} />, bg: "#111111" },
  youtube: { label: "يوتيوب", icon: <Youtube size={18} />, bg: "#ff0000" },
  snapchat: { label: "سناب شات", icon: <Ghost size={18} />, bg: "#f7c600" },
  website: { label: "الموقع", icon: <Globe size={18} />, bg: "#0ea5e9" },
  other: { label: "رابط", icon: <LinkIcon size={18} />, bg: "#64748b" },
};

const CYAN = "#1ee8f2";

/** [FLOAT-CONTACT] زرّان عائمان جانبيان: الدعم الفني (يفتح صفحة الدعم) والنقاط الثلاث (واتساب + مواقع التواصل). */
export default function FloatingContact({ appearance, whatsappLink, onSupport }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const modern = appearance.ui_style === "modern";
  const showSupport = appearance.floating_support_enabled !== false;
  const showSocial = appearance.floating_social_enabled !== false;
  const links = (Array.isArray(appearance.social_links) ? appearance.social_links : []).filter(l => l && /^https?:\/\//i.test(l.url));

  useEffect(() => {
    if (!open) return;
    const h = (e: Event) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    document.addEventListener("touchstart", h);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("touchstart", h); };
  }, [open]);

  if (!showSupport && !showSocial) return null;
  const circle = "w-10 h-10 rounded-full flex items-center justify-center shadow-lg active:scale-90 transition-transform";

  return (
    <div ref={ref} className="fixed left-3 z-40 flex flex-col items-start gap-2.5" style={{ bottom: "88px" }} dir="ltr">
      {open && showSocial && (
        <div className="flex flex-col gap-2 mb-0.5">
          <a href={whatsappLink} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}
            className="flex items-center gap-2 bg-white text-gray-800 rounded-full pl-1 pr-3 py-1 shadow-lg text-[11px] font-bold">
            <span className="w-8 h-8 rounded-full flex items-center justify-center text-white" style={{ background: "#25d366" }}><MessageCircle size={18} /></span>واتساب
          </a>
          {links.map((l, i) => {
            const k = SOCIAL_KINDS[l.kind] || SOCIAL_KINDS.other;
            return (
              <a key={i} href={l.url} target="_blank" rel="noopener noreferrer nofollow" onClick={() => setOpen(false)}
                className="flex items-center gap-2 bg-white text-gray-800 rounded-full pl-1 pr-3 py-1 shadow-lg text-[11px] font-bold">
                <span className="w-8 h-8 rounded-full flex items-center justify-center text-white" style={{ background: k.bg }}>{k.icon}</span>{l.label || k.label}
              </a>
            );
          })}
        </div>
      )}
      {showSupport && (
        <button onClick={() => { setOpen(false); onSupport(); }} aria-label="الدعم الفني" className={circle} style={modern ? { background: "var(--brand)", color: "var(--brand-contrast, #fff)" } : { background: CYAN, color: "#05242a" }}>
          <Headphones size={20} />
        </button>
      )}
      {showSocial && (
        <button onClick={() => setOpen(o => !o)} aria-label="مواقع التواصل" className={circle} style={modern ? { background: "var(--brand)", color: "var(--brand-contrast, #fff)" } : { background: CYAN, color: "#05242a" }}>
          {open ? <X size={20} /> : <MoreHorizontal size={22} />}
        </button>
      )}
    </div>
  );
}
