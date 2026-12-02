import React from "react";
import { ArrowRight } from "lucide-react";

interface Props { title: string; onBack?: () => void; right?: React.ReactNode; }
/** [DS] شريط رأس الصفحة الموحّد: سهم رجوع + عنوان + إجراء اختياري على اليسار. */
export default function PageBar({ title, onBack, right }: Props) {
  return (
    <div className="sq-pagebar">
      {onBack && (
        <button onClick={onBack} aria-label="رجوع" className="sq-back active:scale-95 transition-transform">
          <ArrowRight size={20} />
        </button>
      )}
      <h2 className="clr-title flex-1 min-w-0 truncate">{title}</h2>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}
