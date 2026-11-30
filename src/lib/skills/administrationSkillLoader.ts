/**
 * Digen.id Runtime Administration & Module Skill Loader (v2.0.0)
 * Menegakkan standar pedagogik Kurikulum Merdeka resmi Kemendikdasmen (2025-2026) & Kemenag (KBC Panca Cinta).
 * Mengunci taksonomi fase, CP resmi (BSKAP 046/2025 & BKPDM 020/2026), 8 Dimensi Profil Lulusan (Permendikdasmen 10/2025),
 * Standar Proses Pembelajaran Mendalam (Permendikdasmen 1/2026), serta penggunaan istilah baku "Murid".
 *
 * Invariant: Pure functional, zero state, zero database modification.
 */

export interface AdministrationSkillContext {
  jenjang: string;
  fase: string;
  kelas: string;
  mapel: string;
  topik?: string;
  model: string;
  formatPerangkat: 'standar' | 'kemenag';
  hasInklusi?: boolean;
  jumlahInklusi?: number | string;
  kerangkaTaksonomi?: string;
  levelTaksonomi?: string;
}

export function buildAdministrationSkillPrompt(ctx: AdministrationSkillContext): string {
  const sections: string[] = [];

  // 1. Standar Regulasi Kemendikdasmen 2025-2026 & Taksonomi Fase
  sections.push(`
=== STANDAR REGULASI & PEDAGOGIK KEMENDIKDASMEN 2025–2026 (ANTI-HALUSINASI) ===
1. ALUR FASE & TERMINOLOGI RESMI:
   - Pastikan kedalaman materi dan bahasa sesuai Fase ${ctx.fase.toUpperCase()} (Jenjang ${ctx.jenjang.toUpperCase()}, Kelas ${ctx.kelas}).
   - Acuan hukum resmi: Permendikdasmen No. 10/2025 (SKL & 8 Dimensi Profil Lulusan), Permendikdasmen No. 12/2025 (Standar Isi), Permendikdasmen No. 13/2025 (Kurikulum & Kokurikuler), Permendikdasmen No. 1/2026 (Standar Proses Pembelajaran Mendalam: Berkesadaran, Bermakna, Menggembirakan), SK BSKAP 046/H/KR/2025 (CP Mapel Umum), & SK BKPDM 020/2026 (CP Pendidikan Agama & Budi Pekerti).
   - WAJIB gunakan istilah resmi 'Murid' (DILARANG memakai 'siswa' atau 'peserta didik') di seluruh isi dokumen.
   - DILARANG menggunakan istilah Kurikulum 2013 ('KI', 'KD', 'Silabus', 'KKM'), istilah kementerian lama ('Kemendikbudristek'), atau 'PMM' (gunakan 'Ruang GTK / Rumah Pendidikan').
   - Gunakan '8 Dimensi Profil Lulusan' (Keimanan & Ketakwaan terhadap Tuhan YME, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian, Kesehatan, Komunikasi) — BUKAN 6 Dimensi Profil Pelajar Pancasila.
   - DILARANG memuat singkatan 'P5' atau 'Proyek Penguatan Profil Pelajar Pancasila'. Selalu gunakan istilah 'Kegiatan Kokurikuler' atau 'Modul Kokurikuler'.`);

  // 2. Operasionalisasi Model Pembelajaran
  const modelKey = (ctx.model || '').toLowerCase();
  let sintaksModel = '';
  if (modelKey.includes('pbl') || modelKey.includes('problem')) {
    sintaksModel = `Wajib ikuti 5 sintaks Problem-Based Learning yang selaras dengan pengalaman belajar Memahami, Mengaplikasikan, dan Merefleksikan: (1) Orientasi murid pada masalah, (2) Mengorganisasi murid untuk belajar, (3) Membimbing penyelidikan individu/kelompok, (4) Mengembangkan dan menyajikan hasil karya, (5) Menganalisis dan mengevaluasi proses pemecahan masalah.`;
  } else if (modelKey.includes('pjbl') || modelKey.includes('project')) {
    sintaksModel = `Wajib ikuti 6 sintaks Project-Based Learning: (1) Menentukan pertanyaan mendasar, (2) Mendesain perencanaan produk, (3) Menyusun jadwal pembuatan, (4) Memonitor keaktifan dan perkembangan proyek murid, (5) Menguji hasil, (6) Mengevaluasi pengalaman belajar.`;
  } else if (modelKey.includes('inquiry') || modelKey.includes('discovery')) {
    sintaksModel = `Wajib ikuti 6 tahap Discovery/Inquiry: (1) Stimulation (pemberian rangsangan), (2) Problem statement (identifikasi masalah), (3) Data collection (pengumpulan data), (4) Data processing (pengolahan data), (5) Verification (pembuktian), (6) Generalization (penarikan kesimpulan).`;
  } else if (modelKey.includes('cinta')) {
    sintaksModel = `Pendekatan Kurikulum Berbasis Cinta (KBC Kemenag — KMA No. 1503/2025, KMA No. 512/2026, & Kepdirjen Pendis No. 6077/2025): Terapkan pembelajaran penuh kasih sayang (compassionate teaching) berbasis 5 Pilar Panca Cinta (Cinta Allah & Rasul-Nya, Cinta Ilmu Pengetahuan, Cinta Diri & Sesama Manusia, Cinta Lingkungan/Ekoteologi, Cinta Tanah Air) melalui suasana kelas dialogis sebagai rumah kedua yang aman secara psikologis.`;
  } else if (modelKey.includes('diferensiasi')) {
    sintaksModel = `Pembelajaran Berdiferensiasi: Rancang variasi pada Konten (materi bertingkat), Proses (aktivitas visual/auditori/kinestetik), dan Produk (pilihan bentuk tugas akhir murid).`;
  } else {
    sintaksModel = `Terapkan sintaks model pembelajaran aktif yang berpusat pada murid (student-centered) dengan 3 prinsip Berkesadaran, Bermakna, dan Menggembirakan serta tahapan Memahami, Mengaplikasikan, dan Merefleksikan.`;
  }

  sections.push(`
2. OPERASIONALISASI MODEL PEMBELAJARAN:
   - Model Pembelajaran: ${ctx.model}.
   - SINTAKS WAJIB PADA KEGIATAN INTI: ${sintaksModel}
   - Rincikan aktivitas guru dan murid secara konkret dan interaktif di setiap fase/sintaks, bukan sekadar teori umum.`);

  // 3. Konteks Khusus Kemenag (Jika Dipilih)
  if (ctx.formatPerangkat === 'kemenag') {
    sections.push(`
3. MANDAT KHUSUS KEMENAG & KURIKULUM BERBASIS CINTA (KBC):
   - Acuan resmi: KMA No. 1503 Tahun 2025, KMA No. 512 Tahun 2026 tentang Pedoman Kurikulum Berbasis Cinta, dan Kepdirjen Pendis No. 6077 Tahun 2025 tentang Panduan KBC.
   - Integrasikan secara nyata 5 Pilar Panca Cinta: (1) Cinta kepada Allah dan Rasul-Nya (spiritualitas), (2) Cinta Ilmu Pengetahuan, (3) Cinta pada Diri Sendiri dan Sesama Manusia (empati & anti-perundungan), (4) Cinta Lingkungan (kesadaran ekoteologi), dan (5) Cinta Tanah Air/Bangsa.
   - Bangun suasana kelas yang humanis, inklusif, dialogis, dan aman secara psikologis serta sertakan asesmen formatif yang memantau perkembangan karakter dan akhlak mulia murid.`);
  }

  // 4. Adaptasi Inklusi (ABK)
  if (ctx.hasInklusi && (Number(ctx.jumlahInklusi) || 0) > 0) {
    sections.push(`
4. MODIFIKASI PEMBELAJARAN INKLUSI (MURID BERKEBUTUHAN KHUSUS):
   - Di kelas terdapat ${ctx.jumlahInklusi} murid berkebutuhan khusus/inklusi.
   - Sediakan catatan diferensiasi akomodatif pada bagian kegiatan inti dan rubrik penilaian (misal: instruksi visual konkret, waktu pengerjaan fleksibel, media adaptif, dan pendampingan tutor sebaya).`);
  }

  // 5. Aturan Larangan Keras (Negative Constraints)
  sections.push(`
5. LARANGAN KERAS:
   - DILARANG menghasilkan teks pembuka atau penutup basa-basi di luar format JSON.
   - DILARANG membiarkan bagian ringkasan materi atau contoh nyata kosong atau terlalu singkat. Berikan penjelasan mendalam yang langsung dapat dipraktikkan guru bersama murid.`);

  return sections.join('\n');
}
