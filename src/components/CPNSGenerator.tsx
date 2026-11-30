import React, { useState } from 'react';
import { Award, Sparkles, BookOpen, CheckCircle2, AlertCircle, Printer, Copy, Check, FileText, Loader2, Trash2 } from 'lucide-react';
import ModelSelector from './ModelSelector';
import { GoogleGenAI, Type } from '../lib/genai';
import { getWatermarkHtml, createPrintWindow } from '../utils/print';
import { useAuth } from '../AuthContext';
import {
  CPNSMode,
  CPNSSubtesCode,
  CPNSQuestionItem,
  buildCPNSSystemInstruction,
  buildCPNSPrompt,
  isPPPKMode,
  isFourOptionSubtes,
  isWeightedScaleSubtes,
  getSubtesDisplayName
} from '../lib/cpnsSkillLoader';
import { ReferenceFile, REF_MAX_FILES, REF_ACCEPT, processReferenceFile, buildContentsWithReferences } from '../utils/referenceFiles';

const SUB_TOPIK_MAP: Record<CPNSMode, string[]> = {
  TWK: [
    'Semua 5 Pilar TWK',
    'Nasionalisme (Identitas & Kedaulatan Bangsa)',
    'Integritas (Anti-Korupsi & Keteladanan Tokoh)',
    'Bela Negara (5 Nilai Dasar UU No. 23/2019)',
    'Pilar Negara: Pancasila (Sila 1-5 & Ideologi)',
    'Pilar Negara: UUD 1945 & Ketatanegaraan',
    'Pilar Negara: NKRI & Sejarah Kemerdekaan/Diplomasi',
    'Pilar Negara: Bhinneka Tunggal Ika & Integrasi',
    'Bahasa Negara (EYD V, Kalimat Efektif, Diksi)'
  ],
  TIU: [
    'Semua Topik TIU',
    'Verbal: Analogi Kalimat & Relasi Kompleks',
    'Verbal: Silogisme Berantai & Kontraposisi',
    'Verbal: Penalaran Analitis (5–6 Entitas & Kendala)',
    'Numerik: Berhitung Cepat (Aljabar & Pecahan Bertingkat)',
    'Numerik: Deret Angka (2 Larik & Bertingkat)',
    'Numerik: Perbandingan Kuantitatif (Uji Domain x vs y)',
    'Numerik: Soal Cerita Multi-Tahap (Aritmetika & Kecepatan)',
    'Figural: Penalaran Spasial & Matriks Pola Unicode'
  ],
  TKP: [
    'Semua 6 Aspek BerAKHLAK',
    'Pelayanan Publik: Pemenuhan kebutuhan masyarakat ramah, tanggap & profesional',
    'Sosial Budaya: Adaptasi kerja efektif dalam masyarakat majemuk multikultural',
    'Jejaring Kerja: Membangun hubungan, kerjasama & kolaborasi tim',
    'Teknologi Informasi dan Komunikasi (TIK): Pemanfaatan efektif untuk kinerja & layanan',
    'Anti Radikalisme: Toleransi, anti-kekerasan & penangkalan radikalisme',
    'Profesionalisme: Tanggung jawab tugas sesuai nilai & kode etik instansi'
  ],
  FULL_SKD: ['Standar Lengkap CAT BKN (TWK + TIU + TKP)'],
  PPPK_TEKNIS_GURU: [
    'Semua Kompetensi SJT Guru (Kemendikdasmen 2025–2026)',
    'Pembelajaran Mendalam (Permendikdasmen 1/2026)',
    'Asesmen Autentik, KKTP & Umpan Balik (PPA 2025)',
    'Diferensiasi Pembelajaran & Murid Inklusi (ABK)',
    'Budaya Sekolah Aman & Nyaman / Disiplin Positif (Permendikdasmen 6/2026)',
    'Kokurikuler, 8 Dimensi Profil Lulusan & Catur Pusat Pendidikan',
    'Etika Profesi Guru, Refleksi Ruang GTK & Komunikasi Orang Tua'
  ],
  PPPK_TEKNIS_UMUM: [
    'Semua Formasi Teknis ASN (UU 20/2023 & Pelayanan Publik)',
    'Administrasi Perkantoran & Tata Naskah Dinas',
    'Pelayanan Publik & Pengelolaan Pengaduan (UU 25/2009)',
    'Arsiparis & Pengelolaan Kearsipan Dinamis (ANRI)',
    'Pranata Komputer, SPBE & Keamanan Informasi',
    'Analis Kebijakan, SAKIP & Evaluasi Program',
    'Pengadaan Barang/Jasa Pemerintah (Perpres 16/2018 jo 12/2021)'
  ],
  PPPK_MANAJERIAL: [
    'Semua 8 Kompetensi Manajerial ASN',
    'Integritas & Penegakan Kode Etik',
    'Kerja Sama & Sinergi Tim',
    'Komunikasi Efektif & Persuasif',
    'Orientasi pada Hasil & Mutu Kerja',
    'Pelayanan Publik Responsif',
    'Pengembangan Diri dan Orang Lain (Coaching)',
    'Mengelola Perubahan & Inovasi',
    'Pengambilan Keputusan Berbasis Data'
  ],
  PPPK_SOSKUL: [
    'Semua Indikator Perekat Bangsa',
    'Kepekaan terhadap Keberagaman Budaya/Agama/Suku',
    'Kemampuan Berhubungan Sosial & Jejaring Harmonis',
    'Kepekaan terhadap Persatuan & Anti-Diskriminasi',
    'Empati & Mediasi Konflik Multikultural'
  ],
  PPPK_WAWANCARA: [
    'Semua Aspek Wawancara CAT (Integritas & Moralitas)',
    'Integritas & Keteguhan Anti-Korupsi/Gratifikasi',
    'Moralitas, Kejujuran & Etika Profesi ASN',
    'Komitmen Pengabdian & Kesiapan Penempatan',
    'Kematangan Emosi & Netralitas di Bawah Tekanan'
  ],
  FULL_PPPK: [
    'Paket Lengkap PPPK Guru (Teknis Guru SJT + Manajerial + Soskul + Wawancara)',
    'Paket Lengkap PPPK Teknis Umum (Teknis Jabatan + Manajerial + Soskul + Wawancara)'
  ]
};

const OPSI_5 = ['A', 'B', 'C', 'D', 'E'] as const;
const OPSI_4 = ['A', 'B', 'C', 'D'] as const;
const VALID_SUBTES: CPNSSubtesCode[] = [
  'TWK', 'TIU', 'TKP',
  'PPPK_TEKNIS_GURU', 'PPPK_TEKNIS_UMUM', 'PPPK_MANAJERIAL', 'PPPK_SOSKUL', 'PPPK_WAWANCARA'
];

// Normalisasi kunci objektif menjadi satu huruf A-E (misal "B. Pasal 24C" -> "B")
const normalizeKunci = (raw: string): string => {
  const m = (raw || '').trim().toUpperCase().match(/^[A-E]/);
  return m ? m[0] : '';
};

export default function CPNSGenerator() {
  const { profile } = useAuth();
  const userRole = (profile?.role || 'siswa').toLowerCase();
  const isAdminOrOwner = userRole === 'owner' || userRole === 'admin';

  const [selectedModel, setSelectedModel] = useState('openai-large');
  const [jalur, setJalur] = useState<'cpns' | 'pppk'>('cpns');
  const [mode, setMode] = useState<CPNSMode>('TWK');
  const [subTopik, setSubTopik] = useState(SUB_TOPIK_MAP.TWK[0]);
  const [jumlahSoal, setJumlahSoal] = useState<number>(10);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [questions, setQuestions] = useState<CPNSQuestionItem[]>([]);
  const [referenceFiles, setReferenceFiles] = useState<ReferenceFile[]>([]);
  const [isReadingRef, setIsReadingRef] = useState(false);
  const [refError, setRefError] = useState('');

  const handleReferenceFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setRefError('');
    setIsReadingRef(true);
    const added: ReferenceFile[] = [];
    for (const file of Array.from(fileList)) {
      if (referenceFiles.length + added.length >= REF_MAX_FILES) {
        setRefError(`Maksimal ${REF_MAX_FILES} file referensi.`);
        break;
      }
      try {
        added.push(await processReferenceFile(file));
      } catch (e: any) {
        setRefError(e?.message || 'Gagal memproses file.');
      }
    }
    if (added.length) setReferenceFiles(prev => [...prev, ...added]);
    setIsReadingRef(false);
  };

  if (!isAdminOrOwner) {
    return (
      <div className="max-w-2xl mx-auto my-12 p-8 bg-white border border-red-200 rounded-2xl shadow-sm text-center">
        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-inner">
          <AlertCircle size={32} />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Akses Terbatas: Khusus Administrator</h2>
        <p className="text-sm text-gray-600 leading-relaxed mb-6">
          Fitur Generator Soal SKD CPNS / PPPK Guru &amp; Teknis saat ini hanya dapat diakses oleh Administrator &amp; Pengelola Sistem.
        </p>
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 text-xs font-semibold rounded-lg">
          Peran Akun Anda: <span className="font-bold text-red-600 uppercase">{userRole}</span>
        </div>
      </div>
    );
  }

  const handleJalurChange = (nextJalur: 'cpns' | 'pppk') => {
    setJalur(nextJalur);
    const defaultMode: CPNSMode = nextJalur === 'cpns' ? 'TWK' : 'PPPK_TEKNIS_GURU';
    setMode(defaultMode);
    setSubTopik(SUB_TOPIK_MAP[defaultMode][0]);
    setJumlahSoal(10);
  };

  const handleModeChange = (newMode: CPNSMode) => {
    setMode(newMode);
    setSubTopik(SUB_TOPIK_MAP[newMode][0]);
    setJumlahSoal(newMode === 'FULL_SKD' || newMode === 'FULL_PPPK' ? 20 : 10);
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    setError(null);
    try {
      const ai = new GoogleGenAI({ apiKey: '' });
      const hasRefs = referenceFiles.length > 0;
      const isDefaultAllTopic = subTopik.startsWith('Semua') || mode === 'FULL_SKD';
      const prompt = buildCPNSPrompt({
        mode,
        subTopik: isDefaultAllTopic ? '' : subTopik,
        totalSoal: jumlahSoal,
        hasReferenceFiles: hasRefs
      });

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          soalList: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                no: { type: Type.STRING },
                subtes: { type: Type.STRING },
                kategori: { type: Type.STRING },
                pertanyaan: { type: Type.STRING },
                opsi: {
                  type: Type.OBJECT,
                  properties: {
                    A: { type: Type.STRING }, B: { type: Type.STRING }, C: { type: Type.STRING },
                    D: { type: Type.STRING }, E: { type: Type.STRING }
                  },
                  required: ['A', 'B', 'C', 'D']
                },
                kunci: { type: Type.STRING },
                skorOpsi: {
                  type: Type.OBJECT,
                  properties: {
                    A: { type: Type.NUMBER }, B: { type: Type.NUMBER }, C: { type: Type.NUMBER },
                    D: { type: Type.NUMBER }, E: { type: Type.NUMBER }
                  }
                },
                skor: { type: Type.STRING },
                pembahasan: { type: Type.STRING }
              },
              required: ['no', 'pertanyaan', 'opsi', 'kunci', 'pembahasan']
            }
          }
        },
        required: ['soalList']
      };

      const response = await ai.models.generateContent({
        model: selectedModel,
        contents: buildContentsWithReferences(prompt, referenceFiles),
        config: {
          responseMimeType: 'application/json',
          responseSchema,
          systemInstruction: buildCPNSSystemInstruction(mode, hasRefs)
        }
      });

      const cleanText = (response.text || '{}').replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      let parsed: any = {};
      try {
        parsed = JSON.parse(cleanText);
      } catch {
        const match = cleanText.match(/\{[\s\S]*\}/);
        if (!match) throw new Error('Format respons AI tidak valid. Silakan coba generate ulang.');
        parsed = JSON.parse(match[0]);
      }

      if (!Array.isArray(parsed.soalList) || parsed.soalList.length === 0) {
        throw new Error('Gagal menyusun butir soal. Silakan coba generate ulang.');
      }

      const sanitized: CPNSQuestionItem[] = parsed.soalList.map((item: any, idx: number) => {
        const rawSubtes = String(item.subtes || '').toUpperCase().trim() as CPNSSubtesCode;
        let subtes: CPNSSubtesCode;
        if (mode !== 'FULL_SKD' && mode !== 'FULL_PPPK') {
          subtes = mode;
        } else if (VALID_SUBTES.includes(rawSubtes)) {
          subtes = rawSubtes;
        } else {
          subtes = mode === 'FULL_PPPK' ? 'PPPK_TEKNIS_GURU' : 'TWK';
        }

        const fourOpt = isFourOptionSubtes(subtes);
        const weighted = isWeightedScaleSubtes(subtes);
        const letters = fourOpt ? OPSI_4 : OPSI_5;
        const skorOpsi = weighted && item.skorOpsi ? item.skorOpsi : undefined;

        const opsiObj: CPNSQuestionItem['opsi'] = {
          A: item.opsi?.A || '',
          B: item.opsi?.B || '',
          C: item.opsi?.C || '',
          D: item.opsi?.D || '',
          ...(!fourOpt && item.opsi?.E ? { E: item.opsi.E } : {})
        };

        return {
          no: String(idx + 1),
          subtes,
          kategori: item.kategori || '',
          pertanyaan: item.pertanyaan || '',
          opsi: opsiObj,
          kunci: weighted
            ? (skorOpsi ? letters.map(h => `${h}=${skorOpsi[h] ?? '?'}`).join(' | ') : item.kunci || '')
            : normalizeKunci(item.kunci),
          skorOpsi,
          skor: fourOpt ? 'Skala 1 - 4' : weighted ? 'Skala 1 - 5' : '5',
          pembahasan: item.pembahasan || ''
        };
      });

      setQuestions(sanitized);
    } catch (err: any) {
      console.error('CPNS/PPPK Generation Error:', err);
      setError(err?.message || 'Terjadi kesalahan saat menyusun soal.');
    } finally {
      setIsGenerating(false);
    }
  };

  const getQuestionLetters = (q: CPNSQuestionItem) =>
    isFourOptionSubtes(q.subtes) || !q.opsi.E ? OPSI_4 : OPSI_5;

  // Distribusi kunci soal objektif (TWK, TIU, PPPK Teknis Umum) untuk verifikasi Key Balancing
  const kunciDistribusi = OPSI_5.map(h => ({
    huruf: h,
    jumlah: questions.filter(q => !isWeightedScaleSubtes(q.subtes) && q.kunci === h).length
  }));
  const adaSoalObjektif = questions.some(q => !isWeightedScaleSubtes(q.subtes));

  const handlePrint = () => {
    const printWindow = createPrintWindow();
    const watermark = getWatermarkHtml(profile?.role);
    const pppk = isPPPKMode(mode);
    const body = questions.map((q, i) => {
      const letters = getQuestionLetters(q);
      return `
      <div style="margin-bottom: 18px; page-break-inside: avoid;">
        <p style="margin: 0 0 6px 0; font-size: 13px; line-height: 1.5;"><strong>${i + 1}.</strong> ${q.pertanyaan}</p>
        <div style="margin-left: 18px; font-size: 12.5px; line-height: 1.6;">
          ${letters.map(h => `<div>${h}. ${q.opsi[h] || ''}</div>`).join('')}
        </div>
      </div>`;
    }).join('');
    const kunciBody = questions.map((q, i) => `
      <div style="margin-bottom: 12px; page-break-inside: avoid; font-size: 12px; line-height: 1.5;">
        <strong>${i + 1}. [${getSubtesDisplayName(q.subtes)}${q.kategori ? ' - ' + q.kategori : ''}]</strong> Kunci: ${q.kunci} | Skor: ${q.skor}<br/>
        ${q.pembahasan}
      </div>`).join('');

    const judulCetak = pppk
      ? 'LATIHAN SELEKSI KOMPETENSI PPPK GURU & TEKNIS (CAT BKN)'
      : 'LATIHAN SELEKSI KOMPETENSI DASAR (SKD) CPNS (CAT BKN)';
    const subJudulCetak = pppk
      ? `Mengacu KepmenPANRB No. 347 & 348 Tahun 2024 — Subtes: ${mode === 'FULL_PPPK' ? 'Paket Lengkap PPPK' : getSubtesDisplayName(mode)} — ${questions.length} Butir`
      : `Mengacu KepmenPANRB No. 321 Tahun 2024 — Subtes: ${mode === 'FULL_SKD' ? 'Campuran TWK, TIU, TKP' : mode} — ${questions.length} Butir`;

    printWindow.document.write(`
      <html><head><title>${judulCetak}</title></head>
      <body>
        <div style="font-family: Arial, sans-serif; padding: 24px; color: #1e293b;">
          <div style="text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px;">
            <h2 style="margin: 0; font-size: 17px;">${judulCetak}</h2>
            <p style="margin: 4px 0 0 0; font-size: 12px;">${subJudulCetak}</p>
          </div>
          ${watermark}
          ${body}
          <div class="page-break"></div>
          <h3 style="font-size: 15px; border-bottom: 1px solid #94a3b8; padding-bottom: 6px;">KUNCI JAWABAN & PEMBAHASAN</h3>
          ${kunciBody}
        </div>
      </body></html>
    `);
    printWindow.document.close();
  };

  const handleCopyAll = () => {
    const text = questions.map((q, i) => {
      const letters = getQuestionLetters(q);
      return `${i + 1}. [${getSubtesDisplayName(q.subtes)}] ${q.pertanyaan}\n${letters.map(h => `${h}. ${q.opsi[h] || ''}`).join('\n')}\n\nKunci: ${q.kunci}\nPembahasan: ${q.pembahasan}\n`;
    }).join('\n---\n\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const cpnsCards: { id: CPNSMode; label: string; desc: string; badge: string }[] = [
    { id: 'TWK', label: 'TWK', desc: 'Wawasan Kebangsaan (5 Pilar, 5 opsi A–E)', badge: 'Ambang 65' },
    { id: 'TIU', label: 'TIU', desc: 'Inteligensi Umum (Verbal, Numerik, Spasial)', badge: 'Ambang 80' },
    { id: 'TKP', label: 'TKP', desc: 'Karakteristik Pribadi (6 Aspek BerAKHLAK, 1–5)', badge: 'Ambang 166' },
    { id: 'FULL_SKD', label: 'Paket SKD', desc: 'Gabungan TWK + TIU + TKP (30:35:45)', badge: 'Proporsional' }
  ];

  const pppkCards: { id: CPNSMode; label: string; desc: string; badge: string }[] = [
    { id: 'PPPK_TEKNIS_GURU', label: 'Teknis Guru (SJT)', desc: 'Pedagogik & Profesional Guru 2025–2026 (5 opsi)', badge: 'Skala 1–5' },
    { id: 'PPPK_TEKNIS_UMUM', label: 'Teknis Umum', desc: 'Kompetensi Jabatan Fungsional/Pelaksana (5 opsi)', badge: 'Benar 5 / 0' },
    { id: 'PPPK_MANAJERIAL', label: 'Manajerial', desc: '8 Kompetensi Manajerial ASN (4 opsi A–D)', badge: 'Skala 1–4' },
    { id: 'PPPK_SOSKUL', label: 'Sosio-Kultural', desc: 'Perekat Bangsa & Keberagaman (4 opsi A–D)', badge: 'Skala 1–4' },
    { id: 'PPPK_WAWANCARA', label: 'Wawancara CAT', desc: 'Integritas & Moralitas ASN (4 opsi A–D)', badge: 'Skala 1–4' },
    { id: 'FULL_PPPK', label: 'Paket PPPK', desc: 'Teknis + Manajerial + Soskul + Wawancara', badge: 'Lengkap' }
  ];

  const activeCards = jalur === 'cpns' ? cpnsCards : pppkCards;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <Award size={18} className="text-blue-600" />
              <h1 className="text-xl font-bold text-slate-900">Generator Soal SKD CPNS / PPPK Guru &amp; Teknis</h1>
              <span className="text-[10px] bg-red-100 text-red-700 font-bold px-2 py-0.5 rounded-full border border-red-200">
                KHUSUS ADMIN
              </span>
            </div>
            <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
              {jalur === 'cpns'
                ? 'Jalur SKD CPNS mengacu KepmenPANRB No. 321/2024 (TWK, TIU, TKP — 5 opsi A–E; TWK/TIU skor 5/0, TKP bobot 1–5).'
                : 'Jalur Seleksi Kompetensi PPPK mengacu KepmenPANRB No. 347 & 348/2024 (Teknis Guru SJT 1–5, Teknis Umum 5/0, Manajerial/Sosio-Kultural/Wawancara 4 opsi A–D bobot 1–4).'}
            </p>
          </div>
          <div className="w-full md:w-64">
            <ModelSelector modality="text" label="Model Teks AI" value={selectedModel} onChange={setSelectedModel} disabled={isGenerating} />
          </div>
        </div>
      </div>

      {/* Form */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
        {/* Switch Jalur CPNS vs PPPK */}
        <div className="bg-slate-100 p-1.5 rounded-xl flex gap-1.5">
          <button
            type="button"
            onClick={() => handleJalurChange('cpns')}
            className={`flex-1 py-2.5 px-4 rounded-lg text-xs sm:text-sm font-bold transition-all ${
              jalur === 'cpns' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            SKD CPNS (KepmenPANRB 321/2024)
          </button>
          <button
            type="button"
            onClick={() => handleJalurChange('pppk')}
            className={`flex-1 py-2.5 px-4 rounded-lg text-xs sm:text-sm font-bold transition-all ${
              jalur === 'pppk' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Seleksi Kompetensi PPPK Guru &amp; Teknis (347/2024)
          </button>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
            <BookOpen size={14} className="text-blue-600" /> Pilih Subtes {jalur === 'cpns' ? 'SKD CPNS' : 'Seleksi Kompetensi PPPK'}
          </label>
          <div className={`grid grid-cols-2 ${jalur === 'cpns' ? 'md:grid-cols-4' : 'md:grid-cols-3'} gap-2.5`}>
            {activeCards.map(c => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleModeChange(c.id)}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  mode === c.id
                    ? jalur === 'pppk'
                      ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-500'
                      : 'border-blue-600 bg-blue-50 ring-1 ring-blue-500'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-sm font-bold text-slate-900">{c.label}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold shrink-0">{c.badge}</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-snug">{c.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {mode !== 'FULL_SKD' && (
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              {mode === 'FULL_PPPK' ? 'Pilih Jenis Formasi Paket PPPK' : 'Fokus Materi / Kompetensi'}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {SUB_TOPIK_MAP[mode].map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSubTopik(t)}
                  className={`px-3 py-1.5 text-xs rounded-lg border transition-all ${
                    subTopik === t ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Referensi Materi / Kisi-kisi Opsional */}
        <div className="pt-4 border-t border-slate-100">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Dokumen Referensi / Kisi-kisi (Opsional)
          </label>
          <label
            onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); handleReferenceFiles(e.dataTransfer.files); }}
            className="flex flex-col items-center justify-center gap-1 p-3.5 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 hover:border-blue-400 hover:bg-blue-50/40 cursor-pointer transition-all text-center"
          >
            <input
              type="file"
              multiple
              accept={REF_ACCEPT}
              className="hidden"
              onChange={e => { handleReferenceFiles(e.target.files); e.target.value = ''; }}
            />
            {isReadingRef ? <Loader2 className="w-5 h-5 text-blue-500 animate-spin" /> : <FileText className="w-5 h-5 text-blue-500" />}
            <span className="text-xs font-semibold text-slate-700">{isReadingRef ? 'Membaca file...' : 'Klik atau seret file kisi-kisi/materi ke sini'}</span>
            <span className="text-[10px] text-slate-500">JPG, PNG, PDF, Word (.docx), Excel (.xlsx), TXT · maks {REF_MAX_FILES} file · 5 MB/file</span>
          </label>
          {refError && <p className="text-[11px] text-red-600 mt-1.5">{refError}</p>}
          {referenceFiles.length > 0 && (
            <ul className="mt-2.5 flex flex-col gap-1.5">
              {referenceFiles.map(f => (
                <li key={f.id} className="flex items-center justify-between gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700">
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="truncate font-medium">{f.name}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 flex-shrink-0">
                      {f.kind === 'image' ? 'Gambar' : `${(f.text?.length || 0).toLocaleString('id-ID')} kar.${f.truncated ? ' (potong)' : ''}`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReferenceFiles(prev => prev.filter(x => x.id !== f.id))}
                    className="text-slate-400 hover:text-red-500 flex-shrink-0"
                    aria-label={`Hapus ${f.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-4 border-t border-slate-100">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">Jumlah Soal</label>
            <div className="flex items-center gap-2">
              {[5, 10, 15, 20, 30].map(n => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setJumlahSoal(n)}
                  className={`px-3 py-1 text-xs rounded-md border font-semibold transition-all ${
                    jumlahSoal === n ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerate}
            className="w-full sm:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isGenerating ? (
              <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Menyusun soal...</>
            ) : (
              <><Sparkles size={16} /> Generate Soal {jalur === 'pppk' ? 'PPPK' : 'SKD CPNS'}</>
            )}
          </button>
        </div>

        {error && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" /> {error}
          </div>
        )}
      </div>

      {/* Hasil */}
      {questions.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
            <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-800">{questions.length} soal</span>
              {adaSoalObjektif && (
                <span className="flex items-center gap-1.5">
                  · Sebaran kunci objektif:
                  {kunciDistribusi.map(d => (
                    <span key={d.huruf} className="px-1.5 py-0.5 rounded bg-slate-100 font-mono">{d.huruf}:{d.jumlah}</span>
                  ))}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={handlePrint} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5">
                <Printer size={14} /> Cetak
              </button>
              <button type="button" onClick={handleCopyAll} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5">
                {copied ? <Check size={14} className="text-green-600" /> : <Copy size={14} />} {copied ? 'Tersalin' : 'Salin Semua'}
              </button>
            </div>
          </div>

          {questions.map((q, idx) => {
            const letters = getQuestionLetters(q);
            const weighted = isWeightedScaleSubtes(q.subtes);
            const fourOpt = isFourOptionSubtes(q.subtes);
            return (
              <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-xs">{idx + 1}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${q.subtes.startsWith('PPPK_') ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}`}>
                      {getSubtesDisplayName(q.subtes)}
                    </span>
                    {q.kategori && <span className="text-xs text-slate-500">{q.kategori}</span>}
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {fourOpt ? 'Bobot 1–4' : weighted ? 'Bobot 1–5' : 'Benar 5 · Salah 0'}
                  </span>
                </div>

                <p className="text-sm text-slate-900 leading-relaxed whitespace-pre-wrap">{q.pertanyaan}</p>

                <div className="space-y-2">
                  {letters.map(h => (
                    <div key={h} className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 text-xs flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold shrink-0">{h}</span>
                      <span className="flex-1 text-slate-800 leading-normal">{q.opsi[h]}</span>
                    </div>
                  ))}
                </div>

                <details className="bg-slate-50 rounded-xl border border-slate-200 group">
                  <summary className="cursor-pointer select-none px-4 py-2.5 text-xs font-semibold text-blue-700 flex items-center gap-1.5">
                    <CheckCircle2 size={14} /> Lihat Kunci &amp; Pembahasan
                  </summary>
                  <div className="px-4 pb-4 pt-1 space-y-2 border-t border-slate-200">
                    <p className="text-xs font-bold text-slate-800">Kunci: {q.kunci}</p>
                    {weighted && q.skorOpsi && (
                      <div className="flex flex-wrap gap-1.5">
                        {letters.map(h => (
                          <span key={h} className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-slate-200">
                            {h} = {q.skorOpsi?.[h] ?? '-'}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">{q.pembahasan}</p>
                  </div>
                </details>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
