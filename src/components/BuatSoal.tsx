import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import ModelSelector from './ModelSelector';

import { GoogleGenAI, Type } from '../lib/genai';
import { educationLevels, phaseClassMap, subjectsByLevel, cpData, normalizeJenjang, getSubjectsForLevelAndPhase, getCPText, getCPCitation, KEMENDIKDASMEN_STANDARD_HEADER, getSchoolContextPrompt } from '../constants';
import { TKA_LITERASI_CONFIG, TKA_NUMERASI_CONFIG, TKA_SMA_PILIHAN_SUBJECTS, getTKALiterasiConfig, getTKANumerasiConfig, getTKABahasaInggrisConfig, getTKAPilihanConfig, getTKAConfigBySubtype, buildTKAMatriksText } from '../data/tkaData';
import { Loader2, FileText, List, Printer, AlertTriangle, Lightbulb, Sparkles, Save , Trash2, CheckCircle, ChevronDown, Copy, Check, Info, Image as ImageIcon, AlertCircle, RefreshCw, BookOpen, Calculator, Globe, Landmark } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { getWatermarkHtml, createPrintWindow } from '../utils/print';
import { exportHtmlToDocx } from '../utils/exportDocx';
import { consumeWorkflowHandoff } from '../utils/workflowBridge';
import RegulasiBadge from './RegulasiBadge';
import PrintSupportModal from './PrintSupportModal';
import AIAssistedInput from './AIAssistedInput';
import AIAssistedTextarea from './AIAssistedTextarea';
import { useLocalStorage } from '../hooks/useLocalStorage';
import LogoUploader from './LogoUploader';
import LiveQuizOrchestrator from './LiveQuizOrchestrator';
import { ReferenceFile, REF_MAX_FILES, REF_ACCEPT, processReferenceFile, buildContentsWithReferences } from '../utils/referenceFiles';
import { buildRuntimeAssessmentSkillPrompt, buildAssessmentSystemInstruction, isEnglishAssessment } from '../lib/assessmentSkillLoader';

export default function BuatSoal() {
  const { profile } = useAuth();
  const userRole = String(profile?.role || '').toLowerCase();
  const isPrivileged = userRole === 'owner' || userRole === 'admin';
  const userTier = String(profile?.tier || 'Free');

  const tierLimits = (() => {
    if (isPrivileged) return { maxSoal: Infinity, maxGambar: Infinity, label: 'Admin (Unlimited)' };
    const t = userTier.toLowerCase();
    if (t === 'essential' || t === 'guru pertama') return { maxSoal: 25, maxGambar: 5, label: userTier };
    if (t === 'premium' || t === 'guru muda') return { maxSoal: 40, maxGambar: 10, label: userTier };
    if (['ultimate', 'supreme', 'titan', 'guru madya', 'guru utama'].includes(t)) return { maxSoal: 50, maxGambar: 20, label: userTier };
    return { maxSoal: 10, maxGambar: 2, label: userTier || 'Free' };
  })();

  const [activeSubTab, setActiveSubTab] = useState<'kisi-kisi' | 'naskah' | 'kunci' | 'kartu' | 'live-quiz'>('kisi-kisi');
  const [selectedModel, setSelectedModel] = React.useState<string>('openai');
  const hasAutoSelectedModelRef = React.useRef(false);
  const [selectedImageModel, setSelectedImageModel] = React.useState<string>('flux');

  useEffect(() => {
    if (hasAutoSelectedModelRef.current || !profile) return;
    const isFree = String(profile.tier || 'Free').toLowerCase() === 'free' && !isPrivileged;
    if (!isFree && selectedModel === 'openai') {
      setSelectedModel('openai-large');
    }
    hasAutoSelectedModelRef.current = true;
  }, [profile, isPrivileged, selectedModel]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingSubTab, setIsGeneratingSubTab] = useState<'kunci' | 'kartu' | null>(null);
  const [batchProgress, setBatchProgress] = useState<string>('');
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printTypeToProceed, setPrintTypeToProceed] = useState<'kisi-kisi' | 'naskah' | 'kunci' | 'kartu' | null>(null);
  
  const [error, setError] = useState('');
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
  
  const [formData, setFormData] = useLocalStorage<{
    jenjang: string;
    fase: string;
    kelas: string;
    semester: string;
    mapel: string;
    topik: string;
    materi: string;
    indikator: string;
    tipeUjian: string;
    subTipeUjian: string;
    mapelPilihanTKA?: string;
    tarafOlimpiade?: string;
    bentukSoal: string[];
    kerangkaTaksonomi: string;
    levelKognitif: string[];
    jumlahSoalTotal: number;
    jumlahSoalPerBentuk: Record<string, number>;
    jumlahGambarPerBentuk?: Record<string, number>;
    hasInklusi: boolean;
    jumlahInklusi: number;
    abkKategori: string;
    terdapatSoalBergambar: boolean;
    jumlahSoalBergambar: number;
    gayaGambar?: 'berwarna' | 'hitam-putih';
    layoutCetak?: '1-kolom' | '2-kolom';
  }>('BuatSoalData', {
    jenjang: '',
    fase: '',
    kelas: '',
    semester: '',
    mapel: '',
    topik: '',
    materi: '',
    indikator: '',
    tipeUjian: 'Ujian Biasa',
    subTipeUjian: 'TKA Literasi',
    mapelPilihanTKA: 'fisika',
    tarafOlimpiade: 'Kabupaten (OSN-K / SASMO)',
    bentukSoal: ['Pilihan Ganda'],
    kerangkaTaksonomi: 'Bloom',
    levelKognitif: ['C2 - Memahami', 'C3 - Mengaplikasikan', 'C4 - Menganalisis'],
    jumlahSoalTotal: 10,
    jumlahSoalPerBentuk: { 'Pilihan Ganda': 10 },
    jumlahGambarPerBentuk: { 'Pilihan Ganda': 0 },
    hasInklusi: false,
    jumlahInklusi: 0,
    abkKategori: '',
    terdapatSoalBergambar: false,
    jumlahSoalBergambar: 0,
    gayaGambar: 'berwarna',
    layoutCetak: '1-kolom'
  });

  const [useLogo, setUseLogo] = useLocalStorage<boolean>('BuatSoal_useLogo', false);
  const [logoUrl, setLogoUrl] = useLocalStorage<string | null>('BuatSoal_logoUrl', null);

  useEffect(() => {
    const handoff = consumeWorkflowHandoff('buat-soal');
    if (handoff) {
      const normJenjang = handoff.jenjang ? normalizeJenjang(handoff.jenjang) : '';
      setFormData(prev => ({
        ...prev,
        jenjang: normJenjang || prev.jenjang,
        fase: handoff.fase || prev.fase,
        kelas: handoff.kelas || prev.kelas,
        semester: handoff.semester || prev.semester,
        mapel: handoff.mapel || prev.mapel,
        topik: handoff.topik || prev.topik,
        materi: handoff.topik || prev.materi,
        indikator: handoff.tujuanPembelajaran?.length ? handoff.tujuanPembelajaran.join('; ') : prev.indikator,
        tipeUjian: 'Ujian Biasa',
      }));
      toast.success(`Data dari ${handoff.source} otomatis terisi ke Generator Soal!`);
    }
  }, []);

  const handleBentukSoalChange = (bentuk: string) => {
    let current = [...formData.bentukSoal];
    const nextJumlahPerBentuk = { ...formData.jumlahSoalPerBentuk };
    const nextGambarPerBentuk = { ...(formData.jumlahGambarPerBentuk || {}) };
    if (bentuk === 'Kombinasi') { current = ['Kombinasi']; }
    else {
      current = current.filter(c => c !== 'Kombinasi');
      if (current.includes(bentuk)) {
        current = current.filter(c => c !== bentuk);
      } else {
        current.push(bentuk);
        if (!nextJumlahPerBentuk[bentuk] || nextJumlahPerBentuk[bentuk] <= 0) {
          nextJumlahPerBentuk[bentuk] = 5;
        }
        if (nextGambarPerBentuk[bentuk] === undefined) {
          nextGambarPerBentuk[bentuk] = 0;
        }
      }
    }
    if (current.length === 0) current = ['Pilihan Ganda'];
    const totalImg = current.includes('Kombinasi')
      ? (formData.jumlahSoalBergambar || 0)
      : current.reduce((acc, b) => acc + Math.min(nextJumlahPerBentuk[b] || 0, nextGambarPerBentuk[b] || 0), 0);
    setFormData({
      ...formData,
      bentukSoal: current,
      jumlahSoalPerBentuk: nextJumlahPerBentuk,
      jumlahGambarPerBentuk: nextGambarPerBentuk,
      terdapatSoalBergambar: totalImg > 0,
      jumlahSoalBergambar: totalImg
    });
  };

  const handleLevelKognitifChange = (lvl: string) => {
    let current = [...formData.levelKognitif];
    const lotsLevels = ['C1 - Mengingat', 'C2 - Memahami', 'C3 - Mengaplikasikan'];
    if (lvl === 'Kombinasi') {
      current = ['Kombinasi'];
    } else if (lvl === 'HOTS') {
      if (current.includes('HOTS')) {
        current = current.filter(c => c !== 'HOTS');
      } else {
        // Aktifkan mode Pure HOTS (otomatis unselect C1-C3 & Kombinasi agar tidak tercampur LOTS)
        current = ['C4 - Menganalisis', 'C5 - Mengevaluasi', 'C6 - Mencipta', 'HOTS'];
      }
    } else {
      current = current.filter(c => c !== 'Kombinasi');
      if (current.includes(lvl)) {
        current = current.filter(c => c !== lvl);
        // Jika seluruh C4/C5/C6 dilepas, lepas juga label HOTS
        if (!current.some(c => c.startsWith('C4') || c.startsWith('C5') || c.startsWith('C6'))) {
          current = current.filter(c => c !== 'HOTS');
        }
      } else {
        current.push(lvl);
        // Jika memilih C1/C2/C3 saat mode HOTS aktif, lepas label Pure HOTS agar menjadi campuran yang jujur
        if (lotsLevels.includes(lvl)) {
          current = current.filter(c => c !== 'HOTS');
        }
      }
    }
    if (current.length === 0) {
      current = formData.kerangkaTaksonomi === 'TKA'
        ? ['Level 1 - Pengetahuan & Pemahaman', 'Level 2 - Aplikasi', 'Level 3 - Penalaran']
        : formData.kerangkaTaksonomi === 'SOLO'
        ? ['Multi-struktural', 'Relasional']
        : ['C2 - Memahami', 'C3 - Mengaplikasikan'];
    }
    setFormData({ ...formData, levelKognitif: current });
  };

  const saveProgress = () => {
    alert('Progress otomatis disimpan saat Anda mengetik!');
  };

  const resetProgress = () => {
    if (confirm('Apakah Anda yakin ingin mereset semua data di halaman ini? Data yang belum di-export akan hilang.')) {
      localStorage.removeItem('BuatSoalData');
      window.location.reload();
    }
  };

  const [generatingImageIndex, setGeneratingImageIndex] = useState<{index: number, isABK: boolean} | null>(null);
  const [generatingStimulusId, setGeneratingStimulusId] = useState<string | null>(null);

  const updateQuestionDeskripsi = (index: number, newDesc: string, isABK: boolean) => {
    setResultSoal((prev: any) => {
      if (!prev) return prev;
      const next = { ...prev };
      if (isABK && next.soalABKList) {
        const list = [...next.soalABKList];
        list[index] = { ...list[index], gambarDeskripsi: newDesc };
        next.soalABKList = list;
      } else if (next.soalList) {
        const list = [...next.soalList];
        list[index] = { ...list[index], gambarDeskripsi: newDesc };
        next.soalList = list;
      }
      return next;
    });
  };

  const updateStimulusDeskripsi = (stimulusId: string, newDesc: string) => {
    setResultSoal((prev: any) => {
      if (!prev || !Array.isArray(prev.stimulusList)) return prev;
      return {
        ...prev,
        stimulusList: prev.stimulusList.map((st: any) => st.id === stimulusId ? { ...st, gambarDeskripsi: newDesc } : st)
      };
    });
  };

  const COLOR_DETECT_REGEX = /\b(merah|biru|hijau|kuning|ungu|jingga|oranye|cokelat|pink|merah muda|abu-abu|nila|toska|emas|perak|red|blue|green|yellow|purple|orange|brown|pink|cyan|magenta)\b/i;

  const buildQuestionImagePrompt = (description: string, soalItem?: any) => {
    const combinedContext = [
      description || '',
      soalItem?.pertanyaan || '',
      ...(Array.isArray(soalItem?.opsiTambahan) ? soalItem.opsiTambahan : []),
      ...(Array.isArray(soalItem?.pernyataanBenarSalah) ? soalItem.pernyataanBenarSalah.map((p: any) => p?.pernyataan || '') : []),
      ...(Array.isArray(soalItem?.pasanganMenjodohkan) ? soalItem.pasanganMenjodohkan.map((p: any) => `${p?.kiri || ''} ${p?.kanan || ''}`) : []),
    ].join(' ');

    const hasColorContext = COLOR_DETECT_REGEX.test(combinedContext);
    const useColorStyle = (formData.gayaGambar || 'berwarna') === 'berwarna' || hasColorContext;
    const matchedColors = Array.from(
      new Set((combinedContext.match(new RegExp(COLOR_DETECT_REGEX.source, 'gi')) || []).map((c) => c.trim()))
    );
    const colorHint = hasColorContext && matchedColors.length > 0
      ? `, strictly render accurate distinct colors matching (${matchedColors.join(', ')}) and include clear short color text labels where helpful (e.g. "${matchedColors[0]}")`
      : '';

    if (useColorStyle) {
      return `${description}${colorHint}, colorful flat vector educational textbook illustration, Indonesian school workbook cartoon style, bright clear colors, clean crisp outlines, accurate visual details, plain white background`;
    }
    return `${description}, clean black and white line-art educational textbook diagram, vector ink outlines with light gray shading, ink-saving printable worksheet style, plain white background`;
  };

  const handleGenerateImageForQuestion = async (index: number, description: string, isABK: boolean) => {
    if (generatingImageIndex) return;
    setGeneratingImageIndex({ index, isABK });
    try {
      const targetItem = isABK ? resultSoal?.soalABKList?.[index] : resultSoal?.soalList?.[index];
      const cleanDescription = encodeURIComponent(buildQuestionImagePrompt(description, targetItem));
      const seed = Math.floor(Math.random() * 1000000);
      const url = `/api/generate-image?prompt=${cleanDescription}&model=${selectedImageModel}&seed=${seed}`;
      
      const img = new Image();
      img.src = url;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Gagal memuat gambar dari server.'));
      });

      setResultSoal((prev: any) => {
        if (!prev) return prev;
        const next = { ...prev };
        if (isABK) {
          const list = [...next.soalABKList];
          list[index] = { ...list[index], gambarUrl: url };
          next.soalABKList = list;
        } else {
          const list = [...next.soalList];
          list[index] = { ...list[index], gambarUrl: url };
          next.soalList = list;
        }
        return next;
      });
      toast.success('Gambar soal berhasil dibuat!');
    } catch (e: any) {
      console.error(e);
      toast.error('Gagal membuat gambar soal. Token tidak terpotong.');
    } finally {
      setGeneratingImageIndex(null);
    }
  };

  // Ilustrasi stimulus bersama (mengikuti pilihan gaya gambar berwarna / hitam-putih)
  const buildStimulusImageUrl = (description: string) => {
    const hasColorContext = COLOR_DETECT_REGEX.test(description || '');
    const useColorStyle = (formData.gayaGambar || 'berwarna') === 'berwarna' || hasColorContext;
    const styled = encodeURIComponent(
      useColorStyle
        ? `${description}, colorful flat vector educational textbook illustration, Indonesian school workbook cartoon style, bright clear colors, clean ink outlines, friendly characters, plain white background`
        : `${description}, black and white grayscale educational textbook illustration, Indonesian school workbook cartoon style, clean ink outlines with soft gray shading, friendly characters, plain white background`
    );
    const seed = Math.floor(Math.random() * 1000000);
    return `/api/generate-image?prompt=${styled}&model=${selectedImageModel}&seed=${seed}`;
  };

  const handleGenerateImageForStimulus = async (stimulusId: string) => {
    if (generatingStimulusId) return;
    setGeneratingStimulusId(stimulusId);
    try {
      const st = (resultSoal?.stimulusList || []).find((x: any) => x.id === stimulusId);
      const desc = st?.gambarDeskripsi || st?.judul || '';
      const url = buildStimulusImageUrl(desc);

      const img = new Image();
      img.src = url;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Gagal memuat gambar stimulus.'));
      });

      setResultSoal((prev: any) => {
        if (!prev || !Array.isArray(prev.stimulusList)) return prev;
        return {
          ...prev,
          stimulusList: prev.stimulusList.map((item: any) => item.id === stimulusId ? { ...item, gambarUrl: url } : item)
        };
      });
      toast.success('Ilustrasi stimulus berhasil dibuat!');
    } catch (e: any) {
      console.error(e);
      toast.error('Gagal membuat ilustrasi stimulus. Token tidak terpotong.');
    } finally {
      setGeneratingStimulusId(null);
    }
  };

  const renderQuestionImageControl = (s: any, index: number, isABK: boolean, wrapperClass = 'pl-8 mb-4 max-w-md') => {
    const isThisGenerating = generatingImageIndex?.index === index && generatingImageIndex?.isABK === isABK;
    if (!s.gambarDeskripsi && !s.gambarUrl) {
      return (
        <div className={wrapperClass}>
          <button
            type="button"
            onClick={() => {
              const contextTopic = s?.materi || formData.materi || 'education';
              const shortQ = String(s?.pertanyaan || '').replace(/\s+/g, ' ').slice(0, 120);
              updateQuestionDeskripsi(index, `Educational diagram or visual illustration for ${contextTopic}: ${shortQ}, clean textbook style without text labels`, isABK);
            }}
            className="text-[11px] text-indigo-600 hover:text-indigo-800 bg-indigo-50/70 hover:bg-indigo-100 border border-indigo-200 px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1.5 transition-all"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>+ Tambah Ilustrasi Gambar</span>
          </button>
        </div>
      );
    }

    return (
      <div className={wrapperClass}>
        {s.gambarUrl ? (
          <div className="relative group max-w-xs">
            <img src={s.gambarUrl} alt={`Soal ${isABK ? 'ABK ' : ''}${s.no}`} className="w-full h-auto rounded-lg border border-gray-300 shadow-sm bg-white" />
            <button
              type="button"
              onClick={() => handleGenerateImageForQuestion(index, s.gambarDeskripsi || s.pertanyaan || '', isABK)}
              disabled={isThisGenerating}
              className="absolute top-2 right-2 bg-black/60 hover:bg-black text-white p-1.5 rounded-full text-xs font-bold transition-all opacity-0 group-hover:opacity-100 flex items-center justify-center min-w-[28px] min-h-[28px]"
              title="Regenerate Gambar (1 Token)"
            >
              {isThisGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin text-white" /> : <span>🔄</span>}
            </button>
          </div>
        ) : (
          <div className={`p-3 bg-white border ${isABK ? 'border-blue-200' : 'border-gray-200'} rounded-lg shadow-sm space-y-2`}>
            <div className={`flex items-center justify-between text-xs font-semibold ${isABK ? 'text-blue-900' : 'text-gray-700'}`}>
              <span>🎨 Deskripsi Gambar Soal {isABK ? 'ABK ' : ''}No. {s.no}</span>
              <span className="text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded font-medium">1 Token</span>
            </div>
            <textarea
              rows={2}
              value={s.gambarDeskripsi || ''}
              onChange={(e) => updateQuestionDeskripsi(index, e.target.value, isABK)}
              placeholder="Sunting deskripsi visual soal sebelum generate..."
              className="w-full text-xs p-2 border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 bg-slate-50 text-gray-800"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleGenerateImageForQuestion(index, s.gambarDeskripsi, isABK)}
                disabled={isThisGenerating || !s.gambarDeskripsi?.trim()}
                className="py-1.5 px-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
              >
                {isThisGenerating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Buat Gambar (1 Token)</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => updateQuestionDeskripsi(index, '', isABK)}
                className="py-1.5 px-2.5 text-xs text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                title="Batal / Hapus deskripsi gambar"
              >
                Hapus
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const [resultKisiKisi, setResultKisiKisi] = useState<any>(null);
  const [resultSoal, setResultSoal] = useState<any>(null);

  useEffect(() => {
    if (profile && !formData.jenjang) {
      setFormData(prev => ({
        ...prev,
        jenjang: normalizeJenjang(profile.jenjang)
      }));
    } else if (!formData.jenjang) {
      setFormData(prev => ({ ...prev, jenjang: 'sd' }));
    }
  }, [profile, formData.jenjang]);

  useEffect(() => {
    if (!formData.jenjang) return;
    const phases = phaseClassMap[formData.jenjang]?.phases || [];
    if (!phases.find(p => p.id === formData.fase)) {
      const firstPhase = phases[0]?.id || '';
      const classes = phaseClassMap[formData.jenjang]?.classes[firstPhase] || [];
      const firstClass = classes[0]?.id || '';
      
      const subjects = getSubjectsForLevelAndPhase(formData.jenjang, firstPhase);
      const firstSubject = subjects[0]?.id || '';
      
      setFormData(prev => ({ ...prev, fase: firstPhase, kelas: firstClass, mapel: firstSubject }));
    } else {
      const classes = phaseClassMap[formData.jenjang]?.classes[formData.fase] || [];
      const subjects = getSubjectsForLevelAndPhase(formData.jenjang, formData.fase);
      const nextKelas = classes.find(c => c.id === formData.kelas) ? formData.kelas : (classes[0]?.id || '');
      const nextMapel = subjects.some(s => s.id === formData.mapel) ? formData.mapel : (subjects[0]?.id || formData.mapel);
      if (nextKelas !== formData.kelas || nextMapel !== formData.mapel) {
        setFormData(prev => ({ ...prev, kelas: nextKelas, mapel: nextMapel }));
      }
    }
  }, [formData.jenjang, formData.fase]);

  const getCP = () => {
    const resolved = getCPText(formData.mapel, formData.fase, formData.jenjang);
    if (resolved) return `${resolved} (${getCPCitation(formData.mapel)})`;
    return 'Capaian Pembelajaran belum tersedia untuk kombinasi ini.';
  };

  const parseAIJson = (rawText: string) => {
    const cleaned = (rawText || '{}').replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      throw new Error('Gagal memproses format JSON dari respon AI. Silakan coba generate ulang.');
    }
  };

  const buildBatches = (total: number, batchSize = 25) => {
    const safeTotal = Math.max(1, total);
    const batches: Array<{ start: number; end: number; count: number }> = [];
    for (let start = 1; start <= safeTotal; start += batchSize) {
      const end = Math.min(safeTotal, start + batchSize - 1);
      batches.push({ start, end, count: end - start + 1 });
    }
    return batches;
  };

  const generateContent = async (type: 'kisi-kisi' | 'soal') => {
    setError('');
    setBatchProgress('');

    let totalSoal = 0;
    let totalGambarDiminta = 0;
    const gambarPerBentukTarget: Record<string, number> = {};
    const isKombinasiBentuk = formData.bentukSoal.includes('Kombinasi');

    if (isKombinasiBentuk) {
      totalSoal = formData.jumlahSoalTotal || 1;
      totalGambarDiminta = formData.terdapatSoalBergambar ? Math.min(totalSoal, formData.jumlahSoalBergambar || 0) : (formData.jumlahSoalBergambar || 0);
    } else {
      totalSoal = formData.bentukSoal.reduce((acc, b) => acc + (formData.jumlahSoalPerBentuk[b] || 0), 0);
      formData.bentukSoal.forEach(b => {
        const jmlSoal = formData.jumlahSoalPerBentuk[b] || 0;
        const jmlGambar = Math.min(jmlSoal, formData.jumlahGambarPerBentuk?.[b] || 0);
        gambarPerBentukTarget[b] = jmlGambar;
        totalGambarDiminta += jmlGambar;
      });
    }

    if (totalSoal <= 0) {
      setError('Jumlah soal harus minimal 1.');
      return;
    }

    if (!isPrivileged) {
      if (totalSoal > tierLimits.maxSoal) {
        setError(`Paket ${tierLimits.label} dibatasi maksimal ${tierLimits.maxSoal} soal per generate (Anda meminta ${totalSoal} soal). Kurangi jumlah soal atau tingkatkan paket Anda.`);
        return;
      }
      if (type === 'soal' && totalGambarDiminta > tierLimits.maxGambar) {
        setError(`Paket ${tierLimits.label} dibatasi maksimal ${tierLimits.maxGambar} soal bergambar (Anda meminta ${totalGambarDiminta} gambar). Kurangi jumlah gambar atau tingkatkan paket Anda.`);
        return;
      }
    }

    const BATCH_SIZE = 25;
    const batches = buildBatches(totalSoal, BATCH_SIZE);

    if (!isPrivileged && batches.length > 1) {
      const labelDoc = type === 'kisi-kisi' ? 'Kisi-kisi' : 'Naskah Soal';
      const ok = window.confirm(
        `Anda meminta ${totalSoal} nomor untuk ${labelDoc}.\n\nAgar seluruh nomor 1–${totalSoal} ter-generate lengkap tanpa terpotong, proses akan dibagi menjadi ${batches.length} batch (${batches.length} token).\n\nLanjutkan?`
      );
      if (!ok) return;
    }

    setIsGenerating(true);

    try {
      const ai = new GoogleGenAI({});

      const rawJenjangLabel = educationLevels.find(l => l.id === formData.jenjang)?.label || formData.jenjang;
      const jenjangLabel = rawJenjangLabel;
      const baseMapelLabel = getSubjectsForLevelAndPhase(formData.jenjang, formData.fase).find(s => s.id === formData.mapel)?.label || subjectsByLevel[formData.jenjang]?.find(s => s.id === formData.mapel)?.label || formData.mapel;
      let mapelLabel = baseMapelLabel;
      let cp = getCP();

      const headerStandardPrompt = `${KEMENDIKDASMEN_STANDARD_HEADER}\nRujukan Resmi Asesmen Nasional/TKA: Permendikdasmen No. 9 Tahun 2025, Perka BSKAP No. 045/H/AN/2025 (SMA/MA/SMK), dan Perka BSKAP No. 047/H/AN/2025 (SD/MI & SMP/MTs).${getSchoolContextPrompt()}`;

      if (formData.tipeUjian === 'Other') {
        if (formData.subTipeUjian === 'TKA Literasi') {
          mapelLabel = 'Bahasa Indonesia (TKA Literasi Membaca)';
          cp = getCPText('bahasa-indonesia', formData.fase, formData.jenjang) || cp;
        } else if (formData.subTipeUjian === 'TKA Numerasi') {
          mapelLabel = 'Matematika (TKA Numerasi)';
          cp = getCPText('matematika', formData.fase, formData.jenjang) || cp;
        } else if (formData.subTipeUjian === 'TKA Literasi Bahasa Inggris') {
          mapelLabel = `Bahasa Inggris (TKA Literasi Bahasa Inggris ${jenjangLabel})`;
          cp = getCPText('bahasa-inggris', formData.fase, formData.jenjang) || cp;
        } else if (formData.subTipeUjian === 'TKA Mata Pelajaran Pilihan') {
          const pilSubj = TKA_SMA_PILIHAN_SUBJECTS.find(s => s.id === formData.mapelPilihanTKA) || TKA_SMA_PILIHAN_SUBJECTS[0];
          mapelLabel = `${pilSubj.label} (TKA Mapel Pilihan SMA/MA/SMK — Perka BSKAP 045/2025)`;
          cp = getCPText(pilSubj.id, formData.fase || 'F', formData.jenjang || 'sma') || `Cakupan Resmi TKA Mata Pelajaran Pilihan ${pilSubj.label} (Perka BSKAP No. 045/H/AN/2025): ${pilSubj.cakupan.join('; ')}.`;
        } else if (formData.subTipeUjian === 'TKA Survei Lingkungan Belajar') {
          mapelLabel = 'Survei Lingkungan Belajar (Sulingjar)';
          cp = 'Instrumen Evaluasi Iklim Keamanan & Budaya Sekolah Aman dan Nyaman (Permendikdasmen No. 6 Tahun 2026), Kebinekaan, Inklusivitas, Kepemimpinan Instruksional, dan Kualitas Pembelajaran Mendalam Satuan Pendidikan (Standar Pusmendik BKPDM).';
        } else if (formData.subTipeUjian === 'TKA Survei Karakter') {
          mapelLabel = 'Survei Karakter (8 Dimensi Profil Lulusan — Permendikdasmen 10/2025)';
          cp = 'Instrumen Asesmen Kematangan Karakter Murid dan Dilema Moral/Etika (SJT) yang mengukur 8 Dimensi Profil Lulusan (Permendikdasmen No. 10 Tahun 2025): Keimanan & Ketakwaan terhadap Tuhan YME, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian, Kesehatan, dan Komunikasi.';
        }
      }

      const isEnglishExam = isEnglishAssessment({
        mapel: formData.mapel,
        tipeUjian: formData.tipeUjian,
        subTipeUjian: formData.subTipeUjian,
        mapelPilihanTKA: formData.mapelPilihanTKA,
      });

      const kerangkaTaksonomiLabel = formData.kerangkaTaksonomi === 'Bloom'
        ? 'Taksonomi Bloom'
        : formData.kerangkaTaksonomi === 'TKA'
        ? 'Standar Resmi TKA (Level 1 Pemahaman, Level 2 Aplikasi, Level 3 Penalaran)'
        : 'Taksonomi SOLO';

      const hasRefs = referenceFiles.length > 0;

      const tkaMatriksInstruction = (cfg: any) => {
        const matriksText = buildTKAMatriksText(cfg);
        if (!matriksText) return '';
        const autoPick = !formData.materi?.trim() && !formData.indikator?.trim() && !hasRefs;
        return `\n\nMATRIKS ASESMEN RESMI ${String(cfg.nama || '').toUpperCase()} (ACUAN STANDAR):\n${matriksText}\n\n${hasRefs
          ? 'DOKUMEN LAMPIRAN GURU AKTIF: Utamakan sepenuhnya materi, bacaan, angka, dan cakupan dari dokumen lampiran guru; gunakan matriks di atas hanya untuk menyelaraskan pemetaan level kognitif dan bentuk soal.'
          : autoPick
          ? 'Materi dan Indikator TIDAK diisi guru: Model AI WAJIB memilih sendiri elemen/subkompetensi dari matriks di atas dan menyebarkan soal secara proporsional ke seluruh elemen/subkompetensi yang relevan untuk jenjang ini, dengan proporsi level kognitif (Pemahaman, Aplikasi, Penalaran) sesuai standar TKA.'
          : 'Fokuskan soal pada Materi/Indikator yang diisi guru, lalu petakan setiap butir ke elemen/subkompetensi yang paling sesuai dalam matriks di atas.'}`;
      };

      const tkaCfgForStimulus = formData.tipeUjian === 'Other' ? getTKAConfigBySubtype(formData.subTipeUjian, formData.jenjang, formData.mapelPilihanTKA) : null;
      const useStimulus = !!tkaCfgForStimulus || formData.tipeUjian === 'Asesmen Nasional';

      if (type === 'kisi-kisi') {
        let tkaSpecificPrompt = '';
        if (formData.tipeUjian === 'Other') {
          const tkaCfg = getTKAConfigBySubtype(formData.subTipeUjian, formData.jenjang, formData.mapelPilihanTKA);
          if (tkaCfg) {
            tkaSpecificPrompt = `\n\n${tkaCfg.promptRules}\n\nWAJIB: Seluruh elemen, tujuan pembelajaran, materi, dan indikator soal kisi-kisi HARUS secara eksplisit mengacu pada Kerangka dan Matriks Asesmen Resmi ${tkaCfg.nama} untuk jenjang ${(formData.jenjang || 'SD').toUpperCase()}.`;
            tkaSpecificPrompt += tkaMatriksInstruction(tkaCfg);
          }
        }

        const responseSchema = {
          type: Type.OBJECT,
          properties: {
            tujuanPembelajaran: { type: Type.STRING },
            kisiKisi: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  elemen: { type: Type.STRING },
                  tujuanPembelajaran: { type: Type.STRING },
                  materi: { type: Type.STRING },
                  levelKognitif: { type: Type.STRING },
                  indikatorSoal: { type: Type.STRING },
                  jenisSoal: { type: Type.STRING },
                  noSoal: { type: Type.STRING }
                }
              }
            }
          }
        };

        let accumulatedTP = '';
        const accumulatedKisi: any[] = [];

        for (let bIdx = 0; bIdx < batches.length; bIdx++) {
          const batch = batches[bIdx];
          if (batches.length > 1) {
            setBatchProgress(`Membuat kisi-kisi batch ${bIdx + 1}/${batches.length} (No. ${batch.start}–${batch.end})...`);
          }

          const batchBreakdown = isKombinasiBentuk
            ? `Jumlah Baris Kisi-kisi pada batch ini: ${batch.count} baris (untuk nomor soal ${batch.start} sampai ${batch.end} dari total ${totalSoal} soal).`
            : `Target total keseluruhan: ${formData.bentukSoal.map(b => `${b} (${formData.jumlahSoalPerBentuk[b] || 0})`).join(', ')}. Pada batch ini, buat tepat ${batch.count} baris kisi-kisi berurutan untuk Nomor Soal ${batch.start} sampai ${batch.end}.`;

          const skillCtx = {
            jenjang: formData.jenjang,
            fase: formData.fase,
            mapel: formData.mapel,
            tipeUjian: formData.tipeUjian,
            subTipeUjian: formData.subTipeUjian,
            mapelPilihanTKA: formData.mapelPilihanTKA,
            tarafOlimpiade: formData.tarafOlimpiade,
            kerangkaTaksonomi: formData.kerangkaTaksonomi,
            levelKognitif: formData.levelKognitif,
            totalSoal: batch.count,
            terdapatSoalBergambar: formData.terdapatSoalBergambar,
            jumlahSoalBergambar: totalGambarDiminta,
            hasInklusi: formData.hasInklusi,
            hasReferenceFiles: hasRefs,
          };
          const runtimeSkillPrompt = buildRuntimeAssessmentSkillPrompt(skillCtx);
          const systemInstruction = buildAssessmentSystemInstruction(skillCtx);

          const prevIndikators = accumulatedKisi.length > 0
            ? `\n- CATATAN BATCH LANJUTAN: Nomor 1–${batch.start - 1} sudah dibuat sebelumnya (indikator terakhir: "${accumulatedKisi[accumulatedKisi.length - 1]?.indikatorSoal || ''}"). Lanjutkan tepat dari nomor ${batch.start} hingga ${batch.end} dengan variasi indikator baru yang tidak duplikat.`
            : '';

          const cpLine = hasRefs
            ? 'Sumber Utama (Override CP Bawaan): WAJIB mengikuti seluruh isi, struktur, materi, dan cakupan dokumen lampiran pengguna di atas. Abaikan CP bawaan jika berbeda dengan isi dokumen lampiran.'
            : `Capaian Pembelajaran: ${cp}`;
          const materiLine = formData.materi
            ? formData.materi
            : hasRefs
            ? '(Ambil langsung dari isi dokumen lampiran pengguna)'
            : '(Tidak diisi — tentukan otomatis sesuai CP / Matriks Asesmen resmi)';
          const indikatorLine = formData.indikator
            ? formData.indikator
            : hasRefs
            ? '(Turunkan langsung dari materi & struktur dokumen lampiran pengguna)'
            : '(Tidak diisi — tentukan otomatis sesuai CP / Matriks Asesmen resmi)';

          const prompt = `${headerStandardPrompt}

Buatkan Kisi-kisi Soal untuk:
Mata Pelajaran: ${mapelLabel}
Jenjang / Sasaran: ${jenjangLabel}
Fase/Kelas/Semester: ${formData.fase} / ${formData.kelas} / ${formData.semester}
Tipe Ujian: ${formData.tipeUjian}${formData.tipeUjian === 'Other' ? ` (${formData.subTipeUjian})` : ''}
${cpLine}
Materi Esensial: ${materiLine}
Indikator Asesmen: ${indikatorLine}
Bentuk Soal: ${formData.bentukSoal.join(', ')}
Level Kognitif (${kerangkaTaksonomiLabel}): ${formData.levelKognitif.join(', ')}
${batchBreakdown}
${formData.hasInklusi ? `Terdapat Murid Berkebutuhan Khusus (Inklusi): Ya, berjumlah ${formData.jumlahInklusi} murid. Pastikan hasil menyediakan adaptasi atau modifikasi untuk murid inklusi.` : ''}
${tkaSpecificPrompt}${prevIndikators}

PENTING:
- ${hasRefs ? 'Turunkan Tujuan Pembelajaran (TP), materi, dan indikator soal langsung dari dokumen lampiran pengguna.' : 'Selaraskan dengan CP. Tujuan Pembelajaran (TP) diturunkan dari CP.'}
- Gunakan indikator yang mencerminkan proses berpikir bermakna/HOTS (hindari indikator hafalan dangkal).
- Kaitkan soal dengan konteks nyata (meaningful learning).
- WAJIB isi "noSoal" satu per satu secara berurutan dari "${batch.start}" sampai "${batch.end}" (total tepat ${batch.count} baris).
- Jika Asesmen Nasional/Olimpiade/TKA, pastikan kisi-kisi memuat indikator stimulus (literasi/numerasi) dan soal menantang HOTS.${runtimeSkillPrompt}

Berikan output dalam format JSON murni:
{
  "tujuanPembelajaran": "...",
  "kisiKisi": [
    {
      "elemen": "...",
      "tujuanPembelajaran": "...",
      "materi": "...",
      "levelKognitif": "...",
      "indikatorSoal": "...",
      "jenisSoal": "...",
      "noSoal": "${batch.start}"
    }
  ]
}`;

          const response = await ai.models.generateContent({
            model: selectedModel,
            contents: buildContentsWithReferences(prompt, referenceFiles),
            config: {
              responseMimeType: "application/json",
              responseSchema: responseSchema,
              systemInstruction,
            }
          });

          const parsed = parseAIJson(response.text || '{}');
          if (!accumulatedTP && parsed.tujuanPembelajaran) {
            accumulatedTP = parsed.tujuanPembelajaran;
          }
          if (Array.isArray(parsed.kisiKisi)) {
            accumulatedKisi.push(...parsed.kisiKisi);
          }

          setResultKisiKisi({
            tujuanPembelajaran: accumulatedTP,
            kisiKisi: [...accumulatedKisi],
            meta: { mapelLabel, jenjangLabel, ...formData }
          });
        }
      } else {
        // MODE SOAL: Pengunjung hanya Naskah Soal (ringan), Admin All-in-One (lengkap)
        const generateFullAllInOne = isPrivileged;

        // Fungsi pemilih posisi acak-terstratifikasi agar gambar tersebar merata & bervariasi (tidak selalu jatuh di nomor yang sama)
        const pickStratifiedRandomIndices = (totalCount: number, pickCount: number): Set<number> => {
          const chosen = new Set<number>();
          const target = Math.max(0, Math.min(totalCount, pickCount));
          if (target === 0 || totalCount <= 0) return chosen;
          if (target >= totalCount) {
            for (let i = 0; i < totalCount; i++) chosen.add(i);
            return chosen;
          }
          for (let s = 0; s < target; s++) {
            const segStart = Math.floor((s * totalCount) / target);
            const segEnd = Math.max(segStart, Math.floor(((s + 1) * totalCount) / target) - 1);
            const randIdx = segStart + Math.floor(Math.random() * (segEnd - segStart + 1));
            chosen.add(randIdx);
          }
          while (chosen.size < target) {
            chosen.add(Math.floor(Math.random() * totalCount));
          }
          return chosen;
        };

        // Siapkan alokasi per batch untuk bentuk soal & nomor soal bergambar yang tersebar acak-proporsional
        type BatchAlloc = {
          start: number;
          end: number;
          count: number;
          bentukCounts: Record<string, number>;
          gambarCounts: Record<string, number>;
          totalBatchGambar: number;
          targetImageNumbers: Array<{ no: number; bentuk: string }>;
        };

        const batchAllocs: BatchAlloc[] = [];
        if (isKombinasiBentuk) {
          const globalImgSet = pickStratifiedRandomIndices(totalSoal, totalGambarDiminta);
          const kombinasiTypes = ['Pilihan Ganda', 'Pilihan Ganda Kompleks', 'Benar Salah', 'Menjodohkan', 'Isian Singkat', 'Uraian'];
          batches.forEach((b) => {
            const targetImageNumbers: Array<{ no: number; bentuk: string }> = [];
            for (let globalIdx = b.start - 1; globalIdx < b.end; globalIdx++) {
              if (globalImgSet.has(globalIdx)) {
                const suggestedType = kombinasiTypes[targetImageNumbers.length % kombinasiTypes.length];
                targetImageNumbers.push({ no: globalIdx + 1, bentuk: `Kombinasi (utamakan variasi seperti ${suggestedType})` });
              }
            }
            const imgForBatch = targetImageNumbers.length;
            batchAllocs.push({
              ...b,
              bentukCounts: { Kombinasi: b.count },
              gambarCounts: { Kombinasi: imgForBatch },
              totalBatchGambar: imgForBatch,
              targetImageNumbers
            });
          });
        } else {
          // Bangun antrean per item bentuk soal dengan posisi gambar tersebar acak di dalam setiap jenis soal
          const soalQueue: Array<{ no: number; bentuk: string; hasImg: boolean }> = [];
          formData.bentukSoal.forEach(b => {
            const jml = formData.jumlahSoalPerBentuk[b] || 0;
            const jmlImg = Math.min(jml, gambarPerBentukTarget[b] || 0);
            const chosenInBentuk = pickStratifiedRandomIndices(jml, jmlImg);
            for (let k = 0; k < jml; k++) {
              soalQueue.push({ no: soalQueue.length + 1, bentuk: b, hasImg: chosenInBentuk.has(k) });
            }
          });

          batches.forEach((b) => {
            const slice = soalQueue.slice(b.start - 1, b.end);
            const bentukCounts: Record<string, number> = {};
            const gambarCounts: Record<string, number> = {};
            const targetImageNumbers: Array<{ no: number; bentuk: string }> = [];
            let totalBatchGambar = 0;
            slice.forEach(item => {
              bentukCounts[item.bentuk] = (bentukCounts[item.bentuk] || 0) + 1;
              if (item.hasImg) {
                gambarCounts[item.bentuk] = (gambarCounts[item.bentuk] || 0) + 1;
                totalBatchGambar++;
                targetImageNumbers.push({ no: item.no, bentuk: item.bentuk });
              }
            });
            batchAllocs.push({
              ...b,
              bentukCounts,
              gambarCounts,
              totalBatchGambar,
              targetImageNumbers
            });
          });
        }

        const matchesBentuk = (jenisSoal: string, bentuk: string) => {
          const j = (jenisSoal || '').toLowerCase();
          const b = bentuk.toLowerCase();
          if (b === 'pilihan ganda') return j.includes('pilihan ganda') && !j.includes('kompleks');
          if (b === 'pilihan ganda kompleks') return j.includes('kompleks');
          if (b === 'benar salah') return j.includes('benar') && j.includes('salah');
          if (b === 'menjodohkan') return j.includes('jodoh');
          if (b === 'isian singkat') return j.includes('isian');
          if (b === 'uraian') return j.includes('uraian');
          if (b === 'essay') return j.includes('essay') || j.includes('esai');
          return j.includes(b);
        };

        const buildFallbackImageDesc = (s: any) => {
          const contextTopic = s?.materi || formData.materi || mapelLabel || 'pembelajaran';
          const shortQ = String(s?.pertanyaan || '').replace(/\s+/g, ' ').slice(0, 140);
          const allText = [shortQ, ...(Array.isArray(s?.opsiTambahan) ? s.opsiTambahan : [])].join(' ');
          const foundColors = Array.from(new Set((allText.match(new RegExp(COLOR_DETECT_REGEX.source, 'gi')) || []).map((c) => c.trim())));
          const colorClause = foundColors.length > 0
            ? `, clearly showing colors (${foundColors.join(', ')}) with matching color text label (e.g. "${foundColors[0]}")`
            : ', avoid unnecessary text labels';
          return `Educational textbook illustration specifically for ${mapelLabel} (${contextTopic}), depicting: ${shortQ}${colorClause}`;
        };

        const processBatchImages = (list: any[], alloc: BatchAlloc, isABK = false) => {
          if (!Array.isArray(list)) return [];
          const normalized = list.map(s => ({
            ...s,
            gambarDeskripsi: (s.gambarDeskripsi || '').trim(),
            gambarUrl: s.gambarUrl || ''
          }));

          if (alloc.totalBatchGambar > 0 && normalized.length > 0 && !isABK) {
            const plannedNos = new Set(alloc.targetImageNumbers.map(t => String(t.no)));

            if (isKombinasiBentuk) {
              const targetCount = Math.min(alloc.totalBatchGambar, normalized.length);
              let currentCount = normalized.filter(s => s.gambarDeskripsi).length;
              if (currentCount < targetCount) {
                for (let idx = 0; idx < normalized.length && currentCount < targetCount; idx++) {
                  if (!normalized[idx].gambarDeskripsi && plannedNos.has(String(normalized[idx].no))) {
                    normalized[idx].gambarDeskripsi = buildFallbackImageDesc(normalized[idx]);
                    currentCount++;
                  }
                }
                const emptyIndices = normalized.map((s, idx) => (!s.gambarDeskripsi ? idx : -1)).filter(idx => idx !== -1);
                const extraPick = pickStratifiedRandomIndices(emptyIndices.length, targetCount - currentCount);
                extraPick.forEach(pos => {
                  const targetIdx = emptyIndices[pos];
                  if (targetIdx !== undefined) {
                    normalized[targetIdx].gambarDeskripsi = buildFallbackImageDesc(normalized[targetIdx]);
                  }
                });
              }
            } else {
              for (const [bentuk, targetCountRaw] of Object.entries(alloc.gambarCounts)) {
                if (!targetCountRaw || targetCountRaw <= 0) continue;
                const groupIndices = normalized
                  .map((s, idx) => (matchesBentuk(s.jenisSoal, bentuk) ? idx : -1))
                  .filter(idx => idx !== -1);
                if (groupIndices.length === 0) continue;
                const targetCount = Math.min(targetCountRaw, groupIndices.length);
                let currentCount = groupIndices.filter(idx => normalized[idx].gambarDeskripsi).length;
                if (currentCount < targetCount) {
                  for (const idx of groupIndices) {
                    if (currentCount >= targetCount) break;
                    if (!normalized[idx].gambarDeskripsi && plannedNos.has(String(normalized[idx].no))) {
                      normalized[idx].gambarDeskripsi = buildFallbackImageDesc(normalized[idx]);
                      currentCount++;
                    }
                  }
                  const emptyGroup = groupIndices.filter(idx => !normalized[idx].gambarDeskripsi);
                  const extraPick = pickStratifiedRandomIndices(emptyGroup.length, targetCount - currentCount);
                  extraPick.forEach(pos => {
                    const targetIdx = emptyGroup[pos];
                    if (targetIdx !== undefined) {
                      normalized[targetIdx].gambarDeskripsi = buildFallbackImageDesc(normalized[targetIdx]);
                    }
                  });
                }
              }
            }
          }
          return normalized;
        };

        const itemProperties: any = {
          no: { type: Type.STRING },
          jenisSoal: { type: Type.STRING },
          stimulusId: { type: Type.STRING },
          pertanyaan: { type: Type.STRING },
          opsiTambahan: { type: Type.ARRAY, items: { type: Type.STRING } },
          pernyataanBenarSalah: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { pernyataan: { type: Type.STRING }, kunci: { type: Type.STRING } } } },
          pasanganMenjodohkan: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { kiri: { type: Type.STRING }, kanan: { type: Type.STRING } } } },
          gambarDeskripsi: { type: Type.STRING },
          gambarUrl: { type: Type.STRING }
        };

        if (generateFullAllInOne) {
          itemProperties.kunci = { type: Type.STRING };
          itemProperties.pembahasan = { type: Type.STRING };
          itemProperties.skor = { type: Type.STRING };
          itemProperties.levelKognitif = { type: Type.STRING };
          itemProperties.indikatorSoal = { type: Type.STRING };
          itemProperties.materi = { type: Type.STRING };
        }

        const requiredFields = generateFullAllInOne
          ? ["no", "jenisSoal", "pertanyaan", "kunci", "pembahasan"]
          : ["no", "jenisSoal", "pertanyaan"];

        let propertiesObj: any = {
          soalList: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: itemProperties,
              required: requiredFields
            }
          },
          stimulusList: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                judul: { type: Type.STRING },
                teks: { type: Type.STRING },
                gambarDeskripsi: { type: Type.STRING },
                gambarUrl: { type: Type.STRING },
                rentangSoal: { type: Type.STRING }
              },
              required: ["id", "judul", "teks"]
            }
          }
        };

        if (formData.hasInklusi) {
          propertiesObj.soalABKList = {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: itemProperties,
              required: requiredFields
            }
          };
        }

        const responseSchema = {
          type: Type.OBJECT,
          properties: propertiesObj
        };

        const accumulatedStimulus: any[] = [];
        const accumulatedSoal: any[] = [];
        const accumulatedABK: any[] = [];

        for (let bIdx = 0; bIdx < batchAllocs.length; bIdx++) {
          const alloc = batchAllocs[bIdx];
          if (batchAllocs.length > 1) {
            setBatchProgress(`Membuat naskah soal batch ${bIdx + 1}/${batchAllocs.length} (No. ${alloc.start}–${alloc.end})...`);
          }

          const batchBreakdownText = isKombinasiBentuk
            ? `Jumlah Soal pada batch ini: ${alloc.count} Soal (WAJIB bernomor ${alloc.start} sampai ${alloc.end})${alloc.totalBatchGambar > 0 ? `, dengan tepat ${alloc.totalBatchGambar} soal bergambar tersebar dari nomor awal` : ''}.`
            : `Jumlah Soal pada batch ini (WAJIB bernomor ${alloc.start} sampai ${alloc.end}): ${Object.entries(alloc.bentukCounts).map(([b, cnt]) => {
                const gCnt = alloc.gambarCounts[b] || 0;
                return gCnt > 0 ? `${b} (${cnt} soal, WAJIB ${gCnt} soal bergambar)` : `${b} (${cnt} soal)`;
              }).join(', ')}. Total batch: ${alloc.count} Soal.`;

          let extraInstructions = '';
          if (formData.tipeUjian === 'Other' && formData.subTipeUjian) {
            const tkaCfg = getTKAConfigBySubtype(formData.subTipeUjian, formData.jenjang, formData.mapelPilihanTKA);
            if (tkaCfg) {
              extraInstructions += `\n- PANDUAN DAN MATRIKS RESMI ${tkaCfg.nama.toUpperCase()}:\n${tkaCfg.promptRules}\n- PENTING KHUSUS ${formData.subTipeUjian.toUpperCase()}: Setiap butir soal WAJIB memenuhi standar stimulus, batasan jumlah kata bacaan/soal, karakteristik kebahasaan/matematika, level kognitif resmi (knowing/understanding, applying, reasoning), dan matriks subkompetensi resmi TKA jenjang ${(formData.jenjang || 'SD').toUpperCase()}.`;
              extraInstructions += tkaMatriksInstruction(tkaCfg);
            } else {
              extraInstructions += `\n- Tipe Ujian Sub-kategori: ${formData.subTipeUjian}. Sesuaikan dengan standar kurikulum dan panduan asesmen resmi ${formData.subTipeUjian}.`;
            }
          } else if (formData.tipeUjian === 'Olimpiade') {
            const taraf = formData.tarafOlimpiade || 'Kabupaten (OSN-K / SASMO)';
            extraInstructions += `\n- STANDAR RESMI OLIMPIADE SAINS & MATEMATIKA BERTARAF INTERNASIONAL (TARAF: ${taraf.toUpperCase()}):\n` +
              `  1) PEDOMAN BOBOT KOMPETISI: Sesuaikan cakupan materi, kedalaman abstraksi, dan kompleksitas masalah dengan standar resmi:\n` +
              `     * SD/MI: OSN SD Puspresnas (Matematika & IPA Sains), SASMO (Grades 1-6), AMC 8, Kangaroo Math, VANDA Science.\n` +
              `     * SMP/MTs: OSN SMP Puspresnas (Matematika, IPA Terpadu, IPS), IJSO (Fisika-Kimia-Biologi terpadu), SASMO Junior, AMC 8/10.\n` +
              `     * SMA/MA: OSN SMA Puspresnas & Tingkat Dunia (Matematika/IMO, Fisika/IPhO, Kimia/IChO, Biologi/IBO, Informatika/IOI, Astronomi/IOAA, Kebumian/IESO, Ekonomi/IEO, Geografi/IGeO).\n` +
              `  2) ANTI PLUG-AND-CHUG MANDATE: DILARANG KERAS membuat soal rutin atau substitusi 1 rumus baku. Soal WAJIB menuntut minimal 3 tahapan penalaran (eksplorasi invarian/struktur tersembunyi, pemodelan matematis/ilmiah, dan perhitungan presisi).\n` +
              `  3) FORMAT ISIAN SINGKAT INTEGER (AIME / SASMO SECTION B): Jika bentuk soal berupa "Isian Singkat" atau terdapat petunjuk angka bulat, jawaban akhir WAJIB berupa bilangan bulat non-negatif pasti (0–999 atau p+q pecahan paling sederhana) tanpa opsi tebakan.\n` +
              `  4) REKAYASA PENGECOH: Pilihan salah pada pilihan ganda WAJIB mencerminkan jebakan miskonsepsi khas kompetisi (off-by-one, boundary case error, tanda/arah vektor terbalik, solusi parsial).\n` +
              `  5) PEMBAHASAN NATURAL & JELAS: Tulis langkah penyelesaian secara runtut, logis, dan to-the-point menuju jawaban akhir tanpa berbelit-belit.\n` +
              `  6) NOTASI MATEMATIKA BERSIH & RAMAH BACA (UNICODE): Gunakan notasi matematika standar Indonesia dan simbol Unicode yang bersih (contoh: 1/a + 1/b = 11/12, a ≤ b ≤ c, x², √x, ±, ≥, ≤). DILARANG KERAS menggunakan kode LaTeX mentah seperti \\[ ... \\], \\frac{a}{b}, atau tanda dolar $.`;
          } else if (formData.tipeUjian === 'Live Quiz') {
            extraInstructions += `\n- Standar Live Quiz: Susun soal dengan format yang cocok untuk platform kuis interaktif (seperti Kahoot, Quizizz). Pertanyaan harus ringkas, jelas, dan menarik. Opsi jawaban maksimal 4 pilihan singkat.`;
          }

          if (alloc.totalBatchGambar > 0) {
            const mLower = `${formData.mapel} ${mapelLabel}`.toLowerCase();
            const mapelVisualContext =
              /matematika|numerasi/.test(mLower)
                ? 'bangun datar/ruang berlabel ukuran, denah berskala, diagram batang/lingkaran data kontekstual, pecahan visual, atau jam/pengukuran yang sesuai langsung dengan materi Matematika yang diujikan'
                : /ipa|sains|fisika|kimia|biologi/.test(mLower)
                ? 'ilustrasi percobaan sains, struktur organ/tumbuhan/sel, rangkaian alat, perubahan wujud, atau fenomena alam yang sesuai langsung dengan topik IPA/Sains yang diujikan'
                : /ips|sejarah|geografi|ekonomi|sosiologi/.test(mLower)
                ? 'peta wilayah/geografis, kenampakan alam & aktivitas ekonomi penduduk, grafik data sosial-ekonomi, atau ilustrasi peninggalan sejarah sesuai materi IPS yang diujikan'
                : /indonesia|inggris|arab|daerah|sastra/.test(mLower)
                ? 'ilustrasi adegan cerita/situasi kontekstual, poster informasi/infografis visual, urutan gambar peristiwa, atau latar aktivitas tokoh sesuai materi Bahasa yang diujikan'
                : /pancasila|ppkn|kewarganegaraan/.test(mLower)
                ? 'ilustrasi kegiatan musyawarah, gotong royong, keberagaman budaya daerah, atau penerapan aturan ketertiban umum sesuai materi Pendidikan Pancasila'
                : /agama|pai|quran|hadis|akidah|akhlak|fikih|ski/.test(mLower)
                ? 'ilustrasi perilaku akhlak terpuji sehari-hari, tata urutan ibadah/thaharah yang santun, atau bagan/arsitektur sejarah peradaban sesuai materi keagamaan'
                : /pjok|olahraga|penjas/.test(mLower)
                ? 'ilustrasi ukuran/area lapangan permainan, sikap gerakan senam/atletik, atau aktivitas kebugaran jasmani sesuai materi PJOK'
                : /seni|prakarya|informatika|tik|produktif|kejuruan/.test(mLower)
                ? 'ilustrasi alat/karya seni-kerajinan, skema alur kerja/perangkat teknologi, atau simbol keselamatan kerja sesuai materi pelajaran'
                : `ilustrasi objek, situasi nyata, denah, atau diagram data yang 100% spesifik mewakili materi "${formData.materi || mapelLabel}"`;

            const jenisVisualPanduan =
              formData.tipeUjian === 'Olimpiade'
                ? `visualisasi masalah kompetisi sesuai ${mapelLabel} (${mapelVisualContext})`
                : formData.tipeUjian === 'Live Quiz'
                ? `pemantik visual cepat sesuai ${mapelLabel} (${mapelVisualContext})`
                : formData.tipeUjian === 'Asesmen Nasional'
                ? `2 lapis visual sesuai ${mapelLabel}: (1) ilustrasi konteks pada stimulusList, dan (2) visual spesifik pada butir soal (${mapelVisualContext})`
                : mapelVisualContext;

            const daftarNomorTarget = alloc.targetImageNumbers
              .map(item => `No. ${item.no} (${item.bentuk})`)
              .join(', ');

            extraInstructions += `\n- SOAL BERGAMBAR TERSEBAR LINTAS JENIS SOAL (WAJIB PATUH 100%):\n` +
              `  * NOMOR TARGET BERGAMBAR PADA BATCH INI: Tepat ${alloc.totalBatchGambar} soal yaitu [${daftarNomorTarget}].\n` +
              `  * SEBARAN WAJIB: Isi field "gambarDeskripsi" HANYA dan WAJIB pada nomor-nomor target di atas sehingga soal bergambar tersebar merata di setiap bentuk/jenis soal yang dipilih! Untuk nomor selain daftar tersebut, WAJIB biarkan "gambarDeskripsi": "" kosong dan DILARANG menulis kalimat "Perhatikan gambar/bagan/grafik berikut" pada soal yang tidak bergambar!\n` +
              `  * RELEVANSI MAPEL & LARANGAN CONTOH STATIS: Konsep visual WAJIB khusus untuk ${mapelLabel} (${jenisVisualPanduan}). DILARANG KERAS membuat soal rantai makanan (padi-belalang-katak-ular) atau grafik titik koordinat kartesius generik apabila tidak relevan langsung dengan mata pelajaran ${mapelLabel} dan materi "${formData.materi || 'yang dipilih'}"! Variasikan jenis ilustrasi antar-nomor.\n` +
              `  * SINKRONISASI DATA & ATURAN WARNA PADA GAMBAR: Tulis "gambarDeskripsi" (dalam bahasa Inggris yang konkret & lengkap) memuat seluruh objek dan angka/ukuran yang dirujuk soal (misal ukuran sisi "25 m", "16 m", atau nilai diagram batang). JANGAN memaksakan atribut warna jika soal tidak menanyakan warna; NAMUN SAAT butir soal atau pilihan jawaban memuat/menanyakan warna tertentu, WAJIB tuliskan warna spesifik tersebut secara tegas di "gambarDeskripsi" beserta label teks warna yang sesuai (${isEnglishExam ? 'contoh: label teks "Blue" dalam Bahasa Inggris' : 'contoh: label teks "Biru"'}) agar gambar hasil generate 100% menampilkan warna yang sinkron dengan pilihan jawaban.`;
          } else {
            extraInstructions += `\n- ATURAN GAMBAR & VISUAL: ${useStimulus ? 'Utamakan ilustrasi pada "stimulusList" bila diperlukan oleh wacana/infografis. Untuk butir soal individual, biarkan "gambarDeskripsi": "" dan jangan merujuk gambar butir yang tidak ada.' : `Karena tidak ada soal bergambar yang diminta pada batch ini, biarkan field "gambarDeskripsi": "" kosong pada seluruh butir soal dan DILARANG menulis ${isEnglishExam ? '"Look at the picture/diagram below"' : '"Perhatikan gambar/bagan berikut"'}.`}`;
          }

          extraInstructions += `\n- NOTASI MATEMATIKA BERSIH (UNICODE): Gunakan notasi matematika standar Indonesia dan simbol Unicode yang bersih (contoh: 1/a + 1/b, x², √x, ±, ≥, ≤, ×, ÷). DILARANG KERAS mengeluarkan sintaks LaTeX mentah seperti \\[ ... \\], \\frac{a}{b}, atau tanda dolar $ yang merusak tampilan web dan cetak.`;

          const skillCtx = {
            jenjang: formData.jenjang,
            fase: formData.fase,
            mapel: formData.mapel,
            tipeUjian: formData.tipeUjian,
            subTipeUjian: formData.subTipeUjian,
            mapelPilihanTKA: formData.mapelPilihanTKA,
            tarafOlimpiade: formData.tarafOlimpiade,
            kerangkaTaksonomi: formData.kerangkaTaksonomi,
            levelKognitif: formData.levelKognitif,
            totalSoal: alloc.count,
            terdapatSoalBergambar: alloc.totalBatchGambar > 0,
            jumlahSoalBergambar: alloc.totalBatchGambar,
            hasInklusi: formData.hasInklusi,
            hasReferenceFiles: hasRefs,
          };
          const runtimeSkillPrompt = buildRuntimeAssessmentSkillPrompt(skillCtx);
          const systemInstruction = buildAssessmentSystemInstruction(skillCtx);
          extraInstructions += runtimeSkillPrompt;

          if (useStimulus) {
            if (formData.tipeUjian === 'Asesmen Nasional') {
              extraInstructions += `\n- STIMULUS BERSAMA + STANDALONE (AKM RESMI): Sebagian besar soal dikelompokkan ke dalam stimulus bersama di "stimulusList" (1 teks wacana/infografis menaungi 1–3 soal berurutan dengan variasi bentuk soal). Sebagian soal lainnya boleh berupa soal mandiri/standalone ("stimulusId": ""). Isi array "stimulusList" dengan: "id" (S1, S2, ...), "judul", "teks", "gambarDeskripsi" (prompt ilustrasi berbahasa Inggris tanpa teks di dalam gambar), dan "rentangSoal". Pertanyaan soal yang memakai stimulus TIDAK perlu mengulang teks stimulus.`;
            } else {
              extraInstructions += `\n- STIMULUS BERSAMA + ILUSTRASI (WAJIB): Kelompokkan soal ke dalam beberapa stimulus bersama di "stimulusList". Setiap stimulus dipakai oleh 2–4 soal berurutan. Isi array "stimulusList" dengan: "id" (S1, S2, ...), "judul" (judul bacaan/infografis), "teks" (teks bacaan/konteks lengkap), "gambarDeskripsi" (prompt ilustrasi berbahasa Inggris yang detail tanpa teks di dalam gambar), dan "rentangSoal" (contoh "${alloc.start}-${Math.min(alloc.end, alloc.start + 2)}"). Setiap soal yang memakai stimulus WAJIB mengisi "stimulusId" sesuai id stimulus; soal mandiri biarkan "stimulusId" kosong.`;
            }
          } else {
            extraInstructions += `\n- ATURAN MUTLAK SOAL MANDIRI (STANDALONE): Tipe ujian ini TIDAK MENGGUNAKAN wacana bersama ("stimulusList"). DILARANG KERAS membuat wacana/stimulus bersama! Anda WAJIB membiarkan array "stimulusList": [] KOSONG! Seluruh deskripsi masalah, data, atau skenario kasus WAJIB ditulis langsung di dalam field "pertanyaan" pada masing-masing nomor. Seluruh butir soal WAJIB mengisi "stimulusId": "".`;
          }

          const hasBenarSalah = Object.keys(alloc.bentukCounts).some(b => /benar\s*salah/i.test(b)) || isKombinasiBentuk;
          const hasKompleks = Object.keys(alloc.bentukCounts).some(b => /kompleks/i.test(b)) || isKombinasiBentuk;

          if (hasBenarSalah || hasKompleks || useStimulus) {
            extraInstructions += `\n- FORMAT KHUSUS BENTUK SOAL:
  1) ${isEnglishExam ? 'TRUE / FALSE (BENAR / SALAH): Untuk butir soal True/False, WAJIB mengisi array "pernyataanBenarSalah": [{"pernyataan": "...(in English)", "kunci": "True"}, {"pernyataan": "...(in English)", "kunci": "False"}]. Berikan 2–4 pernyataan bermakna 100% dalam Bahasa Inggris.' : 'BENAR / SALAH: Untuk butir soal Benar/Salah, WAJIB mengisi array "pernyataanBenarSalah": [{"pernyataan": "...", "kunci": "Benar"}, {"pernyataan": "...", "kunci": "Salah"}]. Berikan 2–4 pernyataan bermakna.'}
  2) PILIHAN GANDA KOMPLEKS (LEBIH DARI 1 JAWABAN BENAR): Tulis opsi lengkap di "opsiTambahan" (contoh: ["A. ...", "B. ...", "C. ...", "D. ..."]).
  3) MENJODOHKAN: Isi array "pasanganMenjodohkan": [{"kiri": "...", "kanan": "..."}].
  4) PILIHAN GANDA: Isi 4-5 pilihan di "opsiTambahan" ("A. ...", "B. ...", dst).`;
          }

          if (isEnglishExam) {
            extraInstructions += `\n- WAJIB 100% FULL ENGLISH (ZERO INDONESIAN IN STUDENT PAPER): Ini adalah ujian BAHASA INGGRIS untuk jenjang ${jenjangLabel} (Fase ${formData.fase}). SELURUH "stimulusList" ("judul" & "teks"), "pertanyaan", "opsiTambahan", "pernyataanBenarSalah" ("pernyataan" Inggris & "kunci" = "True"/"False"), "pasanganMenjodohkan", "soalABKList", serta "kunci" jawaban WAJIB 100% berbahasa Inggris alami tanpa satu kata pun Bahasa Indonesia (larangan keras menyisipkan "Perhatikan dialog...", "Bacalah teks...", "Manakah...", atau terjemahan dalam kurung). HANYA field "pembahasan" dan "indikatorSoal" yang boleh berbahasa Indonesia/dwibahasa untuk pegangan guru.`;
          } else if (['bahasa-arab', 'al-quran-hadis', 'akidah-akhlak', 'fikih', 'ski'].includes(formData.mapel)) {
            extraInstructions += `\n- BAHASA ARAB: Karena mata pelajaran ini berbasis PAI/Bahasa Arab, WAJIB gunakan teks Arab asli (Arabic script) berharakat untuk setiap ayat, hadis, kosakata, atau naskah Arab yang diperlukan.`;
          }

          if (!generateFullAllInOne) {
            extraInstructions += `\n- MODE RINGAN (FOKUS NASKAH SOAL SAJA): Buat HANYA Naskah Soal (pertanyaan, opsiTambahan, pernyataanBenarSalah, pasanganMenjodohkan, dan gambarDeskripsi). JANGAN membuat kunci jawaban, pembahasan panjang, skor, materi, atau indikatorSoal pada tahap ini agar soal tajam dan tidak terpotong.`;
          }

          const kisiRefSlice = Array.isArray(resultKisiKisi?.kisiKisi)
            ? resultKisiKisi.kisiKisi.slice(alloc.start - 1, alloc.end)
            : [];
          const kisiRefPrompt = kisiRefSlice.length > 0
            ? `\n- REFERENSI KISI-KISI NO. ${alloc.start}–${alloc.end} (IKUTI INDIKATOR & MATERI INI):\n${kisiRefSlice.map((k: any) => `  No.${k.noSoal}: [${k.jenisSoal} | ${k.levelKognitif}] ${k.materi} -> ${k.indikatorSoal}`).join('\n')}`
            : '';

          const batchContinuationPrompt = bIdx > 0
            ? `\n- BATCH LANJUTAN: Ini adalah batch ke-${bIdx + 1} dari ${batchAllocs.length}. Lanjutkan penomoran TEPAT dari nomor ${alloc.start} hingga ${alloc.end} tanpa mengulang soal nomor 1–${alloc.start - 1}.`
            : '';

          const cpSoalLine = hasRefs
            ? 'Sumber Utama (Override CP Bawaan): WAJIB mengikuti seluruh materi, konsep, data, angka, istilah, serta cakupan dokumen lampiran pengguna di atas. Abaikan CP bawaan jika berbeda dari dokumen lampiran.'
            : `Capaian Pembelajaran: ${cp}`;
          const materiSoalLine = formData.materi
            ? formData.materi
            : hasRefs
            ? '(Ambil langsung dari isi dokumen lampiran pengguna)'
            : '(Tidak diisi — tentukan otomatis sesuai CP / Matriks Asesmen resmi)';
          const indikatorSoalLine = formData.indikator
            ? formData.indikator
            : hasRefs
            ? '(Turunkan langsung dari materi & struktur dokumen lampiran pengguna)'
            : '(Tidak diisi — tentukan otomatis sesuai CP / Matriks Asesmen resmi)';

          const prompt = `${headerStandardPrompt}

Buatkan ${generateFullAllInOne ? 'Soal beserta Kunci Jawaban & Kartu Soalnya' : 'Naskah Soal'} untuk:
Mata Pelajaran: ${mapelLabel}
Jenjang: ${jenjangLabel}
Fase/Kelas/Semester: ${formData.fase} / ${formData.kelas} / ${formData.semester}
Tipe Ujian: ${formData.tipeUjian}${formData.tipeUjian === 'Other' ? ` (${formData.subTipeUjian})` : ''}
${cpSoalLine}
Materi Esensial: ${materiSoalLine}
Indikator Asesmen: ${indikatorSoalLine}
Bentuk Soal: ${formData.bentukSoal.join(', ')}
Level Kognitif (${kerangkaTaksonomiLabel}): ${formData.levelKognitif.join(', ')}
Rincian Target Batch Ini: ${batchBreakdownText}${kisiRefPrompt}${batchContinuationPrompt}
${extraInstructions}

PENTING:
- PEMBAGIAN SOAL: Kamu WAJIB memisahkan soal menjadi ${formData.hasInklusi ? '2 bagian' : '1 bagian'} dalam JSON:
  1. "soalList": Berisi tepat ${alloc.count} soal Reguler bernomor ${alloc.start} sampai ${alloc.end}.
${formData.hasInklusi ? `  2. "soalABKList": Berisi anak inklusi / ABK (Anak Berkebutuhan Khusus). Buatkan modifikasi dari soal reguler (bahasanya disederhanakan) untuk batch ini (maksimal ${Math.min(alloc.count, 10)} soal per batch).\n` : ''}- JANGAN memuat singkatan "P5" atau istilah "Proyek Penguatan Profil Pelajar Pancasila" atau "Projek Penguatan Profil Pelajar Pancasila". Gantilah semua dengan istilah "Kokurikuler" atau "Kegiatan Kokurikuler" atau "Modul Kokurikuler".

Berikan output dalam format JSON murni:
{
  "stimulusList": ${useStimulus ? `[
    { "id": "S1", "judul": "...", "teks": "...", "gambarDeskripsi": "...", "gambarUrl": "", "rentangSoal": "${alloc.start}-${Math.min(alloc.end, alloc.start + 2)}" }
  ]` : '[]'},
  "soalList": [
    { 
      "no": "${alloc.start}", 
      "jenisSoal": "Pilihan Ganda / Pilihan Ganda Kompleks / Benar/Salah / Menjodohkan / Isian Singkat / Uraian", 
      "stimulusId": "${useStimulus ? 'S1 atau kosong' : ''}", 
      "pertanyaan": "...", 
      "opsiTambahan": ["A. ...", "B. ..."], 
      "pernyataanBenarSalah": [{"pernyataan": "...", "kunci": "${isEnglishExam ? 'True' : 'Benar'}"}], 
      "pasanganMenjodohkan": [{"kiri": "...", "kanan": "..."}],${generateFullAllInOne ? `
      "kunci": "...", 
      "pembahasan": "...",
      "skor": "...",
      "levelKognitif": "...",
      "indikatorSoal": "...",
      "materi": "...",` : ''}
      "gambarDeskripsi": "...",
      "gambarUrl": ""
    }
  ]${formData.hasInklusi ? `,
  "soalABKList": [
    {
      "no": "${alloc.start}", "jenisSoal": "...", "pertanyaan": "...", "opsiTambahan": [], "pernyataanBenarSalah": [], "pasanganMenjodohkan": []${generateFullAllInOne ? ', "kunci": "...", "pembahasan": "...", "skor": "...", "levelKognitif": "...", "indikatorSoal": "...", "materi": "..."' : ''}, "gambarDeskripsi": "...", "gambarUrl": ""
    }
  ]` : ''}
}`;

          const response = await ai.models.generateContent({
            model: selectedModel,
            contents: buildContentsWithReferences(prompt, referenceFiles),
            config: {
              responseMimeType: "application/json",
              responseSchema: responseSchema,
              systemInstruction,
            }
          });

          const parsed = parseAIJson(response.text || '{}');
          const idPrefix = batchAllocs.length > 1 ? `B${bIdx + 1}_` : '';

          let batchStimulus = Array.isArray(parsed.stimulusList) ? parsed.stimulusList : [];
          let batchSoal = Array.isArray(parsed.soalList) ? parsed.soalList : [];
          let batchABK = Array.isArray(parsed.soalABKList) ? parsed.soalABKList : [];

          if (!useStimulus) {
            batchStimulus = [];
            batchSoal.forEach((s: any) => { s.stimulusId = ''; });
            batchABK.forEach((s: any) => { s.stimulusId = ''; });
          } else if (idPrefix) {
            batchStimulus = batchStimulus.map((st: any) => ({ ...st, id: `${idPrefix}${st.id}`, gambarUrl: st.gambarUrl || '' }));
            batchSoal = batchSoal.map((s: any) => ({ ...s, stimulusId: s.stimulusId ? `${idPrefix}${s.stimulusId}` : '' }));
            batchABK = batchABK.map((s: any) => ({ ...s, stimulusId: s.stimulusId ? `${idPrefix}${s.stimulusId}` : '' }));
          } else {
            batchStimulus = batchStimulus.map((st: any) => ({ ...st, gambarUrl: st.gambarUrl || '' }));
          }

          batchSoal = processBatchImages(batchSoal, alloc, false);
          batchABK = processBatchImages(batchABK, alloc, true);

          accumulatedStimulus.push(...batchStimulus);
          accumulatedSoal.push(...batchSoal);
          accumulatedABK.push(...batchABK);

          setResultSoal({
            stimulusList: [...accumulatedStimulus],
            soalList: [...accumulatedSoal],
            ...(formData.hasInklusi ? { soalABKList: [...accumulatedABK] } : {}),
            meta: { mapelLabel, jenjangLabel, ...formData }
          });
        }
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Terjadi kesalahan saat menghasilkan konten.');
    } finally {
      setIsGenerating(false);
      setBatchProgress('');
    }
  };

  const generateKunciBahas = async () => {
    if (!resultSoal || !Array.isArray(resultSoal.soalList) || resultSoal.soalList.length === 0) {
      setError('Silakan generate Naskah Soal terlebih dahulu sebelum membuat Kunci & Pembahasan.');
      return;
    }

    const total = resultSoal.soalList.length;
    const batches = buildBatches(total, 25);
    if (!isPrivileged && batches.length > 1) {
      const ok = window.confirm(
        `Naskah soal berjumlah ${total} nomor. Pembuatan Kunci & Pembahasan akan dibagi menjadi ${batches.length} batch (${batches.length} token) agar pembahasan akurat dan tidak terpotong.\n\nLanjutkan?`
      );
      if (!ok) return;
    }

    setError('');
    setIsGeneratingSubTab('kunci');
    setBatchProgress('');

    try {
      const ai = new GoogleGenAI({});
      const stimulusMap = new Map<string, any>(
        (resultSoal.stimulusList || []).map((st: any) => [st.id, st])
      );

      const updatedSoalList = [...resultSoal.soalList];
      const updatedABKList = Array.isArray(resultSoal.soalABKList) ? [...resultSoal.soalABKList] : [];

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          kunciList: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                no: { type: Type.STRING },
                kunci: { type: Type.STRING },
                pembahasan: { type: Type.STRING },
                skor: { type: Type.STRING }
              },
              required: ['no', 'kunci', 'pembahasan']
            }
          },
          ...(updatedABKList.length > 0 ? {
            kunciABKList: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  no: { type: Type.STRING },
                  kunci: { type: Type.STRING },
                  pembahasan: { type: Type.STRING },
                  skor: { type: Type.STRING }
                },
                required: ['no', 'kunci', 'pembahasan']
              }
            }
          } : {})
        }
      };

      for (let bIdx = 0; bIdx < batches.length; bIdx++) {
        const b = batches[bIdx];
        if (batches.length > 1) {
          setBatchProgress(`Membuat kunci & bahas batch ${bIdx + 1}/${batches.length} (No. ${b.start}–${b.end})...`);
        }

        const sliceSoal = updatedSoalList.slice(b.start - 1, b.end);
        const sliceABK = bIdx === 0 ? updatedABKList : [];

        const soalPayload = sliceSoal.map((s: any) => {
          const st = s.stimulusId ? stimulusMap.get(s.stimulusId) : null;
          return {
            no: s.no,
            jenisSoal: s.jenisSoal,
            ...(st ? { konteksStimulus: `${st.judul}: ${String(st.teks || '').slice(0, 600)}` } : {}),
            pertanyaan: s.pertanyaan,
            ...(Array.isArray(s.opsiTambahan) && s.opsiTambahan.length > 0 ? { opsiTambahan: s.opsiTambahan } : {}),
            ...(Array.isArray(s.pernyataanBenarSalah) && s.pernyataanBenarSalah.length > 0 ? { pernyataanBenarSalah: s.pernyataanBenarSalah } : {}),
            ...(Array.isArray(s.pasanganMenjodohkan) && s.pasanganMenjodohkan.length > 0 ? { pasanganMenjodohkan: s.pasanganMenjodohkan } : {})
          };
        });

        const isEnglishKunci = isEnglishAssessment({
          mapel: resultSoal.meta?.mapel,
          tipeUjian: resultSoal.meta?.tipeUjian,
          subTipeUjian: resultSoal.meta?.subTipeUjian,
          mapelPilihanTKA: resultSoal.meta?.mapelPilihanTKA,
        });

        const prompt = `Buatkan Kunci Jawaban, Pembahasan ringkas & logis, serta Skor untuk daftar soal ${resultSoal.meta?.mapelLabel || ''} (${resultSoal.meta?.jenjangLabel || ''}, ${resultSoal.meta?.tipeUjian || ''}) berikut.
Gunakan notasi matematika standar Indonesia dan simbol Unicode bersih (x², √, ≤, ≥, ÷) tanpa sintaks LaTeX mentah.
${isEnglishKunci ? 'PENTING (BAHASA INGGRIS): Tulis seluruh field "kunci" dalam Bahasa Inggris yang tepat (termasuk "True" / "False" untuk soal Benar/Salah dan jawaban isian/uraian dalam Bahasa Inggris). Bagian "pembahasan" boleh ditulis dalam Bahasa Indonesia / Dwibahasa dengan kutipan bukti kalimat Bahasa Inggris agar jelas bagi guru.' : ''}

DAFTAR SOAL REGULER:
${JSON.stringify(soalPayload)}
${sliceABK.length > 0 ? `\nDAFTAR SOAL ABK:\n${JSON.stringify(sliceABK.map((s: any) => ({ no: s.no, jenisSoal: s.jenisSoal, pertanyaan: s.pertanyaan, opsiTambahan: s.opsiTambahan })))}` : ''}

Berikan output JSON murni sesuai skema.`;

        const response = await ai.models.generateContent({
          model: selectedModel,
          contents: buildContentsWithReferences(prompt, referenceFiles),
          config: {
            responseMimeType: 'application/json',
            responseSchema
          }
        });

        const parsed = parseAIJson(response.text || '{}');
        if (Array.isArray(parsed.kunciList)) {
          parsed.kunciList.forEach((kItem: any, idxOffset: number) => {
            const targetIdx = updatedSoalList.findIndex(s => String(s.no) === String(kItem.no));
            const idx = targetIdx !== -1 ? targetIdx : (b.start - 1 + idxOffset);
            if (updatedSoalList[idx]) {
              updatedSoalList[idx] = {
                ...updatedSoalList[idx],
                kunci: kItem.kunci || updatedSoalList[idx].kunci || '',
                pembahasan: kItem.pembahasan || updatedSoalList[idx].pembahasan || '',
                skor: kItem.skor || updatedSoalList[idx].skor || '10'
              };
            }
          });
        }

        if (Array.isArray(parsed.kunciABKList)) {
          parsed.kunciABKList.forEach((kItem: any, idxOffset: number) => {
            const targetIdx = updatedABKList.findIndex(s => String(s.no) === String(kItem.no));
            const idx = targetIdx !== -1 ? targetIdx : idxOffset;
            if (updatedABKList[idx]) {
              updatedABKList[idx] = {
                ...updatedABKList[idx],
                kunci: kItem.kunci || updatedABKList[idx].kunci || '',
                pembahasan: kItem.pembahasan || updatedABKList[idx].pembahasan || '',
                skor: kItem.skor || updatedABKList[idx].skor || '10'
              };
            }
          });
        }

        setResultSoal((prev: any) => ({
          ...prev,
          soalList: [...updatedSoalList],
          ...(updatedABKList.length > 0 ? { soalABKList: [...updatedABKList] } : {})
        }));
      }
      toast.success('Kunci Jawaban & Pembahasan berhasil dibuat!');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Gagal membuat Kunci Jawaban & Pembahasan.');
    } finally {
      setIsGeneratingSubTab(null);
      setBatchProgress('');
    }
  };

  const generateKartuSoal = async () => {
    if (!resultSoal || !Array.isArray(resultSoal.soalList) || resultSoal.soalList.length === 0) {
      setError('Silakan generate Naskah Soal terlebih dahulu sebelum membuat Kartu Soal.');
      return;
    }

    const total = resultSoal.soalList.length;
    const batches = buildBatches(total, 25);
    if (!isPrivileged && batches.length > 1) {
      const ok = window.confirm(
        `Naskah soal berjumlah ${total} nomor. Pembuatan Kartu Soal akan dibagi menjadi ${batches.length} batch (${batches.length} token) agar seluruh kartu soal lengkap.\n\nLanjutkan?`
      );
      if (!ok) return;
    }

    setError('');
    setIsGeneratingSubTab('kartu');
    setBatchProgress('');

    try {
      const ai = new GoogleGenAI({});
      const updatedSoalList = [...resultSoal.soalList];
      const updatedABKList = Array.isArray(resultSoal.soalABKList) ? [...resultSoal.soalABKList] : [];

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          kartuList: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                no: { type: Type.STRING },
                materi: { type: Type.STRING },
                indikatorSoal: { type: Type.STRING },
                levelKognitif: { type: Type.STRING },
                skor: { type: Type.STRING }
              },
              required: ['no', 'materi', 'indikatorSoal', 'levelKognitif']
            }
          },
          ...(updatedABKList.length > 0 ? {
            kartuABKList: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  no: { type: Type.STRING },
                  materi: { type: Type.STRING },
                  indikatorSoal: { type: Type.STRING },
                  levelKognitif: { type: Type.STRING },
                  skor: { type: Type.STRING }
                },
                required: ['no', 'materi', 'indikatorSoal', 'levelKognitif']
              }
            }
          } : {})
        }
      };

      for (let bIdx = 0; bIdx < batches.length; bIdx++) {
        const b = batches[bIdx];
        if (batches.length > 1) {
          setBatchProgress(`Membuat kartu soal batch ${bIdx + 1}/${batches.length} (No. ${b.start}–${b.end})...`);
        }

        const sliceSoal = updatedSoalList.slice(b.start - 1, b.end);
        const sliceABK = bIdx === 0 ? updatedABKList : [];
        const kisiRefSlice = Array.isArray(resultKisiKisi?.kisiKisi)
          ? resultKisiKisi.kisiKisi.slice(b.start - 1, b.end)
          : [];

        const prompt = `Lengkapi metadata Kartu Soal (materi, indikatorSoal, levelKognitif sesuai kerangka ${resultSoal.meta?.kerangkaTaksonomi || 'Bloom'}, dan skor) untuk daftar soal ${resultSoal.meta?.mapelLabel || ''} (${resultSoal.meta?.jenjangLabel || ''}) berikut:

DAFTAR SOAL REGULER:
${JSON.stringify(sliceSoal.map((s: any) => ({ no: s.no, jenisSoal: s.jenisSoal, pertanyaan: String(s.pertanyaan || '').slice(0, 220) })))}
${kisiRefSlice.length > 0 ? `\nREFERENSI KISI-KISI:\n${JSON.stringify(kisiRefSlice)}` : ''}
${sliceABK.length > 0 ? `\nDAFTAR SOAL ABK:\n${JSON.stringify(sliceABK.map((s: any) => ({ no: s.no, jenisSoal: s.jenisSoal, pertanyaan: String(s.pertanyaan || '').slice(0, 180) })))}` : ''}

Berikan output JSON murni sesuai skema.`;

        const response = await ai.models.generateContent({
          model: selectedModel,
          contents: buildContentsWithReferences(prompt, referenceFiles),
          config: {
            responseMimeType: 'application/json',
            responseSchema
          }
        });

        const parsed = parseAIJson(response.text || '{}');
        if (Array.isArray(parsed.kartuList)) {
          parsed.kartuList.forEach((cItem: any, idxOffset: number) => {
            const targetIdx = updatedSoalList.findIndex(s => String(s.no) === String(cItem.no));
            const idx = targetIdx !== -1 ? targetIdx : (b.start - 1 + idxOffset);
            if (updatedSoalList[idx]) {
              updatedSoalList[idx] = {
                ...updatedSoalList[idx],
                materi: cItem.materi || updatedSoalList[idx].materi || '',
                indikatorSoal: cItem.indikatorSoal || updatedSoalList[idx].indikatorSoal || '',
                levelKognitif: cItem.levelKognitif || updatedSoalList[idx].levelKognitif || '',
                skor: cItem.skor || updatedSoalList[idx].skor || '10'
              };
            }
          });
        }

        if (Array.isArray(parsed.kartuABKList)) {
          parsed.kartuABKList.forEach((cItem: any, idxOffset: number) => {
            const targetIdx = updatedABKList.findIndex(s => String(s.no) === String(cItem.no));
            const idx = targetIdx !== -1 ? targetIdx : idxOffset;
            if (updatedABKList[idx]) {
              updatedABKList[idx] = {
                ...updatedABKList[idx],
                materi: cItem.materi || updatedABKList[idx].materi || '',
                indikatorSoal: cItem.indikatorSoal || updatedABKList[idx].indikatorSoal || '',
                levelKognitif: cItem.levelKognitif || updatedABKList[idx].levelKognitif || '',
                skor: cItem.skor || updatedABKList[idx].skor || '10'
              };
            }
          });
        }

        setResultSoal((prev: any) => ({
          ...prev,
          soalList: [...updatedSoalList],
          ...(updatedABKList.length > 0 ? { soalABKList: [...updatedABKList] } : {})
        }));
      }
      toast.success('Kartu Soal berhasil dibuat!');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Gagal membuat Kartu Soal.');
    } finally {
      setIsGeneratingSubTab(null);
      setBatchProgress('');
    }
  };

  const executePrint = (type: 'kisi-kisi' | 'naskah' | 'kunci' | 'kartu') => {
    const printWindow = createPrintWindow();
    if (!printWindow) return;

    const isTwoColNaskah = type === 'naskah' && (formData.layoutCetak || '1-kolom') === '2-kolom';
    let content = '';
    if (type === 'kisi-kisi') content = renderKisiKisiPrint();
    else content = renderSoalPrint(type);

    const docFooter = '';

    const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]')).map(el => el.outerHTML).join('\n');
    printWindow.document.write(`
      <html>
        <head>
          <title>Cetak ${type.toUpperCase()}</title>
          ${styles}
          <style>
            @page {
              size: A4 portrait;
              margin: 1cm 1cm 1cm 1.4cm;
            }
            html, body {
              font-family: 'Times New Roman', Times, serif !important;
              font-size: ${isTwoColNaskah ? '10pt' : '10.5pt'} !important;
              line-height: 1.25 !important;
              color: #000 !important;
              background: #fff !important;
              margin: 0;
              padding: 0.8cm;
            }
            @media print {
              html, body { padding: 0 !important; }
            }
            .exam-print-root h1, .exam-print-root h2, .exam-print-root h3 {
              text-align: center;
              margin: 0 0 4px 0 !important;
              font-weight: bold !important;
              line-height: 1.2 !important;
            }
            .exam-print-root h2 { font-size: 12.5pt !important; letter-spacing: 0.3px; }
            .exam-print-root h3 { font-size: 11pt !important; }
            .exam-print-root table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 6px;
              margin-bottom: 8px;
              font-size: 9.8pt;
              line-height: 1.22;
              page-break-inside: auto;
            }
            .exam-print-root tr {
              page-break-inside: avoid !important;
              break-inside: avoid !important;
              page-break-after: auto;
            }
            .exam-print-root thead { display: table-header-group; }
            .exam-print-root tfoot { display: table-footer-group; }
            .exam-print-root th, .exam-print-root td {
              border: 1px solid #000;
              padding: 4px 6px;
              text-align: left;
              vertical-align: top;
            }
            .exam-print-root th {
              background-color: #f2f2f2;
              text-align: center;
              font-weight: bold;
            }
            .exam-print-root .header-info {
              margin-bottom: 8px;
              padding-bottom: 5px;
              border-bottom: 1.5px solid #000;
            }
            .exam-print-root .header-info table {
              border: none;
              margin: 2px 0 0 0;
              font-size: 10pt;
            }
            .exam-print-root .header-info td {
              border: none;
              padding: 1px 4px;
            }
            .watermark {
              position: fixed;
              top: 50%;
              left: 50%;
              transform: translate(-50%, -50%) rotate(-45deg);
              font-size: 90px;
              color: rgba(0,0,0,0.045);
              z-index: -1;
              white-space: nowrap;
              pointer-events: none;
            }
            .exam-print-root .naskah-two-col {
              column-count: 2;
              column-gap: 0.65cm;
              column-rule: 0.5px solid #cbd5e1;
            }
            .exam-print-root .soal-item-print {
              margin-bottom: 7px;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
              -webkit-column-break-inside: avoid !important;
            }
            .exam-print-root .stimulus-box-print {
              margin: 7px 0;
              padding: 6px 8px;
              border: 1px solid #94a3b8;
              background: #fafafa;
              font-size: 9.8pt;
              line-height: 1.24;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
              -webkit-column-break-inside: avoid !important;
            }
            .exam-print-root .opsi-grid-4 {
              display: grid;
              grid-template-columns: repeat(4, minmax(0, 1fr));
              column-gap: 8px;
              row-gap: 1px;
              margin-top: 2px;
            }
            .exam-print-root .opsi-grid-2 {
              display: grid;
              grid-template-columns: repeat(2, minmax(0, 1fr));
              column-gap: 10px;
              row-gap: 1.5px;
              margin-top: 2px;
            }
            .exam-print-root .opsi-grid-1 {
              display: flex;
              flex-direction: column;
              gap: 1.5px;
              margin-top: 2px;
            }
            .exam-print-root .kartu-soal-box {
              border: 1px solid #000;
              margin-bottom: 10px;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
            }
            .exam-print-root .kartu-header {
              text-align: center;
              font-weight: bold;
              font-size: 10pt;
              background: #f2f2f2;
              border-bottom: 1px solid #000;
              padding: 3px 6px;
            }
            .exam-print-root .kartu-body { display: flex; }
            .exam-print-root .kartu-left {
              width: 30%;
              border-right: 1px solid #000;
              padding: 6px 8px;
              font-size: 9.5pt;
              line-height: 1.22;
            }
            .exam-print-root .kartu-right {
              width: 70%;
              padding: 6px 8px;
              font-size: 10pt;
              line-height: 1.24;
            }
            td ul, .content-wrapper ul { list-style-type: disc !important; padding-left: 16px !important; margin-bottom: 4px !important; }
            td ol, .content-wrapper ol { list-style-type: decimal !important; padding-left: 16px !important; margin-bottom: 4px !important; }
            td p, .content-wrapper p { margin-bottom: 4px !important; }
          </style>
        </head>
        <body>
          ${getWatermarkHtml(profile)}
          <div class="exam-print-root">
            ${content}
            ${docFooter}
          </div>
          <script>
            setTimeout(() => {
              window.print();
            }, 800);
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handlePrintClick = (type: 'kisi-kisi' | 'naskah' | 'kunci' | 'kartu') => {
    setPrintTypeToProceed(type);
    setShowPrintModal(true);
  };

  const renderKisiKisiPrint = () => {
    if (!resultKisiKisi) return '';
    const { meta, kisiKisi } = resultKisiKisi;
    return `
      <div class="header-info">
        <div style="display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 3px;">
          ${useLogo && logoUrl ? `<img src="${logoUrl}" style="height: 44px; width: auto;" alt="Logo"/>` : ''}
          <h2 style="margin: 0 !important;">KISI-KISI ${meta.tipeUjian ? meta.tipeUjian.toUpperCase() : 'SOAL'}</h2>
        </div>
        <table>
          <tr>
            <td width="18%"><b>Mata Pelajaran</b></td><td width="34%">: ${meta.mapelLabel}</td>
            <td width="16%"><b>Kelas / Sem.</b></td><td width="32%">: ${meta.kelas} / ${meta.semester} (Fase ${meta.fase})</td>
          </tr>
        </table>
      </div>
      <table>
        <thead>
          <tr>
            <th style="width: 28px;">No</th>
            <th>Elemen</th>
            <th>Tujuan Pembelajaran</th>
            <th>Materi</th>
            <th style="width: 85px;">Level</th>
            <th>Indikator Soal</th>
            <th style="width: 80px;">Bentuk</th>
            <th style="width: 45px;">No Soal</th>
          </tr>
        </thead>
        <tbody>
          ${kisiKisi?.map((k: any, i: number) => `
            <tr>
              <td style="text-align: center;">${i + 1}</td>
              <td>${k.elemen || ''}</td>
              <td>${k.tujuanPembelajaran || ''}</td>
              <td>${k.materi || ''}</td>
              <td style="text-align: center;">${k.levelKognitif || ''}</td>
              <td>${k.indikatorSoal || ''}</td>
              <td style="text-align: center;">${k.jenisSoal || ''}</td>
              <td style="text-align: center;">${k.noSoal || ''}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  };

  const renderSoalPrint = (type: 'naskah' | 'kunci' | 'kartu') => {
    if (!resultSoal || (!resultSoal.soalList && !resultSoal.soalABKList)) return '';
    const { meta, soalList = [], soalABKList = [] } = resultSoal;
    const isEnglishPrint = isEnglishAssessment({
      mapel: meta?.mapel,
      tipeUjian: meta?.tipeUjian,
      subTipeUjian: meta?.subTipeUjian,
      mapelPilihanTKA: meta?.mapelPilihanTKA,
    });
    const isTwoCol = type === 'naskah' && (formData.layoutCetak || meta?.layoutCetak || '1-kolom') === '2-kolom';
    const stimulusList: any[] = Array.isArray(resultSoal.stimulusList) ? resultSoal.stimulusList : [];
    const isKompleks = (s: any) => /kompleks/i.test(s?.jenisSoal || '');
    const getStimulus = (s: any) => s?.stimulusId ? stimulusList.find((x: any) => x.id === s.stimulusId) : null;
    const stimulusRentang = (stimulusId: string) => {
      const nums = soalList.filter((x: any) => x.stimulusId === stimulusId).map((x: any) => x.no);
      return nums.length > 1 ? `${nums[0]}–${nums[nums.length - 1]}` : `${nums[0] || ''}`;
    };
    const stimulusHeaderPrint = (s: any, i: number) => {
      const st = getStimulus(s);
      if (!st) return '';
      if (i > 0 && soalList[i - 1]?.stimulusId === s.stimulusId) return '';
      return `
        <div class="stimulus-box-print">
          <div style="font-weight: bold; margin-bottom: 3px;">${isEnglishPrint ? `Read the following text to answer questions number ${stimulusRentang(s.stimulusId)}.` : `Bacalah informasi berikut untuk menjawab soal nomor ${stimulusRentang(s.stimulusId)}.`}</div>
          ${st.judul ? `<div style="text-align: center; font-weight: bold; margin-bottom: 4px;">${st.judul}</div>` : ''}
          ${st.gambarUrl ? `<img src="${st.gambarUrl}" style="float: right; max-width: ${isTwoCol ? '3.4cm' : '4.6cm'}; max-height: ${isTwoCol ? '3.4cm' : '4.2cm'}; object-fit: contain; margin: 0 0 4px 8px; border: 1px solid #ccc; background: #fff;" />` : ''}
          <div style="white-space: pre-wrap; text-align: justify;">${st.teks || ''}</div>
          <div style="clear: both;"></div>
        </div>
      `;
    };
    const stimulusKartuPrint = (s: any) => {
      const st = getStimulus(s);
      if (!st) return '';
      return `<div style="margin-bottom: 5px; padding: 5px; border: 1px dashed #999; font-size: 9.2pt;"><strong>Stimulus: ${st.judul || ''}</strong><div style="white-space: pre-wrap; margin-top: 2px;">${st.teks || ''}</div>${st.gambarUrl ? `<img src="${st.gambarUrl}" style="max-width: 4.5cm; max-height: 3.8cm; margin-top: 4px; border: 1px solid #ccc; display: block;" />` : ''}</div>`;
    };
    const benarSalahPrint = (s: any) => (Array.isArray(s?.pernyataanBenarSalah) && s.pernyataanBenarSalah.length > 0) ? `
      <table style="width: 100%; margin: 3px 0 4px; font-size: 9.5pt;">
        <thead><tr><th>${isEnglishPrint ? 'Statement' : 'Pernyataan'}</th><th style="width: 44px;">${isEnglishPrint ? 'True' : 'Benar'}</th><th style="width: 44px;">${isEnglishPrint ? 'False' : 'Salah'}</th></tr></thead>
        <tbody>${s.pernyataanBenarSalah.map((p: any, k: number) => `<tr><td style="padding: 2px 5px;">${String.fromCharCode(65 + k)}. ${p.pernyataan}</td><td style="text-align: center; padding: 2px;">○</td><td style="text-align: center; padding: 2px;">○</td></tr>`).join('')}</tbody>
      </table>` : '';

    const renderOptionsCompactPrint = (s: any, hasSideImage = false) => {
      if (!Array.isArray(s?.opsiTambahan) || s.opsiTambahan.length === 0) return '';
      const kompleks = isKompleks(s);
      const maxOptLen = Math.max(...s.opsiTambahan.map((o: string) => String(o || '').trim().length));
      let gridClass = 'opsi-grid-1';
      if (!kompleks) {
        if (!isTwoCol && !hasSideImage && maxOptLen <= 18 && s.opsiTambahan.length === 4) {
          gridClass = 'opsi-grid-4';
        } else if (isTwoCol ? maxOptLen <= 26 : maxOptLen <= (hasSideImage ? 34 : 46)) {
          gridClass = 'opsi-grid-2';
        }
      }
      return `
        <div class="${gridClass}">
          ${s.opsiTambahan.map((o: string) => `<div>${kompleks ? '☐ ' : ''}${o}</div>`).join('')}
        </div>
      `;
    };

    const renderMenjodohkanCompactPrint = (s: any) => {
      if (!Array.isArray(s?.pasanganMenjodohkan) || s.pasanganMenjodohkan.length === 0) return '';
      return `
        <table style="width: ${isTwoCol ? '100%' : '75%'}; border: none; margin: 3px 0 4px; font-size: 9.5pt;">
          ${s.pasanganMenjodohkan.map((p: any) => `<tr><td style="border:none; padding: 1px 4px;">• ${p.kiri}</td><td style="border:none; width:24px; text-align:center; padding: 1px;">↔</td><td style="border:none; padding: 1px 4px;">${p.kanan}</td></tr>`).join('')}
        </table>
      `;
    };

    const buildHeaderTitle = (headingText: string) => `
      <div class="header-info">
        <div style="display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 3px;">
          ${useLogo && logoUrl ? `<img src="${logoUrl}" style="height: 44px; width: auto;" alt="Logo"/>` : ''}
          <h2 style="margin: 0 !important;">${headingText}</h2>
        </div>
        <table>
          <tr>
            <td width="17%"><b>Mata Pelajaran</b></td><td width="35%">: ${meta.mapelLabel}</td>
            <td width="16%"><b>Kelas / Sem.</b></td><td width="32%">: ${meta.kelas} / ${meta.semester} (${meta.tipeUjian})</td>
          </tr>
        </table>
      </div>
    `;

    if (type === 'kartu') {
      return `
        ${buildHeaderTitle('KARTU SOAL')}
        ${soalList.map((s: any) => `
          <div class="kartu-soal-box">
             <div class="kartu-header">KARTU SOAL NOMOR ${s.no} (REGULER)</div>
             <div class="kartu-body">
                <div class="kartu-left">
                   <strong>Materi:</strong> ${s.materi || '-'}<br/>
                   <strong>Indikator:</strong> ${s.indikatorSoal || '-'}<br/>
                   <strong>Level:</strong> ${s.levelKognitif || '-'}<br/>
                   <strong>Bentuk:</strong> ${s.jenisSoal || '-'} · <strong>Skor:</strong> ${s.skor || '-'}
                </div>
                <div class="kartu-right">
                   ${stimulusKartuPrint(s)}
                   <div style="white-space: pre-wrap; margin-bottom: 4px;"><strong>Soal:</strong> ${s.pertanyaan}</div>
                   ${s.gambarUrl ? `<div style="margin: 4px 0;"><img src="${s.gambarUrl}" style="max-width: 4.5cm; max-height: 3.6cm; object-fit: contain; border: 1px solid #ccc; display: block; background: #fff;" /></div>` : ''}
                   ${benarSalahPrint(s)}
                   ${renderOptionsCompactPrint(s, false)}
                   ${renderMenjodohkanCompactPrint(s)}
                   <div style="margin-top: 5px; border-top: 1px solid #ccc; padding-top: 3px; font-size: 9.5pt;">
                      <strong>Kunci:</strong> <span style="white-space: pre-wrap;">${s.kunci || '-'}</span>
                   </div>
                </div>
             </div>
          </div>
        `).join('')}
        
        ${soalABKList.length > 0 ? `
          <div style="page-break-before: always;"></div>
          ${buildHeaderTitle('KARTU SOAL - ADAPTASI ABK (INKLUSI)')}
          ${soalABKList.map((s: any) => `
          <div class="kartu-soal-box">
             <div class="kartu-header">KARTU SOAL NOMOR ${s.no} (ABK)</div>
             <div class="kartu-body">
                <div class="kartu-left">
                   <strong>Materi:</strong> ${s.materi || '-'}<br/>
                   <strong>Indikator:</strong> ${s.indikatorSoal || '-'}<br/>
                   <strong>Level:</strong> ${s.levelKognitif || '-'}<br/>
                   <strong>Bentuk:</strong> ${s.jenisSoal || '-'} · <strong>Skor:</strong> ${s.skor || '-'}
                </div>
                <div class="kartu-right">
                   <div style="white-space: pre-wrap; margin-bottom: 4px;"><strong>Soal:</strong> ${s.pertanyaan}</div>
                   ${s.gambarUrl ? `<div style="margin: 4px 0;"><img src="${s.gambarUrl}" style="max-width: 4.5cm; max-height: 3.6cm; object-fit: contain; border: 1px solid #ccc; display: block; background: #fff;" /></div>` : ''}
                   ${benarSalahPrint(s)}
                   ${renderOptionsCompactPrint(s, false)}
                   ${renderMenjodohkanCompactPrint(s)}
                   <div style="margin-top: 5px; border-top: 1px solid #ccc; padding-top: 3px; font-size: 9.5pt;">
                      <strong>Kunci:</strong> <span style="white-space: pre-wrap;">${s.kunci || '-'}</span>
                   </div>
                </div>
             </div>
          </div>
          `).join('')}
        ` : ''}
      `;
    }

    if (type === 'kunci') {
      return `
        ${buildHeaderTitle('KUNCI JAWABAN & PEMBAHASAN')}
        <table style="width: 100%;">
          <thead>
            <tr><th style="width: 36px;">No</th><th>Kunci & Pembahasan</th><th style="width: 50px;">Skor</th></tr>
          </thead>
          <tbody>
          ${soalList.map((s: any) => `
            <tr>
              <td style="text-align:center;">${s.no}</td>
              <td>
                ${s.opsiTambahan && s.opsiTambahan.length > 0 ? `
                  <div style="font-size: 9pt; margin-bottom: 4px; color: #333; background: #fafafa; padding: 3px 5px; border: 1px solid #e5e7eb;">
                    <strong>Pilihan Jawaban:</strong>
                    ${renderOptionsCompactPrint(s, false)}
                  </div>
                ` : ''}
                ${Array.isArray(s.pernyataanBenarSalah) && s.pernyataanBenarSalah.length > 0 ? `
                  <div style="font-size: 9pt; margin-bottom: 4px;">
                    <table style="width: 100%; border: 1px solid #ccc; font-size: 9pt; margin: 2px 0;">
                      <thead><tr style="background: #f0f0f0;"><th>Pernyataan</th><th style="width: 65px;">Kunci</th></tr></thead>
                      <tbody>
                        ${s.pernyataanBenarSalah.map((p: any, k: number) => `<tr><td style="padding: 2px 4px;">${String.fromCharCode(65 + k)}. ${p.pernyataan}</td><td style="text-align:center; font-weight:bold; padding: 2px 4px;">${p.kunci}</td></tr>`).join('')}
                      </tbody>
                    </table>
                  </div>
                ` : ''}
                <strong>Kunci:</strong> <span style="white-space:pre-wrap;">${s.kunci || '-'}</span>
                ${s.pembahasan ? `<div style="margin-top: 2px;"><strong>Pembahasan:</strong> <span style="white-space:pre-wrap;">${s.pembahasan}</span></div>` : ''}
              </td>
              <td style="text-align:center;">${s.skor || '-'}</td>
            </tr>
          `).join('')}
          </tbody>
        </table>
        
        ${soalABKList.length > 0 ? `
          <h3 style="margin-top: 14px !important;">KUNCI JAWABAN & PEMBAHASAN - SOAL INKLUSI (ABK)</h3>
          <table style="width: 100%;">
            <thead>
              <tr><th style="width: 36px;">No</th><th>Kunci & Pembahasan</th><th style="width: 50px;">Skor</th></tr>
            </thead>
            <tbody>
            ${soalABKList.map((s: any) => `
              <tr>
                <td style="text-align:center;">${s.no}</td>
                <td>
                  ${s.opsiTambahan && s.opsiTambahan.length > 0 ? `
                    <div style="font-size: 9pt; margin-bottom: 4px; color: #333; background: #fafafa; padding: 3px 5px; border: 1px solid #e5e7eb;">
                      <strong>Pilihan Jawaban:</strong>
                      ${renderOptionsCompactPrint(s, false)}
                    </div>
                  ` : ''}
                  ${Array.isArray(s.pernyataanBenarSalah) && s.pernyataanBenarSalah.length > 0 ? `
                    <div style="font-size: 9pt; margin-bottom: 4px;">
                      <table style="width: 100%; border: 1px solid #ccc; font-size: 9pt; margin: 2px 0;">
                        <thead><tr style="background: #f0f0f0;"><th>Pernyataan</th><th style="width: 65px;">Kunci</th></tr></thead>
                        <tbody>
                          ${s.pernyataanBenarSalah.map((p: any, k: number) => `<tr><td style="padding: 2px 4px;">${String.fromCharCode(65 + k)}. ${p.pernyataan}</td><td style="text-align:center; font-weight:bold; padding: 2px 4px;">${p.kunci}</td></tr>`).join('')}
                        </tbody>
                      </table>
                    </div>
                  ` : ''}
                  <strong>Kunci:</strong> <span style="white-space:pre-wrap;">${s.kunci || '-'}</span>
                  ${s.pembahasan ? `<div style="margin-top: 2px;"><strong>Pembahasan:</strong> <span style="white-space:pre-wrap;">${s.pembahasan}</span></div>` : ''}
                </td>
                <td style="text-align:center;">${s.skor || '-'}</td>
              </tr>
            `).join('')}
            </tbody>
          </table>
        ` : ''}
      `;
    }

    const renderSingleNaskahItem = (s: any, i: number, includeStimulus: boolean) => {
      const hasImg = Boolean(s.gambarUrl);
      const hasWideTable = (Array.isArray(s?.pernyataanBenarSalah) && s.pernyataanBenarSalah.length > 0) || (Array.isArray(s?.pasanganMenjodohkan) && s.pasanganMenjodohkan.length > 0);
      const useSideBySideImg = hasImg && !isTwoCol && !hasWideTable;
      const useFloatInTwoCol = hasImg && isTwoCol && !hasWideTable && String(s.pertanyaan || '').length >= 65;

      return `
        ${includeStimulus ? stimulusHeaderPrint(s, i) : ''}
        <div class="soal-item-print">
          <div style="display: flex; align-items: flex-start; gap: 4px;">
            <div style="min-width: 20px; font-weight: bold;">${s.no}.</div>
            <div style="flex: 1; min-width: 0;">
              ${useSideBySideImg ? `
                <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 10px;">
                  <div style="flex: 1; min-width: 0;">
                    <div style="white-space: pre-wrap; margin-bottom: 3px; text-align: justify;">${s.pertanyaan}</div>
                    ${renderOptionsCompactPrint(s, true)}
                  </div>
                  <img src="${s.gambarUrl}" style="width: 4.3cm; max-height: 3.6cm; object-fit: contain; border: 1px solid #cbd5e1; border-radius: 3px; background: #fff; flex-shrink: 0;" />
                </div>
              ` : `
                <div style="overflow: hidden;">
                  ${useFloatInTwoCol ? `<img src="${s.gambarUrl}" style="float: left; width: 3.1cm; max-height: 2.9cm; object-fit: contain; margin: 1px 7px 3px 0; border: 1px solid #cbd5e1; background: #fff;" />` : ''}
                  <div style="white-space: pre-wrap; margin-bottom: 3px; text-align: justify;">${s.pertanyaan}</div>
                  ${hasImg && !useFloatInTwoCol ? `<div style="margin: 3px 0 4px;"><img src="${s.gambarUrl}" style="max-width: ${isTwoCol ? '4.2cm' : '4.8cm'}; max-height: ${isTwoCol ? '3.1cm' : '3.6cm'}; object-fit: contain; border: 1px solid #cbd5e1; display: block; background: #fff;" /></div>` : ''}
                  <div style="clear: both;"></div>
                  ${benarSalahPrint(s)}
                  ${renderOptionsCompactPrint(s, false)}
                  ${renderMenjodohkanCompactPrint(s)}
                </div>
              `}
            </div>
          </div>
        </div>
      `;
    };

    return `
      ${buildHeaderTitle('NASKAH SOAL')}
      <div class="${isTwoCol ? 'naskah-two-col' : ''}">
        ${soalList.map((s: any, i: number) => renderSingleNaskahItem(s, i, true)).join('')}
      </div>
      
      ${soalABKList.length > 0 ? `
        <div style="page-break-before: always;"></div>
        ${buildHeaderTitle('NASKAH SOAL - ADAPTASI ABK (INKLUSI)')}
        <div class="${isTwoCol ? 'naskah-two-col' : ''}">
          ${soalABKList.map((s: any, i: number) => renderSingleNaskahItem(s, i, false)).join('')}
        </div>
      ` : ''}
    `;
  };

  return (
    <div className="flex flex-col h-full bg-gray-50 text-gray-900">
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center text-blue-600 border border-blue-200 shadow-sm">
            <FileText size={24} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 tracking-wide">Buat Soal & Kisi-kisi</h1>
            <p className="text-sm text-blue-500">Generator asesmen berbasis Kurikulum Merdeka</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 md:p-6">
        <div className="max-w-7xl mx-auto flex flex-col gap-6">
          
          {/* Form Section (Top Panel) */}
          <div className="w-full flex flex-col gap-4">
            <h2 className="font-bold text-gray-900 flex items-center gap-2 px-1 mb-2">
              <List size={18} className="text-blue-600" /> Parameter Soal
            </h2>
                
                {/* Section 1: Informasi Ujian & Kelas */}
                <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col gap-5">
                  <h3 className="font-bold text-gray-800 text-sm border-b border-gray-100 pb-2">1. Informasi Ujian & Kelas</h3>
                  
                  {/* Row 1: Tipe Ujian */}
                  <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-gray-600 mb-2 uppercase tracking-wider">Tipe Ujian</label>
                      <div className="flex flex-wrap gap-2">
                        {['Ujian Biasa', 'Asesmen Nasional', 'Olimpiade', 'Live Quiz', 'Other'].map(tipe => (
                          <button
                            key={tipe}
                            onClick={() => {
                              if (tipe === 'Other') {
                                const sub = formData.subTipeUjian || 'TKA Literasi';
                                const isTKAAcademic = ['TKA Literasi', 'TKA Numerasi', 'TKA Literasi Bahasa Inggris', 'TKA Mata Pelajaran Pilihan'].includes(sub);
                                const syncedMapel = sub === 'TKA Literasi'
                                  ? 'bahasa-indonesia'
                                  : sub === 'TKA Numerasi'
                                  ? 'matematika'
                                  : sub === 'TKA Literasi Bahasa Inggris'
                                  ? 'bahasa-inggris'
                                  : formData.mapel;
                                setFormData({
                                  ...formData,
                                  tipeUjian: tipe,
                                  subTipeUjian: sub,
                                  mapel: syncedMapel,
                                  ...(isTKAAcademic ? {
                                    kerangkaTaksonomi: 'TKA',
                                    levelKognitif: ['Level 1 - Pengetahuan & Pemahaman', 'Level 2 - Aplikasi', 'Level 3 - Penalaran']
                                  } : {})
                                });
                              } else if (tipe === 'Olimpiade') {
                                setFormData({
                                  ...formData,
                                  tipeUjian: tipe,
                                  tarafOlimpiade: formData.tarafOlimpiade || 'Kabupaten (OSN-K / SASMO)',
                                  kerangkaTaksonomi: 'Bloom',
                                  levelKognitif: ['C4 - Menganalisis', 'C5 - Mengevaluasi', 'C6 - Mencipta']
                                });
                              } else {
                                const shouldResetTaksonomi = formData.kerangkaTaksonomi === 'TKA' && tipe !== 'Other';
                                setFormData({
                                  ...formData,
                                  tipeUjian: tipe,
                                  ...(shouldResetTaksonomi ? {
                                    kerangkaTaksonomi: 'Bloom',
                                    levelKognitif: ['C2 - Memahami', 'C3 - Mengaplikasikan']
                                  } : {})
                                });
                              }
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${formData.tipeUjian === tipe ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 text-gray-600 border border-gray-300 hover:border-blue-200'}`}
                          >
                            {tipe}
                          </button>
                        ))}
                      </div>
                    </div>

                    {formData.tipeUjian === 'Other' && (
                      <div className="flex-1 w-full min-w-[200px] animate-in fade-in slide-in-from-top-1 duration-200 space-y-2">
                        <div>
                          <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wider">Sub-Tipe Ujian (TKA / Try Out)</label>
                          <select
                            value={formData.subTipeUjian}
                            onChange={e => {
                              const newSub = e.target.value;
                              let newMapel = formData.mapel;
                              let nextJenjang = formData.jenjang;
                              if (newSub === 'TKA Literasi') {
                                newMapel = 'bahasa-indonesia';
                              } else if (newSub === 'TKA Numerasi') {
                                newMapel = 'matematika';
                              } else if (newSub === 'TKA Literasi Bahasa Inggris') {
                                newMapel = 'bahasa-inggris';
                              } else if (newSub === 'TKA Mata Pelajaran Pilihan') {
                                if (!['sma', 'smk'].includes(formData.jenjang)) {
                                  nextJenjang = 'sma';
                                }
                              }
                              const isTKAAcademic = ['TKA Literasi', 'TKA Numerasi', 'TKA Literasi Bahasa Inggris', 'TKA Mata Pelajaran Pilihan'].includes(newSub);
                              setFormData({
                                ...formData,
                                jenjang: nextJenjang,
                                subTipeUjian: newSub,
                                mapel: newMapel,
                                ...(isTKAAcademic ? {
                                  kerangkaTaksonomi: 'TKA',
                                  levelKognitif: ['Level 1 - Pengetahuan & Pemahaman', 'Level 2 - Aplikasi', 'Level 3 - Penalaran']
                                } : {})
                              });
                            }}
                            className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-gray-50 text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                          >
                            <option value="TKA Literasi">TKA: Literasi (Bahasa Indonesia)</option>
                            <option value="TKA Numerasi">TKA: Numerasi (Matematika)</option>
                            <option value="TKA Literasi Bahasa Inggris">TKA: Literasi Bahasa Inggris (SMA/SMK)</option>
                            <option value="TKA Mata Pelajaran Pilihan">TKA: Mata Pelajaran Pilihan SMA/MA/SMK (Perka BSKAP 045/2025)</option>
                            <option value="TKA Survei Lingkungan Belajar">TKA: Survei Lingkungan Belajar (Sulingjar)</option>
                            <option value="TKA Survei Karakter">TKA: Survei Karakter (8 Dimensi Profil Lulusan)</option>
                            <option value="Try Out">Try Out</option>
                          </select>
                        </div>
                        {formData.subTipeUjian === 'TKA Mata Pelajaran Pilihan' && (
                          <div>
                            <label className="block text-xs font-semibold text-blue-700 mb-1 uppercase tracking-wider">Pilih Mata Pelajaran Pilihan TKA (19 Mapel Resmi)</label>
                            <select
                              value={formData.mapelPilihanTKA || 'fisika'}
                              onChange={e => setFormData({ ...formData, mapelPilihanTKA: e.target.value })}
                              className="w-full p-2.5 border border-blue-300 rounded-lg text-sm bg-blue-50/50 text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                            >
                              {TKA_SMA_PILIHAN_SUBJECTS.map(s => (
                                <option key={s.id} value={s.id}>[{s.kelompok}] {s.label}</option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    )}

                    {formData.tipeUjian === 'Olimpiade' && (
                      <div className="flex-1 w-full min-w-[240px] animate-in fade-in slide-in-from-top-1 duration-200">
                        <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wider">Taraf Kompetisi Sains / Matematika</label>
                        <select
                          value={formData.tarafOlimpiade || 'Kabupaten (OSN-K / SASMO)'}
                          onChange={e => setFormData({ ...formData, tarafOlimpiade: e.target.value })}
                          className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-gray-50 text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                        >
                          <option value="Kabupaten (OSN-K / SASMO)">Tingkat Kabupaten (OSN-K / SASMO Foundation)</option>
                          <option value="Provinsi (OSN-P / AMC)">Tingkat Provinsi (OSN-P / AMC 10-12)</option>
                          <option value="Nasional (OSN)">Tingkat Nasional (OSN Puspresnas)</option>
                          <option value="Internasional (IMO / IPhO / IChO / IBO / IOI / AIME / IJSO)">Taraf Internasional (IMO / IPhO / IChO / IBO / IOI / AIME / IJSO)</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Row 2: Selects */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wider">Jenjang</label>
                      <select 
                        value={formData.jenjang}
                        onChange={e => setFormData({...formData, jenjang: e.target.value})}
                        className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-gray-50 text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                      >
                        {educationLevels.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wider">Fase</label>
                      <select 
                        value={formData.fase}
                        onChange={e => setFormData({...formData, fase: e.target.value})}
                        className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-gray-50 text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                      >
                        <option value="" disabled>Pilih Fase</option>
                        {phaseClassMap[formData.jenjang]?.phases?.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wider">Kelas</label>
                      <select 
                        value={formData.kelas}
                        onChange={e => setFormData({...formData, kelas: e.target.value})}
                        className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-gray-50 text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                      >
                        <option value="" disabled>Pilih Kelas</option>
                        {phaseClassMap[formData.jenjang]?.classes?.[formData.fase]?.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wider">Semester</label>
                      <select 
                        value={formData.semester}
                        onChange={e => setFormData({...formData, semester: e.target.value})}
                        className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-gray-50 text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                      >
                        <option value="1">Ganjil (1)</option>
                        <option value="2">Genap (2)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wider">Mata Pelajaran</label>
                      <select 
                        value={formData.mapel}
                        onChange={e => setFormData({...formData, mapel: e.target.value})}
                        className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-gray-50 text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                      >
                        {getSubjectsForLevelAndPhase(formData.jenjang, formData.fase).map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                      </select>
                    </div>
                  </div>
                  
                  <div className="mt-4">
                    <LogoUploader useLogo={useLogo} setUseLogo={setUseLogo} logoUrl={logoUrl} setLogoUrl={setLogoUrl} />
                  </div>
                </div>

                {/* Section 2: Materi & Indikator */}
                <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-100 pb-2 gap-2">
                    <h3 className="font-bold text-gray-800 text-sm">2. Materi & Indikator</h3>
                    {formData.tipeUjian === 'Other' && ['TKA Literasi', 'TKA Numerasi', 'TKA Literasi Bahasa Inggris', 'TKA Mata Pelajaran Pilihan'].includes(formData.subTipeUjian) && (
                      <span className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-200 flex items-center gap-1.5 self-start sm:self-auto">
                        <Sparkles size={12} className="text-blue-500" />
                        Standar Resmi {formData.subTipeUjian === 'TKA Mata Pelajaran Pilihan' ? `TKA ${TKA_SMA_PILIHAN_SUBJECTS.find(s => s.id === formData.mapelPilihanTKA)?.label || 'Mapel Pilihan'}` : formData.subTipeUjian} ({(formData.jenjang || 'SD').toUpperCase()}) Aktif
                      </span>
                    )}
                    {formData.tipeUjian === 'Olimpiade' && (
                      <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200 flex items-center gap-1.5 self-start sm:self-auto">
                        <Sparkles size={12} className="text-amber-500" />
                        Standar Olimpiade: {formData.tarafOlimpiade || 'Kabupaten (OSN-K / SASMO)'}
                      </span>
                    )}
                  </div>

                  {/* TKA Literasi Helper */}
                  {/* Disembunyikan: Matriks Asesmen diterapkan otomatis oleh Model AI di belakang layar */}
                  {false && formData.tipeUjian === 'Other' && formData.subTipeUjian === 'TKA Literasi' && (() => {
                    const currentLit = getTKALiterasiConfig(formData.jenjang);
                    const jenjangUpper = (formData.jenjang || 'sd').toUpperCase();
                    const stimulusTag = jenjangUpper.includes('SMA') || jenjangUpper.includes('SMK') ? '250–300 kata' : jenjangUpper.includes('SMP') || jenjangUpper.includes('MTS') ? '200–250 kata' : '150–200 kata';
                    const kalimatTag = jenjangUpper.includes('SMA') || jenjangUpper.includes('SMK') ? '8–12 kata (kompleks)' : jenjangUpper.includes('SMP') || jenjangUpper.includes('MTS') ? '5–9 kata (setara)' : '3–7 kata (SPOK)';
                    return (
                      <div className="p-4 rounded-xl bg-gradient-to-r from-blue-50/80 to-indigo-50/50 border border-blue-100 flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <BookOpen size={16} className="text-blue-600" />
                            <span className="text-xs font-bold text-blue-900">Matriks Asesmen {currentLit.nama}</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 text-[10px]">
                            <span className="bg-white/80 text-blue-700 font-semibold px-2 py-0.5 rounded border border-blue-200">Stimulus: {stimulusTag}</span>
                            <span className="bg-white/80 text-blue-700 font-semibold px-2 py-0.5 rounded border border-blue-200">Kalimat: {kalimatTag}</span>
                            <span className="bg-white/80 text-blue-700 font-semibold px-2 py-0.5 rounded border border-blue-200">Teks Informasi & Fiksi</span>
                          </div>
                        </div>
                        
                        <p className="text-[11px] text-gray-600">
                          Klik subkompetensi di bawah untuk mengisi Materi dan Indikator secara otomatis sesuai standar resmi {currentLit.nama}:
                        </p>

                        <div className="space-y-2.5">
                          {currentLit.matriksAsesmen.map((grp, gIdx) => (
                            <div key={gIdx} className="bg-white/90 p-2.5 rounded-lg border border-blue-100/70 shadow-2xs">
                              <span className="text-[11px] font-bold text-indigo-900 block mb-1.5">
                                {gIdx + 1}. {grp.kompetensi}
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {grp.subkompetensiList.map((sub, sIdx) => {
                                  const isSelected = formData.indikator === sub.subkompetensi;
                                  return (
                                    <button
                                      key={sIdx}
                                      type="button"
                                      onClick={() => {
                                        setFormData({
                                          ...formData,
                                          materi: sub.materiDefault || sub.ringkasan,
                                          indikator: sub.subkompetensi
                                        });
                                      }}
                                      title={sub.subkompetensi}
                                      className={`px-2.5 py-1 text-[11px] rounded-md transition-all text-left flex items-center gap-1.5 ${
                                        isSelected
                                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                                          : 'bg-gray-50 text-gray-700 border border-gray-200 hover:border-blue-400 hover:bg-blue-50/50'
                                      }`}
                                    >
                                      {isSelected && <Check size={11} className="shrink-0" />}
                                      <span>{sub.ringkasan}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* TKA Numerasi Helper */}
                  {/* Disembunyikan: Matriks Asesmen diterapkan otomatis oleh Model AI di belakang layar */}
                  {false && formData.tipeUjian === 'Other' && formData.subTipeUjian === 'TKA Numerasi' && (() => {
                    const currentNum = getTKANumerasiConfig(formData.jenjang);
                    const jenjangUpper = (formData.jenjang || 'sd').toUpperCase();
                    return (
                      <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-50/80 to-teal-50/50 border border-emerald-100 flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Calculator size={16} className="text-emerald-600" />
                            <span className="text-xs font-bold text-emerald-950">Matriks Asesmen {currentNum.nama}</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 text-[10px]">
                            <span className="bg-white/80 text-emerald-800 font-semibold px-2 py-0.5 rounded border border-emerald-200">Konteks Nyata ({jenjangUpper})</span>
                            <span className="bg-white/80 text-emerald-800 font-semibold px-2 py-0.5 rounded border border-emerald-200">Level 1, 2 & 3 (Penalaran)</span>
                            <span className="bg-white/80 text-emerald-800 font-semibold px-2 py-0.5 rounded border border-emerald-200">{currentNum.elemen.length} Elemen Matematika</span>
                          </div>
                        </div>
                        
                        <p className="text-[11px] text-gray-600">
                          Klik materi/cakupan di bawah untuk mengisi Materi dan Indikator secara otomatis sesuai standar resmi {currentNum.nama}:
                        </p>

                        <div className="space-y-2.5">
                          {currentNum.matriksAsesmen.map((mat, mIdx) => (
                            <div key={mIdx} className="bg-white/90 p-2.5 rounded-lg border border-emerald-100/70 shadow-2xs">
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="text-[11px] font-bold text-emerald-900">
                                  {mIdx + 1}. {mat.elemen} - <span className="font-semibold text-emerald-700">{mat.subElemen}</span>
                                </span>
                                {mat.catatan && (
                                  <span className="text-[9px] text-gray-500 italic hidden sm:inline">{mat.catatan}</span>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {mat.cakupan.map((cakupanItem, cIdx) => {
                                  const isSelected = formData.materi === cakupanItem;
                                  return (
                                    <button
                                      key={cIdx}
                                      type="button"
                                      onClick={() => {
                                        setFormData({
                                          ...formData,
                                          materi: cakupanItem,
                                          indikator: `Memahami, mengaplikasikan, dan bernalar yang lebih tinggi untuk menyelesaikan permasalahan terkait ${cakupanItem}.`
                                        });
                                      }}
                                      title={cakupanItem}
                                      className={`px-2.5 py-1 text-[11px] rounded-md transition-all text-left flex items-center gap-1.5 ${
                                        isSelected
                                          ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                                          : 'bg-gray-50 text-gray-700 border border-gray-200 hover:border-emerald-400 hover:bg-emerald-50/50'
                                      }`}
                                    >
                                      {isSelected && <Check size={11} className="shrink-0" />}
                                      <span>{cakupanItem}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* TKA Literasi Bahasa Inggris Helper */}
                  {/* Disembunyikan: Matriks Asesmen diterapkan otomatis oleh Model AI di belakang layar */}
                  {false && formData.tipeUjian === 'Other' && formData.subTipeUjian === 'TKA Literasi Bahasa Inggris' && (() => {
                    const currentIng = getTKABahasaInggrisConfig(formData.jenjang);
                    return (
                      <div className="p-4 rounded-xl bg-gradient-to-r from-purple-50/80 to-violet-50/50 border border-purple-100 flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Globe size={16} className="text-purple-600" />
                            <span className="text-xs font-bold text-purple-900">Matriks Asesmen {currentIng.nama}</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 text-[10px]">
                            <span className="bg-white/80 text-purple-700 font-semibold px-2 py-0.5 rounded border border-purple-200">CEFR: B1 (250–350w) & A2 (200–300w)</span>
                            <span className="bg-white/80 text-purple-700 font-semibold px-2 py-0.5 rounded border border-purple-200">Descriptive, Recount, Narrative, Procedure, Exposition</span>
                          </div>
                        </div>
                        
                        <p className="text-[11px] text-gray-600">
                          Klik subkompetensi di bawah untuk mengisi Materi dan Indikator secara otomatis sesuai standar resmi {currentIng.nama}:
                        </p>

                        <div className="space-y-2.5">
                          {currentIng.matriksAsesmen.map((grp, gIdx) => (
                            <div key={gIdx} className="bg-white/90 p-2.5 rounded-lg border border-purple-100/70 shadow-2xs">
                              <span className="text-[11px] font-bold text-purple-900 block mb-1.5">
                                {gIdx + 1}. {grp.kompetensi}
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {grp.subkompetensiList.map((sub, sIdx) => {
                                  const isSelected = formData.indikator === sub.subkompetensi;
                                  return (
                                    <button
                                      key={sIdx}
                                      type="button"
                                      onClick={() => {
                                        setFormData({
                                          ...formData,
                                          materi: sub.materiDefault || sub.ringkasan,
                                          indikator: sub.subkompetensi
                                        });
                                      }}
                                      title={sub.subkompetensi}
                                      className={`px-2.5 py-1 text-[11px] rounded-md transition-all text-left flex items-center gap-1.5 ${
                                        isSelected
                                          ? 'bg-purple-600 text-white font-semibold shadow-xs'
                                          : 'bg-gray-50 text-gray-700 border border-gray-200 hover:border-purple-400 hover:bg-purple-50/50'
                                      }`}
                                    >
                                      {isSelected && <Check size={11} className="shrink-0" />}
                                      <span>{sub.ringkasan}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wider">Capaian Pembelajaran (Otomatis)</label>
                    <div className="p-3 bg-gray-50 rounded-lg text-xs text-gray-700 h-24 overflow-y-auto border border-gray-300">
                      {getCP()}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wider">Materi Esensial / Konteks</label>
                    <AIAssistedInput type="text"
                      value={formData.materi}
                      onChange={e => setFormData({...formData, materi: e.target.value})}
                      placeholder={formData.tipeUjian === 'Other' && ['TKA Literasi', 'TKA Numerasi', 'TKA Literasi Bahasa Inggris', 'TKA Mata Pelajaran Pilihan'].includes(formData.subTipeUjian) ? 'Kosongkan agar Model AI memilih otomatis dari standar resmi' : 'Contoh: Pecahan, Ekosistem, dll.'}
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-gray-50 text-gray-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                    />
                  </div>

                  <div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wider">Indikator Asesmen</label>
                      <AIAssistedTextarea value={formData.indikator}
                        onChange={e => setFormData({...formData, indikator: e.target.value})}
                        placeholder={formData.tipeUjian === 'Other' && ['TKA Literasi', 'TKA Numerasi', 'TKA Literasi Bahasa Inggris', 'TKA Mata Pelajaran Pilihan'].includes(formData.subTipeUjian) ? 'Kosongkan agar Model AI memilih otomatis dari standar resmi' : 'Contoh: Murid dapat menganalisis...'}
                        className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-gray-50 text-gray-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all h-24" />
                    </div>
                  </div>
                </div></div>

                {/* Section 3: Struktur & Level Kognitif */}
                <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col gap-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
                    <h3 className="font-bold text-gray-800 text-sm">3. Struktur & Level Kognitif</h3>
                    <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${isPrivileged ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>
                      {isPrivileged
                        ? 'Mode Admin: Jumlah Soal & Gambar Bebas (All-in-One)'
                        : `Paket ${tierLimits.label}: Maks. ${tierLimits.maxSoal} Soal & ${tierLimits.maxGambar} Gambar`}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                    
                    {/* Kolom Kiri: Bentuk Soal */}
                    <div className="flex flex-col gap-5">
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider">Bentuk Soal & Kuota Gambar</label>
                          <span className="text-[10px] text-gray-500">Isi Jml Soal & 🖼️ Jml Gambar</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {['Pilihan Ganda', 'Pilihan Ganda Kompleks', 'Benar Salah', 'Menjodohkan', 'Isian Singkat', 'Uraian', 'Essay', 'Kombinasi'].map(bentuk => (
                          <div key={bentuk} className="flex flex-col gap-2">
                            <label className="flex items-center gap-3 cursor-pointer bg-gray-50 p-2.5 rounded-lg border border-gray-200 hover:border-blue-300 transition-all min-h-[46px]">
                              <input
                                type="checkbox"
                                checked={formData.bentukSoal.includes(bentuk)}
                                onChange={() => handleBentukSoalChange(bentuk)}
                                className="w-4 h-4 rounded border-slate-600 text-blue-600 focus:ring-blue-500 focus:ring-offset-white bg-white flex-shrink-0"
                              />
                              <span className="text-[11px] text-gray-700 leading-tight">{bentuk}</span>
                            </label>
                            {formData.bentukSoal.includes(bentuk) && bentuk !== 'Kombinasi' && (
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <span className="block text-[9px] font-semibold text-gray-500 mb-0.5">Jml Soal</span>
                                  <input 
                                    type="number" 
                                    min="1" 
                                    value={formData.jumlahSoalPerBentuk[bentuk] || ''} 
                                    onChange={e => {
                                      const newSoalVal = parseInt(e.target.value) || 0;
                                      const nextSoalMap = { ...formData.jumlahSoalPerBentuk, [bentuk]: newSoalVal };
                                      const currentImgVal = formData.jumlahGambarPerBentuk?.[bentuk] || 0;
                                      const nextImgMap = {
                                        ...(formData.jumlahGambarPerBentuk || {}),
                                        [bentuk]: Math.min(currentImgVal, newSoalVal)
                                      };
                                      const totalImg = formData.bentukSoal.reduce((acc, b) => acc + Math.min(nextSoalMap[b] || 0, nextImgMap[b] || 0), 0);
                                      setFormData({
                                        ...formData,
                                        jumlahSoalPerBentuk: nextSoalMap,
                                        jumlahGambarPerBentuk: nextImgMap,
                                        terdapatSoalBergambar: totalImg > 0,
                                        jumlahSoalBergambar: totalImg
                                      });
                                    }}
                                    placeholder="Soal"
                                    className="w-full p-2 text-xs border border-gray-300 rounded-lg bg-gray-50 text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" 
                                  />
                                </div>
                                <div>
                                  <span className="block text-[9px] font-semibold text-indigo-600 mb-0.5">🖼️ Jml Gambar</span>
                                  <input 
                                    type="number" 
                                    min="0" 
                                    max={formData.jumlahSoalPerBentuk[bentuk] || 0}
                                    value={formData.jumlahGambarPerBentuk?.[bentuk] ?? 0} 
                                    onChange={e => {
                                      const maxSoal = formData.jumlahSoalPerBentuk[bentuk] || 0;
                                      const rawVal = parseInt(e.target.value) || 0;
                                      const clampedVal = Math.max(0, Math.min(rawVal, maxSoal));
                                      const nextImgMap = { ...(formData.jumlahGambarPerBentuk || {}), [bentuk]: clampedVal };
                                      const totalImg = formData.bentukSoal.reduce((acc, b) => acc + Math.min(formData.jumlahSoalPerBentuk[b] || 0, nextImgMap[b] || 0), 0);
                                      setFormData({
                                        ...formData,
                                        jumlahGambarPerBentuk: nextImgMap,
                                        terdapatSoalBergambar: totalImg > 0,
                                        jumlahSoalBergambar: totalImg
                                      });
                                    }} 
                                    placeholder="Gambar"
                                    title="Jumlah soal bergambar untuk bentuk soal ini"
                                    className="w-full p-2 text-xs border border-indigo-200 rounded-lg bg-indigo-50/40 text-gray-900 focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all" 
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                        </div>
                      </div>

                      {formData.bentukSoal.includes('Kombinasi') && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wider">Total Jumlah Soal (Kombinasi)</label>
                            <input
                              type="number"
                              min="1"
                              max="100"
                              value={formData.jumlahSoalTotal}
                              onChange={e => {
                                const val = parseInt(e.target.value) || 1;
                                const clampedImg = Math.min(formData.jumlahSoalBergambar || 0, val);
                                setFormData({
                                  ...formData,
                                  jumlahSoalTotal: val,
                                  jumlahSoalBergambar: clampedImg,
                                  terdapatSoalBergambar: clampedImg > 0
                                });
                              }}
                              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-gray-50 text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-indigo-600 mb-1 uppercase tracking-wider">🖼️ Total Soal Bergambar</label>
                            <input
                              type="number"
                              min="0"
                              max={formData.jumlahSoalTotal}
                              value={formData.jumlahSoalBergambar || 0}
                              onChange={e => {
                                const val = Math.max(0, Math.min(parseInt(e.target.value) || 0, formData.jumlahSoalTotal));
                                setFormData({
                                  ...formData,
                                  jumlahSoalBergambar: val,
                                  terdapatSoalBergambar: val > 0
                                });
                              }}
                              className="w-full p-2.5 border border-indigo-200 rounded-lg text-sm bg-indigo-50/40 text-gray-900 focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Kolom Kanan: Taksonomi & Level */}
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-2 uppercase tracking-wider">Kerangka Taksonomi</label>
                      <div className="flex bg-slate-50 p-1 rounded-full border border-slate-100 mb-4 w-full">
                        <button
                          type="button"
                          onClick={() => {
                            setFormData({
                              ...formData, 
                              kerangkaTaksonomi: 'Bloom', 
                              levelKognitif: ['C2 - Memahami', 'C3 - Mengaplikasikan']
                            });
                          }}
                          className={`flex-1 py-2 text-xs font-bold rounded-full transition-all ${formData.kerangkaTaksonomi === 'Bloom' ? 'bg-white text-indigo-900 shadow-sm border border-slate-200' : 'text-indigo-800/70 hover:text-indigo-900 hover:bg-white/50'}`}
                        >
                          Taksonomi Bloom
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFormData({
                              ...formData, 
                              kerangkaTaksonomi: 'TKA', 
                              levelKognitif: ['Level 1 - Pengetahuan & Pemahaman', 'Level 2 - Aplikasi', 'Level 3 - Penalaran']
                            });
                          }}
                          className={`flex-1 py-2 text-xs font-bold rounded-full transition-all ${formData.kerangkaTaksonomi === 'TKA' ? 'bg-white text-indigo-900 shadow-sm border border-slate-200' : 'text-indigo-800/70 hover:text-indigo-900 hover:bg-white/50'}`}
                        >
                          Standar TKA
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFormData({
                              ...formData, 
                              kerangkaTaksonomi: 'SOLO', 
                              levelKognitif: ['Multi-struktural', 'Relasional']
                            });
                          }}
                          className={`flex-1 py-2 text-xs font-bold rounded-full transition-all ${formData.kerangkaTaksonomi === 'SOLO' ? 'bg-white text-indigo-900 shadow-sm border border-slate-200' : 'text-indigo-800/70 hover:text-indigo-900 hover:bg-white/50'}`}
                        >
                          Taksonomi SOLO
                        </button>
                      </div>

                      <label className="block text-[10px] font-semibold text-gray-500 mb-2 uppercase tracking-wider">Level Yang Digunakan</label>
                      <div className="flex flex-wrap gap-2">
                        {(formData.kerangkaTaksonomi === 'Bloom' 
                          ? ['C1 - Mengingat', 'C2 - Memahami', 'C3 - Mengaplikasikan', 'C4 - Menganalisis', 'C5 - Mengevaluasi', 'C6 - Mencipta', 'HOTS', 'Kombinasi']
                          : formData.kerangkaTaksonomi === 'TKA'
                          ? ['Level 1 - Pengetahuan & Pemahaman', 'Level 2 - Aplikasi', 'Level 3 - Penalaran', 'Kombinasi']
                          : ['Pra-struktural', 'Uni-struktural', 'Multi-struktural', 'Relasional', 'Abstrak Diperluas']
                        ).map(lvl => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => handleLevelKognitifChange(lvl)}
                            className={`px-3 py-1.5 text-[11px] font-bold rounded-full border transition-all ${formData.levelKognitif.includes(lvl) ? 'bg-indigo-50 border-indigo-200 text-indigo-900 shadow-sm' : 'bg-white border-slate-200 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/50'}`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>

                    <label className="block text-[10px] font-semibold text-gray-500 mt-5 mb-2 uppercase tracking-wider">Referensi Materi (Opsional)</label>
                    <label
                      onDragOver={e => e.preventDefault()}
                      onDrop={e => { e.preventDefault(); handleReferenceFiles(e.dataTransfer.files); }}
                      className="flex flex-col items-center justify-center gap-1 p-4 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 hover:border-indigo-300 hover:bg-indigo-50/40 cursor-pointer transition-all text-center"
                    >
                      <input
                        type="file"
                        multiple
                        accept={REF_ACCEPT}
                        className="hidden"
                        onChange={e => { handleReferenceFiles(e.target.files); e.target.value = ''; }}
                      />
                      {isReadingRef ? <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" /> : <FileText className="w-5 h-5 text-indigo-500" />}
                      <span className="text-xs font-semibold text-slate-700">{isReadingRef ? 'Membaca file...' : 'Klik atau seret file ke sini'}</span>
                      <span className="text-[10px] text-slate-500">JPG, PNG, PDF, Word (.docx), Excel (.xlsx), TXT · maks {REF_MAX_FILES} file · 5 MB/file</span>
                    </label>
                    {refError && <p className="text-[11px] text-red-600 mt-2">{refError}</p>}
                    {referenceFiles.length > 0 && (
                      <div className="mt-3 space-y-2">
                        <p className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 font-medium">
                          Mode Prioritas Lampiran aktif: CP bawaan dilewati dan soal diturunkan langsung dari isi dokumen lampiran.
                        </p>
                        <ul className="flex flex-col gap-2">
                          {referenceFiles.map(f => (
                            <li key={f.id} className="flex items-center justify-between gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-700">
                              <div className="min-w-0 flex items-center gap-2">
                                <span className="truncate font-medium">{f.name}</span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 flex-shrink-0">
                                  {f.kind === 'image' ? 'Gambar' : `${(f.text?.length || 0).toLocaleString('id-ID')} kar.${f.truncated ? ' (potong)' : ''}`}
                                </span>
                              </div>
                              <button type="button" onClick={() => setReferenceFiles(prev => prev.filter(x => x.id !== f.id))} className="text-slate-400 hover:text-red-500 flex-shrink-0" aria-label={`Hapus ${f.name}`}>
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
                </div>

                {/* Section 4: Opsi Tambahan */}
                <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                  <h3 className="font-bold text-gray-800 text-sm border-b border-gray-100 pb-2 mb-4">4. Opsi Tambahan</h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Opsi Inklusi */}
                    <div className="flex flex-col gap-3">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={formData.hasInklusi}
                          onChange={(e) => setFormData({...formData, hasInklusi: e.target.checked})}
                          className="w-4 h-4 rounded border-slate-600 text-blue-600 focus:ring-blue-500 focus:ring-offset-white bg-white"
                        />
                        <span className="text-sm font-medium text-gray-700">Terdapat Murid Berkebutuhan Khusus (Inklusi)</span>
                      </label>
                      
                      {formData.hasInklusi && (
                        <div className="pl-7 animate-in fade-in duration-200">
                          <label className="block text-[10px] font-semibold text-gray-500 mb-1 uppercase tracking-wider">Jumlah Murid Inklusi</label>
                          <input 
                            type="number" 
                            min="1" 
                            className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-gray-50 text-gray-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                            placeholder="Masukkan jumlah murid inklusi..."
                            value={formData.jumlahInklusi === 0 ? "" : formData.jumlahInklusi}
                            onChange={(e) => setFormData({...formData, jumlahInklusi: parseInt(e.target.value) || 0})}
                          />
                        </div>
                      )}
                    </div>

                    {/* Opsi Gambar */}
                    <div className="flex flex-col gap-3">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={formData.terdapatSoalBergambar}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            if (!checked) {
                              const resetImgMap: Record<string, number> = {};
                              formData.bentukSoal.forEach(b => { resetImgMap[b] = 0; });
                              setFormData({
                                ...formData,
                                terdapatSoalBergambar: false,
                                jumlahSoalBergambar: 0,
                                jumlahGambarPerBentuk: resetImgMap
                              });
                            } else {
                              if (formData.bentukSoal.includes('Kombinasi')) {
                                const defImg = formData.jumlahSoalBergambar > 0 ? formData.jumlahSoalBergambar : Math.min(2, formData.jumlahSoalTotal || 1);
                                setFormData({
                                  ...formData,
                                  terdapatSoalBergambar: true,
                                  jumlahSoalBergambar: defImg
                                });
                              } else {
                                const nextImgMap = { ...(formData.jumlahGambarPerBentuk || {}) };
                                let totalImg = formData.bentukSoal.reduce((acc, b) => acc + (nextImgMap[b] || 0), 0);
                                if (totalImg === 0) {
                                  formData.bentukSoal.forEach(b => {
                                    if ((formData.jumlahSoalPerBentuk[b] || 0) > 0) {
                                      nextImgMap[b] = 1;
                                    }
                                  });
                                  totalImg = formData.bentukSoal.reduce((acc, b) => acc + (nextImgMap[b] || 0), 0);
                                }
                                setFormData({
                                  ...formData,
                                  terdapatSoalBergambar: true,
                                  jumlahGambarPerBentuk: nextImgMap,
                                  jumlahSoalBergambar: totalImg
                                });
                              }
                            }
                          }}
                          className="w-4 h-4 rounded border-slate-600 text-blue-600 focus:ring-blue-500 focus:ring-offset-white bg-white"
                        />
                        <span className="text-sm font-medium text-gray-700">Terdapat Soal Bergambar</span>
                      </label>
                      
                      {formData.terdapatSoalBergambar && (
                        <div className="pl-7 space-y-3 animate-in fade-in duration-200">
                          {formData.bentukSoal.includes('Kombinasi') ? (
                            <>
                              <label className="block text-[10px] font-semibold text-gray-500 mb-1 uppercase tracking-wider">Total Soal Bergambar (Kombinasi)</label>
                              <input 
                                type="number" 
                                min="1" 
                                max={formData.jumlahSoalTotal || 50} 
                                className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-gray-50 text-gray-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" 
                                placeholder="Masukkan jumlah soal bergambar..."
                                value={formData.jumlahSoalBergambar === 0 ? "" : formData.jumlahSoalBergambar}
                                onChange={(e) => {
                                  const val = Math.max(0, Math.min(parseInt(e.target.value) || 0, formData.jumlahSoalTotal || 50));
                                  setFormData({...formData, jumlahSoalBergambar: val, terdapatSoalBergambar: val > 0});
                                }}
                              />
                            </>
                          ) : (
                            <div className="p-2.5 bg-indigo-50/70 border border-indigo-200 rounded-lg text-xs text-indigo-900">
                              <span className="font-bold">Total Akumulasi: {formData.jumlahSoalBergambar} soal bergambar</span>
                              <span className="block text-[11px] text-indigo-700 mt-0.5">Gambar disebar acak-proporsional pada masing-masing bentuk soal yang diatur di bagian <b>3. Bentuk Soal</b>.</span>
                            </div>
                          )}

                          <div>
                            <label className="block text-[10px] font-semibold text-gray-500 mb-1.5 uppercase tracking-wider">Gaya Ilustrasi Gambar</label>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => setFormData({ ...formData, gayaGambar: 'berwarna' })}
                                className={`py-2 px-3 rounded-lg text-xs font-bold border transition-all ${(formData.gayaGambar || 'berwarna') === 'berwarna' ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}
                              >
                                🎨 Berwarna
                              </button>
                              <button
                                type="button"
                                onClick={() => setFormData({ ...formData, gayaGambar: 'hitam-putih' })}
                                className={`py-2 px-3 rounded-lg text-xs font-bold border transition-all ${formData.gayaGambar === 'hitam-putih' ? 'bg-slate-800 text-white border-slate-800 shadow-sm' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}
                              >
                                ⚫ Hitam-Putih (Hemat Tinta)
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="pt-2 border-t border-gray-100">
                        <label className="block text-[10px] font-semibold text-gray-500 mb-1.5 uppercase tracking-wider">Tata Letak Cetak Naskah (Hemat Kertas)</label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData, layoutCetak: '1-kolom' })}
                            className={`py-2 px-3 rounded-lg text-xs font-bold border transition-all ${(formData.layoutCetak || '1-kolom') === '1-kolom' ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}
                          >
                            📄 1 Kolom Padat
                          </button>
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData, layoutCetak: '2-kolom' })}
                            className={`py-2 px-3 rounded-lg text-xs font-bold border transition-all ${formData.layoutCetak === '2-kolom' ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}
                          >
                            📰 2 Kolom (Hemat Kertas)
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Section 5: Tips */}
                {formData.tipeUjian === 'Olimpiade' ? (
                  <div className="bg-amber-50/60 rounded-xl p-4 border border-amber-200 relative overflow-hidden shadow-sm flex flex-col md:flex-row gap-6 justify-between">
                    <div className="flex-1">
                      <h3 className="text-sm font-bold text-amber-800 flex items-center gap-2 mb-2 relative z-10">
                        <Lightbulb size={16} className="text-amber-600" /> Tips Standar Olimpiade Sains & Matematika
                      </h3>
                      <ul className="text-[11px] text-gray-700 space-y-1 pl-4 list-disc relative z-10 leading-tight">
                        <li>Fokus pada penalaran non-rutin, struktur invarian, dan kondisi batas</li>
                        <li>Format Pilihan Ganda (SASMO/AMC) atau Isian Singkat (AIME Integer 0–999)</li>
                        <li>Dilarang rumus instan satu baris (Anti Plug-and-Chug Mandate)</li>
                        <li>Taraf kompetisi saat ini: <strong>{formData.tarafOlimpiade || 'Kabupaten (OSN-K / SASMO)'}</strong></li>
                      </ul>
                    </div>
                    
                    <div className="flex-1">
                      <h3 className="text-sm font-bold text-red-600 flex items-center gap-2 mb-2 relative z-10">
                        <AlertTriangle size={16} /> Hindari dalam Soal Olimpiade
                      </h3>
                      <ul className="text-[11px] text-gray-700 space-y-1 pl-4 list-disc relative z-10 leading-tight">
                        <li>Soal hafalan rumus atau definisi buku teks langsung</li>
                        <li>Pengecoh acak tanpa jebakan miskonsepsi/off-by-one</li>
                        <li>Pembahasan singkat tanpa pembuktian formal & teorema kunci</li>
                      </ul>
                    </div>
                  </div>
                ) : (
                  <div className="bg-blue-50/50 rounded-xl p-4 border border-blue-100 relative overflow-hidden shadow-sm flex flex-col md:flex-row gap-6 justify-between">
                    <div className="flex-1">
                      <h3 className="text-sm font-bold text-blue-600 flex items-center gap-2 mb-2 relative z-10">
                        <Lightbulb size={16} /> Tips Menyusun Kisi-Kisi
                      </h3>
                      <ul className="text-[11px] text-gray-700 space-y-1 pl-4 list-disc relative z-10 leading-tight">
                        <li>Selaraskan dengan CP &rarr; ATP &rarr; TP</li>
                        <li>Gunakan indikator yang mencerminkan proses berpikir tingkat tinggi (HOTS)</li>
                        <li>Kaitkan soal dengan konteks nyata (meaningful learning)</li>
                        <li>Variasikan level kognitif (tidak hanya mengingat)</li>
                      </ul>
                    </div>
                    
                    <div className="flex-1">
                      <h3 className="text-sm font-bold text-red-500 flex items-center gap-2 mb-2 relative z-10">
                        <AlertTriangle size={16} /> Hindari Kesalahan Umum
                      </h3>
                      <ul className="text-[11px] text-gray-700 space-y-1 pl-4 list-disc relative z-10 leading-tight">
                        <li>Indikator hanya pada level mengingat (C1)</li>
                        <li>Tidak mencerminkan pembelajaran kontekstual</li>
                        <li>Soal tidak mengukur pemahaman mendalam</li>
                        <li>Distribusi level kognitif tidak seimbang</li>
                      </ul>
                    </div>
                  </div>
                )}
          </div>

          <div className="grid grid-cols-2 gap-4 mt-2">
            <ModelSelector modality="text" label="Model Teks AI" value={selectedModel} onChange={setSelectedModel} disabled={isGenerating} />
            <ModelSelector modality="image" label="Model Gambar AI" value={selectedImageModel} onChange={setSelectedImageModel} disabled={isGenerating} />
          </div>
          
          <div className="flex flex-wrap gap-2 mt-4 w-full">
            <button 
              onClick={saveProgress}
              className="px-4 py-3 bg-gray-100 hover:bg-gray-200 text-black rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"
              title="Simpan Progress"
            >
              <Save size={18} /> Simpan
            </button>
            <button 
              onClick={resetProgress}
              className="px-4 py-3 bg-red-100 hover:bg-red-200 text-black rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"
              title="Reset Data"
            >
              <Trash2 size={18} /> Reset
            </button>
            <button
              onClick={() => generateContent(activeSubTab === 'kisi-kisi' ? 'kisi-kisi' : 'soal')}
              disabled={isGenerating || !!isGeneratingSubTab}
              className={`flex-1 py-4 text-white rounded-xl font-bold text-lg transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 ${
                isGenerating ? 'bg-slate-400' : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-90'
              }`}
            >
              {isGenerating ? <Loader2 size={20} className="animate-spin" /> : <Sparkles size={20} />}
              {isGenerating && batchProgress
                ? batchProgress
                : `Generate ${activeSubTab === 'kisi-kisi' ? 'Kisi-kisi' : (isPrivileged ? 'Soal Lengkap' : 'Naskah Soal')}`}
            </button>
          </div>

          {/* Result Section (Bottom Panel) */}
          <div className="w-full flex flex-col h-[800px]">
            <div className="bg-white rounded-t-2xl border-x border-t border-gray-200 p-2 flex gap-2 relative overflow-hidden flex-wrap">
              <button
                onClick={() => setActiveSubTab('kisi-kisi')}
                className={`flex-1 min-w-[120px] py-3 px-2 rounded-xl text-[11px] lg:text-sm font-bold transition-all relative z-10 ${activeSubTab === 'kisi-kisi' ? 'bg-blue-100 text-blue-600 border border-blue-200 shadow-sm' : 'text-gray-600 hover:bg-gray-100'}`}
              >
                Kisi-kisi
              </button>
              <button
                onClick={() => setActiveSubTab('naskah')}
                className={`flex-1 min-w-[120px] py-3 px-2 rounded-xl text-[11px] lg:text-sm font-bold transition-all relative z-10 ${activeSubTab === 'naskah' ? 'bg-indigo-100 text-indigo-600 border border-indigo-200 shadow-sm' : 'text-gray-600 hover:bg-gray-100'}`}
              >
                Naskah Soal
              </button>
              <button
                onClick={() => setActiveSubTab('kunci')}
                className={`flex-1 min-w-[120px] py-3 px-2 rounded-xl text-[11px] lg:text-sm font-bold transition-all relative z-10 ${activeSubTab === 'kunci' ? 'bg-emerald-100 text-emerald-600 border border-emerald-200 shadow-sm' : 'text-gray-600 hover:bg-gray-100'}`}
              >
                Kunci & Bahas
              </button>
              <button
                onClick={() => setActiveSubTab('kartu')}
                className={`flex-1 min-w-[120px] py-3 px-2 rounded-xl text-[11px] lg:text-sm font-bold transition-all relative z-10 ${activeSubTab === 'kartu' ? 'bg-amber-100 text-amber-600 border border-amber-200 shadow-sm' : 'text-gray-600 hover:bg-gray-100'}`}
              >
                Kartu Soal
              </button>
              <button
                onClick={() => setActiveSubTab('live-quiz')}
                className={`flex-1 min-w-[120px] py-3 px-2 rounded-xl text-[11px] lg:text-sm font-bold transition-all relative z-10 ${activeSubTab === 'live-quiz' ? 'bg-purple-100 text-purple-600 border border-purple-200 shadow-sm' : 'text-gray-600 hover:bg-gray-100'}`}
              >
                Live Quiz
              </button>
            </div>

            <div className="bg-white border border-gray-200 rounded-b-2xl p-6 flex-1 overflow-y-auto relative">
              {error && (
                <div className="mb-4 p-4 bg-red-900/30 text-red-400 rounded-xl text-sm border border-red-900/50 flex items-start gap-3">
                  <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                  <p>{error}</p>
                </div>
              )}

              <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-6">
                <h2 className="text-lg font-bold text-gray-900 tracking-wide shrink-0">
                  Pratinjau {activeSubTab === 'kisi-kisi' ? 'Kisi-kisi' : activeSubTab === 'naskah' ? 'Naskah Soal' : activeSubTab === 'kunci' ? 'Kunci Jawaban' : 'Kartu Soal'}
                </h2>
                <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-3 w-full xl:w-auto">
                  {activeSubTab === 'naskah' && resultSoal && (
                    <div className="inline-flex rounded-lg border border-gray-300 bg-gray-50 p-0.5 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, layoutCetak: '1-kolom' })}
                        className={`px-2.5 py-1.5 rounded-md transition-all ${(formData.layoutCetak || '1-kolom') === '1-kolom' ? 'bg-white text-blue-700 shadow-sm font-bold' : 'text-gray-600 hover:text-gray-900'}`}
                        title="Cetak 1 Kolom Padat"
                      >
                        1 Kolom Padat
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, layoutCetak: '2-kolom' })}
                        className={`px-2.5 py-1.5 rounded-md transition-all ${formData.layoutCetak === '2-kolom' ? 'bg-white text-blue-700 shadow-sm font-bold' : 'text-gray-600 hover:text-gray-900'}`}
                        title="Cetak 2 Kolom Hemat Kertas"
                      >
                        2 Kolom Hemat
                      </button>
                    </div>
                  )}
                  {((activeSubTab === 'kisi-kisi' && resultKisiKisi) || (activeSubTab !== 'kisi-kisi' && activeSubTab !== 'live-quiz' && resultSoal)) && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const docType = activeSubTab as 'kisi-kisi' | 'naskah' | 'kunci' | 'kartu';
                          const html = docType === 'kisi-kisi' ? renderKisiKisiPrint() : renderSoalPrint(docType);
                          if (!html) return;
                          exportHtmlToDocx(html, `${docType}_${formData.mapel || 'soal'}`, {
                            title: `${docType.toUpperCase()} - ${formData.mapel || 'Asesmen'}`,
                            profile,
                          });
                          toast.success(`File Word (${docType}.docx) berhasil diunduh!`);
                        }}
                        className="px-4 py-2 bg-[#2b579a] text-white rounded-lg text-sm font-bold hover:bg-blue-900 transition-colors flex items-center gap-2 shadow-sm"
                      >
                        <FileText size={16} /> Unduh Word (.docx)
                      </button>
                      <button
                        onClick={() => handlePrintClick(activeSubTab as 'kisi-kisi' | 'naskah' | 'kunci' | 'kartu')}
                        className="px-4 py-2 bg-gray-100 text-gray-900 border border-gray-300 rounded-lg text-sm font-bold hover:bg-slate-200 transition-colors flex items-center gap-2"
                      >
                        <Printer size={16} /> Cetak
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {(resultKisiKisi || resultSoal) && activeSubTab !== 'live-quiz' && (
                <div className="mb-4">
                  <RegulasiBadge
                    mapel={formData.mapel}
                    extraCitations={
                      formData.tipeUjian === 'Other'
                        ? ['Permendikdasmen No. 9/2025 (TKA)', 'Perka BSKAP 045 & 047/2025']
                        : undefined
                    }
                  />
                </div>
              )}

              {activeSubTab === 'kisi-kisi' && (
                resultKisiKisi ? (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="bg-gray-100 p-4 rounded-xl border border-gray-300">
                      <p className="text-sm font-bold text-blue-600 mb-1 uppercase tracking-wider">Tujuan Pembelajaran:</p>
                      <p className="text-sm text-gray-700">{resultKisiKisi.tujuanPembelajaran}</p>
                    </div>
                    <div className="overflow-x-auto rounded-xl border border-gray-300">
                      <table className="w-full text-sm text-left border-collapse">
                        <thead className="bg-gray-100 text-gray-700">
                          <tr>
                            <th className="border-b border-gray-300 p-3 font-semibold">No</th>
                            <th className="border-b border-gray-300 p-3 font-semibold">Elemen</th>
                            <th className="border-b border-gray-300 p-3 font-semibold">Tujuan Pembelajaran</th>
                            <th className="border-b border-gray-300 p-3 font-semibold">Materi</th>
                            <th className="border-b border-gray-300 p-3 font-semibold text-center">Level Kognitif</th>
                            <th className="border-b border-gray-300 p-3 font-semibold">Indikator Soal</th>
                            <th className="border-b border-gray-300 p-3 font-semibold text-center">Jenis Soal</th>
                            <th className="border-b border-gray-300 p-3 font-semibold text-center">No Soal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {resultKisiKisi.kisiKisi?.map((k: any, i: number) => (
                            <tr key={i} className="hover:bg-gray-100 transition-colors">
                              <td className="p-3 text-center text-gray-600">{i + 1}</td>
                              <td className="p-3 text-gray-700">{k.elemen}</td>
                              <td className="p-3 text-gray-700">{k.tujuanPembelajaran}</td>
                              <td className="p-3 text-gray-700">{k.materi}</td>
                              <td className="p-3 text-center text-blue-600 font-medium">{k.levelKognitif}</td>
                              <td className="p-3 text-gray-700">{k.indikatorSoal}</td>
                              <td className="p-3 text-center text-indigo-600 font-medium">{k.jenisSoal}</td>
                              <td className="p-3 text-center text-gray-600">{k.noSoal}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-gray-500">
                    <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4 border border-gray-300">
                      <List size={32} className="text-slate-600" />
                    </div>
                    <p className="text-sm">Klik Generate untuk membuat Kisi-kisi Soal</p>
                  </div>
                )
              )}

              {activeSubTab === 'naskah' && (
                resultSoal && resultSoal.soalList ? (() => {
                  const isEnglishUI = isEnglishAssessment({
                    mapel: resultSoal.meta?.mapel,
                    tipeUjian: resultSoal.meta?.tipeUjian,
                    subTipeUjian: resultSoal.meta?.subTipeUjian,
                    mapelPilihanTKA: resultSoal.meta?.mapelPilihanTKA,
                  });
                  return (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <h3 className="font-bold text-indigo-600 text-lg border-b border-indigo-200 pb-2 mb-4 mt-8">A. NASKAH SOAL (REGULER)</h3>
                    {resultSoal.soalList.map((s: any, i: number) => (
                      <React.Fragment key={i}>
                      {s.stimulusId && (i === 0 || resultSoal.soalList[i - 1]?.stimulusId !== s.stimulusId) && (() => {
                        const st = (resultSoal.stimulusList || []).find((x: any) => x.id === s.stimulusId);
                        if (!st) return null;
                        const nums = resultSoal.soalList.filter((x: any) => x.stimulusId === s.stimulusId).map((x: any) => x.no);
                        const rentang = nums.length > 1 ? `${nums[0]}–${nums[nums.length - 1]}` : `${nums[0] || ''}`;
                        return (
                          <div className="p-5 border border-amber-200 bg-amber-50/40 rounded-xl">
                            <p className="text-sm font-bold text-gray-800 mb-2">
                              {isEnglishUI ? `Read the following text to answer questions number ${rentang}.` : `Bacalah teks berikut untuk menjawab soal nomor ${rentang}.`}
                            </p>
                            <h4 className="text-center font-bold text-gray-900 text-base mb-3">{st.judul}</h4>
                            <div className="flow-root">
                              {(st.gambarDeskripsi || st.gambarUrl) && (
                                <div className="sm:float-right sm:ml-4 mb-3 sm:w-[48%]">
                                  {st.gambarUrl ? (
                                    <div className="relative group">
                                      <img src={st.gambarUrl} alt={st.judul || 'Ilustrasi stimulus'} className="w-full h-auto rounded-lg border border-gray-300 shadow-sm bg-white" />
                                      <button
                                        onClick={() => handleGenerateImageForStimulus(st.id)}
                                        disabled={generatingStimulusId === st.id}
                                        className="absolute top-2 right-2 bg-black/60 hover:bg-black text-white p-1.5 rounded-full text-xs font-bold transition-all opacity-0 group-hover:opacity-100 flex items-center justify-center min-w-[28px] min-h-[28px]"
                                        title="Regenerate Ilustrasi (1 Token)"
                                      >
                                        {generatingStimulusId === st.id ? <Loader2 className="w-3.5 h-3.5 animate-spin text-white" /> : <span>🔄</span>}
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="p-3 bg-white border border-amber-300 rounded-lg shadow-sm space-y-2">
                                      <div className="flex items-center justify-between text-xs font-semibold text-amber-900">
                                        <span>🎨 Deskripsi Ilustrasi Stimulus</span>
                                        <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-medium">1 Token</span>
                                      </div>
                                      <textarea
                                        rows={2}
                                        value={st.gambarDeskripsi || ''}
                                        onChange={(e) => updateStimulusDeskripsi(st.id, e.target.value)}
                                        placeholder="Sunting deskripsi visual stimulus sebelum generate..."
                                        className="w-full text-xs p-2 border border-gray-300 rounded focus:ring-1 focus:ring-amber-500 bg-amber-50/30 text-gray-800"
                                      />
                                      <button
                                        onClick={() => handleGenerateImageForStimulus(st.id)}
                                        disabled={generatingStimulusId === st.id}
                                        className="w-full py-1.5 bg-amber-600 hover:bg-amber-700 disabled:bg-amber-300 text-white rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm"
                                      >
                                        {generatingStimulusId === st.id ? (
                                          <>
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            <span>Memproses Gambar...</span>
                                          </>
                                        ) : (
                                          <>
                                            <ImageIcon className="w-3.5 h-3.5" />
                                            <span>Buat Gambar Stimulus (1 Token)</span>
                                          </>
                                        )}
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                              <div className="text-sm text-gray-800 whitespace-pre-wrap text-justify leading-relaxed">{st.teks}</div>
                            </div>
                          </div>
                        );
                      })()}
                      <div className="p-5 border border-gray-200 bg-gray-100/30 rounded-xl animate-in fade-in duration-200">
                        <p className="font-medium text-gray-900 mb-4 flex gap-3">
                          <span className="text-gray-500 shrink-0">{s.no}.</span>
                          <span className="whitespace-pre-wrap">{s.pertanyaan}</span>
                        </p>

                        {renderQuestionImageControl(s, i, false, 'pl-8 mb-4 max-w-md')}
                        
                        {Array.isArray(s.pernyataanBenarSalah) && s.pernyataanBenarSalah.length > 0 && (
                          <div className="pl-8 mb-3 overflow-x-auto">
                            <table className="w-full max-w-2xl text-sm text-gray-700 border border-gray-300 bg-white">
                              <thead>
                                <tr className="bg-gray-100">
                                  <th className="border border-gray-300 px-3 py-1.5 text-left">{isEnglishUI ? 'Statement' : 'Pernyataan'}</th>
                                  <th className="border border-gray-300 px-3 py-1.5 w-16">{isEnglishUI ? 'True' : 'Benar'}</th>
                                  <th className="border border-gray-300 px-3 py-1.5 w-16">{isEnglishUI ? 'False' : 'Salah'}</th>
                                </tr>
                              </thead>
                              <tbody>
                                {s.pernyataanBenarSalah.map((p: any, k: number) => (
                                  <tr key={k}>
                                    <td className="border border-gray-300 px-3 py-1.5">{String.fromCharCode(65 + k)}. {p.pernyataan}</td>
                                    <td className="border border-gray-300 px-3 py-1.5 text-center">○</td>
                                    <td className="border border-gray-300 px-3 py-1.5 text-center">○</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {s.opsiTambahan && s.opsiTambahan.length > 0 && (
                          <div className="pl-8 space-y-2">
                            {s.opsiTambahan.map((o: string, j: number) => (
                              <div key={j} className="text-sm text-gray-600">{/kompleks/i.test(s.jenisSoal || '') ? '☐ ' : ''}{o}</div>
                            ))}
                          </div>
                        )}
                        
                        {s.pasanganMenjodohkan && s.pasanganMenjodohkan.length > 0 && (
                          <div className="pl-8 mt-2">
                            <table className="w-full max-w-md text-sm text-gray-700">
                              <tbody>
                                {s.pasanganMenjodohkan.map((p: any, idx: number) => (
                                  <tr key={idx}>
                                    <td className="py-1">{p.kiri}</td>
                                    <td className="py-1 text-center w-8">...</td>
                                    <td className="py-1">{p.kanan}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                        <div className="mt-4 flex justify-end">
                          <span className="text-xs bg-gray-100 border border-gray-300 px-2 py-1 rounded text-gray-500">{s.jenisSoal}</span>
                        </div>
                      </div>
                      </React.Fragment>
                    ))}

                    {resultSoal.soalABKList && resultSoal.soalABKList.length > 0 && (
                      <div className="mt-12 pt-8 border-t border-gray-300">
                        <h3 className="font-bold text-blue-600 text-lg border-b border-blue-200 pb-2 mb-4">NASKAH SOAL - ADAPTASI INKLUSI (ABK)</h3>
                        {resultSoal.soalABKList.map((s: any, i: number) => (
                          <div key={i} className="p-5 border border-blue-200 bg-blue-50 rounded-xl mb-6 animate-in fade-in duration-200">
                            <p className="font-medium text-gray-900 mb-4 flex gap-3">
                              <span className="text-blue-600 shrink-0">{s.no}.</span>
                              <span className="whitespace-pre-wrap">{s.pertanyaan}</span>
                            </p>

                            {renderQuestionImageControl(s, i, true, 'pl-8 mb-4 max-w-md')}
                            
                            {Array.isArray(s.pernyataanBenarSalah) && s.pernyataanBenarSalah.length > 0 && (
                              <div className="pl-8 mb-3 overflow-x-auto">
                                <table className="w-full max-w-2xl text-sm text-gray-700 border border-gray-300 bg-white">
                                  <thead>
                                    <tr className="bg-gray-100">
                                      <th className="border border-gray-300 px-3 py-1.5 text-left">{isEnglishUI ? 'Statement' : 'Pernyataan'}</th>
                                      <th className="border border-gray-300 px-3 py-1.5 w-16 text-center">{isEnglishUI ? 'True' : 'Benar'}</th>
                                      <th className="border border-gray-300 px-3 py-1.5 w-16 text-center">{isEnglishUI ? 'False' : 'Salah'}</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {s.pernyataanBenarSalah.map((p: any, k: number) => (
                                      <tr key={k}>
                                        <td className="border border-gray-300 px-3 py-1.5">{String.fromCharCode(65 + k)}. {p.pernyataan}</td>
                                        <td className="border border-gray-300 px-3 py-1.5 text-center">○</td>
                                        <td className="border border-gray-300 px-3 py-1.5 text-center">○</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}

                            {s.opsiTambahan && s.opsiTambahan.length > 0 && (
                              <div className="pl-8 space-y-2">
                                {s.opsiTambahan.map((o: string, j: number) => (
                                  <div key={j} className="text-sm text-gray-600">{/kompleks/i.test(s.jenisSoal || '') ? '☐ ' : ''}{o}</div>
                                ))}
                              </div>
                            )}
                            
                            {s.pasanganMenjodohkan && s.pasanganMenjodohkan.length > 0 && (
                              <div className="pl-8 mt-2">
                                <table className="w-full max-w-md text-sm text-gray-700">
                                  <tbody>
                                    {s.pasanganMenjodohkan.map((p: any, idx: number) => (
                                      <tr key={idx}>
                                        <td className="py-1">{p.kiri}</td>
                                        <td className="py-1 text-center w-8">...</td>
                                        <td className="py-1">{p.kanan}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                            <div className="mt-4 flex justify-end">
                              <span className="text-xs bg-gray-100 border border-blue-200 px-2 py-1 rounded text-blue-500">{s.jenisSoal}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  );
                })() : (
                  <div className="h-full flex flex-col items-center justify-center text-gray-500">
                    <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4 border border-gray-300">
                      <List size={32} className="text-slate-600" />
                    </div>
                    <p className="text-sm">Klik Generate untuk membuat Soal</p>
                  </div>
                )
              )}

              {activeSubTab === 'kunci' && (
                resultSoal && resultSoal.soalList ? (
                  (() => {
                    const hasKunciData = resultSoal.soalList.some((s: any) => Boolean(String(s.kunci || '').trim() || String(s.pembahasan || '').trim()));
                    const neededTokens = Math.max(1, Math.ceil(resultSoal.soalList.length / 25));
                    if (!hasKunciData) {
                      return (
                        <div className="h-full flex flex-col items-center justify-center text-center p-6 animate-in fade-in">
                          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mb-4 border border-emerald-200">
                            <CheckCircle size={28} className="text-emerald-600" />
                          </div>
                          <h3 className="text-base font-bold text-gray-900 mb-1">Naskah Soal Siap ({resultSoal.soalList.length} Nomor)</h3>
                          <p className="text-xs text-gray-600 max-w-md mb-5">
                            Kunci jawaban & pembahasan belum dibuat untuk naskah ini. Klik tombol di bawah untuk men-generate Kunci & Pembahasan{!isPrivileged ? ` (${neededTokens} token${neededTokens > 1 ? ` · ${neededTokens} batch` : ''})` : ''}.
                          </p>
                          <button
                            type="button"
                            onClick={generateKunciBahas}
                            disabled={isGeneratingSubTab === 'kunci' || isGenerating}
                            className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-md"
                          >
                            {isGeneratingSubTab === 'kunci' ? (
                              <>
                                <Loader2 size={18} className="animate-spin" />
                                <span>{batchProgress || 'Membuat Kunci & Pembahasan...'}</span>
                              </>
                            ) : (
                              <>
                                <Sparkles size={18} />
                                <span>Generate Kunci & Pembahasan</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/30 pb-2 mb-4 mt-4">
                          <h3 className="font-bold text-emerald-600 text-lg">B. KUNCI JAWABAN & PEMBAHASAN (REGULER)</h3>
                          <button
                            type="button"
                            onClick={generateKunciBahas}
                            disabled={isGeneratingSubTab === 'kunci' || isGenerating}
                            className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all"
                          >
                            {isGeneratingSubTab === 'kunci' ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                            <span>{isGeneratingSubTab === 'kunci' ? (batchProgress || 'Memproses...') : 'Generate Ulang Kunci & Bahas'}</span>
                          </button>
                        </div>
                        {resultSoal.soalList.map((s: any, i: number) => (
                      <div key={i} className="p-5 border border-gray-200 bg-gray-100/30 rounded-xl mb-6">
                        <div className="mb-3 text-sm text-gray-600"><strong>Soal No. {s.no}</strong> ({s.jenisSoal})</div>
                        <p className="text-gray-700 mb-3 italic pl-4 border-l-2 border-gray-300 whitespace-pre-wrap">{s.pertanyaan}</p>
                        
                        {s.opsiTambahan && s.opsiTambahan.length > 0 && (
                          <div className="pl-4 mb-4 space-y-1 text-xs text-gray-700 bg-white p-3 rounded-lg border border-gray-200">
                            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Pilihan Jawaban:</div>
                            {s.opsiTambahan.map((o: string, j: number) => (
                              <div key={j} className="text-gray-700">{/kompleks/i.test(s.jenisSoal || '') ? '☐ ' : ''}{o}</div>
                            ))}
                          </div>
                        )}

                        {Array.isArray(s.pernyataanBenarSalah) && s.pernyataanBenarSalah.length > 0 && (
                          <div className="pl-4 mb-4 overflow-x-auto">
                            <table className="w-full max-w-2xl text-xs text-gray-700 border border-gray-300 bg-white">
                              <thead>
                                <tr className="bg-gray-100">
                                  <th className="border border-gray-300 px-2.5 py-1 text-left">Pernyataan</th>
                                  <th className="border border-gray-300 px-2 py-1 w-20 text-center">Kunci</th>
                                </tr>
                              </thead>
                              <tbody>
                                {s.pernyataanBenarSalah.map((p: any, k: number) => (
                                  <tr key={k}>
                                    <td className="border border-gray-300 px-2.5 py-1">{String.fromCharCode(65 + k)}. {p.pernyataan}</td>
                                    <td className="border border-gray-300 px-2 py-1 text-center font-bold text-emerald-700">{p.kunci}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                        
                        {renderQuestionImageControl(s, i, false, 'pl-4 mb-4 max-w-md')}
                        
                        <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-lg">
                          <div className="flex gap-2">
                            <span className="text-emerald-700 font-bold shrink-0">Kunci:</span>
                            <div className="text-emerald-900 whitespace-pre-wrap flex-1 leading-relaxed">{s.kunci}</div>
                          </div>
                          
                          {s.pembahasan && (
                            <div className="mt-3 text-sm">
                              <span className="text-gray-700 font-bold block mb-1">Pembahasan:</span>
                              <div className="text-gray-800 whitespace-pre-wrap leading-relaxed">{s.pembahasan}</div>
                            </div>
                          )}
                          
                          <div className="mt-3 text-xs flex justify-end">
                            <span className="bg-emerald-100 px-2 py-1 rounded text-emerald-700 font-medium">Skor: {s.skor}</span>
                          </div>
                        </div>
                      </div>
                    ))}

                    {resultSoal.soalABKList && resultSoal.soalABKList.length > 0 && (
                      <div className="mt-12 pt-8 border-t border-gray-300">
                        <h3 className="font-bold text-blue-600 text-lg border-b border-blue-200 pb-2 mb-4">KUNCI JAWABAN & PEMBAHASAN (INKLUSI / ABK)</h3>
                        {resultSoal.soalABKList.map((s: any, i: number) => (
                          <div key={i} className="p-5 border border-blue-200 bg-blue-50 rounded-xl mb-6">
                            <div className="mb-3 text-sm text-blue-500"><strong>Soal No. {s.no}</strong> ({s.jenisSoal})</div>
                            <p className="text-gray-700 mb-3 italic pl-4 border-l-2 border-blue-200 whitespace-pre-wrap">{s.pertanyaan}</p>
                            
                            {s.opsiTambahan && s.opsiTambahan.length > 0 && (
                              <div className="pl-4 mb-4 space-y-1 text-xs text-gray-700 bg-white p-3 rounded-lg border border-blue-200">
                                <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Pilihan Jawaban:</div>
                                {s.opsiTambahan.map((o: string, j: number) => (
                                  <div key={j} className="text-gray-700">{/kompleks/i.test(s.jenisSoal || '') ? '☐ ' : ''}{o}</div>
                                ))}
                              </div>
                            )}

                            {Array.isArray(s.pernyataanBenarSalah) && s.pernyataanBenarSalah.length > 0 && (
                              <div className="pl-4 mb-4 overflow-x-auto">
                                <table className="w-full max-w-2xl text-xs text-gray-700 border border-blue-200 bg-white">
                                  <thead>
                                    <tr className="bg-blue-100/50">
                                      <th className="border border-blue-200 px-2.5 py-1 text-left">Pernyataan</th>
                                      <th className="border border-blue-200 px-2 py-1 w-20 text-center">Kunci</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {s.pernyataanBenarSalah.map((p: any, k: number) => (
                                      <tr key={k}>
                                        <td className="border border-blue-200 px-2.5 py-1">{String.fromCharCode(65 + k)}. {p.pernyataan}</td>
                                        <td className="border border-blue-200 px-2 py-1 text-center font-bold text-emerald-700">{p.kunci}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                            
                            {renderQuestionImageControl(s, i, true, 'pl-4 mb-4 max-w-md')}
                            
                            <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-lg">
                              <div className="flex gap-2">
                                <span className="text-emerald-700 font-bold shrink-0">Kunci:</span>
                                <div className="text-emerald-900 whitespace-pre-wrap flex-1 leading-relaxed">{s.kunci}</div>
                              </div>
                              
                              {s.pembahasan && (
                                <div className="mt-3 text-sm">
                                  <span className="text-gray-700 font-bold block mb-1">Pembahasan:</span>
                                  <div className="text-gray-800 whitespace-pre-wrap leading-relaxed">{s.pembahasan}</div>
                                </div>
                              )}
                              
                              <div className="mt-3 text-xs flex justify-end">
                                <span className="bg-emerald-100 px-2 py-1 rounded text-emerald-700 font-medium">Skor: {s.skor}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                    );
                  })()
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-gray-500">
                    <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4 border border-gray-300">
                      <List size={32} className="text-slate-600" />
                    </div>
                    <p className="text-sm">Klik Generate untuk melihat Kunci & Pembahasan</p>
                  </div>
                )
              )}

              {activeSubTab === 'kartu' && (
                resultSoal && resultSoal.soalList ? (
                  (() => {
                    const hasKartuData = resultSoal.soalList.some((s: any) => Boolean(String(s.indikatorSoal || '').trim() || String(s.materi || '').trim()));
                    const neededTokens = Math.max(1, Math.ceil(resultSoal.soalList.length / 25));
                    if (!hasKartuData) {
                      return (
                        <div className="h-full flex flex-col items-center justify-center text-center p-6 animate-in fade-in">
                          <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mb-4 border border-amber-200">
                            <FileText size={28} className="text-amber-600" />
                          </div>
                          <h3 className="text-base font-bold text-gray-900 mb-1">Naskah Soal Siap ({resultSoal.soalList.length} Nomor)</h3>
                          <p className="text-xs text-gray-600 max-w-md mb-5">
                            Metadata Kartu Soal (Materi, Indikator Soal, & Level Kognitif) belum dibuat untuk naskah ini. Klik tombol di bawah untuk men-generate Kartu Soal{!isPrivileged ? ` (${neededTokens} token${neededTokens > 1 ? ` · ${neededTokens} batch` : ''})` : ''}.
                          </p>
                          <button
                            type="button"
                            onClick={generateKartuSoal}
                            disabled={isGeneratingSubTab === 'kartu' || isGenerating}
                            className="px-6 py-3 bg-amber-600 hover:bg-amber-700 disabled:bg-amber-300 text-white rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-md"
                          >
                            {isGeneratingSubTab === 'kartu' ? (
                              <>
                                <Loader2 size={18} className="animate-spin" />
                                <span>{batchProgress || 'Membuat Kartu Soal...'}</span>
                              </>
                            ) : (
                              <>
                                <Sparkles size={18} />
                                <span>Generate Kartu Soal</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 pb-2 mb-4 mt-4">
                          <h3 className="font-bold text-amber-600 text-lg">C. KARTU SOAL (REGULER)</h3>
                          <button
                            type="button"
                            onClick={generateKartuSoal}
                            disabled={isGeneratingSubTab === 'kartu' || isGenerating}
                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all"
                          >
                            {isGeneratingSubTab === 'kartu' ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                            <span>{isGeneratingSubTab === 'kartu' ? (batchProgress || 'Memproses...') : 'Generate Ulang Kartu Soal'}</span>
                          </button>
                        </div>
                        {resultSoal.soalList.map((s: any, i: number) => (
                      <details key={i} className="p-0 border border-gray-300 bg-gray-50 rounded-xl overflow-hidden mb-8 shadow-lg group" open>
                         <summary className="bg-gray-100 border-b border-gray-300 p-4 text-center font-bold text-gray-900 tracking-wider flex justify-between items-center cursor-pointer list-none">
                           <span>KARTU SOAL NOMOR {s.no}</span>
                           <div className="flex items-center gap-3">
                             <span className="bg-amber-500 text-slate-900 px-2 py-0.5 rounded text-xs">Level: {s.levelKognitif}</span>
                             <ChevronDown className="w-5 h-5 text-gray-400 group-open:rotate-180 transition-transform" />
                           </div>
                         </summary>
                         <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-gray-200">
                           <div className="p-4 space-y-4 md:col-span-1 text-sm">
                             <div>
                               <div className="text-[10px] text-gray-500 font-bold uppercase mb-1">Mata Pelajaran</div>
                               <div className="text-gray-700">
                                 {resultSoal.meta?.mapelLabel} / Kelas {resultSoal.meta?.kelas}
                               </div>
                             </div>
                             <div>
                               <div className="text-[10px] text-gray-500 font-bold uppercase mb-1">Materi</div>
                               <div className="text-gray-700">{s.materi}</div>
                             </div>
                             <div>
                               <div className="text-[10px] text-gray-500 font-bold uppercase mb-1">Indikator Soal</div>
                               <div className="text-gray-700">{s.indikatorSoal}</div>
                             </div>
                           </div>
                           
                           <div className="p-4 md:col-span-2 flex flex-col">
                             <div className="text-[10px] text-gray-500 font-bold uppercase mb-2">Buku Sumber / Rumusan Soal:</div>
                             <div className="text-gray-900 mb-4 flex-1 whitespace-pre-wrap">{s.pertanyaan}</div>
                             {renderQuestionImageControl(s, i, false, 'mb-4 max-w-md')}
                             
                             {Array.isArray(s.pernyataanBenarSalah) && s.pernyataanBenarSalah.length > 0 && (
                               <div className="mb-4 overflow-x-auto">
                                 <table className="w-full text-xs text-gray-700 border border-gray-300 bg-white">
                                   <thead>
                                     <tr className="bg-gray-100">
                                       <th className="border border-gray-300 px-2.5 py-1 text-left">Pernyataan</th>
                                       <th className="border border-gray-300 px-2 py-1 w-14 text-center">Benar</th>
                                       <th className="border border-gray-300 px-2 py-1 w-14 text-center">Salah</th>
                                     </tr>
                                   </thead>
                                   <tbody>
                                     {s.pernyataanBenarSalah.map((p: any, k: number) => (
                                       <tr key={k}>
                                         <td className="border border-gray-300 px-2.5 py-1">{String.fromCharCode(65 + k)}. {p.pernyataan}</td>
                                         <td className="border border-gray-300 px-2 py-1 text-center">○</td>
                                         <td className="border border-gray-300 px-2 py-1 text-center">○</td>
                                       </tr>
                                     ))}
                                   </tbody>
                                 </table>
                               </div>
                             )}

                             {s.opsiTambahan && s.opsiTambahan.length > 0 && (
                               <div className="space-y-1 mb-4 text-sm text-gray-700">
                                 {s.opsiTambahan.map((o: string, j: number) => (
                                   <div key={j}>{/kompleks/i.test(s.jenisSoal || '') ? '☐ ' : ''}{o}</div>
                                 ))}
                               </div>
                             )}

                             {s.pasanganMenjodohkan && s.pasanganMenjodohkan.length > 0 && (
                               <div className="pl-8 mb-4">
                                 <table className="w-full text-sm text-gray-700">
                                   <tbody>
                                     {s.pasanganMenjodohkan.map((p: any, idx: number) => (
                                       <tr key={idx}>
                                         <td className="py-1">{p.kiri}</td>
                                         <td className="py-1 text-center w-8">...</td>
                                         <td className="py-1">{p.kanan}</td>
                                       </tr>
                                     ))}
                                   </tbody>
                                 </table>
                               </div>
                             )}

                             <div className="pt-4 mt-auto border-t border-gray-300 grid grid-cols-2 gap-4">
                               <div>
                                 <div className="text-[10px] text-emerald-500 font-bold uppercase mb-1">Kunci Jawaban</div>
                                 <div className="text-emerald-600 font-medium text-sm whitespace-pre-wrap">{s.kunci}</div>
                               </div>
                               <div>
                                 <div className="text-[10px] text-blue-600 font-bold uppercase mb-1">Jenis & Skor</div>
                                 <div className="text-blue-600 text-sm">{s.jenisSoal} | Skor: {s.skor}</div>
                               </div>
                             </div>
                           </div>
                         </div>
                      </details>
                    ))}

                    {resultSoal.soalABKList && resultSoal.soalABKList.length > 0 && (
                      <div className="mt-12 pt-8 border-t border-gray-300">
                        <h3 className="font-bold text-blue-600 text-lg border-b border-blue-200 pb-2 mb-4">KARTU SOAL - ADAPTASI INKLUSI (ABK)</h3>
                        {resultSoal.soalABKList.map((s: any, i: number) => (
                          <details key={i} className="p-0 border border-blue-200 bg-gray-50 rounded-xl overflow-hidden mb-8 shadow-lg shadow-sm group" open>
                             <summary className="bg-gray-100 border-b border-blue-200 p-4 text-center font-bold text-gray-900 tracking-wider flex justify-between items-center cursor-pointer list-none">
                               <span className="text-blue-600">KARTU SOAL NOMOR {s.no} (ABK)</span>
                               <div className="flex items-center gap-3">
                                 <span className="bg-blue-600 text-white px-2 py-0.5 rounded text-xs">Level: {s.levelKognitif}</span>
                                 <ChevronDown className="w-5 h-5 text-gray-400 group-open:rotate-180 transition-transform" />
                               </div>
                             </summary>
                             <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-gray-200">
                               <div className="p-4 space-y-4 md:col-span-1 text-sm bg-blue-50">
                                 <div>
                                   <div className="text-[10px] text-gray-500 font-bold uppercase mb-1">Mata Pelajaran</div>
                                   <div className="text-gray-700">
                                     {resultSoal.meta?.mapelLabel} / Kelas {resultSoal.meta?.kelas}
                                   </div>
                                 </div>
                                 <div>
                                   <div className="text-[10px] text-gray-500 font-bold uppercase mb-1">Materi</div>
                                   <div className="text-gray-700">{s.materi}</div>
                                 </div>
                                 <div>
                                   <div className="text-[10px] text-gray-500 font-bold uppercase mb-1">Indikator Soal</div>
                                   <div className="text-gray-700">{s.indikatorSoal}</div>
                                 </div>
                               </div>
                               
                               <div className="p-4 md:col-span-2 flex flex-col">
                                 <div className="text-[10px] text-gray-500 font-bold uppercase mb-2">Buku Sumber / Rumusan Soal:</div>
                                 <div className="text-gray-900 mb-4 flex-1 whitespace-pre-wrap">{s.pertanyaan}</div>
                                 
                                 {renderQuestionImageControl(s, i, true, 'mb-4 max-w-md')}
                                 
                                 {Array.isArray(s.pernyataanBenarSalah) && s.pernyataanBenarSalah.length > 0 && (
                                   <div className="mb-4 overflow-x-auto">
                                     <table className="w-full text-xs text-gray-700 border border-gray-300 bg-white">
                                       <thead>
                                         <tr className="bg-gray-100">
                                           <th className="border border-gray-300 px-2.5 py-1 text-left">Pernyataan</th>
                                           <th className="border border-gray-300 px-2 py-1 w-14 text-center">Benar</th>
                                           <th className="border border-gray-300 px-2 py-1 w-14 text-center">Salah</th>
                                         </tr>
                                       </thead>
                                       <tbody>
                                         {s.pernyataanBenarSalah.map((p: any, k: number) => (
                                           <tr key={k}>
                                             <td className="border border-gray-300 px-2.5 py-1">{String.fromCharCode(65 + k)}. {p.pernyataan}</td>
                                             <td className="border border-gray-300 px-2 py-1 text-center">○</td>
                                             <td className="border border-gray-300 px-2 py-1 text-center">○</td>
                                           </tr>
                                         ))}
                                       </tbody>
                                     </table>
                                   </div>
                                 )}

                                 {s.opsiTambahan && s.opsiTambahan.length > 0 && (
                                   <div className="space-y-1 mb-4 text-sm text-gray-700">
                                     {s.opsiTambahan.map((o: string, j: number) => (
                                       <div key={j}>{/kompleks/i.test(s.jenisSoal || '') ? '☐ ' : ''}{o}</div>
                                     ))}
                                   </div>
                                 )}
    
                                 {s.pasanganMenjodohkan && s.pasanganMenjodohkan.length > 0 && (
                                   <div className="pl-8 mb-4">
                                     <table className="w-full text-sm text-gray-700">
                                       <tbody>
                                         {s.pasanganMenjodohkan.map((p: any, idx: number) => (
                                           <tr key={idx}>
                                             <td className="py-1">{p.kiri}</td>
                                             <td className="py-1 text-center w-8">...</td>
                                             <td className="py-1">{p.kanan}</td>
                                           </tr>
                                         ))}
                                       </tbody>
                                     </table>
                                   </div>
                                 )}
    
                                 <div className="pt-4 mt-auto border-t border-gray-300 grid grid-cols-2 gap-4">
                                   <div>
                                     <div className="text-[10px] text-emerald-500 font-bold uppercase mb-1">Kunci Jawaban</div>
                                     <div className="text-emerald-600 font-medium text-sm whitespace-pre-wrap">{s.kunci}</div>
                                   </div>
                                   <div>
                                     <div className="text-[10px] text-blue-600 font-bold uppercase mb-1">Jenis & Skor</div>
                                     <div className="text-blue-600 text-sm">{s.jenisSoal} | Skor: {s.skor}</div>
                                   </div>
                                 </div>
                               </div>
                             </div>
                          </details>
                        ))}
                      </div>
                    )}
                  </div>
                    );
                  })()
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-gray-500">
                     <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4 border border-gray-300">
                      <List size={32} className="text-slate-600" />
                    </div>
                    <p className="text-sm">Klik Generate untuk membuat Kartu Soal</p>
                  </div>
                )
              )}

              {activeSubTab === 'live-quiz' && (
                resultSoal?.soalList ? (
                  <LiveQuizOrchestrator soalList={resultSoal.soalList} />
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-gray-500 animate-in fade-in">
                    <div className="w-20 h-20 bg-purple-50 rounded-full flex items-center justify-center mb-4 border border-purple-100">
                      <Sparkles size={32} className="text-purple-400" />
                    </div>
                    <p className="text-sm font-medium">Klik Generate untuk memulai Live Quiz</p>
                  </div>
                )
              )}

            </div>
          </div>

        </div>
      </div>
      <PrintSupportModal 
        isOpen={showPrintModal} 
        onClose={() => setShowPrintModal(false)}
        onConfirm={() => {
          setShowPrintModal(false);
          if (printTypeToProceed) executePrint(printTypeToProceed);
        }}
      />
    </div>
  );
}
