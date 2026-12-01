import React from 'react';
import { ShieldCheck, Info } from 'lucide-react';
import { getCPCitation } from '../constants';

interface RegulasiBadgeProps {
  mapel?: string;
  isKemenag?: boolean;
  extraCitations?: string[];
  compact?: boolean;
}

export default function RegulasiBadge({
  mapel,
  isKemenag = false,
  extraCitations = [],
  compact = false
}: RegulasiBadgeProps) {
  const citations: string[] = [];
  if (mapel) {
    citations.push(getCPCitation(mapel));
  }
  citations.push('Permendikdasmen No. 10/2025 (8 DPL)');
  citations.push('Permendikdasmen No. 1/2026 (Standar Proses)');
  if (isKemenag) {
    citations.push('KMA No. 1503/2025 & KMA No. 512/2026 (Panca Cinta)');
  }
  for (const extra of extraCitations) {
    if (extra && !citations.includes(extra)) {
      citations.push(extra);
    }
  }

  return (
    <div className={`rounded-xl border border-emerald-200 bg-emerald-50/70 ${compact ? 'p-3' : 'p-4'} text-emerald-950 no-print`}>
      <div className="flex items-start gap-2.5">
        <ShieldCheck size={18} className="text-emerald-600 shrink-0 mt-0.5" />
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 mr-1">
              Rujukan Regulasi Aktif:
            </span>
            {citations.map((cite, idx) => (
              <span
                key={idx}
                className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-800"
              >
                {cite}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-emerald-900/80 leading-relaxed flex items-start gap-1.5">
            <Info size={13} className="shrink-0 mt-0.5 text-emerald-600" />
            <span>
              Dokumen ini disusun dengan bantuan asisten AI sebagai bahan rancangan awal. Pendidik tetap memegang kendali utama untuk meninjau, mengedit, dan menyesuaikan isi dengan kondisi nyata murid di kelas.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
