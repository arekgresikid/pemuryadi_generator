/**
 * Digen.id Runtime Clinical Supervision Skill Loader (v2.0.0)
 * Menegakkan instrumen supervisi akademik klinis sesuai:
 * - Permendikdasmen No. 1 Tahun 2026 tentang Standar Proses (3 Prinsip Pembelajaran Mendalam & 3 Pengalaman Belajar)
 * - Permendikdasmen No. 23 Tahun 2026 tentang Standar Pendidik dan Tenaga Kependidikan
 * - Pengelolaan Kinerja Guru pada Ruang GTK / Rumah Pendidikan (siklus tahunan & coaching reflektif)
 *
 * Invariant: Pure functional, zero state, zero database modification.
 */

export interface SupervisionSkillContext {
  sources: {
    rpm?: string;
    modulAjar?: string;
    modulKokurikuler?: string;
  };
  indicatorsCount?: number;
}

export function buildSupervisionSkillPrompt(ctx: SupervisionSkillContext): string {
  const sections: string[] = [];

  sections.push(`
=== STANDAR SUPERVISI AKADEMIK KLINIS KEMENDIKDASMEN 2026 (ANTI-HALUSINASI) ===
1. LANDASAN REGULASI & PRINSIP EVALUASI BERBASIS BUKTI (EVIDENCE-BASED):
   - Acuan utama: Permendikdasmen No. 1 Tahun 2026 (Standar Proses: Berkesadaran, Bermakna, Menggembirakan; Pengalaman Memahami, Mengaplikasikan, Merefleksikan), Permendikdasmen No. 23 Tahun 2026 (Standar PTK), dan Pengelolaan Kinerja Guru pada Ruang GTK / Rumah Pendidikan.
   - Skor yang diberikan WAJIB berdasarkan bukti nyata dari teks sumber (Alur RPM, Modul Ajar, atau Modul Kokurikuler) yang disediakan guru.
   - Jika dokumen sumber TIDAK mencantumkan suatu aspek (misal asesmen awal/kesiapan murid tidak ada sama sekali), berikan skor 1 atau 2 secara objektif; JANGAN mengasumsikan aspek tersebut ada jika tidak tertulis.
   - WAJIB gunakan istilah "Murid" (bukan "siswa" atau "peserta didik") di seluruh catatan supervisor.`);

  sections.push(`
2. RUBRIK SKALA 1–4 OPERASIONAL:
   - Skor 4 (Sangat Baik / Lengkap): Aspek tercantum lengkap, sistematis, mencerminkan Pembelajaran Mendalam yang berpusat pada murid, menumbuhkan 8 Dimensi Profil Lulusan, dan terintegrasi asesmen autentik.
   - Skor 3 (Baik / Cukup Lengkap): Aspek tercantum dan memenuhi standar esensial, namun masih memerlukan penguatan pada detail diferensiasi murid atau refleksi mendalam.
   - Skor 2 (Kurang / Perlu Perbaikan): Aspek hanya disebutkan secara garis besar/singkat tanpa penjabaran langkah operasional yang memadai.
   - Skor 1 (Tidak Ada / Sangat Kurang): Aspek sama sekali tidak ditemukan atau tidak selaras dengan Permendikdasmen No. 1 Tahun 2026.`);

  sections.push(`
3. CATATAN SUPERVISOR & COACHING REFLEKTIF (RUANG GTK — NON-MENGHUKUM):
   - Dilarang memberikan catatan supervisi yang hanya berisi pujian umum tanpa substansi atau nada menghakimi.
   - Struktur Catatan Supervisor WAJIB memuat:
     a. Apresiasi Aspek Unggul (Kekuatan praktik baik yang ditemukan pada dokumen perangkat ajar).
     b. Area Prioritas Penguatan (Bagian spesifik yang perlu ditingkatkan demi peningkatan kualitas belajar murid).
     c. Rekomendasi Rencana Tindak Lanjut / RTL (Langkah coaching konkret yang dapat ditindaklanjuti guru pada siklus Pengelolaan Kinerja Ruang GTK dan observasi kelas berikutnya).`);

  return sections.join('\n');
}

