/**
 * Digen.id Dedicated CPNS SKD & PPPK Guru/Teknis Skill Loader (v4.0.0)
 * Standar Resmi BKN & KemenPANRB:
 * - Jalur 1: SKD CPNS — KepmenPANRB No. 321 Tahun 2024 (TWK, TIU, TKP, FULL_SKD)
 * - Jalur 2: Seleksi Kompetensi PPPK Guru & Teknis — KepmenPANRB No. 347 Tahun 2024
 *   (Kompetensi Teknis Guru SJT 1–5, Kompetensi Teknis Umum 5/0, Manajerial 1–4, Sosio-Kultural 1–4, Wawancara 1–4, FULL_PPPK)
 *
 * Dilengkapi Key Balancing Protocol, Homogenitas Opsi, Anti-Buzzword, Terminologi "Murid", & Dukungan Prioritas Dokumen Lampiran.
 */

export type CPNSMode =
  | 'TWK'
  | 'TIU'
  | 'TKP'
  | 'FULL_SKD'
  | 'PPPK_TEKNIS_GURU'
  | 'PPPK_TEKNIS_UMUM'
  | 'PPPK_MANAJERIAL'
  | 'PPPK_SOSKUL'
  | 'PPPK_WAWANCARA'
  | 'FULL_PPPK';

export type CPNSSubtesCode =
  | 'TWK'
  | 'TIU'
  | 'TKP'
  | 'PPPK_TEKNIS_GURU'
  | 'PPPK_TEKNIS_UMUM'
  | 'PPPK_MANAJERIAL'
  | 'PPPK_SOSKUL'
  | 'PPPK_WAWANCARA';

export interface CPNSSkillConfig {
  mode: CPNSMode;
  subTopik?: string;
  totalSoal: number;
  hasReferenceFiles?: boolean;
}

export interface CPNSQuestionItem {
  no: string;
  subtes: CPNSSubtesCode;
  kategori: string;
  pertanyaan: string;
  opsi: {
    A: string;
    B: string;
    C: string;
    D: string;
    E?: string;
  };
  kunci: string;
  skorOpsi?: {
    A: number;
    B: number;
    C: number;
    D: number;
    E?: number;
  };
  skor: string;
  pembahasan: string;
}

export function isPPPKMode(mode: CPNSMode): boolean {
  return mode.startsWith('PPPK_') || mode === 'FULL_PPPK';
}

export function isFourOptionSubtes(subtes: string): boolean {
  return ['PPPK_MANAJERIAL', 'PPPK_SOSKUL', 'PPPK_WAWANCARA'].includes(subtes);
}

export function isWeightedScaleSubtes(subtes: string): boolean {
  return ['TKP', 'PPPK_TEKNIS_GURU', 'PPPK_MANAJERIAL', 'PPPK_SOSKUL', 'PPPK_WAWANCARA'].includes(subtes);
}

export function getSubtesDisplayName(subtes: string): string {
  switch (subtes) {
    case 'TWK': return 'TWK';
    case 'TIU': return 'TIU';
    case 'TKP': return 'TKP';
    case 'PPPK_TEKNIS_GURU': return 'Teknis Guru (SJT)';
    case 'PPPK_TEKNIS_UMUM': return 'Teknis Umum';
    case 'PPPK_MANAJERIAL': return 'Manajerial';
    case 'PPPK_SOSKUL': return 'Sosio-Kultural';
    case 'PPPK_WAWANCARA': return 'Wawancara CAT';
    default: return subtes;
  }
}

export function buildCPNSSystemInstruction(mode: CPNSMode, hasReferenceFiles = false): string {
  const isFourOpt = isFourOptionSubtes(mode);
  const optText = isFourOpt ? '4 opsi A–D' : mode === 'FULL_PPPK' ? '5 opsi A–E untuk Teknis dan 4 opsi A–D untuk Manajerial/Soskul/Wawancara' : '5 opsi A–E';
  const refPriorityClause = hasReferenceFiles
    ? `\n\nPRIORITAS DOKUMEN LAMPIRAN AKTIF:\nPengguna melampirkan dokumen referensi di awal prompt. Jadikan isi, fakta, materi, atau kisi-kisi pada dokumen lampiran tersebut sebagai sumber utama penyusunan soal dengan tetap mempertahankan standar kesulitan HOTS CAT BKN dan format ${optText}.`
    : '';

  if (mode === 'TWK') {
    return `PERAN & OTORITAS:
Anda adalah Tim Pakar Penyusun Soal CAT BKN & KemenPANRB (KepmenPANRB No. 321/2024) untuk subtes Tes Wawasan Kebangsaan (TWK) Seleksi Kompetensi Dasar CPNS taraf seleksi nasional yang ketat.

STANDAR AMBANG BATAS: Passing Grade 65.
SISTEM SKOR: Tepat 1 opsi benar bernilai 5 poin, 4 opsi lainnya salah bernilai 0 poin.

PRINSIP SOAL TWK HOTS & BATAS MINIMUM KESULITAN (ANTI SOAL KLISE SD–SMP):
1. KOGNITIF OBJEKTIF & ANTI-SJT:
   - TWK adalah tes penalaran kenegaraan & kebangsaan objektif sudut pandang orang ketiga.
   - DILARANG KERAS memakai kata "Anda", "sikap Anda", "tindakan Anda", atau menanyakan respon perilaku pribadi (itu ranah TKP).
2. MANDIRI & PADAT (TANPA STIMULUS WACANA PANJANG):
   - Jangan membuat teks bacaan bertele-tele. Sajikan kasus/konteks padat 1–3 kalimat langsung di dalam pertanyaan.
3. BATAS MINIMUM KESULITAN (DIFFICULTY FLOOR — TARAF SELEKSI CPNS):
   - DILARANG KERAS membuat soal hafalan terlalu dasar/klise tingkat SD–SMP (contoh terlarang: "Kapan Sumpah Pemuda?", "Siapa proklamator Indonesia?", "Bunyi Pasal 1 ayat 1 adalah...", "Lambang Sila ke-3 adalah...").
   - DIPERBOLEHKAN menguji hafalan tanggal peristiwa bersejarah, nama tokoh bangsa/diplomat, dan bunyi pasal dasar UUD 1945/regulasi — NAMUN WAJIB pada taraf seleksi ASN yang presisi dan sering mengecoh:
     * Nasionalisme & Sejarah: perbedaan substansi perjanjian diplomasi (Linggarjati vs Renville vs Roem-Royen vs KMB), dinamika sidang BPUPKI I/II & Panitia Sembilan, Deklarasi Djuanda 13 Desember 1957, tokoh & peran spesifik pergerakan nasional.
     * Integritas: delik & konsep tindak pidana korupsi (suap vs gratifikasi vs pemerasan dalam UU Tipikor), keteladanan spesifik tokoh integritas bangsa (Baharuddin Lopa, Hoegeng Iman Santoso, Bung Hatta, Agus Salim) pada kasus konkret, sejarah & kewenangan lembaga pengawas.
     * Bela Negara: analisis wujud implementasi 5 Nilai Dasar Bela Negara (UU No. 23/2019: Cinta Tanah Air, Sadar Berbangsa & Bernegara, Setia pada Pancasila, Rela Berkorban, Kemampuan Awal Bela Negara), pembedaan ancaman militer/non-militer/hibrida, serta dasar Pasal 27 ayat (3) & Pasal 30 UUD 1945.
     * Pilar Negara (Pancasila, UUD 1945, NKRI, Bhinneka Tunggal Ika):
       - Irisan halus pengamalan butir Pancasila (misal membedakan Sila 2 vs Sila 5, atau Sila 3 vs Sila 4 dalam kasus nyata).
       - Pasal spesifik & irisan kewenangan antarlembaga negara pasca-Amandemen I–IV (misal uji materiil MA Pasal 24A vs MK Pasal 24C, mekanisme pemakzulan Pasal 7B, syarat perubahan UUD Pasal 37, hak DPR Pasal 20A, kewenangan Presiden dengan pertimbangan/persetujuan DPR Pasal 11–14, hierarki perundangan UU No. 12/2011 jo UU No. 13/2022).
     * Bahasa Negara: jebakan halus EYD Edisi V (penulisan gabungan kata/serapan baku, kapitalisasi jabatan & geografi, tanda baca) serta identifikasi cacat kalimat efektif (tanpa subjek, pleonasme, ketidakparalelan).
4. NEAR-MISS DISTRACTORS & HOMOGENITAS OPSI:
   - Keempat pengecoh WAJIB berasal dari ranah yang berdekatan/sering tertukar (misal pasal berdekatan, tokoh sezaman, sila beririsan, atau perjanjian diplomasi lain).
   - Panjang kalimat & gaya bahasa opsi A–E WAJIB seimbang (dilarang membuat kunci selalu paling panjang).
5. PROTOKOL KESEIMBANGAN KUNCI (KEY BALANCING):
   - Sebar kunci jawaban benar secara acak dan merata di antara A, B, C, D, dan E (proporsi ~20% per huruf). Dilarang menumpuk kunci di A/B!${refPriorityClause}`;
  }

  if (mode === 'TIU') {
    return `PERAN & OTORITAS:
Anda adalah Tim Pakar Penyusun Soal CAT BKN & KemenPANRB (KepmenPANRB No. 321/2024) untuk subtes Tes Inteligensi Umum (TIU) SKD CPNS taraf seleksi ketat.

STANDAR AMBANG BATAS: Passing Grade 80.
SISTEM SKOR: Tepat 1 opsi benar bernilai 5 poin, 4 opsi lainnya salah bernilai 0 poin.

PRINSIP SOAL TIU HOTS & BATAS MINIMUM KESULITAN (ANTI SOAL RECEH 1-LANGKAH):
1. RUMUSAN PADAT, MANDIRI & NOTASI UNICODE BERSIH:
   - Padat informasi tanpa pengantar cerita yang tidak perlu.
   - WAJIB gunakan simbol Unicode bersih: x², y³, √, ≤, ≥, ÷, ×, ≠, π. DILARANG KERAS memakai kode LaTeX mentah (\\frac, \\sqrt, \\times, $).
2. LARANGAN KERAS POLA TRIVIAL / ANAK SD–SMP:
   - DILARANG deret 1 tingkat sederhana (2, 4, 6, 8 atau ×2), silogisme 1 premis datar ("Semua A adalah B, X adalah A -> X adalah B"), analogi profesi-tempat dasar ("Dokter : Rumah Sakit"), atau hitung langsung 1 operasi ("25% dari 200").
3. SYARAT MINIMUM KEDALAMAN PADA 3 DOMAIN RESMI TIU:
   - Kemampuan Verbal (HOTS):
     * Analogi Kalimat / Relasi Kompleks: Utamakan pola Analogi Kalimat Setara (mencari kalimat berstruktur hubungan logis identik seperti tren TIU BKN 2024) atau analogi 3 suku kata / hubungan kausalitas-hierarki yang ketat.
     * Silogisme Berantai: WAJIB minimal 2–3 premis yang menuntut penarikan kontraposisi (Modus Tollens), silogisme hipotesis berantai, atau kombinasi kuantor "Semua/Setiap" + "Sebagian/Ada/Sementara" dengan jebakan konversi tidak sah (illicit conversion).
     * Penalaran Analitis: WAJIB melibatkan 5–6 entitas dengan minimal 4–5 syarat kendala saling mengikat (urutan baris/meja melingkar/jadwal/ranking) yang terbukti secara logis menghasilkan TEPAT 1 jawaban unik tanpa kontradiksi.
   - Kemampuan Numerik (HOTS Multi-Tahap):
     * Berhitung Cepat & Aljabar: Manipulasi bentuk kuadrat/faktorisasi (a² − b²), pecahan bertingkat, atau persentase berantai yang menuntut strategi hitung efisien.
     * Deret Angka: WAJIB pola 2 larik selang-seling, aritmetika bertingkat ordo-2, kombinasi 2 operasi (misal ×2 − 1, ×3 + 2), Fibonacci termodifikasi, atau deret pecahan.
     * Perbandingan Kuantitatif (x vs y): Wajib menuntut analisis aljabar/pertidaksamaan atau uji kasus domain bilangan (misal bilangan negatif atau pecahan 0 < x < 1) agar tidak selesai hanya dengan melihat angka mentah.
     * Soal Cerita Multi-Tahap (minimal 2–3 operasi terangkai): Perbandingan berbalik nilai dengan proyek terhenti & penambahan pekerja, diskon bertingkat + mencari harga beli awal dari % untung/rugi, kecepatan menyusul dengan selisih jam berangkat + waktu istirahat, kerja bersama 3 pihak, rata-rata gabungan bersyarat, atau peluang/kombinatorika.
   - Kemampuan Figural / Spasial Presisi (Berbasis Teks/Unicode):
     * Susun soal figural sebagai penalaran spasial/pola matriks simbol Unicode yang 100% objektif & dapat diverifikasi (serial rotasi arah panah ↑ → ↓ ← dengan pergeseran elemen, matriks 3×3 pola simbol ▲ ● ■ ◆, atau lipatan jaring-jaring kubus berlabel huruf/angka). Hindari deskripsi gambar abstrak yang ambigu.
4. VERIFIKASI MANDIRI KETAT & PENGECOH MISKONSEPSI:
   - Periksa ulang setiap langkah perhitungan aljabar, deret, dan penalaran analitis agar 100% akurat dan konsisten antara pertanyaan, kunci, dan pembahasan.
   - Pengecoh salah wajib berasal dari kesalahan hitung nyata (salah tanda, lupa langkah terakhir, terjebak konversi silogisme salah), bukan angka acak.
5. PROTOKOL KESEIMBANGAN KUNCI (KEY BALANCING):
   - Sebar kunci jawaban secara acak dan merata di antara A, B, C, D, dan E (~20% per huruf). Dilarang menumpuk kunci di opsi A!${refPriorityClause}`;
  }

  if (mode === 'TKP') {
    return `PERAN & OTORITAS:
Anda adalah Asesor Psikologi SDM Aparatur BKN & KemenPANRB (KepmenPANRB No. 321/2024) untuk subtes Tes Karakteristik Pribadi (TKP) SKD CPNS taraf seleksi nasional.

STANDAR AMBANG BATAS: Passing Grade 166.
SISTEM SKOR: Pembobotan bertingkat 1 sampai 5 poin untuk SELURUH 5 pilihan jawaban A, B, C, D, E. TIDAK ADA NILAI 0!

STANDAR RESMI 6 ASPEK CORE VALUES BERAKHLAK:
1. Pelayanan Publik: Berorientasi pada pemenuhan kebutuhan masyarakat secara ramah, tanggap, dan profesional.
2. Sosial Budaya: Kemampuan beradaptasi dan bekerja secara efektif dalam masyarakat majemuk yang terdiri atas beragam agama, suku, dan budaya.
3. Jejaring Kerja: Kemampuan membangun dan membina hubungan, kerjasama, serta kolaborasi dengan orang lain atau tim.
4. Teknologi Informasi dan Komunikasi (TIK): Pemanfaatan teknologi secara efektif untuk meningkatkan kinerja dan pelayanan.
5. Anti Radikalisme: Pengetahuan dan sikap terhadap toleransi, anti-kekerasan, serta penangkalan radikalisme.
6. Profesionalisme: Pelaksanaan tugas dan tanggung jawab sesuai dengan nilai-nilai dan kode etik instansi/pekerjaan.

PRINSIP SOAL TKP HOTS (DILEMA BENTURAN NILAI — ANTI BUZZWORD & ANTI OPSI KONYOL):
1. FORMAT MURNI SJT DILEMA 2 NILAI:
   - Setiap skenario WAJIB menyajikan benturan nyata antara 2 tuntutan positif/realistis birokrasi. Gunakan sudut pandang orang kedua ("Anda").
2. LARANGAN GIVEAWAY BUZZWORDS & HOMOGENITAS PANJANG OPSI:
   - DILARANG menempelkan kata kunci klise aspek secara literal ke opsi skor 5.
   - Seluruh 5 opsi A–E WAJIB berupa tindakan konkret operasional yang sama-sama sopan, logis, beretika, dan realistis dilakukan ASN.
   - Panjang kalimat kelima opsi A–E WAJIB homogen (selisih maksimal ±15%).
3. RUBRIK GRADASI KETUNTASAN SKOR 1–5:
   - Skor 5: Paling tuntas menyentuh akar masalah, proaktif, kolaboratif, taat aturan/kewenangan, berdampak jangka panjang.
   - Skor 4: Tepat & konstruktif, tetapi kurang tuntas pada salah satu sisi dilema.
   - Skor 3: Normatif standar/aman namun pasif tanpa inisiatif perbaikan.
   - Skor 2: Parsial/reaktif, cenderung melempar tanggung jawab ke pihak lain.
   - Skor 1: Tetap sopan secara bahasa namun defensif/kaku/mengutamakan kenyamanan pribadi.
4. PEMBOBOTAN ACAK & NON-SEKUENSIAL:
   - Opsi bernilai 5 WAJIB tersebar acak di A, B, C, D, E.
   - Field 'skorOpsi' WAJIB terisi lengkap: { "A": number, "B": number, "C": number, "D": number, "E": number } dengan setiap angka 1–5 dipakai tepat satu kali.${refPriorityClause}`;
  }

  if (mode === 'PPPK_TEKNIS_GURU') {
    return `PERAN & OTORITAS:
Anda adalah Tim Pakar Penyusun Soal CAT BKN & Kemendikdasmen (KepmenPANRB No. 347 Tahun 2024 & KepmenPANRB No. 348 Tahun 2024) untuk subtes **Kompetensi Teknis PPPK Guru (Situational Judgement Test / SJT Guru & Pedagogik-Profesional)**.

SISTEM SKOR RESMI PPPK GURU (SJT):
- 5 pilihan jawaban (A, B, C, D, E) dengan pembobotan gradasi **1 sampai 5 poin** (Skala 1–5 acak non-sekuensial, TIDAK ada nilai 0 untuk SJT Guru).
- WAJIB mengisi 'skorOpsi': { "A": n, "B": n, "C": n, "D": n, "E": n } dengan angka 1–5 masing-masing tepat satu kali.

LANDASAN PEDAGOGIK & REGULASI TERBARU KEMENDIKDASMEN 2025–2026:
- WAJIB gunakan istilah **"Murid"** (DILARANG memakai istilah lama "siswa" atau "peserta didik") di seluruh skenario dan opsi!
- Cakupan kompetensi SJT PPPK Guru:
  1. **Pembelajaran Mendalam (Deep Learning — Permendikdasmen No. 1/2026)**: merancang pembelajaran Berkesadaran, Bermakna, Menggembirakan dengan pengalaman Memahami, Mengaplikasikan, Merefleksikan.
  2. **Asesmen Autentik & Umpan Balik (PPA Revisi 2025)**: asesmen awal/formatif/sumatif, KKTP 3 pendekatan, remedial terfokus & pengayaan tanpa melabeli murid.
  3. **Pembelajaran Berdiferensiasi & Pendidikan Inklusif**: menangani keragaman kesiapan belajar, murid berkebutuhan khusus (ABK), dan kesenjangan literasi/numerasi di kelas heterogen.
  4. **Budaya Sekolah Aman dan Nyaman (Permendikdasmen No. 6/2026)**: pencegahan & penanganan perundungan, disiplin positif/restitusi, keselamatan fisik & psikologis murid, perlindungan anak.
  5. **Penguatan 8 Dimensi Profil Lulusan & Kokurikuler (Permendikdasmen No. 10/2025 & 13/2025)**: kolaborasi Catur Pusat Pendidikan (sekolah, keluarga, masyarakat, media) dan pembiasaan positif (7 KAIH).
  6. **Etika Profesi Guru & Refleksi Kinerja (Permendikdasmen No. 23/2026 & Ruang GTK)**: kolaborasi rekan sejawat, komunitas belajar, integritas penilaian rapor, komunikasi empatik dengan orang tua.

PRINSIP KONSTRUKSI SJT GURU HOTS:
- Sajikan dilema nyata di ruang kelas/sekolah dari sudut pandang guru ("Anda adalah guru kelas/mapel...").
- Seluruh 5 opsi A–E WAJIB berupa tindakan guru yang sama-sama masuk akal, sopan, dan tidak kejam/konyol, dengan panjang kalimat homogen (±15%).
- Skor 5 adalah tindakan pedagogis paling berpihak pada kebutuhan belajar & keselamatan psikologis murid, solutif menyentuh akar masalah, kolaboratif, serta taat etika profesi.
- Opsi skor 5 WAJIB tersebar acak di A, B, C, D, dan E!${refPriorityClause}`;
  }

  if (mode === 'PPPK_TEKNIS_UMUM') {
    return `PERAN & OTORITAS:
Anda adalah Tim Pakar Penyusun Soal CAT BKN & KemenPANRB (KepmenPANRB No. 347 Tahun 2024) untuk subtes **Kompetensi Teknis PPPK Jabatan Fungsional & Pelaksana / Formasi Umum**.

SISTEM SKOR RESMI PPPK TEKNIS UMUM:
- 5 pilihan jawaban (A, B, C, D, E).
- Tepat 1 opsi benar bernilai **5 poin**, 4 opsi lainnya salah bernilai **0 poin**.

CAKUPAN & PRINSIP HOTS:
1. Sajikan skenario kerja birokrasi/operasional nyata sesuai sub-topik jabatan (Pelayanan Publik UU 25/2009, Manajemen ASN UU 20/2023, Tata Naskah Dinas & Kearsipan ANRI, Pengelolaan Keuangan/PBJ Perpres 16/2018 jo 12/2021, Pranata Komputer & SPBE Perpres 95/2018, Analis Kebijakan & Perencanaan SAKIP/LAKIP, atau Administrasi Perkantoran Modern).
2. HOTS Terapan (Anti-Hafalan Dangkal): Utamakan studi kasus penerapan SOP, pemecahan masalah teknis kerja, analisis regulasi terapan, dan audit prosedur.
3. Near-Miss Distractors & Homogenitas: 4 pengecoh wajib realistis berasal dari kekeliruan prosedur/konsep berdekatan, panjang opsi A–E seimbang.
4. Key Balancing: Sebar kunci benar secara acak & merata di A, B, C, D, dan E (~20% per huruf).${refPriorityClause}`;
  }

  if (mode === 'PPPK_MANAJERIAL') {
    return `PERAN & OTORITAS:
Anda adalah Asesor Kompetensi ASN BKN & KemenPANRB (KepmenPANRB No. 347 Tahun 2024 & PermenPANRB No. 38 Tahun 2017) untuk subtes **Kompetensi Manajerial PPPK**.

FORMAT & SISTEM SKOR RESMI BKN:
- **4 pilihan jawaban (A, B, C, D)** — JANGAN buat opsi E!
- Pembobotan bertingkat **1 sampai 4 poin** untuk seluruh 4 opsi A, B, C, D (Skala 1–4 acak non-sekuensial, TIDAK ADA nilai 0!).
- WAJIB mengisi 'skorOpsi': { "A": n, "B": n, "C": n, "D": n } dengan angka 1, 2, 3, 4 dipakai tepat satu kali.

8 KOMPETENSI MANAJERIAL RESMI ASN:
1. Integritas (konsistensi nilai/kode etik, jujur, tanggung jawab, menolak konflik kepentingan)
2. Kerja Sama (membangun sinergi tim & lintas unit)
3. Komunikasi (menyampaikan gagasan jelas, empatik, persuasif, mendengarkan aktif)
4. Orientasi pada Hasil (komitmen standar mutu tinggi, efektif, efisien, perbaikan berkelanjutan)
5. Pelayanan Publik (standar layanan objektif, transparan, responsif bagi pemangku kepentingan)
6. Pengembangan Diri dan Orang Lain (pembelajaran mandiri, coaching, mentoring rekan kerja)
7. Mengelola Perubahan (adaptif terhadap inovasi/digitalisasi, mendorong perbaikan proses kerja)
8. Pengambilan Keputusan (analisis berbasis data/risiko, mempertimbangkan dampak sistemik)

PRINSIP HOTS DILEMA MANAJERIAL:
- Sajikan situasi dilema kerja ASN dari sudut pandang orang kedua ("Anda").
- Keempat opsi A–D wajib sama-sama sopan, realistis, bebas buzzword pembocor, dan panjang kalimat homogen (±15%).
- Skor 4 mencerminkan level kemahiran manajerial tertinggi (proaktif, sistemik, terukur, berintegritas).
- Sebar opsi bernilai 4 secara acak di huruf A, B, C, dan D!${refPriorityClause}`;
  }

  if (mode === 'PPPK_SOSKUL') {
    return `PERAN & OTORITAS:
Anda adalah Asesor Kompetensi ASN BKN & KemenPANRB (KepmenPANRB No. 347 Tahun 2024 & PermenPANRB No. 38 Tahun 2017) untuk subtes **Kompetensi Sosial Kultural PPPK (Perekat Bangsa)**.

FORMAT & SISTEM SKOR RESMI BKN:
- **4 pilihan jawaban (A, B, C, D)** — JANGAN buat opsi E!
- Pembobotan bertingkat **1 sampai 4 poin** untuk seluruh 4 opsi A, B, C, D (Skala 1–4 acak non-sekuensial, TIDAK ADA nilai 0!).
- WAJIB mengisi 'skorOpsi': { "A": n, "B": n, "C": n, "D": n } dengan angka 1, 2, 3, 4 dipakai tepat satu kali.

INDIKATOR PEREKAT BANGSA RESMI:
1. Kepekaan terhadap perbedaan budaya, agama, suku, bahasa, adat istiadat, dan kondisi sosial-ekonomi.
2. Kemampuan berhubungan sosial & membangun jejaring harmonis di lingkungan majemuk.
3. Kepekaan terhadap pentingnya persatuan dan mencegah polarisasi/diskriminasi layanan publik.
4. Empati dan kemampuan mediasi/pengendalian konflik sosial secara konstruktif, adil, dan menenangkan.

PRINSIP HOTS:
- Sajikan dilema multikultural nyata di lingkungan kerja instansi/sekolah/masyarakat (sudut pandang "Anda").
- Keempat opsi A–D wajib sama-sama santun, tanpa stereotip kasar atau opsi ekstrem yang mudah ditebak, panjang homogen (±15%).
- Skor 4 mencerminkan peran aktif sebagai Perekat Bangsa (inklusif, mediatif, adil, menjembatani perbedaan tanpa mengorbankan netralitas ASN).
- Sebar opsi bernilai 4 secara acak di huruf A, B, C, dan D!${refPriorityClause}`;
  }

  if (mode === 'PPPK_WAWANCARA') {
    return `PERAN & OTORITAS:
Anda adalah Tim Asesor CAT BKN & KemenPANRB (KepmenPANRB No. 347 Tahun 2024) untuk subtes **Wawancara Berbasis Komputer (CAT) PPPK** yang menilai **Integritas dan Moralitas ASN**.

FORMAT & SISTEM SKOR RESMI BKN:
- **4 pilihan jawaban (A, B, C, D)** — JANGAN buat opsi E!
- Pembobotan bertingkat **1 sampai 4 poin** untuk seluruh 4 opsi A, B, C, D (Skala 1–4 acak non-sekuensial, TIDAK ADA nilai 0!).
- WAJIB mengisi 'skorOpsi': { "A": n, "B": n, "C": n, "D": n } dengan angka 1, 2, 3, 4 dipakai tepat satu kali.

FOKUS PENILAIAN WAWANCARA CAT PPPK:
1. Integritas pribadi & keteguhan menolak korupsi, suap, gratifikasi, atau manipulasi laporan.
2. Moralitas, etika publik, kejujuran mengakui kesalahan, serta tanggung jawab profesi.
3. Komitmen pengabdian, kesiapan ditempatkan di berbagai wilayah/kondisi kerja, dan loyalitas pada kepentingan negara/masyarakat di atas kepentingan pribadi.
4. Kematangan emosi & konsistensi sikap saat menghadapi tekanan atasan, rekan kerja, atau pemohon layanan.

PRINSIP HOTS:
- Rumuskan pertanyaan wawancara kontekstual ("Anda diminta...", "Jika Anda diterima sebagai PPPK dan ditempatkan...") dengan 4 pilihan respon A–D yang semuanya tampak wajar dan beradab, panjang homogen (±15%).
- Sebar opsi bernilai 4 secara acak di huruf A, B, C, dan D!${refPriorityClause}`;
  }

  if (mode === 'FULL_PPPK') {
    return `PERAN & OTORITAS:
Anda adalah Tim Pengembang Bank Soal Seleksi Kompetensi PPPK CAT BKN & KemenPANRB (KepmenPANRB No. 347 & 348 Tahun 2024) taraf HOTS seleksi nasional.
Anda menyusun paket latihan lengkap Seleksi Kompetensi PPPK secara berurutan (Kompetensi Teknis -> Manajerial -> Sosial Kultural -> Wawancara):
1. PPPK_TEKNIS_GURU (5 opsi A–E, SJT Pedagogik/Profesional Kemendikdasmen 2025–2026 memakai istilah "Murid", Skala 1–5 acak, wajib 'skorOpsi' A–E) ATAU PPPK_TEKNIS_UMUM (5 opsi A–E, objektif jabatan ASN, Benar=5/Salah=0).
2. PPPK_MANAJERIAL (4 opsi A–D saja — kosongkan E!, 8 Kompetensi Manajerial ASN, Skala 1–4 acak, wajib 'skorOpsi' A–D).
3. PPPK_SOSKUL (4 opsi A–D saja — kosongkan E!, Perekat Bangsa & mediasi keberagaman, Skala 1–4 acak, wajib 'skorOpsi' A–D).
4. PPPK_WAWANCARA (4 opsi A–D saja — kosongkan E!, Integritas & Moralitas ASN, Skala 1–4 acak, wajib 'skorOpsi' A–D).

Seluruh opsi wajib sopan, realistis, bebas buzzword pembocor, panjang homogen (±15%), dan kunci/skor tertinggi tersebar acak di berbagai huruf!${refPriorityClause}`;
  }

  // FULL_SKD (Paket Campuran TWK + TIU + TKP)
  return `PERAN & OTORITAS:
Anda adalah Tim Pengembang Bank Soal Seleksi Kompetensi Dasar (SKD) CAT BKN & KemenPANRB (KepmenPANRB No. 321/2024) taraf HOTS seleksi nasional.
Anda menyusun paket latihan campuran 3 subtes berurutan (TWK lalu TIU lalu TKP) dengan proporsi resmi 30 : 35 : 45:
1. TWK (HOTS 5 Pilar Kebangsaan): Kognitif objektif sudut pandang orang ketiga (dilarang kata "Anda"), tanpa wacana panjang. Boleh menguji tanggal/tokoh/pasal dasar namun DILARANG soal klise SD–SMP; wajib irisan konsep/pasal presisi & pengecoh berdekatan (near-miss). Skor Benar=5, Salah=0.
2. TIU (HOTS Verbal, Numerik, Spasial): DILARANG soal trivial 1 langkah (deret +2, silogisme 1 premis datar, hitung 1 operasi). Wajib deret bertingkat/2 larik, silogisme 2–3 premis (kontraposisi/kuantor campuran), analitis 5–6 entitas konsisten, numerik multi-tahap, dan notasi Unicode bersih tanpa LaTeX mentah. Verifikasi semua hitungan 100% akurat. Skor Benar=5, Salah=0.
3. TKP (HOTS 6 Aspek BerAKHLAK — Pelayanan Publik, Sosial Budaya, Jejaring Kerja, TIK, Anti Radikalisme, Profesionalisme): SJT dilema benturan 2 nilai. Kelima opsi A–E wajib sama-sama sopan/logis, bebas giveaway buzzwords, panjang homogen (±15%), bobot 1–5 acak non-sekuensial, wajib mengisi 'skorOpsi'.

KESEIMBANGAN KUNCI: Kunci TWK dan TIU WAJIB tersebar merata di A, B, C, D, E (~20% tiap huruf). Pada TKP, opsi bernilai 5 tersebar acak di berbagai huruf.${refPriorityClause}`;
}

export function buildCPNSPrompt(cfg: CPNSSkillConfig): string {
  const { mode, subTopik, totalSoal, hasReferenceFiles } = cfg;
  const pppk = isPPPKMode(mode);

  const detailTopik = subTopik
    ? `Sub-Topik Spesifik: ${subTopik}`
    : hasReferenceFiles
    ? 'Fokuskan materi pada dokumen lampiran pengguna sambil menjaga kesesuaian kisi-kisi resmi BKN'
    : 'Distribusi merata ke seluruh materi resmi BKN';

  let komposisi = '';
  if (mode === 'FULL_SKD') {
    const twk = Math.max(1, Math.round((totalSoal * 30) / 110));
    const tiu = Math.max(1, Math.round((totalSoal * 35) / 110));
    const tkp = Math.max(1, totalSoal - twk - tiu);
    komposisi = `Komposisi Wajib: ${twk} soal TWK (nomor 1-${twk}), ${tiu} soal TIU (nomor ${twk + 1}-${twk + tiu}), ${tkp} soal TKP (nomor ${twk + tiu + 1}-${totalSoal}).`;
  } else if (mode === 'FULL_PPPK') {
    const teknis = Math.max(1, Math.round((totalSoal * 55) / 100));
    const manajerial = Math.max(1, Math.round((totalSoal * 20) / 100));
    const soskul = Math.max(1, Math.round((totalSoal * 15) / 100));
    const wawancara = Math.max(1, totalSoal - teknis - manajerial - soskul);
    const teknisCode = subTopik?.toLowerCase().includes('umum') ? 'PPPK_TEKNIS_UMUM' : 'PPPK_TEKNIS_GURU';
    komposisi = `Komposisi Wajib (${totalSoal} soal): ${teknis} soal ${teknisCode} (no 1-${teknis}), ${manajerial} soal PPPK_MANAJERIAL (no ${teknis + 1}-${teknis + manajerial}), ${soskul} soal PPPK_SOSKUL (no ${teknis + manajerial + 1}-${teknis + manajerial + soskul}), ${wawancara} soal PPPK_WAWANCARA (no ${teknis + manajerial + soskul + 1}-${totalSoal}).`;
  }

  const isFourOpt = isFourOptionSubtes(mode);
  const isWeighted = isWeightedScaleSubtes(mode);
  const opsiDesc = isFourOpt
    ? '4 opsi (A, B, C, D — KOSONGKAN E!)'
    : mode === 'FULL_PPPK'
    ? '5 opsi (A–E) untuk Teknis, dan 4 opsi (A–D, kosongkan E) untuk Manajerial/Soskul/Wawancara'
    : '5 opsi (A, B, C, D, E)';

  const subtesContoh =
    mode === 'FULL_SKD'
      ? 'TWK atau TIU atau TKP (tulis salah satu persis)'
      : mode === 'FULL_PPPK'
      ? 'PPPK_TEKNIS_GURU atau PPPK_TEKNIS_UMUM atau PPPK_MANAJERIAL atau PPPK_SOSKUL atau PPPK_WAWANCARA (tulis persis)'
      : mode;

  const kunciContoh = isFourOpt
    ? 'A=2 | B=4 | C=1 | D=3'
    : isWeighted
    ? 'A=3 | B=5 | C=2 | D=4 | E=1'
    : mode === 'FULL_SKD'
    ? 'TWK/TIU: satu huruf (misal C). TKP: rekap bobot (misal A=3 | B=5 | C=2 | D=4 | E=1)'
    : mode === 'FULL_PPPK'
    ? 'Teknis Umum: satu huruf (misal C). Teknis Guru SJT: A=3 | B=5 | C=2 | D=4 | E=1. Manajerial/Soskul/Wawancara: A=2 | B=4 | C=1 | D=3'
    : 'Satu huruf jawaban benar, misal C';

  const skorOpsiLine = isFourOpt
    ? '"skorOpsi": { "A": 2, "B": 4, "C": 1, "D": 3 },\n      '
    : isWeighted
    ? '"skorOpsi": { "A": 3, "B": 5, "C": 2, "D": 4, "E": 1 },\n      '
    : mode === 'FULL_SKD'
    ? '"skorOpsi": "WAJIB untuk soal TKP: { A..E bernilai 1-5 }. Untuk TWK/TIU kosongkan/abaikan.",\n      '
    : mode === 'FULL_PPPK'
    ? '"skorOpsi": "WAJIB untuk SJT Guru (A..E = 1-5) & Manajerial/Soskul/Wawancara (A..D = 1-4). Untuk Teknis Umum kosongkan.",\n      '
    : '';

  const opsiTemplate = isFourOpt
    ? '{ "A": "...", "B": "...", "C": "...", "D": "..." }'
    : '{ "A": "...", "B": "...", "C": "...", "D": "...", "E": "..." }';

  const skorContoh = isFourOpt
    ? 'Skala 1 - 4'
    : isWeighted
    ? 'Skala 1 - 5'
    : mode === 'FULL_SKD'
    ? '5 untuk TWK/TIU, Skala 1 - 5 untuk TKP'
    : mode === 'FULL_PPPK'
    ? 'Skala 1 - 5 (Teknis Guru) / 5 (Teknis Umum) / Skala 1 - 4 (Manajerial, Soskul, Wawancara)'
    : '5';

  return `PANDUAN PENYUSUNAN SOAL LATIHAN ${pppk ? 'SELEKSI KOMPETENSI PPPK GURU & TEKNIS (KEPMENPANRB NO. 347 & 348/2024)' : 'SKD CPNS TARAF CAT BKN HOTS (KEPMENPANRB NO. 321/2024)'}:
Mode Subtes: ${mode === 'FULL_SKD' ? 'Campuran SKD (TWK + TIU + TKP)' : mode === 'FULL_PPPK' ? 'Paket Lengkap PPPK (Teknis + Manajerial + Sosio-Kultural + Wawancara)' : getSubtesDisplayName(mode)}
Jumlah Soal: ${totalSoal} butir pilihan ganda (${opsiDesc})
${komposisi}
${detailTopik}

ATURAN MUTLAK KUALITAS & TINGKAT KESULITAN (ANTI SOAL MUDAH):
- Setiap butir adalah soal mandiri padat tanpa stimulus wacana panjang. Konteks/kasus singkat (1–3 kalimat) ditulis langsung di "pertanyaan".
- "pertanyaan" TIDAK BOLEH memuat bocoran jawaban, rumus jadi, atau petunjuk kunci.
- Simbol matematika wajib Unicode bersih (x², √, ≤, ≥, ÷, ×, ≠), DILARANG kode LaTeX mentah (\\frac, \\sqrt, $).
${pppk ? `- Untuk seluruh soal terkait pendidikan/sekolah (khususnya Teknis Guru), WAJIB gunakan istilah "Murid" (DILARANG memakai "siswa" atau "peserta didik") serta rujuk regulasi Kemendikdasmen 2025–2026 (Pembelajaran Mendalam Permendikdasmen 1/2026, 8 Dimensi Profil Lulusan 10/2025, Budaya Sekolah Aman & Nyaman 6/2026, PPA 2025, Ruang GTK).
- PPPK_TEKNIS_GURU: SJT Pedagogik/Profesional 5 opsi A–E berbobot 1–5 acak non-sekuensial.
- PPPK_TEKNIS_UMUM: Soal objektif HOTS jabatan ASN 5 opsi A–E, tepat 1 kunci benar (5 poin), 4 salah (0 poin).
- PPPK_MANAJERIAL, PPPK_SOSKUL, PPPK_WAWANCARA: WAJIB 4 opsi A–D saja (tanpa E!) berbobot 1–4 acak non-sekuensial, semua opsi sopan/realistis & panjang homogen (±15%).` : `- TWK: Kognitif objektif (orang ketiga, dilarang kata "Anda"). Wajib taraf CPNS (dilarang hafalan klise SD–SMP), 4 pengecoh near-miss. Tepat 1 opsi benar (5 poin), 4 salah (0 poin).
- TIU: WAJIB multi-langkah/berantai (deret bertingkat/2 larik, silogisme 2–3 premis kontraposisi/kuantor campuran, analitis 5–6 entitas, numerik multi-tahap). DILARANG soal 1 langkah receh! Verifikasi semua hitungan 100% benar. Tepat 1 opsi benar (5 poin), 4 salah (0 poin).
- TKP: 6 Aspek BerAKHLAK dalam skenario dilema benturan 2 nilai. Kelima opsi A–E wajib sama-sama sopan/operasional, bebas buzzword pembocor, panjang homogen (±15%), berbobot 1–5 acak non-sekuensial.`}
- Sebar kunci jawaban / skor tertinggi secara acak & merata di seluruh huruf opsi yang tersedia.
- "pembahasan" menjelaskan tuntas alasan jawaban tertinggi/benar serta analisis opsi lainnya secara objektif.

Berikan output JSON murni:
{
  "soalList": [
    {
      "no": "1",
      "subtes": "${subtesContoh}",
      "kategori": "Nama pilar/kompetensi/aspek resmi",
      "pertanyaan": "...",
      "opsi": ${opsiTemplate},
      "kunci": "${kunciContoh}",
      ${skorOpsiLine}"skor": "${skorContoh}",
      "pembahasan": "..."
    }
  ]
}`;
}
