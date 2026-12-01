import { universalPrint, createPrintWindow, getWatermarkHtml } from '../utils/print';
import { exportHtmlToDocx } from '../utils/exportDocx';
import { consumeWorkflowHandoff } from '../utils/workflowBridge';
import toast from 'react-hot-toast';
import React, { useState, useEffect } from 'react';
import ModelSelector from './ModelSelector';
import { Printer, Plus, Trash2, Sparkles, AlertCircle, Save, Target, School, UserCheck, FileText } from 'lucide-react';
import PrintSupportModal from './PrintSupportModal';
import AIVisualGenerator from './AIVisualGenerator';
import PDFRemixUpload from './PDFRemixUpload';
import RegulasiBadge from './RegulasiBadge';
import { educationLevels, phaseClassMap, subjectsByLevel, topicsBySubject, normalizeJenjang, getSubjectsForLevelAndPhase, getCPText, getCPCitation, KEMENDIKDASMEN_STANDARD_HEADER, getSchoolContextPrompt } from '../constants';
import { GoogleGenAI, Type } from '../lib/genai';
import { useAuth } from '../AuthContext';
import AIAssistedInput from './AIAssistedInput';
import AIAssistedTextarea from './AIAssistedTextarea';
import { useLocalStorage } from '../hooks/useLocalStorage';
import LogoUploader from './LogoUploader';

export default function KKTP() {
  const { profile } = useAuth();
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedModel, setSelectedModel] = useLocalStorage<string>('KKTP_selectedModel', 'openai');

  const saveProgress = () => {
    alert('Progress otomatis disimpan saat Anda mengetik!');
  };

  const resetProgress = () => {
    if (confirm('Apakah Anda yakin ingin mereset semua data di halaman ini? Data yang belum di-export akan hilang.')) {
      localStorage.removeItem('KKTPData');
      localStorage.removeItem('KKTP_tujuanPembelajaran');
      localStorage.removeItem('KKTP_selectedModel');
      window.location.reload();
    }
  };

  const [error, setError] = useState('');
  
  const [formData, setFormData] = useLocalStorage('KKTPData', {
    satuanPendidikan: '',
    eduLevel: 'sd',
    fase: 'A',
    kelas: '1',
    semester: '1',
    mapel: 'bahasa-indonesia',
    topikMateri: '',
    isCustomTopik: false,
    pendekatanKKTP: 'interval' as 'interval' | 'deskripsi' | 'rubrik',
    tahunPelajaran: `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`,
    kepalaSekolah: '',
    nipKepalaSekolah: '',
    jenisNipKepalaSekolah: 'NIP',
    guruMapel: '',
    nipGuruMapel: '',
    jenisNipGuruMapel: 'NIP',
    tempatTanggal: '',
    remixText: ''
  });

  const [useLogo, setUseLogo] = useLocalStorage<boolean>('KKTP_useLogo', false);
  const [logoUrl, setLogoUrl] = useLocalStorage<string | null>('KKTP_logoUrl', null);

  const [tujuanPembelajaran, setTujuanPembelajaran] = useLocalStorage<Array<{
    kode: string;
    deskripsi: string;
    kriteriaMemadai?: string;
    baruBerkembang?: string;
    layak?: string;
    cakap?: string;
    mahir?: string;
  }>>('KKTP_tujuanPembelajaran', [{ kode: '', deskripsi: '' }]);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  // Sync dropdowns
  useEffect(() => {
    const phases = phaseClassMap[formData.eduLevel]?.phases || [];
    const firstPhase = phases[0]?.id || '';
    const classes = phaseClassMap[formData.eduLevel]?.classes[firstPhase] || [];
    const firstClass = classes[0]?.id || '';
    const subjects = getSubjectsForLevelAndPhase(formData.eduLevel, firstPhase);
    const firstSubject = subjects[0]?.id || '';
    const topics = topicsBySubject[firstSubject] || topicsBySubject['default'];
    const firstTopic = topics[0] || '';

    setFormData(prev => {
      const nextPhase = phases.some(p => p.id === prev.fase) ? prev.fase : firstPhase;
      const validClasses = phaseClassMap[formData.eduLevel]?.classes[nextPhase] || [];
      const nextClass = validClasses.some(c => c.id === prev.kelas) ? prev.kelas : (validClasses[0]?.id || firstClass);
      const validSubjects = getSubjectsForLevelAndPhase(formData.eduLevel, nextPhase);
      const nextSubject = validSubjects.some(s => s.id === prev.mapel) ? prev.mapel : (validSubjects[0]?.id || firstSubject);
      return {
        ...prev,
        fase: nextPhase,
        kelas: nextClass,
        mapel: nextSubject,
        topikMateri: prev.isCustomTopik && prev.topikMateri ? prev.topikMateri : (prev.topikMateri || firstTopic),
      };
    });
  }, [formData.eduLevel]);

  useEffect(() => {
    const classes = phaseClassMap[formData.eduLevel]?.classes[formData.fase] || [];
    const subjects = getSubjectsForLevelAndPhase(formData.eduLevel, formData.fase);
    setFormData(prev => ({
      ...prev,
      kelas: classes.some(c => c.id === prev.kelas) ? prev.kelas : (classes[0]?.id || ''),
      mapel: subjects.some(s => s.id === prev.mapel) ? prev.mapel : (subjects[0]?.id || prev.mapel)
    }));
  }, [formData.fase, formData.eduLevel]);

  useEffect(() => {
    const topics = topicsBySubject[formData.mapel] || topicsBySubject['default'];
    setFormData(prev => (prev.isCustomTopik && prev.topikMateri ? prev : { ...prev, topikMateri: topics[0] || '', isCustomTopik: false }));
  }, [formData.mapel]);

  useEffect(() => {
    const handoff = consumeWorkflowHandoff('kktp');
    if (handoff) {
      const normJenjang = handoff.jenjang ? normalizeJenjang(handoff.jenjang) : '';
      setFormData(prev => ({
        ...prev,
        eduLevel: normJenjang || prev.eduLevel,
        fase: handoff.fase || prev.fase,
        kelas: handoff.kelas || prev.kelas,
        semester: handoff.semester ? (String(handoff.semester).toLowerCase().includes('genap') || handoff.semester === '2' ? '2' : '1') : prev.semester,
        mapel: handoff.mapel || prev.mapel,
        topikMateri: handoff.topik || prev.topikMateri,
        isCustomTopik: Boolean(handoff.topik),
      }));
      if (handoff.tujuanPembelajaran?.length) {
        setTujuanPembelajaran(handoff.tujuanPembelajaran.map((tp, idx) => ({
          kode: `${idx + 1}.1`,
          deskripsi: tp,
        })));
      }
      toast.success(`Data dari ${handoff.source} otomatis terisi ke KKTP!`);
    }
  }, []);

  useEffect(() => {
    if (profile) {
      setFormData(prev => ({
        ...prev,
        guruMapel: profile.displayName || prev.guruMapel,
        nipGuruMapel: profile.nip || prev.nipGuruMapel,
        eduLevel: normalizeJenjang(profile.jenjang),
        satuanPendidikan: profile.namaSekolah || prev.satuanPendidikan,
        kepalaSekolah: profile.kepalaSekolah || prev.kepalaSekolah,
        jenisNipKepalaSekolah: profile.jenisNipKepalaSekolah || prev.jenisNipKepalaSekolah,
        nipKepalaSekolah: profile.nipKepalaSekolah || prev.nipKepalaSekolah,
        jenisNipGuruMapel: profile.jenisNipGuru || prev.jenisNipGuruMapel,
        tahunPelajaran: profile.tahunPelajaran || prev.tahunPelajaran || '2026/2027'
      }));
    }
  }, [profile]);

  const generateKKTP = async () => {
    setIsGenerating(true);
    setError('');
    
    try {
      const ai = new GoogleGenAI({});
      
      const subjectLabel = getSubjectsForLevelAndPhase(formData.eduLevel, formData.fase).find(s => s.id === formData.mapel)?.label || subjectsByLevel[formData.eduLevel]?.find(s => s.id === formData.mapel)?.label || formData.mapel;
      const faseLabel = phaseClassMap[formData.eduLevel]?.phases.find(p => p.id === formData.fase)?.label || formData.fase;
      const kelasLabel = phaseClassMap[formData.eduLevel]?.classes[formData.fase]?.find(c => c.id === formData.kelas)?.label || formData.kelas;
      const cpTeks = getCPText(formData.mapel, formData.fase, formData.eduLevel);
      const cpSitasi = getCPCitation(formData.mapel);
      const pendekatan = formData.pendekatanKKTP || 'interval';
      const pendekatanLabel =
        pendekatan === 'deskripsi'
          ? 'Deskripsi Kriteria (Memadai / Tidak Memadai)'
          : pendekatan === 'rubrik'
          ? 'Rubrik 4 Tahap (Baru Berkembang, Layak, Cakap, Mahir)'
          : 'Interval Nilai (0–49%, 50–69%, 70–89%, 90–100%)';

      const prompt = `${KEMENDIKDASMEN_STANDARD_HEADER}

Buatkan daftar Tujuan Pembelajaran (TP) dan Kriteria Ketercapaian Tujuan Pembelajaran (KKTP) sesuai **Panduan Pembelajaran dan Asesmen (PPA) Revisi 2025 Kemendikdasmen**:
Mata Pelajaran: ${subjectLabel}
Topik/Materi: ${formData.topikMateri}
Fase: ${faseLabel}
Kelas: ${kelasLabel}
Pendekatan KKTP Pilihan: ${pendekatanLabel}
${cpTeks ? `Capaian Pembelajaran Resmi (${cpSitasi}): ${cpTeks}` : ''}${getSchoolContextPrompt()}

${formData.remixText ? `INSTRUKSI REMIX:
Gunakan teks referensi berikut sebagai dasar utama pembuatan TP & KKTP. Remix dan kembangkan agar sesuai dengan standar Kemendikdasmen 2025–2026:
---
${formData.remixText}
---` : ''}

WAJIB gunakan istilah "Murid" (bukan "siswa" atau "peserta didik") pada seluruh deskripsi TP dan kriteria.
Berikan hasil dalam format JSON array of objects (minimal 3–5 TP operasional yang terukur) dengan properti:
- "kode": kode TP (contoh: 1.1, 1.2)
- "deskripsi": rumusan Tujuan Pembelajaran yang spesifik, operasional, dan berorientasi Pembelajaran Mendalam
- "kriteriaMemadai": indikator konkret bukti ketercapaian murid untuk pendekatan Deskripsi Kriteria (kapan murid dinyatakan Memadai)
- "baruBerkembang": deskripsi capaian tahap Baru Berkembang (belum mencapai ketuntasan)
- "layak": deskripsi capaian tahap Layak (mulai memahami sebagian konsep)
- "cakap": deskripsi capaian tahap Cakap (mencapai ketercapaian/tuntas secara mandiri)
- "mahir": deskripsi capaian tahap Mahir (melampaui ketercapaian, mampu mentransfer/merefleksikan ke konteks baru)`;

      const response = await ai.models.generateContent({
        model: selectedModel,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                kode: { type: Type.STRING },
                deskripsi: { type: Type.STRING },
                kriteriaMemadai: { type: Type.STRING },
                baruBerkembang: { type: Type.STRING },
                layak: { type: Type.STRING },
                cakap: { type: Type.STRING },
                mahir: { type: Type.STRING }
              },
              required: ["kode", "deskripsi"]
            }
          }
        }
      });

      const generatedTP = JSON.parse(response.text || '[]');
      if (Array.isArray(generatedTP) && generatedTP.length > 0) {
        setTujuanPembelajaran(generatedTP);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Gagal menghasilkan TP otomatis.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAddTP = () => {
    setTujuanPembelajaran([...tujuanPembelajaran, { kode: '', deskripsi: '' }]);
  };

  const handleRemoveTP = (index: number) => {
    const newTP = [...tujuanPembelajaran];
    newTP.splice(index, 1);
    setTujuanPembelajaran(newTP);
  };

  const handleTPChange = (index: number, field: 'kode' | 'deskripsi', value: string) => {
    const newTP = [...tujuanPembelajaran];
    newTP[index][field] = value;
    setTujuanPembelajaran(newTP);
  };

  const printDocument = () => {
    const printWindow = createPrintWindow();
    if (!printWindow) return;

    const subjectLabel = getSubjectsForLevelAndPhase(formData.eduLevel, formData.fase).find(s => s.id === formData.mapel)?.label || subjectsByLevel[formData.eduLevel]?.find(s => s.id === formData.mapel)?.label || formData.mapel;
    const faseLabel = phaseClassMap[formData.eduLevel]?.phases.find(p => p.id === formData.fase)?.label || formData.fase;
    const kelasLabel = phaseClassMap[formData.eduLevel]?.classes[formData.fase]?.find(c => c.id === formData.kelas)?.label || formData.kelas;
    const pendekatan = formData.pendekatanKKTP || 'interval';
    const pendekatanTitle =
      pendekatan === 'deskripsi'
        ? 'Pendekatan Deskripsi Kriteria (PPA Revisi 2025)'
        : pendekatan === 'rubrik'
        ? 'Pendekatan Rubrik 4 Tahap (PPA Revisi 2025)'
        : 'Pendekatan Interval Nilai (PPA Revisi 2025)';

    const isKemenag = formData.satuanPendidikan?.toLowerCase().includes('madrasah') || 
                      formData.satuanPendidikan?.toLowerCase().includes(' mi ') || 
                      formData.satuanPendidikan?.toLowerCase().includes('mts') || 
                      formData.satuanPendidikan?.toLowerCase().includes(' ma ') ||
                      formData.satuanPendidikan?.toLowerCase().startsWith('mi ') ||
                      formData.satuanPendidikan?.toLowerCase().startsWith('ma ') ||
                      ['al-quran-hadis', 'akidah-akhlak', 'fikih', 'ski', 'bahasa-arab'].includes(formData.mapel);

    const kktpTableAndNoteHtml = pendekatan === 'deskripsi'
      ? `
          <table class="kktp-table">
              <thead>
                  <tr>
                      <th style="width: 5%;">NO.</th>
                      <th style="width: 10%;">KODE TP</th>
                      <th style="width: 35%;">Tujuan Pembelajaran (TP)</th>
                      <th style="width: 32%;">Kriteria / Indikator Ketercapaian Murid</th>
                      <th class="bg-green" style="width: 9%;">Memadai</th>
                      <th class="bg-pink" style="width: 9%;">Tidak Memadai</th>
                  </tr>
              </thead>
              <tbody>
                  ${tujuanPembelajaran.map((tp, index) => `
                    <tr>
                      <td style="border: 1px solid black; padding: 8px; text-align: center;">${index + 1}</td>
                      <td style="border: 1px solid black; padding: 8px; text-align: center;">${tp.kode}</td>
                      <td style="border: 1px solid black; padding: 8px;">${tp.deskripsi}</td>
                      <td style="border: 1px solid black; padding: 8px;">${tp.kriteriaMemadai || 'Murid menunjukkan pemahaman dan keterampilan sesuai indikator TP.'}</td>
                      <td style="border: 1px solid black; padding: 8px; text-align: center;"></td>
                      <td style="border: 1px solid black; padding: 8px; text-align: center;"></td>
                    </tr>
                  `).join('')}
              </tbody>
          </table>
          <table class="keterangan-table">
              <tr>
                  <th rowspan="2">KESIMPULAN</th>
                  <td>Tercapai</td>
                  <td>: Murid dianggap mencapai tujuan pembelajaran jika minimal 75% (atau mayoritas) kriteria berstatus <strong>Memadai</strong>.</td>
              </tr>
              <tr>
                  <td>Belum Tercapai</td>
                  <td>: Jika ada kriteria berstatus <strong>Tidak Memadai</strong>, guru melakukan intervensi/bimbingan remedial pada kriteria spesifik tersebut.</td>
              </tr>
          </table>
        `
      : pendekatan === 'rubrik'
      ? `
          <table class="kktp-table">
              <thead>
                  <tr>
                      <th rowspan="2" style="width: 4%;">NO.</th>
                      <th rowspan="2" style="width: 8%;">KODE<br/>TP</th>
                      <th rowspan="2" style="width: 24%;">Tujuan Pembelajaran (TP)</th>
                      <th colspan="4">Tahap Perkembangan Ketercapaian Murid (Rubrik PPA Revisi 2025)</th>
                  </tr>
                  <tr>
                      <th class="bg-pink" style="width: 16%;">Baru Berkembang</th>
                      <th class="bg-yellow" style="width: 16%;">Layak</th>
                      <th class="bg-green" style="width: 16%;">Cakap</th>
                      <th class="bg-cyan" style="width: 16%;">Mahir</th>
                  </tr>
              </thead>
              <tbody>
                  ${tujuanPembelajaran.map((tp, index) => `
                    <tr>
                      <td style="border: 1px solid black; padding: 6px; text-align: center;">${index + 1}</td>
                      <td style="border: 1px solid black; padding: 6px; text-align: center;">${tp.kode}</td>
                      <td style="border: 1px solid black; padding: 6px;">${tp.deskripsi}</td>
                      <td style="border: 1px solid black; padding: 6px; font-size: 8.5pt;">${tp.baruBerkembang || 'Memerlukan bimbingan intensif untuk memahami konsep dasar.'}</td>
                      <td style="border: 1px solid black; padding: 6px; font-size: 8.5pt;">${tp.layak || 'Mulai memahami sebagian konsep dengan bantuan minimal.'}</td>
                      <td style="border: 1px solid black; padding: 6px; font-size: 8.5pt;">${tp.cakap || 'Mampu menerapkan konsep secara mandiri dan tepat.'}</td>
                      <td style="border: 1px solid black; padding: 6px; font-size: 8.5pt;">${tp.mahir || 'Mampu menganalisis, merefleksi, dan mentransfer konsep ke konteks baru.'}</td>
                    </tr>
                  `).join('')}
              </tbody>
          </table>
          <table class="keterangan-table">
              <tr>
                  <th rowspan="2">KESIMPULAN</th>
                  <td>Tercapai</td>
                  <td>: Murid dianggap mencapai tujuan pembelajaran apabila minimal berada pada tahap <strong>Cakap</strong>.</td>
              </tr>
              <tr>
                  <td>Tindak Lanjut</td>
                  <td>: Tahap <strong>Baru Berkembang / Layak</strong> diberikan bimbingan remedial terfokus; tahap <strong>Mahir</strong> diberikan tantangan pengayaan.</td>
              </tr>
          </table>
        `
      : `
          <table class="kktp-table">
              <thead>
                  <tr>
                      <th rowspan="2" style="width: 5%;">NO.</th>
                      <th rowspan="2" style="width: 10%;">KODE<br/>TP</th>
                      <th rowspan="2" style="width: 45%;">Tujuan Pembelajaran (TP)</th>
                      <th colspan="4">Skala atau Interval Nilai</th>
                  </tr>
                  <tr>
                      <th class="bg-pink" style="width: 10%;">(0 – 49) %<br/>Belum Tuntas<br/>Remedial<br/>Semua</th>
                      <th class="bg-yellow" style="width: 10%;">(50 – 69) %<br/>Belum Tuntas<br/>Remedial<br/>Sebagian</th>
                      <th class="bg-green" style="width: 10%;">(70 – 89) %<br/>Sudah<br/>Tuntas</th>
                      <th class="bg-cyan" style="width: 10%;">(90 – 100) %<br/>Sudah Tuntas<br/>Pengayaan</th>
                  </tr>
              </thead>
              <tbody>
                  ${tujuanPembelajaran.map((tp, index) => `
                    <tr>
                      <td style="border: 1px solid black; padding: 8px; text-align: center;">${index + 1}</td>
                      <td style="border: 1px solid black; padding: 8px; text-align: center;">${tp.kode}</td>
                      <td style="border: 1px solid black; padding: 8px;">${tp.deskripsi}</td>
                      <td style="border: 1px solid black; padding: 8px;"></td>
                      <td style="border: 1px solid black; padding: 8px;"></td>
                      <td style="border: 1px solid black; padding: 8px;"></td>
                      <td style="border: 1px solid black; padding: 8px;"></td>
                    </tr>
                  `).join('')}
              </tbody>
          </table>
          
          <table class="keterangan-table">
              <tr>
                  <th rowspan="4">KETERANGAN</th>
                  <td>(0 – 49) %</td>
                  <td>: Remedial Seluruh Bagian</td>
                  <td>Belum Mencapai Ketuntasan</td>
              </tr>
              <tr>
                  <td>(50 – 69) %</td>
                  <td>: Remedial Sebagian</td>
                  <td>Belum Mencapai Ketuntasan</td>
              </tr>
              <tr>
                  <td>(70 – 89) %</td>
                  <td>: Tidak Remedial</td>
                  <td>Mencapai Ketuntasan</td>
              </tr>
              <tr>
                  <td>(90 – 100) %</td>
                  <td>: Pengayaan</td>
                  <td>Melampaui Ketuntasan</td>
              </tr>
          </table>
        `;

    const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]')).map(el => el.outerHTML).join('\n');
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
          <title>KKTP - ${subjectLabel}</title>
          <style>
              @page { size: letter; margin: 1cm 1cm 1cm 2cm; }
              body { font-family: 'Arial', 'Helvetica', 'Inter', sans-serif; line-height: 1.4; color: black; position: relative; margin: 0; padding: 0; }
              .header { text-align: center; margin-bottom: 25px; border-bottom: 3px double #000; padding-bottom: 10px; }
              .info-table { width: 100%; margin-bottom: 15px; font-size: 10pt; }
              .info-table td { padding: 2px 0; vertical-align: top; }
              .info-table td:first-child { width: 180px; }
              .info-table td:nth-child(2) { width: 15px; }
              
              .kktp-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 9pt; }
              .kktp-table th, .kktp-table td { border: 1px solid black; padding: 5px; }
              .kktp-table th { text-align: center; vertical-align: middle; background-color: #f3f4f6; }
              
              .bg-pink { background-color: #ffccff !important; -webkit-print-color-adjust: exact; }
              .bg-yellow { background-color: #ffff99 !important; -webkit-print-color-adjust: exact; }
              .bg-green { background-color: #99ff99 !important; -webkit-print-color-adjust: exact; }
              .bg-cyan { background-color: #99ffff !important; -webkit-print-color-adjust: exact; }
              
              .keterangan-table { width: 90%; margin: 0 auto 30px auto; border-collapse: collapse; font-size: 9pt; }
              .keterangan-table th, .keterangan-table td { border: 1px solid black; padding: 4px 8px; }
              .keterangan-table th { text-align: left; width: 120px; background-color: #f3f4f6; }
              
              .signature-section { display: flex; justify-content: space-between; margin-top: 40px; font-size: 10pt; }
              .signature-box { width: 250px; text-align: center; }
              .signature-space { height: 60px; }
              .signature-name { font-weight: bold; text-decoration: underline; }
              
              .watermark {
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%) rotate(-45deg);
                font-size: 40pt;
                color: rgba(0, 0, 0, 0.05);
                white-space: nowrap;
                pointer-events: none;
                z-index: -1;
                font-weight: bold;
                text-transform: uppercase;
              }
          
              table { width: 100%; border-collapse: collapse; margin-bottom: 20px; page-break-inside: auto; }
              tr { page-break-inside: avoid; page-break-after: auto; }
              thead { display: table-header-group; }
              tfoot { display: table-footer-group; }
            </style>
      
          ${styles}
          <style>
            td ul, .content-wrapper ul { list-style-type: disc !important; padding-left: 20px !important; margin-bottom: 8px !important; }
            td ol, .content-wrapper ol { list-style-type: decimal !important; padding-left: 20px !important; margin-bottom: 8px !important; }
            td p, .content-wrapper p { margin-bottom: 8px !important; }
            .html-content table { width: 100%; border-collapse: collapse; margin-top: 10px; margin-bottom: 10px; }
            .html-content th, .html-content td { border: 1px solid #cbd5e1; padding: 8px; }
            .html-content th { background-color: #f1f5f9; font-weight: bold; }
          </style></head>
      <body>
          ${getWatermarkHtml(profile)}
          <div class="header" style="position: relative;">
              ${useLogo && logoUrl ? `<img src="${logoUrl}" style="position: absolute; left: 0; top: 0; height: 80px; width: auto;" alt="Logo"/>` : ''}
              <div style="padding: 0 90px;">
                  <div style="font-size: 11pt; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px;">
                      ${isKemenag ? 'KEMENTERIAN AGAMA REPUBLIK INDONESIA' : 'KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH'}
                  </div>
                  <div style="font-size: 13pt; font-weight: bold; text-transform: uppercase; margin-top: 3px;">
                      ${formData.satuanPendidikan || 'SATUAN PENDIDIKAN'}
                  </div>
                  <div style="font-size: 9pt; margin-top: 2px;">
                      Tahun Pelajaran: ${formData.tahunPelajaran || '-'}
                  </div>
              </div>
              <hr style="border: none; border-top: 3px double #000; margin-top: 5px; margin-bottom: 20px; clear: both;" />
              
              <h3 style="margin: 0; font-size: 12pt; font-weight: bold; text-transform: uppercase;">
                  KRITERIA KETERCAPAIAN TUJUAN PEMBELAJARAN (KKTP)
              </h3>
              <div style="font-size: 10pt; margin-top: 5px; font-style: italic;">
                  ${pendekatanTitle} — Standar Kemendikdasmen
              </div>
          </div>
          
          <table class="info-table">
              <tr><td>SATUAN PENDIDIKAN</td><td>:</td><td>${formData.satuanPendidikan}</td></tr>
              <tr><td>FASE</td><td>:</td><td>${faseLabel}</td></tr>
              <tr><td>KELAS/SEMESTER</td><td>:</td><td>${kelasLabel} / ${formData.semester === '1' ? 'Ganjil' : 'Genap'}</td></tr>
              <tr><td>MATA PELAJARAN</td><td>:</td><td>${subjectLabel}</td></tr>
              <tr><td>PENDEKATAN KKTP</td><td>:</td><td>${pendekatanTitle}</td></tr>
              <tr><td>TAHUN PELAJARAN</td><td>:</td><td>${formData.tahunPelajaran}</td></tr>
          </table>
          
          ${kktpTableAndNoteHtml}
          
          ${(formData.kepalaSekolah || formData.guruMapel) ? `<div style="margin-top: 40px; display: flex; justify-content: space-between; text-align: center; font-size: 12px; page-break-inside: avoid;">
              <div style="width: 45%;">
                  <p>Mengetahui,</p>
                  <p>Kepala Sekolah</p>
                  <br><br><br><br>
                  <p style="font-weight: bold; text-decoration: underline;">${formData.kepalaSekolah || '................................'}</p>
                  <p>${formData.jenisNipKepalaSekolah || 'NIP'}. ${formData.nipKepalaSekolah || '................................'}</p>
              </div>
              <div style="width: 45%;">
                  <p>${formData.tempatTanggal || '................., .........................'}</p>
                  <p>Guru Mata Pelajaran</p>
                  <br><br><br><br>
                  <p style="font-weight: bold; text-decoration: underline;">${formData.guruMapel || '................................'}</p>
                  <p>${formData.jenisNipGuruMapel || 'NIP'}. ${formData.nipGuruMapel || '................................'}</p>
              </div>
          </div>` : ''}
          
          <script>
            setTimeout(() => {
              window.print();
            }, 1000);
          </script>
      </body>
      </html>
    `);
    printWindow.document.close();
    setIsPrintModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 mb-6">
        <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center text-2xl shadow-lg">
          <Target className="w-7 h-7 text-white" />
        </div>
        <div>
          <h3 className="text-2xl font-bold text-black">Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)</h3>
          <p className="text-gray-600">Generator KKTP 3 Pendekatan Resmi (PPA Revisi 2025 Kemendikdasmen)</p>
        </div>
      </div>

      <div className="space-y-6">
          
          <div className="pb-6 border-b border-gray-200">
            <h4 className="font-semibold text-amber-600 mb-4 flex items-center gap-2"><School size={18} /> Informasi Umum</h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <AIAssistedInput type="text" placeholder="Nama Satuan Pendidikan" value={formData.satuanPendidikan} onChange={e => setFormData({...formData, satuanPendidikan: e.target.value})} className="w-full bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Jenjang</label>
                <select value={formData.eduLevel} onChange={e => setFormData({...formData, eduLevel: e.target.value})} className="w-full bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all">
                  {educationLevels.map(level => (
                    <option key={level.id} value={level.id}>{level.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Fase</label>
                  <select value={formData.fase} onChange={e => setFormData({...formData, fase: e.target.value})} className="w-full bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all">
                    {phaseClassMap[formData.eduLevel]?.phases.map(p => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Kelas</label>
                  <select value={formData.kelas} onChange={e => setFormData({...formData, kelas: e.target.value})} className="w-full bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all">
                    {phaseClassMap[formData.eduLevel]?.classes[formData.fase]?.map(c => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Semester</label>
                <select value={formData.semester} onChange={e => setFormData({...formData, semester: e.target.value})} className="w-full bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all">
                  <option value="1">Ganjil (1)</option>
                  <option value="2">Genap (2)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Tahun Pelajaran</label>
                <AIAssistedInput type="text" value={formData.tahunPelajaran} onChange={e => setFormData({...formData, tahunPelajaran: e.target.value})} className="w-full bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all" />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-600 mb-1">Pendekatan KKTP (PPA Revisi 2025)</label>
                <select
                  value={formData.pendekatanKKTP || 'interval'}
                  onChange={e => setFormData({ ...formData, pendekatanKKTP: e.target.value as 'interval' | 'deskripsi' | 'rubrik' })}
                  className="w-full bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all"
                >
                  <option value="interval">1. Interval Nilai (0–49%, 50–69%, 70–89%, 90–100%)</option>
                  <option value="deskripsi">2. Deskripsi Kriteria (Memadai / Tidak Memadai)</option>
                  <option value="rubrik">3. Rubrik 4 Tahap (Baru Berkembang, Layak, Cakap, Mahir)</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-600 mb-1">Mata Pelajaran</label>
                <select value={formData.mapel} onChange={e => setFormData({...formData, mapel: e.target.value})} className="w-full bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all">
                  {getSubjectsForLevelAndPhase(formData.eduLevel, formData.fase).map(sub => (
                    <option key={sub.id} value={sub.id}>{sub.label}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-600 mb-1">Topik/Materi</label>
                <select 
                  value={formData.isCustomTopik ? 'lainnya' : formData.topikMateri} 
                  onChange={e => {
                    const val = e.target.value;
                    if (val === 'lainnya') {
                      setFormData({...formData, isCustomTopik: true, topikMateri: ''});
                    } else {
                      setFormData({...formData, isCustomTopik: false, topikMateri: val});
                    }
                  }} 
                  className="w-full bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all"
                >
                  {(topicsBySubject[formData.mapel] || topicsBySubject['default']).map((topic, idx) => (
                    <option key={idx} value={topic}>{topic}</option>
                  ))}
                  <option value="lainnya">Lainnya (+)</option>
                </select>
                {formData.isCustomTopik && (
                  <AIAssistedInput type="text" 
                    placeholder="Masukkan Topik/Materi secara manual..." 
                    value={formData.topikMateri} 
                    onChange={e => setFormData({...formData, topikMateri: e.target.value})} 
                    className="w-full bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all mt-3" 
                  />
                )}
              </div>

              <PDFRemixUpload 
                onTextExtracted={(text) => setFormData(prev => ({ ...prev, remixText: text }))}
                label="Remix dari PDF (Opsional)"
              />
            </div>
          </div>

          <div className="pb-6 border-b border-gray-200">
            <h4 className="font-semibold text-amber-600 mb-4 flex items-center gap-2"><UserCheck size={18} /> Data Guru & Kepala Sekolah</h4>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <AIAssistedInput type="text" placeholder="Nama Kepala Sekolah" value={formData.kepalaSekolah} onChange={e => setFormData({...formData, kepalaSekolah: e.target.value})} className="w-full bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all" />
                </div>
                <div className="col-span-2 flex gap-2">
                  <select value={formData.jenisNipKepalaSekolah} onChange={e => setFormData({...formData, jenisNipKepalaSekolah: e.target.value})} className="w-1/3 bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all">
                    <option value="NIP">NIP</option>
                    <option value="NUPTK">NUPTK</option>
                    <option value="NIY">NIY</option>
                    <option value="NRG">NRG</option>
                    <option value="NPK">NPK</option>
                  </select>
                  <AIAssistedInput type="text" placeholder="Nomor Induk Kepala Sekolah" value={formData.nipKepalaSekolah} onChange={e => setFormData({...formData, nipKepalaSekolah: e.target.value})} className="w-2/3 bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all" />
                </div>
                <div className="col-span-2">
                  <AIAssistedInput type="text" placeholder="Nama Guru Mata Pelajaran" value={formData.guruMapel} onChange={e => setFormData({...formData, guruMapel: e.target.value})} className="w-full bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all" />
                </div>
                <div className="col-span-2 flex gap-2">
                  <select value={formData.jenisNipGuruMapel} onChange={e => setFormData({...formData, jenisNipGuruMapel: e.target.value})} className="w-1/3 bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all">
                    <option value="NIP">NIP</option>
                    <option value="NUPTK">NUPTK</option>
                    <option value="NIY">NIY</option>
                    <option value="NRG">NRG</option>
                    <option value="NPK">NPK</option>
                  </select>
                  <AIAssistedInput type="text" placeholder="Nomor Induk Guru" value={formData.nipGuruMapel} onChange={e => setFormData({...formData, nipGuruMapel: e.target.value})} className="w-2/3 bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all" />
                </div>
                <div className="col-span-2">
                  <AIAssistedInput type="text" placeholder="Tempat & Tanggal Penetapan (cth: Surabaya, 15 Juli 2026)" value={formData.tempatTanggal} onChange={e => setFormData({...formData, tempatTanggal: e.target.value})} className="w-full bg-white border border-gray-300 rounded-xl p-3 text-black text-sm focus:border-amber-500 transition-all" />
                </div>
                <div className="col-span-2">
                  <LogoUploader useLogo={useLogo} setUseLogo={setUseLogo} logoUrl={logoUrl} setLogoUrl={setLogoUrl} />
                </div>
              </div>
            </div>
          </div>

          <div className="mb-4">
            <ModelSelector modality="text" value={selectedModel} onChange={setSelectedModel} disabled={isGenerating} />
          </div>
          <div className="flex flex-wrap gap-2 mt-4 w-full">
              <button 
                onClick={saveProgress}
                className="px-4 py-3 bg-red-100 hover:bg-slate-600 text-black rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"
                title="Simpan Progress"
              >
                <Save size={18} /> Simpan
              </button>
              <button 
                onClick={resetProgress}
                className="px-4 py-3 bg-red-100 hover:bg-slate-600 text-black rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"
                title="Reset Data"
              >
                <Trash2 size={18} /> Reset
              </button>
              <button 
            onClick={generateKKTP}
            disabled={isGenerating}
            className="flex-1 py-4 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-black rounded-xl font-bold text-lg transition-all shadow-lg hover:shadow-amber-500/25 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Menganalisis Kurikulum...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                <span>Generate KKTP Otomatis</span>
              </>
            )}
          </button>
            </div>

          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div>
            <div className="flex items-center justify-between mb-6">
              <h4 className="font-bold text-black flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                Preview Hasil Generate
              </h4>
              <div className="flex flex-wrap gap-2">
                <button 
                  onClick={handleAddTP}
                  className="p-2 bg-red-50 hover:bg-red-100 text-gray-700 rounded-lg transition-colors"
                  title="Tambah TP Manual"
                >
                  <Plus size={18} />
                </button>
                <button
                  onClick={() => {
                    const subjectLabel = getSubjectsForLevelAndPhase(formData.eduLevel, formData.fase).find(s => s.id === formData.mapel)?.label || formData.mapel;
                    const pendekatan = formData.pendekatanKKTP || 'interval';
                    const rows = pendekatan === 'deskripsi'
                      ? `<tr><th>No</th><th>Kode</th><th>Tujuan Pembelajaran</th><th>Kriteria Memadai</th><th>Status</th></tr>` +
                        tujuanPembelajaran.map((tp, i) => `<tr><td>${i + 1}</td><td>${tp.kode}</td><td>${tp.deskripsi}</td><td>${tp.kriteriaMemadai || '-'}</td><td>Memadai / Tidak Memadai</td></tr>`).join('')
                      : pendekatan === 'rubrik'
                      ? `<tr><th>No</th><th>Kode</th><th>Tujuan Pembelajaran</th><th>Baru Berkembang</th><th>Layak</th><th>Cakap</th><th>Mahir</th></tr>` +
                        tujuanPembelajaran.map((tp, i) => `<tr><td>${i + 1}</td><td>${tp.kode}</td><td>${tp.deskripsi}</td><td>${tp.baruBerkembang || '-'}</td><td>${tp.layak || '-'}</td><td>${tp.cakap || '-'}</td><td>${tp.mahir || '-'}</td></tr>`).join('')
                      : `<tr><th>No</th><th>Kode</th><th>Tujuan Pembelajaran</th><th>0-49% (Belum)</th><th>50-69% (Sebagian)</th><th>70-89% (Tuntas)</th><th>90-100% (Pengayaan)</th></tr>` +
                        tujuanPembelajaran.map((tp, i) => `<tr><td>${i + 1}</td><td>${tp.kode}</td><td>${tp.deskripsi}</td><td></td><td></td><td></td><td></td></tr>`).join('');
                    const html = `
                      <h1>KRITERIA KETERCAPAIAN TUJUAN PEMBELAJARAN (KKTP)</h1>
                      <p>Satuan Pendidikan: ${formData.satuanPendidikan || '-'} · Mata Pelajaran: ${subjectLabel} · Fase ${formData.fase} · Kelas ${formData.kelas} · Tahun Pelajaran ${formData.tahunPelajaran}</p>
                      <table>${rows}</table>
                    `;
                    exportHtmlToDocx(html, `KKTP_${subjectLabel || 'Kurikulum'}`, {
                      title: `KKTP - ${subjectLabel}`,
                      profile,
                    });
                    toast.success('File Word KKTP (.docx) berhasil diunduh!');
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-[#2b579a] hover:bg-blue-900 text-white rounded-lg text-sm font-medium transition-colors shadow"
                >
                  <FileText size={16} />
                  Unduh Word (.docx)
                </button>
                <button 
                  onClick={() => setIsPrintModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-colors shadow-lg shadow-emerald-500/20"
                >
                  <Printer size={16} />
                  Cetak / PDF
                </button>
              </div>
            </div>

            <div className="mb-4">
              <RegulasiBadge
                mapel={formData.mapel}
                extraCitations={['PPA Revisi 2025 (3 Pendekatan KKTP)']}
              />
            </div>

            <div className="space-y-4">
              {tujuanPembelajaran.map((tp, index) => (
                <div key={index} className="group relative border-b border-gray-200 pb-6 mb-2 last:border-0 last:pb-0">
                  <div className="flex gap-4">
                    <div className="w-24 shrink-0">
                      <label className="block text-[10px] uppercase tracking-wider font-bold text-gray-500 mb-1">Kode</label>
                      <AIAssistedInput type="text" 
                        value={tp.kode} 
                        onChange={e => handleTPChange(index, 'kode', e.target.value)} 
                        className="w-full bg-white border border-gray-300 rounded-lg p-2 text-black text-sm focus:border-amber-500 transition-all" 
                      />
                    </div>
                    <div className="flex-1">
                      <label className="block text-[10px] uppercase tracking-wider font-bold text-gray-500 mb-1">Deskripsi Tujuan Pembelajaran</label>
                      <AIAssistedTextarea value={tp.deskripsi} 
                        onChange={e => handleTPChange(index, 'deskripsi', e.target.value)} 
                        className="w-full bg-white border border-gray-300 rounded-lg p-2 text-black text-sm focus:border-amber-500 transition-all min-h-[80px]" />
                      {formData.pendekatanKKTP === 'deskripsi' && tp.kriteriaMemadai && (
                        <div className="mt-2 p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
                          <span className="font-bold">Kriteria Memadai:</span> {tp.kriteriaMemadai}
                        </div>
                      )}
                      {formData.pendekatanKKTP === 'rubrik' && (tp.baruBerkembang || tp.layak || tp.cakap || tp.mahir) && (
                        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
                          <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg"><span className="font-bold text-rose-800 block">Baru Berkembang</span>{tp.baruBerkembang || '-'}</div>
                          <div className="p-2 bg-amber-50 border border-amber-200 rounded-lg"><span className="font-bold text-amber-800 block">Layak</span>{tp.layak || '-'}</div>
                          <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg"><span className="font-bold text-emerald-800 block">Cakap</span>{tp.cakap || '-'}</div>
                          <div className="p-2 bg-cyan-50 border border-cyan-200 rounded-lg"><span className="font-bold text-cyan-800 block">Mahir</span>{tp.mahir || '-'}</div>
                        </div>
                      )}
                    </div>
                    <button 
                      onClick={() => handleRemoveTP(index)}
                      disabled={tujuanPembelajaran.length === 1}
                      className="absolute -top-2 -right-2 w-8 h-8 bg-red-500 text-black rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all shadow-lg disabled:hidden"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8">
              <AIVisualGenerator 
                context={{
                  subject: subjectsByLevel[formData.eduLevel]?.find(s => s.id === formData.mapel)?.label || formData.mapel,
                  topic: formData.topikMateri,
                  level: educationLevels.find(l => l.id === formData.eduLevel)?.label || formData.eduLevel,
                  phase: phaseClassMap[formData.eduLevel]?.phases.find(p => p.id === formData.fase)?.label || formData.fase,
                  class: phaseClassMap[formData.eduLevel]?.classes[formData.fase]?.find(c => c.id === formData.kelas)?.label || formData.kelas,
                }}
              />
            </div>

            <div className="mt-8 p-6 bg-amber-500/5 border border-amber-500/10 rounded-2xl text-center">
              <p className="text-gray-600 text-sm mb-4 italic">
                "Jangan lupa support saya agar makin berusaha dalam memperbaiki website ini"
              </p>
              <button 
                onClick={() => setIsPrintModalOpen(true)}
                className="px-6 py-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 rounded-full text-sm font-semibold transition-all border border-amber-500/20"
              >
                Dukung Pengembang ☕
              </button>
            </div>
          </div>
        </div>

      <PrintSupportModal 
        isOpen={isPrintModalOpen} 
        onClose={() => setIsPrintModalOpen(false)} 
        onConfirm={printDocument} 
      />
    </div>
  );
}
