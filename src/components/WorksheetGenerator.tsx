import React, { useState, useEffect, useMemo } from 'react';
import ModelSelector from './ModelSelector';
import {
  educationLevels,
  phaseClassMap,
  subjectsByLevel,
  getSubjectsForLevelAndPhase,
  normalizeJenjang,
  getCPText,
  getCPCitation,
  KEMENDIKDASMEN_STANDARD_HEADER,
  getSchoolContextPrompt,
} from '../constants';
import { GoogleGenAI } from '../lib/genai';
import PrintSupportModal from './PrintSupportModal';
import PDFRemixUpload from './PDFRemixUpload';
import RegulasiBadge from './RegulasiBadge';
import { useAuth } from '../AuthContext';
import { getWatermarkHtml, getSignatureHtml, universalPrint } from '../utils/print';
import { exportHtmlToDocx } from '../utils/exportDocx';
import { consumeWorkflowHandoff, navigateWithWorkflowHandoff } from '../utils/workflowBridge';
import toast from 'react-hot-toast';
import AIAssistedInput from './AIAssistedInput';
import AIAssistedTextarea from './AIAssistedTextarea';
import {
  FileText,
  Settings,
  List,
  Palette,
  Loader2,
  Printer,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Edit3,
  Check,
  Image as ImageIcon,
  ArrowRight,
  RefreshCw,
  BookOpen,
} from 'lucide-react';

interface WorksheetPair {
  kiri: string;
  kanan: string;
}

interface WorksheetActivity {
  nomor: number;
  tipe: string;
  pertanyaan: string;
  opsi?: string[];
  pasangan?: WorksheetPair[];
  kunciJawaban: string;
  pembahasan: string;
  ilustrasiPrompt?: string;
}

interface WorksheetData {
  nomorAktivitas: string;
  judul: string;
  subjudul: string;
  konteksDaerah?: string;
  tujuanPembelajaranList: string[];
  petunjukBelajar: string[];
  teksBacaan: {
    judul: string;
    paragraf: string[];
  };
  ilustrasiUtamaPrompt?: string;
  aktivitas: WorksheetActivity[];
  refleksiMurid: string;
}

interface RubricRow {
  bentukSoal: string;
  jumlahSoal: number;
  skorPerSoal: number;
  totalSkor: number;
}

const BLOOM_LEVELS = [
  'C1 - Mengingat',
  'C2 - Memahami',
  'C3 - Menerapkan',
  'C4 - Menganalisis',
  'C5 - Mengevaluasi',
  'C6 - Mencipta',
];

const SOLO_LEVELS = [
  'Uni-struktural',
  'Multi-struktural',
  'Relasional',
  'Abstrak Diperluas',
];

const TAXONOMY_OPERATIONAL_GUIDE: Record<string, string> = {
  'C1 - Mengingat': 'C1 Mengingat: mengenali/menyebutkan fakta kunci langsung dari teks atau konsep dasar.',
  'C2 - Memahami': 'C2 Memahami: menafsirkan makna, merangkum gagasan pokok, membandingkan, atau menyimpulkan informasi tersirat.',
  'C3 - Menerapkan': 'C3 Menerapkan: menggunakan konsep, rumus, atau prosedur pada situasi sehari-hari yang baru bagi murid.',
  'C4 - Menganalisis': 'C4 Menganalisis: memecah informasi, menemukan hubungan sebab-akibat, membedakan fakta-opini, atau menelaah struktur masalah.',
  'C5 - Mengevaluasi': 'C5 Mengevaluasi: menilai keputusan, kelayakan argumen, atau pesan moral berdasarkan kriteria/bukti yang jelas.',
  'C6 - Mencipta': 'C6 Mencipta: merancang solusi, alternatif gagasan, atau skenario kreatif yang orisinal.',
  'Uni-struktural': 'SOLO Uni-struktural: fokus pada satu aspek tunggal yang relevan dan jelas.',
  'Multi-struktural': 'SOLO Multi-struktural: mengidentifikasi beberapa aspek/fakta relevan secara terpisah dan terurut.',
  'Relasional': 'SOLO Relasional: menghubungkan beberapa informasi/bagian teks menjadi pemahaman utuh (sebab-akibat, perbandingan, sintesis makna).',
  'Abstrak Diperluas': 'SOLO Abstrak Diperluas: menggeneralisasi dan mentransfer prinsip dari materi ke konteks nyata baru di luar teks.',
};

const TEMPLATE_STYLES: Record<
  string,
  {
    name: string;
    desc: string;
    headerBadgeBg: string;
    ribbonBg: string;
    ribbonText: string;
    sectionBannerBg: string;
    sectionAltBg: string;
    sectionThirdBg: string;
    rubricHeaderBg: string;
    accentColor: string;
    softBg: string;
    borderHex: string;
  }
> = {
  Majalah: {
    name: 'Majalah Edukasi Bergambar (Referensi LKM Cetak)',
    desc: 'Layout 2 kolom bacaan + visual, pita warna seksi soal, grid kartu, & tabel rubrik skor 100.',
    headerBadgeBg: '#1e3a5f',
    ribbonBg: '#facc15',
    ribbonText: '#0f172a',
    sectionBannerBg: '#1d4ed8',
    sectionAltBg: '#0f766e',
    sectionThirdBg: '#334155',
    rubricHeaderBg: '#f59e0b',
    accentColor: '#1e3a5f',
    softBg: '#f0f7ff',
    borderHex: '#93c5fd',
  },
  Akademik: {
    name: 'Akademik Biru (Formal & Rapi)',
    desc: 'Dominan biru kobalt dan abu bersih, cocok untuk SMP/SMA/SMK.',
    headerBadgeBg: '#1d4ed8',
    ribbonBg: '#dbeafe',
    ribbonText: '#1e3a8a',
    sectionBannerBg: '#1e40af',
    sectionAltBg: '#0369a1',
    sectionThirdBg: '#1e293b',
    rubricHeaderBg: '#2563eb',
    accentColor: '#1d4ed8',
    softBg: '#eff6ff',
    borderHex: '#bfdbfe',
  },
  Ceria: {
    name: 'Ceria SD (Ramah Murid Sekolah Dasar)',
    desc: 'Aksen biru langit dan kuning hangat yang bersahabat untuk kelas rendah & tinggi SD.',
    headerBadgeBg: '#0284c7',
    ribbonBg: '#fde047',
    ribbonText: '#0f172a',
    sectionBannerBg: '#0284c7',
    sectionAltBg: '#16a34a',
    sectionThirdBg: '#ea580c',
    rubricHeaderBg: '#f59e0b',
    accentColor: '#0369a1',
    softBg: '#f0f9ff',
    borderHex: '#7dd3fc',
  },
  Minimalis: {
    name: 'Minimalis (Hemat Tinta / Fotokopi Hitam-Putih)',
    desc: 'Garis tegas hitam-putih tanpa blok tinta berat, paling irit untuk fotokopi massal.',
    headerBadgeBg: '#1e293b',
    ribbonBg: '#f1f5f9',
    ribbonText: '#0f172a',
    sectionBannerBg: '#334155',
    sectionAltBg: '#475569',
    sectionThirdBg: '#1e293b',
    rubricHeaderBg: '#334155',
    accentColor: '#0f172a',
    softBg: '#f8fafc',
    borderHex: '#cbd5e1',
  },
};

function normalizeQuestionType(rawType: string): string {
  const t = (rawType || '').toLowerCase();
  if (t.includes('kompleks')) return 'Pilihan Ganda Kompleks';
  if (t.includes('pilihan ganda') || t === 'pg') return 'Pilihan Ganda';
  if (t.includes('benar') && t.includes('salah')) return 'Benar Salah';
  if (t.includes('jodoh')) return 'Menjodohkan';
  if (t.includes('isian')) return 'Isian Singkat';
  if (t.includes('esai') || t.includes('essay') || t.includes('uraian')) return 'Esai / Uraian';
  return rawType || 'Aktivitas';
}

function getSectionInstruction(typeLabel: string): string {
  const t = typeLabel.toLowerCase();
  if (t.includes('kompleks')) return 'Pilihlah lebih dari satu jawaban yang benar!';
  if (t.includes('pilihan ganda')) return 'Pilihlah jawaban yang paling tepat!';
  if (t.includes('benar')) return 'Tentukan apakah pernyataan berikut Benar atau Salah!';
  if (t.includes('jodoh')) return 'Hubungkan pernyataan di kolom kiri dengan pasangan yang tepat di kolom kanan!';
  if (t.includes('isian')) return 'Isilah titik-titik berikut dengan jawaban yang tepat!';
  if (t.includes('esai') || t.includes('uraian')) return 'Jawablah pertanyaan berikut dengan jelas dan lengkap!';
  return 'Kerjakan instruksi berikut dengan cermat!';
}

function groupActivitiesByType(aktivitas: WorksheetActivity[]) {
  const order: string[] = [];
  const map: Record<string, WorksheetActivity[]> = {};
  aktivitas.forEach(item => {
    const key = normalizeQuestionType(item.tipe);
    if (!map[key]) {
      map[key] = [];
      order.push(key);
    }
    map[key].push(item);
  });
  return order.map((typeLabel, idx) => ({
    letter: String.fromCharCode(65 + idx),
    typeLabel,
    items: map[typeLabel],
  }));
}

function computeAutoRubric(aktivitas: WorksheetActivity[]): RubricRow[] {
  const groups = groupActivitiesByType(aktivitas);
  if (groups.length === 0) return [];

  const getWeight = (typeLabel: string) => {
    const t = typeLabel.toLowerCase();
    if (t.includes('esai') || t.includes('uraian')) return 2.5;
    if (t.includes('jodoh') || t.includes('kompleks')) return 1.5;
    if (t.includes('isian')) return 1.25;
    return 1;
  };

  const totalWeight = groups.reduce((acc, g) => acc + g.items.length * getWeight(g.typeLabel), 0);
  const rows: RubricRow[] = groups.map(g => {
    const share = Math.round(((g.items.length * getWeight(g.typeLabel)) / totalWeight) * 100);
    const perItem = Math.max(1, Math.round(share / g.items.length));
    return {
      bentukSoal: g.typeLabel,
      jumlahSoal: g.items.length,
      skorPerSoal: perItem,
      totalSkor: perItem * g.items.length,
    };
  });

  // Normalisasi agar total skor tepat 100
  const currentTotal = rows.reduce((s, r) => s + r.totalSkor, 0);
  const diff = 100 - currentTotal;
  if (diff !== 0 && rows.length > 0) {
    const last = rows[rows.length - 1];
    last.totalSkor = Math.max(last.jumlahSoal, last.totalSkor + diff);
    last.skorPerSoal = Number((last.totalSkor / last.jumlahSoal).toFixed(1));
  }
  return rows;
}

function buildFallbackSvgIllustration(topic: string, subject: string): string {
  const safeTopic = (topic || 'Materi Pembelajaran').replace(/[<>&"]/g, '');
  const safeSub = (subject || 'LKM').replace(/[<>&"]/g, '');
  return `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 260">
      <rect width="640" height="260" rx="14" fill="#FAF6EE" stroke="#1e3a5f" stroke-width="2"/>
      <circle cx="560" cy="48" r="70" fill="#2563eb" opacity="0.1"/>
      <rect x="34" y="42" width="120" height="176" rx="10" fill="#1e3a5f"/>
      <rect x="52" y="64" width="84" height="10" rx="4" fill="#facc15"/>
      <rect x="52" y="88" width="84" height="8" rx="4" fill="#93c5fd"/>
      <rect x="52" y="108" width="66" height="8" rx="4" fill="#93c5fd"/>
      <rect x="52" y="128" width="76" height="8" rx="4" fill="#e2e8f0"/>
      <text x="184" y="112" font-family="Arial,sans-serif" font-size="24" font-weight="bold" fill="#0f172a">${safeTopic.slice(0, 32)}</text>
      <text x="184" y="146" font-family="Arial,sans-serif" font-size="15" fill="#1d4ed8">Lembar Kerja Murid (LKM) • ${safeSub}</text>
      <rect x="184" y="170" width="140" height="6" rx="3" fill="#f59e0b"/>
    </svg>`
  )}`;
}

export default function WorksheetGenerator() {
  const { profile } = useAuth();
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [pendingPrintMode, setPendingPrintMode] = useState<'student' | 'teacher'>('student');
  const [selectedModel, setSelectedModel] = useState<string>('openai');
  const [selectedImageModel, setSelectedImageModel] = useState<string>('flux');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingStatus, setGeneratingStatus] = useState('');
  const [regeneratingImageKey, setRegeneratingImageKey] = useState<string | null>(null);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState<{
    jenjang: string;
    fase: string;
    kelas: string;
    mapel: string;
    topik: string;
    jenisSoal: string[];
    jumlahSoal: number;
    tingkatKesulitan: string;
    kerangkaTaksonomi: 'Bloom' | 'SOLO';
    levelKognitif: string[];
    instruksiTambahan: string;
    gayaDesain: string;
    modeIlustrasi: 'none' | 'hero' | 'magazine';
    namaGuru: string;
    jenisNipGuru: string;
    nipGuru: string;
    namaSekolah: string;
    jenisSekolah: string;
    kepalaSekolah: string;
    jenisNipKepalaSekolah: string;
    nipKepalaSekolah: string;
    remixText: string;
  }>({
    jenjang: 'sd',
    fase: 'B',
    kelas: '4',
    mapel: 'bahasa-indonesia',
    topik: '',
    jenisSoal: ['Pilihan Ganda', 'Isian Singkat', 'Esai / Uraian'],
    jumlahSoal: 10,
    tingkatKesulitan: 'Campuran',
    kerangkaTaksonomi: 'Bloom',
    levelKognitif: ['C2 - Memahami', 'C3 - Menerapkan', 'C4 - Menganalisis'],
    instruksiTambahan: '',
    gayaDesain: 'Majalah',
    modeIlustrasi: 'hero',
    namaGuru: '',
    jenisNipGuru: 'NIP',
    nipGuru: '',
    namaSekolah: '',
    jenisSekolah: 'Negeri',
    kepalaSekolah: '',
    jenisNipKepalaSekolah: 'NIP',
    nipKepalaSekolah: '',
    remixText: '',
  });

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    pengaturan: true,
    detail: true,
    gaya: false,
  });

  const [worksheetData, setWorksheetData] = useState<WorksheetData | null>(null);
  const [heroImageUrl, setHeroImageUrl] = useState<string | null>(null);
  const [itemImages, setItemImages] = useState<Record<number, string>>({});
  const [showTeacherKey, setShowTeacherKey] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);

  const availableSubjects = useMemo(
    () => getSubjectsForLevelAndPhase(formData.jenjang, formData.fase),
    [formData.jenjang, formData.fase]
  );

  const handleJenisSoalChange = (bentuk: string) => {
    let current = [...formData.jenisSoal];
    if (bentuk === 'Kombinasi') {
      current = ['Pilihan Ganda', 'Isian Singkat', 'Esai / Uraian'];
    } else {
      if (current.includes(bentuk)) current = current.filter(c => c !== bentuk);
      else current.push(bentuk);
    }
    if (current.length === 0) current = ['Pilihan Ganda'];
    setFormData(prev => ({ ...prev, jenisSoal: current }));
  };

  const syncLevelsForDifficulty = (kerangka: 'Bloom' | 'SOLO', kesulitan: string): string[] => {
    if (kerangka === 'SOLO') {
      if (kesulitan === 'Mudah (LOTS)') return ['Uni-struktural', 'Multi-struktural'];
      if (kesulitan === 'Sedang (MOTS)') return ['Multi-struktural', 'Relasional'];
      if (kesulitan === 'Sulit (HOTS)') return ['Relasional', 'Abstrak Diperluas'];
      return ['Multi-struktural', 'Relasional'];
    }
    if (kesulitan === 'Mudah (LOTS)') return ['C1 - Mengingat', 'C2 - Memahami'];
    if (kesulitan === 'Sedang (MOTS)') return ['C2 - Memahami', 'C3 - Menerapkan'];
    if (kesulitan === 'Sulit (HOTS)') return ['C4 - Menganalisis', 'C5 - Mengevaluasi', 'C6 - Mencipta'];
    return ['C2 - Memahami', 'C3 - Menerapkan', 'C4 - Menganalisis'];
  };

  const handleDifficultyChange = (nextDifficulty: string) => {
    setFormData(prev => ({
      ...prev,
      tingkatKesulitan: nextDifficulty,
      levelKognitif: syncLevelsForDifficulty(prev.kerangkaTaksonomi, nextDifficulty),
    }));
  };

  const handleKerangkaChange = (nextKerangka: 'Bloom' | 'SOLO') => {
    setFormData(prev => ({
      ...prev,
      kerangkaTaksonomi: nextKerangka,
      levelKognitif: syncLevelsForDifficulty(nextKerangka, prev.tingkatKesulitan),
    }));
  };

  const toggleLevelKognitif = (level: string) => {
    setFormData(prev => {
      const exists = prev.levelKognitif.includes(level);
      const next = exists ? prev.levelKognitif.filter(l => l !== level) : [...prev.levelKognitif, level];
      if (next.length === 0) return prev;
      return { ...prev, levelKognitif: next };
    });
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  useEffect(() => {
    const phases = phaseClassMap[formData.jenjang]?.phases || [];
    setFormData(prev => {
      const nextPhase = phases.some(p => p.id === prev.fase) ? prev.fase : (phases[0]?.id || '');
      const classes = phaseClassMap[formData.jenjang]?.classes?.[nextPhase] || [];
      const nextClass = classes.some(c => c.id === prev.kelas) ? prev.kelas : (classes[0]?.id || '');
      const subjects = getSubjectsForLevelAndPhase(formData.jenjang, nextPhase);
      const nextSubject = subjects.some(s => s.id === prev.mapel) ? prev.mapel : (subjects[0]?.id || '');
      return { ...prev, fase: nextPhase, kelas: nextClass, mapel: nextSubject };
    });
  }, [formData.jenjang]);

  useEffect(() => {
    const classes = phaseClassMap[formData.jenjang]?.classes?.[formData.fase] || [];
    const subjects = getSubjectsForLevelAndPhase(formData.jenjang, formData.fase);
    setFormData(prev => ({
      ...prev,
      kelas: classes.some(c => c.id === prev.kelas) ? prev.kelas : (classes[0]?.id || ''),
      mapel: subjects.some(s => s.id === prev.mapel) ? prev.mapel : (subjects[0]?.id || prev.mapel),
    }));
  }, [formData.fase, formData.jenjang]);

  useEffect(() => {
    const handoff = consumeWorkflowHandoff('worksheet');
    if (handoff) {
      const normJenjang = handoff.jenjang ? normalizeJenjang(handoff.jenjang) : '';
      const tpInstruction = handoff.tujuanPembelajaran?.length
        ? `Selaraskan aktivitas LKM dengan Tujuan Pembelajaran berikut:\n- ${handoff.tujuanPembelajaran.join('\n- ')}`
        : '';
      setFormData(prev => ({
        ...prev,
        jenjang: normJenjang || prev.jenjang,
        fase: handoff.fase || prev.fase,
        kelas: handoff.kelas || prev.kelas,
        mapel: handoff.mapel || prev.mapel,
        topik: handoff.topik || prev.topik,
        instruksiTambahan: tpInstruction || prev.instruksiTambahan,
      }));
      toast.success(`Data dari ${handoff.source} otomatis terisi ke LKM / Worksheet!`);
    }
  }, []);

  useEffect(() => {
    if (profile) {
      setFormData(prev => ({
        ...prev,
        namaGuru: profile.displayName || profile.nama || prev.namaGuru,
        nipGuru: profile.nip || prev.nipGuru,
        namaSekolah: profile.namaSekolah || prev.namaSekolah,
        kepalaSekolah: profile.kepalaSekolah || prev.kepalaSekolah,
        nipKepalaSekolah: profile.nipKepalaSekolah || prev.nipKepalaSekolah,
        jenjang: normalizeJenjang(profile.jenjang) || prev.jenjang,
      }));
    }
  }, [profile]);

  const fetchIllustrationBlob = async (scenePrompt: string): Promise<string | null> => {
    const safeStyle =
      'Clean Indonesian school textbook editorial illustration, warm storybook flat vector art, clear subject, bright natural colors, white paper friendly background, strictly no text, no letters, no words, no numbers, no watermark';
    const fullPrompt = `${scenePrompt}. ${safeStyle}`;
    const encodedPrompt = encodeURIComponent(fullPrompt);
    const seed = Math.floor(Math.random() * 999999) + 1;
    try {
      const res = await fetch(`/api/generate-image?prompt=${encodedPrompt}&model=${selectedImageModel}&seed=${seed}`);
      if (!res.ok) return null;
      const blob = await res.blob();
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  };

  const regenerateHeroImage = async () => {
    if (!worksheetData) return;
    setRegeneratingImageKey('hero');
    const url = await fetchIllustrationBlob(
      worksheetData.ilustrasiUtamaPrompt || `Educational illustration about ${formData.topik}`
    );
    if (url) {
      setHeroImageUrl(url);
      toast.success('Ilustrasi utama diperbarui!');
    } else {
      toast.error('Gagal membuat ulang gambar. Coba lagi.');
    }
    setRegeneratingImageKey(null);
  };

  const regenerateItemImage = async (item: WorksheetActivity) => {
    setRegeneratingImageKey(`item-${item.nomor}`);
    const url = await fetchIllustrationBlob(
      item.ilustrasiPrompt || `Educational scene illustrating: ${item.pertanyaan.slice(0, 120)}`
    );
    if (url) {
      setItemImages(prev => ({ ...prev, [item.nomor]: url }));
      toast.success(`Ilustrasi soal no. ${item.nomor} diperbarui!`);
    } else {
      toast.error('Gagal membuat ulang gambar soal.');
    }
    setRegeneratingImageKey(null);
  };

  const generateWorksheet = async () => {
    if (!formData.topik.trim()) {
      setError('Topik / Materi Pembelajaran harus diisi terlebih dahulu.');
      return;
    }

    setIsGenerating(true);
    setGeneratingStatus('Menyusun naskah LKM, teks bacaan, dan aktivitas terstruktur...');
    setError('');
    setWorksheetData(null);
    setHeroImageUrl(null);
    setItemImages({});

    try {
      const ai = new GoogleGenAI({});
      const subjectLabel =
        availableSubjects.find(s => s.id === formData.mapel)?.label ||
        subjectsByLevel[formData.jenjang]?.find(s => s.id === formData.mapel)?.label ||
        formData.mapel;
      const faseLabel = phaseClassMap[formData.jenjang]?.phases?.find(p => p.id === formData.fase)?.label || formData.fase;
      const kelasLabel = phaseClassMap[formData.jenjang]?.classes?.[formData.fase]?.find(c => c.id === formData.kelas)?.label || formData.kelas;
      const jenjangLabel = educationLevels.find(l => l.id === formData.jenjang)?.label || formData.jenjang;
      const officialCp = getCPText(formData.mapel, formData.fase, formData.jenjang);
      const cpCitation = getCPCitation(formData.mapel);

      const taxonomyGuideLines = formData.levelKognitif
        .map(lvl => `- ${TAXONOMY_OPERATIONAL_GUIDE[lvl] || lvl}`)
        .join('\n');

      const prompt = `${KEMENDIKDASMEN_STANDARD_HEADER}

Susunlah **Lembar Kerja Murid (LKM) / Worksheet** bergaya buku teks / majalah edukasi Indonesia dalam format JSON MURNI (tanpa markdown \`\`\`json, tanpa teks tambahan di luar JSON).
WAJIB gunakan istilah baku **"Murid"** (DILARANG memakai "siswa" atau "peserta didik").

IDENTITAS MATERI:
- Jenjang: ${jenjangLabel}
- Fase / Kelas: ${faseLabel} / ${kelasLabel}
- Mata Pelajaran: ${subjectLabel}
- Topik / Materi: ${formData.topik}
${officialCp ? `- Acuan CP Resmi (${cpCitation}): ${officialCp}` : ''}
- Bentuk Soal Diminta: ${formData.jenisSoal.join(', ')}
- Total Jumlah Soal / Aktivitas: tepat ${formData.jumlahSoal} nomor (kelompokkan berurutan sesuai jenis soal yang dipilih guru!)
- Tingkat Kesulitan: ${formData.tingkatKesulitan}
- Kerangka Taksonomi (${formData.kerangkaTaksonomi}): ${formData.levelKognitif.join(', ')}
- Instruksi Tambahan Guru: ${formData.instruksiTambahan || 'Tidak ada'}
${getSchoolContextPrompt()}${formData.remixText ? `\nREFERENSI REMIX DARI DOKUMEN GURU:\n${formData.remixText}\n` : ''}

PANDUAN OPERASIONAL KERANGKA TAKSONOMI (${formData.kerangkaTaksonomi}) — WAJIB DITERAPKAN NYATA:
${taxonomyGuideLines}
ATURAN KETAT KOGNITIF:
1. Rumuskan pertanyaan yang BENAR-BENAR menuntut proses berpikir pada level di atas (jika dipilih C4-C6 atau Relasional/Abstrak Diperluas, DILARANG membuat soal hafalan/definisi dangkal).
2. DILARANG mencantumkan kode level seperti "(C4)", "[HOTS]", atau "(Relasional)" di dalam teks pertanyaan murid.
3. Buat **teksBacaan** yang kaya, utuh (2–4 paragraf informatif/cerita/kasus nyata), dan benar-benar menjadi stimulus bagi sebagian besar soal di LKM!
4. Untuk setiap item yang cocok bergambar, isi field "ilustrasiPrompt" dalam bahasa Inggris singkat menggambarkan adegan visual konkret (tanpa teks/huruf di dalam gambar).

STRUKTUR JSON WAJIB:
{
  "nomorAktivitas": "Aktivitas 1.1",
  "judul": "Judul LKM Singkat & Menarik",
  "subjudul": "Latihan Pemahaman & Eksplorasi Materi",
  "konteksDaerah": "Nama daerah / konteks tema singkat (opsional, boleh kosong jika umum)",
  "tujuanPembelajaranList": [
    "Tujuan pembelajaran 1 operasional untuk murid",
    "Tujuan pembelajaran 2 operasional untuk murid",
    "Tujuan pembelajaran 3 operasional untuk murid"
  ],
  "petunjukBelajar": [
    "Bacalah teks wacana dengan saksama sebelum menjawab.",
    "Kerjakan setiap bagian soal secara berurutan dengan teliti."
  ],
  "teksBacaan": {
    "judul": "Judul Teks Bacaan / Stimulus Utama",
    "paragraf": [
      "Paragraf 1 teks bacaan/cerita/studi kasus yang kontekstual...",
      "Paragraf 2 pengembangan informasi/konflik/data...",
      "Paragraf 3 kesimpulan atau pesan bermakna..."
    ]
  },
  "ilustrasiUtamaPrompt": "Short English scene description for the main textbook illustration of this topic (strictly no text)",
  "aktivitas": [
    {
      "nomor": 1,
      "tipe": "Pilihan Ganda | Pilihan Ganda Kompleks | Benar Salah | Menjodohkan | Isian Singkat | Esai / Uraian",
      "pertanyaan": "Rumusan pertanyaan yang jelas, menantang sesuai taksonomi, dan merujuk teks/konsep",
      "opsi": ["Teks pilihan A (tanpa huruf A.)", "Teks pilihan B", "Teks pilihan C", "Teks pilihan D"],
      "pasangan": [{"kiri": "Premis 1", "kanan": "Pasangan 1"}],
      "kunciJawaban": "Kunci jawaban pasti & singkat",
      "pembahasan": "Penjelasan ringkas untuk pegangan guru",
      "ilustrasiPrompt": "Short English scene description specifically for this question card (optional, no text)"
    }
  ],
  "refleksiMurid": "1 pertanyaan refleksi bermakna untuk murid setelah menyelesaikan LKM"
}

CATATAN AKHIR:
- Kelompokkan urutan "aktivitas" agar soal bertipe sama berurutan (misal no. 1-5 Pilihan Ganda, no. 6-8 Isian Singkat, no. 9-10 Esai / Uraian) dan tepat berjumlah ${formData.jumlahSoal} soal.
- Untuk Pilihan Ganda: isi 4 opsi (SD/SMP) atau 5 opsi (SMA/SMK) di field "opsi" tanpa menulis ulang huruf "A." di awal teks opsi.
- Untuk Menjodohkan: isi minimal 3 pasang pada field "pasangan".`;

      const response = await ai.models.generateContent({
        model: selectedModel,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const raw = (response.text || '').replace(/```(?:json)?\n?/gi, '').replace(/```/g, '').trim();
      const parsedRaw: any = JSON.parse(raw);

      if (!parsedRaw || !Array.isArray(parsedRaw.aktivitas) || parsedRaw.aktivitas.length === 0) {
        throw new Error('Struktur JSON LKM tidak lengkap. Silakan coba generate ulang.');
      }

      const normalized: WorksheetData = {
        nomorAktivitas: parsedRaw.nomorAktivitas || 'Aktivitas 1.1',
        judul: parsedRaw.judul || formData.topik,
        subjudul: parsedRaw.subjudul || `Latihan Pemahaman ${subjectLabel}`,
        konteksDaerah: parsedRaw.konteksDaerah || '',
        tujuanPembelajaranList: Array.isArray(parsedRaw.tujuanPembelajaranList) && parsedRaw.tujuanPembelajaranList.length > 0
          ? parsedRaw.tujuanPembelajaranList.map(String)
          : [String(parsedRaw.tujuanPembelajaran || `Murid mampu memahami dan menerapkan materi ${formData.topik}.`)],
        petunjukBelajar: Array.isArray(parsedRaw.petunjukBelajar) && parsedRaw.petunjukBelajar.length > 0
          ? parsedRaw.petunjukBelajar.map(String)
          : ['Bacalah teks bacaan dengan saksama.', 'Kerjakan setiap bagian soal secara berurutan.'],
        teksBacaan: {
          judul: parsedRaw.teksBacaan?.judul || formData.topik,
          paragraf: Array.isArray(parsedRaw.teksBacaan?.paragraf) && parsedRaw.teksBacaan.paragraf.length > 0
            ? parsedRaw.teksBacaan.paragraf.map(String)
            : [String(parsedRaw.materiRingkas || `Materi pembelajaran mengenai ${formData.topik}.`)],
        },
        ilustrasiUtamaPrompt: parsedRaw.ilustrasiUtamaPrompt || `Educational scene about ${formData.topik} for Indonesian students`,
        aktivitas: parsedRaw.aktivitas.map((a: any, idx: number) => ({
          nomor: idx + 1,
          tipe: normalizeQuestionType(a.tipe),
          pertanyaan: String(a.pertanyaan || ''),
          opsi: Array.isArray(a.opsi) ? a.opsi.map((o: any) => String(o).replace(/^[A-E][\.\)]\s*/i, '')) : undefined,
          pasangan: Array.isArray(a.pasangan) ? a.pasangan : undefined,
          kunciJawaban: String(a.kunciJawaban || ''),
          pembahasan: String(a.pembahasan || ''),
          ilustrasiPrompt: a.ilustrasiPrompt ? String(a.ilustrasiPrompt) : undefined,
        })),
        refleksiMurid: String(parsedRaw.refleksiMurid || parsedRaw.refleksiSiswa || 'Apa hal baru paling menarik yang kamu pelajari hari ini?'),
      };

      setWorksheetData(normalized);
      setIsEditMode(false);

      // Generate ilustrasi sesuai mode yang dipilih guru
      if (formData.modeIlustrasi !== 'none') {
        setGeneratingStatus('Membuat ilustrasi utama LKM...');
        const heroUrl = await fetchIllustrationBlob(
          normalized.ilustrasiUtamaPrompt || `Educational illustration about ${formData.topik}`
        );
        setHeroImageUrl(heroUrl || buildFallbackSvgIllustration(formData.topik, subjectLabel));

        if (formData.modeIlustrasi === 'magazine') {
          // Pilih maksimal 3 soal representatif (lintas seksi) untuk diberi ilustrasi mini ala Gambar 2
          const groups = groupActivitiesByType(normalized.aktivitas);
          const picks: WorksheetActivity[] = [];
          groups.forEach(g => {
            if (picks.length < 3 && g.items.length > 0) {
              picks.push(g.items[0]);
            }
          });
          for (const extra of normalized.aktivitas) {
            if (picks.length >= 3) break;
            if (!picks.some(p => p.nomor === extra.nomor)) {
              picks.push(extra);
            }
          }

          setGeneratingStatus(`Membuat ${picks.length} ilustrasi kartu soal bergaya majalah...`);
          const generatedMap: Record<number, string> = {};
          for (const item of picks) {
            const img = await fetchIllustrationBlob(
              item.ilustrasiPrompt || `Educational illustration for school question about ${formData.topik}: ${item.pertanyaan.slice(0, 100)}`
            );
            if (img) {
              generatedMap[item.nomor] = img;
            }
          }
          setItemImages(generatedMap);
        }
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Terjadi kesalahan saat menghasilkan LKM / Worksheet.');
    } finally {
      setIsGenerating(false);
      setGeneratingStatus('');
    }
  };

  const sections = useMemo(
    () => (worksheetData ? groupActivitiesByType(worksheetData.aktivitas) : []),
    [worksheetData]
  );

  const rubricRows = useMemo(
    () => (worksheetData ? computeAutoRubric(worksheetData.aktivitas) : []),
    [worksheetData]
  );

  const activeTpl = TEMPLATE_STYLES[formData.gayaDesain] || TEMPLATE_STYLES.Majalah;

  const buildPrintAndDocHtml = (isTeacher: boolean, includeImages: boolean) => {
    if (!worksheetData) return '';
    const tpl = activeTpl;
    const subjectLabel =
      availableSubjects.find(s => s.id === formData.mapel)?.label ||
      subjectsByLevel[formData.jenjang]?.find(s => s.id === formData.mapel)?.label ||
      formData.mapel;
    const kelasLabel = phaseClassMap[formData.jenjang]?.classes?.[formData.fase]?.find(c => c.id === formData.kelas)?.label || formData.kelas;

    const getSectionBg = (idx: number) =>
      idx === 0 ? tpl.sectionBannerBg : idx === 1 ? tpl.sectionAltBg : tpl.sectionThirdBg;

    const sectionsHtml = sections
      .map((sec, sIdx) => {
        const isIsian = sec.typeLabel.toLowerCase().includes('isian');
        const isGrid = formData.gayaDesain !== 'Minimalis';
        const colStyle = isGrid
          ? isIsian
            ? 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;'
            : 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;'
          : 'display:block;';

        const cardsHtml = sec.items
          .map(item => {
            const imgSrc = includeImages ? itemImages[item.nomor] : undefined;
            let bodyExtra = '';
            if (item.opsi && item.opsi.length > 0 && /pilihan ganda/i.test(item.tipe)) {
              const isComplex = /kompleks/i.test(item.tipe);
              bodyExtra = `<ul style="list-style:none;padding-left:4px;margin:6px 0 0;font-size:11px;line-height:1.35;">
                ${item.opsi
                  .map(
                    (o, oi) =>
                      `<li style="margin-bottom:2px;"><strong>${isComplex ? '&#9744;' : `${String.fromCharCode(65 + oi)}.`}</strong> ${o}</li>`
                  )
                  .join('')}
              </ul>`;
            } else if (/benar salah/i.test(item.tipe)) {
              bodyExtra = `<div style="margin-top:6px;font-size:11px;">[ &nbsp; ] Benar &nbsp;&nbsp;&nbsp; [ &nbsp; ] Salah</div>`;
            } else if (item.pasangan && item.pasangan.length > 0 && /jodoh/i.test(item.tipe)) {
              bodyExtra = `<table style="width:100%;border-collapse:collapse;margin-top:6px;font-size:11px;">
                <tr><th style="border:1px solid #cbd5e1;background:#f8fafc;padding:4px;">Kolom A</th><th style="border:1px solid #cbd5e1;background:#f8fafc;padding:4px;width:45px;">Jawab</th><th style="border:1px solid #cbd5e1;background:#f8fafc;padding:4px;">Kolom B</th></tr>
                ${item.pasangan
                  .map(
                    (p, pi) =>
                      `<tr><td style="border:1px solid #cbd5e1;padding:4px;">${pi + 1}. ${p.kiri}</td><td style="border:1px solid #cbd5e1;padding:4px;text-align:center;">(...)</td><td style="border:1px solid #cbd5e1;padding:4px;">${String.fromCharCode(65 + pi)}. ${p.kanan}</td></tr>`
                  )
                  .join('')}
              </table>`;
            } else if (/isian/i.test(item.tipe)) {
              bodyExtra = `<div style="margin-top:10px;border-bottom:1.5px dashed #64748b;height:16px;"></div>`;
            } else if (/esai|uraian/i.test(item.tipe)) {
              bodyExtra = `<div style="margin-top:8px;border:1px dashed #94a3b8;height:52px;border-radius:6px;background:#fff;"></div>`;
            }

            const keyHtml = isTeacher
              ? `<div style="margin-top:6px;padding:5px 8px;background:#f0fdf4;border-left:3px solid #16a34a;font-size:10.5px;">
                  <strong>Kunci:</strong> ${item.kunciJawaban}<br/>
                  <em>Pembahasan:</em> ${item.pembahasan}
                </div>`
              : '';

            const imgHtml = imgSrc
              ? `<div style="margin-top:6px;text-align:center;"><img src="${imgSrc}" style="max-height:95px;width:100%;object-fit:cover;border-radius:6px;border:1px solid #cbd5e1;" /></div>`
              : '';

            return `
              <div style="border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;background:#ffffff;page-break-inside:avoid;break-inside:avoid;${!isGrid ? 'margin-bottom:8px;' : ''}">
                <div style="font-size:11.5px;line-height:1.4;">
                  <strong>${item.nomor}.</strong> ${item.pertanyaan}
                </div>
                ${bodyExtra}
                ${imgHtml}
                ${keyHtml}
              </div>
            `;
          })
          .join('');

        return `
          <div style="margin-top:12px;">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
              <div style="background:${getSectionBg(sIdx)};color:#ffffff;font-weight:bold;font-size:11.5px;padding:4px 12px;border-radius:6px;text-transform:uppercase;">
                ${sec.letter}. ${sec.typeLabel} (${sec.items.length} Soal)
              </div>
              <div style="font-size:10.5px;color:#334155;font-style:italic;">
                ${getSectionInstruction(sec.typeLabel)}
              </div>
            </div>
            <div style="${colStyle}">
              ${cardsHtml}
            </div>
          </div>
        `;
      })
      .join('');

    const rubricLetter = String.fromCharCode(65 + sections.length);
    const totalItems = worksheetData.aktivitas.length;
    const rubricHtml = `
      <div style="margin-top:14px;page-break-inside:avoid;break-inside:avoid;">
        <div style="display:inline-block;background:${tpl.rubricHeaderBg};color:#ffffff;font-weight:bold;font-size:11.5px;padding:4px 12px;border-radius:6px;text-transform:uppercase;margin-bottom:6px;">
          ${rubricLetter}. RUBRIK PENILAIAN
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:11px;background:#fff;">
          <thead>
            <tr style="background:#fef3c7;">
              <th style="border:1px solid #cbd5e1;padding:5px 8px;text-align:left;">Bentuk Soal</th>
              <th style="border:1px solid #cbd5e1;padding:5px 8px;text-align:center;">Jumlah Soal</th>
              <th style="border:1px solid #cbd5e1;padding:5px 8px;text-align:center;">Skor per Soal</th>
              <th style="border:1px solid #cbd5e1;padding:5px 8px;text-align:center;">Total Skor</th>
            </tr>
          </thead>
          <tbody>
            ${rubricRows
              .map(
                r => `
              <tr>
                <td style="border:1px solid #cbd5e1;padding:5px 8px;font-weight:600;">${r.bentukSoal}</td>
                <td style="border:1px solid #cbd5e1;padding:5px 8px;text-align:center;">${r.jumlahSoal}</td>
                <td style="border:1px solid #cbd5e1;padding:5px 8px;text-align:center;">${r.skorPerSoal}</td>
                <td style="border:1px solid #cbd5e1;padding:5px 8px;text-align:center;font-weight:700;">${r.totalSkor}</td>
              </tr>`
              )
              .join('')}
            <tr style="background:#f8fafc;font-weight:bold;">
              <td style="border:1px solid #cbd5e1;padding:6px 8px;">Total</td>
              <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${totalItems}</td>
              <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">-</td>
              <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">100</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;

    return `
      <div style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
        <!-- Banner Header Majalah Edukasi -->
        <div style="display:flex;align-items:stretch;border:2px solid ${tpl.headerBadgeBg};border-radius:10px;overflow:hidden;margin-bottom:10px;">
          <div style="background:${tpl.headerBadgeBg};color:#ffffff;padding:10px 16px;display:flex;flex-direction:column;justify-content:center;min-width:92px;text-align:center;">
            <div style="font-size:20px;font-weight:900;letter-spacing:1px;">LKM</div>
            <div style="font-size:9px;opacity:0.9;">${subjectLabel}</div>
          </div>
          <div style="background:${tpl.ribbonBg};color:${tpl.ribbonText};padding:10px 14px;display:flex;flex-direction:column;justify-content:center;min-width:170px;">
            <div style="font-size:12px;font-weight:800;">${worksheetData.nomorAktivitas}</div>
            <div style="font-size:11px;font-weight:600;">${worksheetData.subjudul}</div>
          </div>
          <div style="background:#ffffff;padding:10px 14px;flex:1;display:flex;flex-direction:column;justify-content:center;">
            <div style="font-size:14px;font-weight:800;color:${tpl.accentColor};">${worksheetData.judul} ${isTeacher ? '(PEGANGAN GURU)' : ''}</div>
            <div style="font-size:10.5px;color:#475569;margin-top:2px;">
              ${worksheetData.konteksDaerah ? `${worksheetData.konteksDaerah} · ` : ''}${kelasLabel} · ${formData.namaSekolah || 'Satuan Pendidikan'}
            </div>
          </div>
        </div>

        ${
          !isTeacher
            ? `<table style="width:100%;border-collapse:collapse;margin-bottom:10px;font-size:11px;background:#fff;">
                <tr>
                  <td style="width:50%;padding:4px 8px;border:1px solid #cbd5e1;">Nama Murid: ...........................................</td>
                  <td style="width:25%;padding:4px 8px;border:1px solid #cbd5e1;">Kelas: ${kelasLabel}</td>
                  <td style="width:25%;padding:4px 8px;border:1px solid #cbd5e1;">Tanggal: ...................</td>
                </tr>
              </table>`
            : ''
        }

        <!-- Blok Atas 2 Kolom: Tujuan + Visual (Kiri) & Teks Bacaan (Kanan) -->
        <div style="display:grid;grid-template-columns:42% 58%;gap:10px;margin-bottom:10px;">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="border:1.5px solid ${tpl.borderHex};border-radius:8px;background:${tpl.softBg};padding:8px 10px;">
              <div style="font-size:11.5px;font-weight:800;color:${tpl.accentColor};margin-bottom:4px;">Tujuan Pembelajaran:</div>
              <ol style="margin:0;padding-left:16px;font-size:10.5px;line-height:1.4;">
                ${worksheetData.tujuanPembelajaranList.map(tp => `<li style="margin-bottom:2px;">${tp}</li>`).join('')}
              </ol>
            </div>
            ${
              includeImages && heroImageUrl && formData.modeIlustrasi !== 'none'
                ? `<div style="border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;background:#fff;text-align:center;">
                    <img src="${heroImageUrl}" style="width:100%;max-height:185px;object-fit:cover;display:block;" />
                  </div>`
                : `<div style="border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;padding:8px 10px;font-size:10.5px;">
                    <strong style="color:${tpl.accentColor};">Petunjuk Belajar:</strong>
                    <ul style="margin:4px 0 0;padding-left:16px;line-height:1.4;">
                      ${worksheetData.petunjukBelajar.map(p => `<li>${p}</li>`).join('')}
                    </ul>
                  </div>`
            }
          </div>

          <div style="border:1.5px solid ${tpl.borderHex};border-radius:8px;overflow:hidden;background:#ffffff;">
            <div style="background:${tpl.sectionBannerBg};color:#ffffff;padding:5px 10px;font-size:11px;font-weight:800;">
              TEKS BACAAN — ${worksheetData.teksBacaan.judul}
            </div>
            <div style="padding:8px 10px;font-size:11px;line-height:1.5;text-align:justify;">
              ${worksheetData.teksBacaan.paragraf
                .map(p => `<p style="margin:0 0 6px;text-indent:16px;">${p}</p>`)
                .join('')}
            </div>
          </div>
        </div>

        ${sectionsHtml}

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px;align-items:start;">
          <div style="border:1px dashed #64748b;border-radius:8px;padding:10px;font-size:11px;background:#fff;page-break-inside:avoid;">
            <strong>Refleksi Murid:</strong> ${worksheetData.refleksiMurid}
            <div style="margin-top:26px;border-bottom:1px dotted #94a3b8;"></div>
            <div style="margin-top:18px;border-bottom:1px dotted #94a3b8;"></div>
          </div>
          ${rubricHtml}
        </div>

        ${
          isTeacher
            ? getSignatureHtml(
                profile || {
                  nama: formData.namaGuru,
                  nip: formData.nipGuru,
                  jenisNipGuru: formData.jenisNipGuru,
                  kepalaSekolah: formData.kepalaSekolah,
                  nipKepalaSekolah: formData.nipKepalaSekolah,
                  jenisNipKepalaSekolah: formData.jenisNipKepalaSekolah,
                }
              )
            : ''
        }
      </div>
    `;
  };

  const executePrint = () => {
    if (!worksheetData) return;
    const isTeacher = pendingPrintMode === 'teacher';
    const bodyHtml = buildPrintAndDocHtml(isTeacher, true);
    universalPrint(
      `${getWatermarkHtml(profile)}<div style="position:relative;z-index:1;">${bodyHtml}</div>`,
      `LKM - ${worksheetData.judul}${isTeacher ? ' (Pegangan Guru)' : ''}`,
      `@page { size: A4 portrait; margin: 10mm; } body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }`
    );
  };

  const handleDownloadWord = () => {
    if (!worksheetData) return;
    const rubricLetter = String.fromCharCode(65 + sections.length);
    const sectionsDocHtml = sections
      .map(
        sec => `
        <h2>${sec.letter}. ${sec.typeLabel} (${sec.items.length} Soal)</h2>
        <p><em>${getSectionInstruction(sec.typeLabel)}</em></p>
        ${sec.items
          .map(item => {
            const opsiHtml =
              item.opsi && item.opsi.length > 0 && /pilihan ganda/i.test(item.tipe)
                ? `<ul>${item.opsi.map((o, oi) => `<li>${String.fromCharCode(65 + oi)}. ${o}</li>`).join('')}</ul>`
                : '';
            const pairHtml =
              item.pasangan && item.pasangan.length > 0 && /jodoh/i.test(item.tipe)
                ? `<table><tr><th>Kolom A</th><th>Pasangan</th></tr>${item.pasangan
                    .map(p => `<tr><td>${p.kiri}</td><td>${p.kanan}</td></tr>`)
                    .join('')}</table>`
                : '';
            const keyHtml = showTeacherKey
              ? `<p><strong>Kunci:</strong> ${item.kunciJawaban} — <em>${item.pembahasan}</em></p>`
              : '';
            return `<p><strong>${item.nomor}.</strong> ${item.pertanyaan}</p>${opsiHtml}${pairHtml}${keyHtml}`;
          })
          .join('')}
      `
      )
      .join('');

    const docHtml = `
      <h1>LEMBAR KERJA MURID (LKM) — ${worksheetData.judul}</h1>
      <p>${worksheetData.nomorAktivitas} · ${worksheetData.subjudul}${worksheetData.konteksDaerah ? ` (${worksheetData.konteksDaerah})` : ''}</p>
      <table>
        <tr><td><strong>Nama Murid:</strong> ....................</td><td><strong>Sekolah:</strong> ${formData.namaSekolah || '....................'}</td></tr>
        <tr><td><strong>Kelas:</strong> ${formData.kelas}</td><td><strong>Tanggal:</strong> ....................</td></tr>
      </table>
      <h2>Tujuan Pembelajaran</h2>
      <ol>${worksheetData.tujuanPembelajaranList.map(tp => `<li>${tp}</li>`).join('')}</ol>
      <h2>Teks Bacaan: ${worksheetData.teksBacaan.judul}</h2>
      ${worksheetData.teksBacaan.paragraf.map(p => `<p>${p}</p>`).join('')}
      ${sectionsDocHtml}
      <h2>${rubricLetter}. Rubrik Penilaian</h2>
      <table>
        <tr><th>Bentuk Soal</th><th>Jumlah Soal</th><th>Skor per Soal</th><th>Total Skor</th></tr>
        ${rubricRows
          .map(
            r =>
              `<tr><td>${r.bentukSoal}</td><td>${r.jumlahSoal}</td><td>${r.skorPerSoal}</td><td>${r.totalSkor}</td></tr>`
          )
          .join('')}
        <tr><td><strong>Total</strong></td><td><strong>${worksheetData.aktivitas.length}</strong></td><td>-</td><td><strong>100</strong></td></tr>
      </table>
      <h2>Refleksi Murid</h2>
      <p>${worksheetData.refleksiMurid}</p>
    `;

    exportHtmlToDocx(docHtml, `LKM_${formData.topik || 'Worksheet'}`, {
      title: `Lembar Kerja Murid (LKM) - ${worksheetData.judul}`,
      profile,
    });
    toast.success('File Word LKM (.docx) berhasil diunduh!');
  };

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Header Bersih Standar Website (Tanpa AI Slop) */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 flex items-center gap-4 shadow-sm">
        <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
          <FileText size={22} />
        </div>
        <div>
          <h3 className="text-xl font-bold text-gray-900">Lembar Kerja Murid (LKM) / Worksheet</h3>
          <p className="text-gray-500 text-xs sm:text-sm">
            Susun Lembar Kerja Murid (LKM) Kurikulum Merdeka lengkap dengan teks bacaan, tata letak cetak majalah bergambar atau hemat tinta, kerangka Bloom/SOLO, &amp; rubrik skor 100.
          </p>
        </div>
      </div>

      <div className="w-full flex flex-col gap-6">
        {/* Form Panel */}
        <div className="w-full flex flex-col gap-4">
          {/* Section 1: Pengaturan Identitas & Materi */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('pengaturan')}
              className="w-full flex items-center justify-between p-5 bg-white hover:bg-gray-50 transition-colors"
            >
              <h4 className="font-bold text-gray-900 text-sm flex items-center gap-2">
                <Settings size={17} className="text-blue-600" /> 1. Identitas &amp; Materi LKM
              </h4>
              {expandedSections['pengaturan'] ? (
                <ChevronUp className="w-5 h-5 text-gray-400" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-400" />
              )}
            </button>
            {expandedSections['pengaturan'] && (
              <div className="p-5 pt-0 border-t border-gray-100">
                <div className="grid grid-cols-2 gap-4 pt-4">
                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">Jenjang</label>
                    <select
                      value={formData.jenjang}
                      onChange={e => setFormData({ ...formData, jenjang: e.target.value })}
                      className="w-full bg-white border border-gray-300 rounded-xl p-3 text-sm text-gray-900 focus:border-blue-500 outline-none"
                    >
                      {educationLevels.map(level => (
                        <option key={level.id} value={level.id}>{level.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">Fase</label>
                    <select
                      value={formData.fase}
                      onChange={e => setFormData({ ...formData, fase: e.target.value })}
                      className="w-full bg-white border border-gray-300 rounded-xl p-3 text-sm text-gray-900 focus:border-blue-500 outline-none"
                    >
                      {phaseClassMap[formData.jenjang]?.phases?.map(p => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">Kelas</label>
                    <select
                      value={formData.kelas}
                      onChange={e => setFormData({ ...formData, kelas: e.target.value })}
                      className="w-full bg-white border border-gray-300 rounded-xl p-3 text-sm text-gray-900 focus:border-blue-500 outline-none"
                    >
                      {phaseClassMap[formData.jenjang]?.classes?.[formData.fase]?.map(c => (
                        <option key={c.id} value={c.id}>{c.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">Mata Pelajaran (Sesuai Fase)</label>
                    <select
                      value={formData.mapel}
                      onChange={e => setFormData({ ...formData, mapel: e.target.value })}
                      className="w-full bg-white border border-gray-300 rounded-xl p-3 text-sm text-gray-900 focus:border-blue-500 outline-none"
                    >
                      {availableSubjects.map(s => (
                        <option key={s.id} value={s.id}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">Topik / Materi Pembelajaran</label>
                    <AIAssistedInput
                      type="text"
                      placeholder="Contoh: Cerita Rakyat Putri Karang Melenu, Sistem Pencernaan Manusia, Pecahan Senilai"
                      value={formData.topik}
                      onChange={e => setFormData({ ...formData, topik: e.target.value })}
                      className="w-full bg-white border border-gray-300 rounded-xl p-3 text-gray-900 text-sm focus:border-blue-500 outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Detail Aktivitas, Soal & Kerangka Taksonomi */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('detail')}
              className="w-full flex items-center justify-between p-5 bg-white hover:bg-gray-50 transition-colors"
            >
              <h4 className="font-bold text-gray-900 text-sm flex items-center gap-2">
                <List size={17} className="text-blue-600" /> 2. Bentuk Soal &amp; Kerangka Taksonomi
              </h4>
              {expandedSections['detail'] ? (
                <ChevronUp className="w-5 h-5 text-gray-400" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-400" />
              )}
            </button>
            {expandedSections['detail'] && (
              <div className="p-5 pt-0 border-t border-gray-100">
                <div className="grid grid-cols-2 gap-4 pt-4">
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-gray-700 mb-2">
                      Bentuk / Seksi Soal (Otomatis dikelompokkan A, B, C &amp; dihitung di Rubrik Skor 100)
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        'Pilihan Ganda',
                        'Pilihan Ganda Kompleks',
                        'Benar Salah',
                        'Menjodohkan',
                        'Isian Singkat',
                        'Esai / Uraian',
                        'Kombinasi',
                      ].map(bentuk => {
                        const checked =
                          bentuk === 'Kombinasi'
                            ? formData.jenisSoal.includes('Pilihan Ganda') &&
                              formData.jenisSoal.includes('Isian Singkat') &&
                              formData.jenisSoal.includes('Esai / Uraian')
                            : formData.jenisSoal.includes(bentuk);
                        return (
                          <label
                            key={bentuk}
                            className={`flex items-center gap-2 cursor-pointer p-2.5 rounded-xl border transition-colors ${
                              checked
                                ? 'bg-blue-50 border-blue-600 text-blue-800'
                                : 'bg-white border-gray-200 text-gray-700 hover:border-blue-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleJenisSoalChange(bentuk)}
                              className="w-4 h-4 rounded text-blue-600"
                            />
                            <span className="text-xs font-medium">{bentuk}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">Total Jumlah Soal</label>
                    <input
                      type="number"
                      min="3"
                      max="20"
                      value={formData.jumlahSoal}
                      onChange={e =>
                        setFormData({ ...formData, jumlahSoal: Math.min(20, Math.max(3, parseInt(e.target.value) || 10)) })
                      }
                      className="w-full bg-white border border-gray-300 rounded-xl p-3 text-gray-900 text-sm focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Tingkat Kesulitan (Otomatis menyelaraskan level kognitif)
                    </label>
                    <select
                      value={formData.tingkatKesulitan}
                      onChange={e => handleDifficultyChange(e.target.value)}
                      className="w-full bg-white border border-gray-300 rounded-xl p-3 text-sm text-gray-900 focus:border-blue-500 outline-none"
                    >
                      <option value="Mudah (LOTS)">Mudah (LOTS)</option>
                      <option value="Sedang (MOTS)">Sedang (MOTS)</option>
                      <option value="Sulit (HOTS)">Sulit (HOTS)</option>
                      <option value="Campuran">Campuran (Seimbang)</option>
                    </select>
                  </div>

                  {/* Kerangka Taksonomi Bloom & SOLO Operasional */}
                  <div className="col-span-2 p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <label className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                        Kerangka Taksonomi (Bisa Pilih Lebih dari Satu Level)
                      </label>
                      <div className="inline-flex bg-white p-1 rounded-xl border border-gray-200">
                        <button
                          type="button"
                          onClick={() => handleKerangkaChange('Bloom')}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                            formData.kerangkaTaksonomi === 'Bloom'
                              ? 'bg-blue-600 text-white'
                              : 'text-gray-600 hover:text-gray-900'
                          }`}
                        >
                          Taksonomi Bloom
                        </button>
                        <button
                          type="button"
                          onClick={() => handleKerangkaChange('SOLO')}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                            formData.kerangkaTaksonomi === 'SOLO'
                              ? 'bg-blue-600 text-white'
                              : 'text-gray-600 hover:text-gray-900'
                          }`}
                        >
                          Taksonomi SOLO
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(formData.kerangkaTaksonomi === 'Bloom' ? BLOOM_LEVELS : SOLO_LEVELS).map(level => {
                        const active = formData.levelKognitif.includes(level);
                        return (
                          <button
                            key={level}
                            type="button"
                            onClick={() => toggleLevelKognitif(level)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                              active
                                ? 'bg-blue-50 border-blue-600 text-blue-700'
                                : 'bg-white border-gray-200 text-gray-600 hover:border-blue-300'
                            }`}
                          >
                            {active ? '✓ ' : ''}
                            {level}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-gray-500">
                      Panduan KKO operasional dari level terpilih otomatis dikirim ke AI agar soal tidak sekadar hafalan, tanpa mencetak kode seperti &quot;(C4)&quot; di lembar murid.
                    </p>
                  </div>

                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">Instruksi Tambahan (Opsional)</label>
                    <AIAssistedTextarea
                      rows={2}
                      placeholder="Contoh: Sertakan cerita rakyat Kutai Kartanegara atau konteks pasar tradisional setempat..."
                      value={formData.instruksiTambahan}
                      onChange={e => setFormData({ ...formData, instruksiTambahan: e.target.value })}
                      className="w-full bg-white border border-gray-300 rounded-xl p-3 text-gray-900 text-sm focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div className="col-span-2">
                    <PDFRemixUpload
                      onTextExtracted={text => setFormData(prev => ({ ...prev, remixText: text }))}
                      label="Remix dari PDF / Bahan Ajar Guru (Opsional)"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Section 3: Tata Letak & Mode Ilustrasi */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('gaya')}
              className="w-full flex items-center justify-between p-5 bg-white hover:bg-gray-50 transition-colors"
            >
              <h4 className="font-bold text-gray-900 text-sm flex items-center gap-2">
                <Palette size={17} className="text-blue-600" /> 3. Tata Letak LKM &amp; Mode Ilustrasi
              </h4>
              {expandedSections['gaya'] ? (
                <ChevronUp className="w-5 h-5 text-gray-400" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-400" />
              )}
            </button>
            {expandedSections['gaya'] && (
              <div className="p-5 pt-0 border-t border-gray-100">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">Preset Tata Letak Visual</label>
                    <select
                      value={formData.gayaDesain}
                      onChange={e => setFormData({ ...formData, gayaDesain: e.target.value })}
                      className="w-full bg-white border border-gray-300 rounded-xl p-3 text-sm text-gray-900 focus:border-blue-500 outline-none"
                    >
                      {Object.entries(TEMPLATE_STYLES).map(([k, v]) => (
                        <option key={k} value={k}>{v.name}</option>
                      ))}
                    </select>
                    <p className="text-[11px] text-gray-500 mt-1">{activeTpl.desc}</p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
                      <ImageIcon size={14} className="text-blue-600" /> Mode Ilustrasi Gambar
                    </label>
                    <select
                      value={formData.modeIlustrasi}
                      onChange={e =>
                        setFormData({ ...formData, modeIlustrasi: e.target.value as 'none' | 'hero' | 'magazine' })
                      }
                      className="w-full bg-white border border-gray-300 rounded-xl p-3 text-sm text-gray-900 focus:border-blue-500 outline-none"
                    >
                      <option value="none">Tanpa Gambar (Hemat Tinta / Fotokopi)</option>
                      <option value="hero">1 Ilustrasi Utama Wacana (Cepat &amp; Hemat Token)</option>
                      <option value="magazine">Mode Majalah Bergambar Penuh (1 Utama + 3 Kartu Soal)</option>
                    </select>
                    <p className="text-[11px] text-gray-500 mt-1">
                      Semua ilustrasi diarahkan bebas teks acak agar rapi saat dicetak; tiap gambar bisa dibuat ulang jika kurang cocok.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl text-red-700 p-4 text-sm font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ModelSelector label="Model Teks" modality="text" value={selectedModel} onChange={setSelectedModel} disabled={isGenerating} />
            {formData.modeIlustrasi !== 'none' && (
              <ModelSelector label="Model Gambar" modality="image" value={selectedImageModel} onChange={setSelectedImageModel} disabled={isGenerating} />
            )}
          </div>

          <button
            type="button"
            onClick={generateWorksheet}
            disabled={isGenerating}
            className="w-full py-3.5 rounded-xl font-bold text-base text-white bg-blue-600 hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <Loader2 size={19} className="animate-spin" />
                <span>{generatingStatus || 'Menyusun Lembar Kerja Murid (LKM)...'}</span>
              </>
            ) : (
              <>
                <BookOpen size={19} /> Susun Lembar Kerja Murid (LKM) / Worksheet
              </>
            )}
          </button>
        </div>

        {/* Preview Panel */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 md:p-6 shadow-sm">
          {worksheetData ? (
            <div className="space-y-5">
              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-200">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditMode(!isEditMode)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
                      isEditMode
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-gray-800 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {isEditMode ? <Check size={14} /> : <Edit3 size={14} />}
                    {isEditMode ? 'Selesai Edit' : 'Edit Cepat Teks'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTeacherKey(!showTeacherKey)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
                      showTeacherKey
                        ? 'bg-amber-50 text-amber-900 border-amber-300'
                        : 'bg-white text-gray-800 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {showTeacherKey ? <EyeOff size={14} /> : <Eye size={14} />}
                    {showTeacherKey ? 'Sembunyikan Kunci Guru' : 'Lihat Kunci Guru'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadWord}
                    className="px-3.5 py-2 rounded-xl bg-[#2b579a] hover:bg-blue-900 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <FileText size={14} /> Unduh Word (.docx)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingPrintMode('student');
                      setIsPrintModalOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Printer size={14} /> Cetak Lembar Murid
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingPrintMode('teacher');
                      setIsPrintModalOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Printer size={14} /> Cetak Pegangan Guru
                  </button>
                </div>
              </div>

              <RegulasiBadge
                mapel={formData.mapel}
                extraCitations={[`${formData.kerangkaTaksonomi}: ${formData.levelKognitif.join(', ')}`]}
              />

              {/* Pratinjau Lembar Kerja Murid (Gaya Buku Teks / Majalah Edukasi Referensi Gambar 2) */}
              <div className="rounded-xl border border-gray-300 bg-white p-4 sm:p-6 space-y-5 shadow-inner">
                {/* Banner Header */}
                <div
                  className="flex flex-col sm:flex-row rounded-xl overflow-hidden border-2"
                  style={{ borderColor: activeTpl.headerBadgeBg }}
                >
                  <div
                    className="px-5 py-3 flex flex-col justify-center items-center text-white shrink-0 sm:min-w-[110px]"
                    style={{ backgroundColor: activeTpl.headerBadgeBg }}
                  >
                    <div className="flex items-center gap-1.5">
                      <BookOpen size={20} />
                      <span className="text-2xl font-black tracking-wider">LKM</span>
                    </div>
                    <span className="text-[10px] opacity-90 text-center">
                      {availableSubjects.find(s => s.id === formData.mapel)?.label || formData.mapel}
                    </span>
                  </div>

                  <div
                    className="px-4 py-3 flex flex-col justify-center sm:min-w-[200px]"
                    style={{ backgroundColor: activeTpl.ribbonBg, color: activeTpl.ribbonText }}
                  >
                    {isEditMode ? (
                      <div className="space-y-1">
                        <input
                          type="text"
                          value={worksheetData.nomorAktivitas}
                          onChange={e => setWorksheetData({ ...worksheetData, nomorAktivitas: e.target.value })}
                          className="w-full text-xs font-bold bg-white/90 border border-gray-300 rounded px-2 py-1 text-gray-900"
                        />
                        <input
                          type="text"
                          value={worksheetData.subjudul}
                          onChange={e => setWorksheetData({ ...worksheetData, subjudul: e.target.value })}
                          className="w-full text-xs bg-white/90 border border-gray-300 rounded px-2 py-1 text-gray-900"
                        />
                      </div>
                    ) : (
                      <>
                        <div className="text-sm font-extrabold">{worksheetData.nomorAktivitas}</div>
                        <div className="text-xs font-semibold leading-snug">{worksheetData.subjudul}</div>
                      </>
                    )}
                  </div>

                  <div className="px-4 py-3 bg-white flex-1 flex flex-col justify-center">
                    {isEditMode ? (
                      <input
                        type="text"
                        value={worksheetData.judul}
                        onChange={e => setWorksheetData({ ...worksheetData, judul: e.target.value })}
                        className="w-full text-base font-bold bg-gray-50 border border-gray-300 rounded px-2.5 py-1 text-gray-900"
                      />
                    ) : (
                      <h2 className="text-base sm:text-lg font-extrabold leading-snug" style={{ color: activeTpl.accentColor }}>
                        {worksheetData.judul}
                      </h2>
                    )}
                    <div className="text-xs text-gray-500 mt-0.5">
                      {worksheetData.konteksDaerah ? `${worksheetData.konteksDaerah} · ` : ''}
                      Kelas {formData.kelas} · {formData.namaSekolah || 'Satuan Pendidikan'}
                    </div>
                  </div>
                </div>

                {/* Identitas Murid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-gray-50 p-3 rounded-lg border border-gray-200 text-gray-700">
                  <div>Nama Murid: ....................................</div>
                  <div>Kelas: {formData.kelas}</div>
                  <div>Tanggal: ............................</div>
                </div>

                {/* Blok Atas 2 Kolom: Tujuan + Ilustrasi Utama (Kiri) & Teks Bacaan (Kanan) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-5 space-y-3">
                    <div
                      className="rounded-xl p-3.5 border"
                      style={{ backgroundColor: activeTpl.softBg, borderColor: activeTpl.borderHex }}
                    >
                      <div className="text-xs font-extrabold uppercase tracking-wider mb-2" style={{ color: activeTpl.accentColor }}>
                        Tujuan Pembelajaran:
                      </div>
                      <ol className="list-decimal list-inside space-y-1 text-xs text-gray-800 leading-relaxed">
                        {worksheetData.tujuanPembelajaranList.map((tp, idx) => (
                          <li key={idx}>{tp}</li>
                        ))}
                      </ol>
                    </div>

                    {formData.modeIlustrasi !== 'none' && heroImageUrl && (
                      <div className="rounded-xl border border-gray-200 overflow-hidden bg-gray-50">
                        <img
                          src={heroImageUrl}
                          alt={`Ilustrasi ${worksheetData.judul}`}
                          className="w-full max-h-56 object-cover block"
                        />
                        <div className="px-3 py-2 bg-white border-t border-gray-200 flex items-center justify-between">
                          <span className="text-[11px] text-gray-500 font-medium">Ilustrasi Utama Wacana</span>
                          <button
                            type="button"
                            disabled={regeneratingImageKey === 'hero'}
                            onClick={regenerateHeroImage}
                            className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 disabled:opacity-50"
                          >
                            <RefreshCw size={12} className={regeneratingImageKey === 'hero' ? 'animate-spin' : ''} />
                            Buat Ulang
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div
                    className="lg:col-span-7 rounded-xl border overflow-hidden bg-white"
                    style={{ borderColor: activeTpl.borderHex }}
                  >
                    <div
                      className="px-4 py-2 text-xs font-extrabold text-white tracking-wide"
                      style={{ backgroundColor: activeTpl.sectionBannerBg }}
                    >
                      TEKS BACAAN — {worksheetData.teksBacaan.judul}
                    </div>
                    <div className="p-4 space-y-2.5 text-xs sm:text-sm text-gray-800 leading-relaxed text-justify">
                      {isEditMode ? (
                        <textarea
                          rows={8}
                          value={worksheetData.teksBacaan.paragraf.join('\n\n')}
                          onChange={e =>
                            setWorksheetData({
                              ...worksheetData,
                              teksBacaan: {
                                ...worksheetData.teksBacaan,
                                paragraf: e.target.value.split(/\n{2,}/).filter(Boolean),
                              },
                            })
                          }
                          className="w-full bg-gray-50 border border-gray-300 rounded-lg p-2.5 text-xs leading-relaxed"
                        />
                      ) : (
                        worksheetData.teksBacaan.paragraf.map((para, pIdx) => (
                          <p key={pIdx} className="indent-6">
                            {para}
                          </p>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Seksi Soal Terkelompok (A, B, C, ...) */}
                <div className="space-y-5">
                  {sections.map((sec, sIdx) => {
                    const bannerColor =
                      sIdx === 0
                        ? activeTpl.sectionBannerBg
                        : sIdx === 1
                        ? activeTpl.sectionAltBg
                        : activeTpl.sectionThirdBg;
                    const isIsian = sec.typeLabel.toLowerCase().includes('isian');
                    const gridClass =
                      formData.gayaDesain === 'Minimalis'
                        ? 'grid grid-cols-1 gap-3'
                        : isIsian
                        ? 'grid grid-cols-1 md:grid-cols-3 gap-3'
                        : 'grid grid-cols-1 md:grid-cols-2 gap-3.5';

                    return (
                      <div key={sec.letter} className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            className="px-3.5 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide text-white"
                            style={{ backgroundColor: bannerColor }}
                          >
                            {sec.letter}. {sec.typeLabel} ({sec.items.length} Soal)
                          </span>
                          <span className="text-xs text-gray-500 italic">
                            {getSectionInstruction(sec.typeLabel)}
                          </span>
                        </div>

                        <div className={gridClass}>
                          {sec.items.map(item => {
                            const globalIdx = worksheetData.aktivitas.findIndex(a => a.nomor === item.nomor);
                            const cardImg = itemImages[item.nomor];
                            return (
                              <div
                                key={item.nomor}
                                className="rounded-xl border border-gray-200 bg-white p-3.5 flex flex-col justify-between gap-2.5"
                              >
                                <div className="space-y-2">
                                  <div className="text-xs sm:text-sm font-medium text-gray-900 leading-relaxed">
                                    <span className="font-bold mr-1.5">{item.nomor}.</span>
                                    {isEditMode && globalIdx >= 0 ? (
                                      <textarea
                                        rows={2}
                                        value={item.pertanyaan}
                                        onChange={e => {
                                          const next = [...worksheetData.aktivitas];
                                          next[globalIdx] = { ...next[globalIdx], pertanyaan: e.target.value };
                                          setWorksheetData({ ...worksheetData, aktivitas: next });
                                        }}
                                        className="w-full mt-1 bg-gray-50 border border-gray-300 rounded-lg p-2 text-xs"
                                      />
                                    ) : (
                                      item.pertanyaan
                                    )}
                                  </div>

                                  {item.opsi && item.opsi.length > 0 && /pilihan ganda/i.test(item.tipe) && (
                                    <ul className="pl-3 space-y-1 text-xs text-gray-700">
                                      {item.opsi.map((op, oi) => (
                                        <li key={oi}>
                                          <strong className="mr-1">
                                            {/kompleks/i.test(item.tipe) ? '☐' : `${String.fromCharCode(65 + oi)}.`}
                                          </strong>
                                          {op}
                                        </li>
                                      ))}
                                    </ul>
                                  )}

                                  {/benar salah/i.test(item.tipe) && (
                                    <div className="text-xs text-gray-600 pt-1">
                                      [ &nbsp; ] Benar &nbsp;&nbsp;&nbsp; [ &nbsp; ] Salah
                                    </div>
                                  )}

                                  {item.pasangan && item.pasangan.length > 0 && /jodoh/i.test(item.tipe) && (
                                    <div className="grid grid-cols-2 gap-2 text-xs bg-gray-50 p-2.5 rounded-lg border border-gray-200">
                                      <div className="space-y-1">
                                        {item.pasangan.map((p, pi) => (
                                          <div key={pi}><strong>{pi + 1}.</strong> {p.kiri}</div>
                                        ))}
                                      </div>
                                      <div className="space-y-1">
                                        {item.pasangan.map((p, pi) => (
                                          <div key={pi}><strong>{String.fromCharCode(65 + pi)}.</strong> {p.kanan}</div>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/isian/i.test(item.tipe) && (
                                    <div className="pt-3 border-b border-dashed border-gray-400" />
                                  )}

                                  {/esai|uraian/i.test(item.tipe) && (
                                    <div className="mt-2 h-14 rounded-lg border border-dashed border-gray-300 bg-gray-50/50" />
                                  )}

                                  {cardImg && (
                                    <div className="rounded-lg border border-gray-200 overflow-hidden bg-gray-50 mt-2">
                                      <img
                                        src={cardImg}
                                        alt={`Ilustrasi soal ${item.nomor}`}
                                        className="w-full max-h-32 object-cover block"
                                      />
                                      <div className="px-2 py-1 bg-white border-t border-gray-100 flex justify-end">
                                        <button
                                          type="button"
                                          disabled={regeneratingImageKey === `item-${item.nomor}`}
                                          onClick={() => regenerateItemImage(item)}
                                          className="text-[10px] font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1"
                                        >
                                          <RefreshCw
                                            size={10}
                                            className={regeneratingImageKey === `item-${item.nomor}` ? 'animate-spin' : ''}
                                          />
                                          Ganti Gambar
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>

                                {showTeacherKey && (
                                  <div className="p-2.5 rounded-lg bg-emerald-50 border-l-4 border-emerald-600 text-xs text-emerald-950">
                                    <strong>Kunci:</strong> {item.kunciJawaban}
                                    <div className="mt-0.5 text-emerald-800">
                                      <em>Pembahasan:</em> {item.pembahasan}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bagian Bawah 2 Kolom: Refleksi Murid (Kiri) + D. Rubrik Penilaian Total 100 (Kanan) */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-gray-200 items-start">
                  <div className="p-4 rounded-xl border border-dashed border-gray-400 text-xs text-gray-700 bg-gray-50/60 space-y-4">
                    <div>
                      <strong className="text-gray-900">Refleksi Murid:</strong> {worksheetData.refleksiMurid}
                    </div>
                    <div className="border-b border-dotted border-gray-400 pt-3" />
                    <div className="border-b border-dotted border-gray-400 pt-3" />
                  </div>

                  <div className="space-y-2">
                    <span
                      className="inline-block px-3.5 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide text-white"
                      style={{ backgroundColor: activeTpl.rubricHeaderBg }}
                    >
                      {String.fromCharCode(65 + sections.length)}. RUBRIK PENILAIAN
                    </span>
                    <div className="overflow-x-auto rounded-xl border border-gray-200">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead className="bg-amber-50 text-gray-800">
                          <tr>
                            <th className="p-2.5 border-b border-gray-200 font-bold">Bentuk Soal</th>
                            <th className="p-2.5 border-b border-gray-200 font-bold text-center">Jumlah Soal</th>
                            <th className="p-2.5 border-b border-gray-200 font-bold text-center">Skor / Soal</th>
                            <th className="p-2.5 border-b border-gray-200 font-bold text-center">Total Skor</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {rubricRows.map((row, rIdx) => (
                            <tr key={rIdx} className="bg-white">
                              <td className="p-2.5 font-semibold text-gray-800">{row.bentukSoal}</td>
                              <td className="p-2.5 text-center text-gray-700">{row.jumlahSoal}</td>
                              <td className="p-2.5 text-center text-gray-700">{row.skorPerSoal}</td>
                              <td className="p-2.5 text-center font-bold text-gray-900">{row.totalSkor}</td>
                            </tr>
                          ))}
                          <tr className="bg-gray-50 font-extrabold text-gray-900">
                            <td className="p-2.5">Total</td>
                            <td className="p-2.5 text-center">{worksheetData.aktivitas.length}</td>
                            <td className="p-2.5 text-center">-</td>
                            <td className="p-2.5 text-center text-blue-700">100</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>

              {/* Alur Lanjutan Terhubung (Workflow Bridge) */}
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-blue-900 uppercase tracking-wider">
                    Alur Lanjutan — Langsung Nyambung
                  </div>
                  <p className="text-xs text-blue-800/90 mt-0.5">
                    Lanjut susun naskah ulangan / asesmen sumatif dari topik &amp; tujuan LKM ini tanpa mengetik ulang:
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigateWithWorkflowHandoff('buat-soal', {
                      source: 'LKM / Worksheet',
                      jenjang: formData.jenjang,
                      fase: formData.fase,
                      kelas: formData.kelas,
                      mapel: formData.mapel,
                      topik: formData.topik,
                      tujuanPembelajaran: worksheetData.tujuanPembelajaranList,
                      ringkasanMateri: worksheetData.teksBacaan.paragraf.join('\n\n'),
                    });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shrink-0"
                >
                  Lanjut Buat Soal <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center text-gray-500 py-14 flex flex-col items-center justify-center">
              <FileText size={48} className="mb-3 text-gray-300" />
              <p className="text-sm font-medium text-gray-700">Pratinjau Lembar Kerja Murid (LKM) akan muncul di sini</p>
              <p className="text-xs text-gray-400 mt-1">
                Isi topik materi, pilih bentuk soal &amp; level Bloom/SOLO, lalu klik tombol Susun LKM di atas.
              </p>
            </div>
          )}
        </div>
      </div>

      <PrintSupportModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        onConfirm={executePrint}
      />
    </div>
  );
}
