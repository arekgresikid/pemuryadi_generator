# Changelog

Semua riwayat pembaruan (versi) dari aplikasi ini akan dicatat di dalam file ini.

## [5.7.0] - 1 Desember 2026
- Cover Blog Editorial Flat Vector Otomatis (Artikel Terbit & Mendatang): Menambahkan route proxy publik ter-cache Cloudflare Edge (/api/blog/public/cover/:slug) dengan gaya ilustrasi editorial flat vector (ivory, biru kobalt, koral lembut, bebas teks acak) yang otomatis menyesuaikan judul seluruh artikel terbit di D1, serta menambahkan tombol Sisipkan Cover Editorial AI + pratinjau langsung di tab Upload dan Edit Panel Admin Blog serta skrip blog otomatis.
- Perapian Games Center (Standar Card & Border Website): Menghilangkan tampilan gradasi ungu, ikon pelangi, dan badge mini berulang di GamesHub.tsx, menggantinya dengan kartu bersih standar website (bg-white, border-gray-200, aksen aktif blue-600) yang seragam dengan Sidebar dan Dashboard.
- Upgrade Penuh Adventure Journey Tanpa AI Slop: Menghadirkan mode Dual Peta (Jelajah Nusantara 7 gugus kepulauan lengkap termasuk Maluku + kotak eksplorasi daerah kustom & Jelajah Dunia), pemilih jenjang SD/SMP/SMA, Misi Kuis Pilihan Ganda 3 soal interaktif dengan pembahasan & efek suara, Mode Tebak Lokasi di Peta untuk proyektor kelas, Paspor Penjelajah (stempel & XP), serta Cetak Lembar Eksplorasi Murid.
- Rombak Worksheet Menjadi Lembar Kerja Murid (LKM) / Worksheet Bergaya Majalah Edukasi & Taksonomi Operasional: Memperbarui nama menjadi 'Lembar Kerja Murid (LKM) / Worksheet', merombak Kerangka Taksonomi Bloom (C1–C6) dan SOLO (Uni-struktural hingga Abstrak Diperluas) menjadi multi-select operasional yang sinkron otomatis dengan Tingkat Kesulitan dan CP resmi per fase, serta menambahkan preset layout Majalah Edukasi Bergambar (Banner Header, Tujuan Pembelajaran bernomor + Ilustrasi Utama, Teks Bacaan utuh, Grid Soal terkelompok A/B/C, mode ilustrasi Hemat Tinta / 1 Utama / Majalah Penuh, dan Tabel Rubrik Penilaian otomatis total skor 100) lengkap dengan Cetak PDF berwarna dan Unduh Word (.docx).

## [5.6.0] - 1 Desember 2026
- Perbaikan Evaluasi Mutu (8 Wizard Lengkap) & Pembersihan Laporan Kegiatan: Memperbaiki bug crash referensi variabel pada 6 wizard Evaluasi Mutu (Adiwiyata, SRA, SSK, Rapor Pendidikan, ISO 9001:2015, dan SPMI), mengaktifkan seluruh tombol Simpan Data (penyimpanan lokal browser), Cetak/Save PDF, dan Save Word (.docx), serta membersihkan teks default dan kota tanda tangan dinamis di Laporan Kegiatan.
- Perlindungan Kuota Token, Free Trial D1, & Guard Blog Otomatis: Menambahkan mekanisme pengembalian token otomatis apabila layanan AI mengalami gangguan pada /api/chat/completions, memperbaiki 10 kueri promo_trial_* (kolom key) pada proses login/callback, membersihkan 11 berkas draft artikel otomatis yang rusak di repositori, serta memasang pagar validasi anti-error di skrip blog otomatis & /api/blog/github-upload.
- Dokumen Cetak Bersih untuk Paket Berbayar & Opsi Watermark Admin/Owner: Menghapus watermark permanen dan tautan donasi dari hasil cetak resmi sekolah (Modul Ajar, RPM, Jurnal, KKTP, Supervisi, Buat Soal, TTS) bagi seluruh paket berbayar, serta menghadirkan sakelar opsional Watermark Cetak & Word khusus Admin dan Owner di Profil Cepat.
- Statistik D1 Asli, Dashboard Fungsional, & Pembaruan Halaman Depan/Privasi: Mengganti angka pengunjung & klik acak di Dashboard menjadi agregasi langsung dari Cloudflare D1 (/api/stats), mengganti info teknis OS/RAM/User Agent di Dashboard dengan Status Paket & Sisa Token serta pintasan Kurikulum 2025–2026, menghapus nama murid fiktif di Simulasi Kuis Kelas, memperbarui label footer menjadi 'Didukung Teknologi & Infrastruktur', menyelaraskan statistik kemampuan platform di Landing Page, serta memperjelas Kebijakan Privasi pemrosesan melalui penyedia Model AI mitra terpercaya.
- Konteks Nyata Sekolah & Daerah, Label Dasar Hukum, Unduh Word (.docx) Asli, & Alur Lanjutan Terhubung: Menambahkan 3 isian opsional kondisi sekolah/fasilitas kelas/kearifan lokal di Profil Cepat yang otomatis memperkaya hasil AI, menambahkan kotak Dasar Hukum & Catatan Pendamping Guru di hasil dokumen utama, menghadirkan tombol Unduh Word (.docx) asli tanpa library eksternal di Modul Ajar, RPM, LKPD, Buat Soal, KKTP, Modul Kokurikuler, Prota, Promes, Laporan Kegiatan, dan Evaluasi Mutu, serta alur sekali-isi nyambung otomatis dari RPM/Modul Ajar ke LKPD, Buat Soal, dan KKTP.

## [5.5.0] - 30 November 2026
- Pembaruan Kamus Kurikulum Nasional 2025–2026 (src/constants.ts & QuickProfile): Memutakhirkan dataset CP resmi SK Kepala BSKAP No. 046/H/KR/2025 & SK Kepala BKPDM No. 020 Tahun 2026 (Pendidikan Agama berbasis Taksonomi SOLO) untuk Fase Fondasi–F, memperbaiki key Pendidikan Pancasila & Seni, membatasi IPAS (Fase B–C) & Koding/KA (mulai Fase C), serta menyinkronkan jenjang SMK dan SLB di seluruh aplikasi.
- Migrasi Istilah & Regulasi Nasional Menyeluruh: Memperbarui Kemendikbudristek menjadi Kemendikdasmen, 6 Profil Pelajar Pancasila menjadi 8 Dimensi Profil Lulusan (Permendikdasmen No. 10/2025), PPDB menjadi SPMB (Permendikdasmen No. 3/2025), PMM menjadi Ruang GTK / Rumah Pendidikan, serta menerapkan istilah resmi 'Murid' secara konsisten pada seluruh perangkat ajar, asesmen, dan cetakan.
- Integrasi Resmi Kurikulum Berbasis Cinta (Panca Cinta Kemenag): Mengintegrasikan 5 Pilar Panca Cinta (KMA 1503/2025, KMA 512/2026, Kepdirjen Pendis 6077/2025) di RPM, Modul Ajar, Mengajar Harian, dan Modul Kokurikuler, sekaligus memperbaiki bug kop surat Kemenag & newline cetak di DeepLearningPlan.tsx.
- Arsip Modul P5 & Upgrade Modul Kokurikuler: Memindahkan Modul P5 menjadi Arsip P5 (Legacy) dengan tombol pindah cepat ke Modul Kokurikuler, serta menambahkan 3 jalur resmi Kokurikuler (Permendikdasmen 13/2025), 4 pilar Catur Pusat Pendidikan (termasuk Media/Ekosistem Digital), dan pilihan Taksonomi SOLO.
- Upgrade Buat Soal & Data TKA Resmi: Memisahkan prompt TKA Numerasi per jenjang SD/SMP/SMA-SMK (Perka BSKAP 045 & 047/2025), memperbarui Survei Karakter ke 8 Dimensi Profil Lulusan, serta menambahkan 19 Mata Pelajaran Pilihan TKA SMA/MA/SMK resmi.
- Upgrade Mutu Tab Administrasi & PPPK Guru/Teknis: Menambahkan 3 pendekatan KKTP (Interval Nilai, Deskripsi Kriteria, Rubrik 4 Tahap PPA 2025), skala PPA 2025 & Taksonomi SOLO di Rubrik Penilaian, menyelaraskan Supervisi ke Permendikdasmen 1/2026 & Ruang GTK (sekaligus memperbaiki bug NIP ganda), melengkapi 38 provinsi di Kaldik & AHE, menghapus tanda tangan ganda di AHE/Prota/Promes, menambahkan jalur khusus Seleksi Kompetensi PPPK Guru & Teknis (KepmenPANRB 347/2024) di CPNSGenerator, serta menghapus file SNP.tsx yang sudah digantikan Evaluasi Mutu.

## [5.4.9] - 27 November 2026
- Full-English Exam Paper di Semua Jenjang (SD, SMP, SMA/MA/SMK) & Semua Tipe Ujian: Menerapkan aturan mutlak 100% Bahasa Inggris (tanpa campur Bahasa Indonesia) pada seluruh teks siswa (stimulus, pertanyaan, opsi, pernyataan True/False, menjodohkan, soal ABK, dan kunci jawaban) terkalibrasi CEFR per fase, sementara pembahasan & kisi-kisi pegangan guru tetap jelas.
- Lokalisasi Label UI & Cetak Bahasa Inggris: Mengubah header stimulus menjadi 'Read the following text to answer questions number ...' serta header tabel menjadi 'Statement | True | False' pada pratinjau maupun cetakan naskah Bahasa Inggris.
- Perbaikan Lookup cpData & Penambahan CP Bahasa Inggris Fase A–F: Memperbaiki bug pencarian key cpData di BuatSoal.tsx agar membaca struktur bersarang cpData[mapel][fase] dengan akurat serta melengkapi CP Bahasa Inggris Fase A–F di src/constants.ts.

## [5.4.8] - 27 November 2026
- Perbaikan Sebaran Soal Bergambar & Eliminasi Contoh Statis (No. 7 & 12): Menghapus contoh hardcoded (rantai makanan & grafik koordinat kartesius) yang sebelumnya terjiplak ke seluruh mata pelajaran, menggantinya dengan panduan visual dinamis sesuai mapel/materi, melarang rujukan gambar pada nomor tak bergambar, serta menerapkan algoritma sebaran acak-terstratifikasi lintas seluruh bentuk soal yang dipilih.
- Ilustrasi Soal Berwarna & Sinkronisasi Label Warna: Mengubah gaya ilustrasi default dari hitam-putih paksa menjadi berwarna cerah ala buku teks sekolah (dengan opsi Hitam-Putih / Hemat Tinta tetap tersedia), serta otomatis menyematkan warna akurat dan label teks warna (contoh: 'Biru') apabila soal atau pilihan jawaban memuat warna.
- Pemadatan Tata Letak Cetak Naskah (15, 30, 50+ Soal): Memadatkan margin halaman, tipografi, header 2-baris, footer ringkas, grid opsi jawaban otomatis (2/4 kolom untuk opsi pendek), tata letak gambar fleksibel di samping/bawah teks, serta menambahkan mode Cetak 1 Kolom Padat & 2 Kolom Hemat Kertas dengan tetap mempertahankan proteksi page-break-inside: avoid.

## [5.4.7] - 25 November 2026
- Perbaikan Menyeluruh Ekstraksi & Prioritas Lampiran Dokumen: Memperbaiki worker PDF lokal pdfjs-dist v5 (.min.mjs) dengan preservasi struktur baris/tabel, mempertahankan heading & tabel Markdown pada DOCX/XLSX, mendukung PNG & TXT, menghentikan pengiriman binary PDF/Office sebagai image_url pada DocumentUpload/genai.ts (SNP & Kalender Pendidikan), serta menaruh dokumen lampiran di awal prompt sebagai sumber utama yang menimpa CP bawaan pada Buat Soal (termasuk Kunci & Bahas serta Kartu Soal).
- Upgrade Skill Ujian Biasa (Anti Soal Terlalu Mudah & Anti Pseudo-HOTS): Menambahkan arsitektur khusus Ujian Biasa di assessmentSkillLoader.ts dengan System Instruction terdedikasi, operasionalisasi nyata Bloom C1–C6/SOLO/TKA (No-Lookup Rule), rekayasa pengecoh berbasis miskonsepsi, Key Balancing merata, dan default level C2–C4.
- Upgrade Skill SKD CPNS / PPPK Taraf FR CAT BKN: Memasang batas minimum kesulitan (larangan soal klise SD–SMP pada TWK & larangan pola 1 langkah trivial pada TIU), near-miss distractors, dilema benturan 2 nilai anti-buzzword pada 6 Aspek BerAKHLAK TKP, default model flagship (openai-large) untuk Admin/Pro, serta upload dokumen referensi opsional pada CPNSGenerator.

## [5.4.6] - 14 November 2026
- Game IFP Hybrid Engine 60fps: Mengganti rendering HTML monolitik yang rawan error menjadi arsitektur Hybrid Engine (5 engine lokal 60fps berbasis payload JSON untuk RPG, Racing/Action, Adventure, Puzzle, & Simulasi) plus Sandbox Guard dengan tombol Perbaiki Bug Otomatis, Layar Penuh IFP, Unduh Offline (.html), dan efek suara WebAudio.
- Upgrade Games Center Dual-Mode: Mengganti dropdown polos menjadi Galeri Kartu Game dengan efek suara WebAudio, menambahkan AI Word Generator dan Live Play interaktif pada Word Search serta Teka-Teki Silang (TTS), dan menyematkan Cetak Lembar Siswa & Kunci Jawaban (Letter) pada seluruh 6 mini-game.
- Upgrade Worksheet / LKPD Terstruktur: Beralih dari HTML mentah ke Structured JSON-to-Template (5 gaya cetak aman, mode Tanpa Gambar/Hemat Tinta & Banner Edukatif bebas picsum.photos), Edit Cepat Teks, serta pemisahan tombol Cetak Lembar Siswa dan Cetak Pegangan Guru.

## [5.4.5] - 13 November 2026
- Integrasi Kisi-Kisi Resmi Terbaru TKA SD (Numerasi & Literasi): Mengadopsi matriks kurikulum asesmen standar terbaru untuk Matematika (Bilangan Rasional, Objek Geometri & Pengukuran, Data dan Ketidakpastian) dan Bahasa Indonesia (Pemahaman Tekstual, Pemahaman Inferensial, Evaluasi dan Apresiasi).
- Eliminasi Nomor Indeks (..) pada Hirarki & Prompt: Menghapus seluruh nomor kurung seperti (1), (2), (13), dst. dari indikator dan prompt sistem guna menghasilkan rumusan butir soal yang alami, bersih, dan profesional.
- Racikan 4 Bentuk Soal Resmi TKA: Mengintegrasikan variasi proporsional Pilihan Ganda (PG), Pilihan Ganda Kompleks (PGK kotak centang), Pernyataan Benar/Salah (tabel verifikasi), dan Menjodohkan.
- Arsitektur Hybrid Stimulus Cluster & Standalone: Menerapkan komposisi 65%–75% soal berbasis stimulus kontekstual berbobot dan 25%–35% soal standalone to-the-point tanpa wacana panjang untuk konsep langsung.

## [5.4.4] - 12 November 2026
- Standarisasi Tahun Pelajaran 2026/2027: Menetapkan default tahun berjalan 2026/2027 pada database (schema.sql & backend), QuickProfile, serta mensinkronkan data profil pengguna ke seluruh modul di Tab Administrasi.
- Input AIAssistedInput Teks Manual di Seluruh Modul: Menambahkan kolom input manual cerdas untuk Tahun Pelajaran pada modul Mengajar Harian, RPM (Deep Learning), Modul Ajar, Jurnal Harian, Modul P5, Supervisi Guru, Rubrik Penilaian, dan Laporan Kegiatan.
- Konversi Dropdown Modul Kokurikuler: Mengubah seleksi dropdown Tahun Ajaran pada Modul Kokurikuler menjadi input teks AIAssistedInput yang fleksibel dan tersinkronisasi.
- Penghilangan Kata 'AI' pada Dokumen Resmi: Mengganti label footer 'AI Generator' menjadi 'Mesin Generator' pada KKTP dan RPM guna menjaga etika dan keabsahan dokumen administrasi sekolah.
- Standarisasi Ukuran Cetak Letter & Margin Jilid: Mengatur konfigurasi @page menjadi ukuran kertas Letter dengan margin Top 1 cm, Right 1 cm, Bottom 1 cm, dan Left 2 cm untuk ruang jilid dan staples yang rapi.
- Proteksi Buat Soal: Memastikan modul BuatSoal.tsx tetap utuh tanpa modifikasi sesuai instruksi pengguna.

## [5.4.3] - 11 November 2026
- Pemurnian Orkestrator & Penghapusan Kontradiksi Stimulus: Menghilangkan konflik stimulus pada Ujian Biasa dan Live Quiz (100% mandiri/standalone to-the-point tanpa wacana bocor), serta mengunci wacana cluster hanya untuk Asesmen Nasional (AKM) dan TKA.
- Notasi Matematika Bersih & Ramah Cetak (Unicode): Menghapus paksaan kode LaTeX mentah yang bocor di layar, menggantinya dengan notasi standar Indonesia dan simbol Unicode (1/a + 1/b, ≤, ≥, x², √x) yang langsung terbaca rapi oleh guru dan siswa.
- Penyederhanaan Pembahasan Olimpiade: Menghapus protokol 4-bagian kaku yang memicu halusinasi/scratchpad leak, mengembalikan alur pembahasan runtut, logis, dan to-the-point menuju jawaban akhir.
- Tampilan Lengkap Pilihan Jawaban di Tab Kunci & Bahas: Menampilkan daftar opsi jawaban (A, B, C, D) dan tabel kunci Benar/Salah di bawah soal pada tab Kunci & Bahas serta naskah cetak agar guru mengetahui rincian pilihan opsi secara gamblang.
- Perbaikan Format Benar/Salah & Pilihan Ganda Kompleks: Memperbaiki syarat prompt agar skema pernyataanBenarSalah dan kotak centang (☐) selalu aktif kapanpun guru memilih bentuk soal tersebut, tanpa terhalang status stimulus.
- Lengkap Rendering UI & Cetak: Menambahkan tabel pernyataan Benar/Salah di Naskah Soal ABK, Kartu Soal Reguler, dan Kartu Soal ABK (baik UI maupun hasil cetak).
- Penataan Alur Kognitif & Eliminasi Token Bloat: Mengembalikan urutan field JSON ke alur alami yang ringan, menghapus paksaan pre-reasoning berlebihan, serta menjadikan mode HOTS panduan pedagogis adaptif sesuai jenjang siswa.
- Perbaikan Bug Sintaks & Stabilisasi State: Memperbaiki bug literal 'Mata Pelajaran' dan ekspresi ${...} pada Kartu Soal, serta menyelaraskan transisi pergantian tipe ujian agar tidak mereset mapel guru.

## [5.4.2] - 10 November 2026
- Pemisahan Modul Dedicated CPNSGenerator (v2.0.0): Meluncurkan modul mandiri khusus SKD CPNS / PPPK berbasis CAT BKN (KepmenPANRB No. 321/2024) yang sepenuhnya terisolasi dari kurikulum sekolah.
- Pembersihan Skema & Bebas Bocoran Tabel: Menghapus total array Pernyataan Benar/Salah dan Menjodohkan dari skema CPNS, mencegah bocornya pembahasan/kunci ke dalam soal ujian.
- Key Balancing Protocol: Menerapkan protokol distribusi kunci jawaban merata (~20% per opsi A-E) untuk menghilangkan bias opsi A pada model AI.
- Kunci & Pembahasan Tersembunyi: Kunci jawaban dan pembahasan ditampilkan terpisah (dapat dibuka per soal) serta dicetak di halaman terpisah, dilengkapi indikator sebaran kunci A-E untuk verifikasi cepat.

## [5.4.1] - 10 November 2026
- Standardisasi Penuh CPNS SKD CAT BKN (KepmenPANRB No. 321/2024): Menegakkan pemisahan fundamental antara TWK, TIU, dan TKP baik pada level System Prompt, Runtime Skill Loader, maupun JSON Schema Enforcement.
- Penegasan TWK Kognitif Objektif: Membasmi kemunculan soal dilema perilaku/SJT pada TWK ('Sebagai seorang ASN...'), mewajibkan perspektif orang ketiga untuk pengujian 5 Pilar Kebangsaan (Nasionalisme, Integritas Hukum/Tokoh, Bela Negara UU 23/2019, Pilar Negara Pancasila/UUD/NKRI/Bhinneka, Bahasa Negara EYD V), dengan penskoran pasti 1 Kunci Benar (5 poin) dan 4 Salah (0 poin).
- Struktur 3 Domain Resmi TIU: Mengunci arsitektur Verbal (Analogi, Silogisme, Penalaran Analitis), Numerik (Berhitung Cepat, Deret, Perbandingan Kuantitatif x vs y, Aritmetika Sosial), dan Figural dengan penskoran Benar 5 / Salah 0.
- Format SJT BerAKHLAK Resmi TKP: Memastikan seluruh butir soal TKP berbentuk Situational Judgement Test pada 6 Aspek BerAKHLAK dengan pembobotan nilai acak bertingkat 1 s.d. 5 di seluruh opsi tanpa nilai 0.

## [5.4.0] - 5 November 2026
- Modular Assessment Engineering System (v1.1.0): Menambahkan arsitektur skill modular di skills/assessment/ dan runtime loader (src/lib/assessmentSkillLoader.ts) untuk Ujian Biasa, AKM, Olimpiade, Live Quiz, TKA/Try Out, serta Survei Karakter & Sulingjar.
- Pre-Reasoning JSON Schema & Smart Pure HOTS Mode: Mengurutkan field levelKognitif dan indikatorSoal sebelum pertanyaan pada skema output AI, mengaktifkan seleksi pintar tombol HOTS (C4-C6 murni tanpa tercampur LOTS), serta menegakkan 5 mekanika penalaran kritis Anti-Ctrl+F.
- Sinkronisasi Sub-Tipe Other (TKA, Sulingjar, Survei Karakter & Try Out): Menyelaraskan otomatis mata pelajaran, Capaian Pembelajaran, bahasa (100% Bahasa Inggris CEFR B1-B2 untuk TKA Literasi Bahasa Inggris), dan kerangka Standar TKA saat memilih sub-tipe ujian.
- Stimulus Budgeting Policy & Anti Pseudo-HOTS: Mencegah seluruh soal 1-50 dipaksa memakai wacana panjang pada Ujian Biasa serta mengoperasionalkan repertoar kognitif Bloom (C1-C6) dan Taksonomi SOLO.
- Kurikulum KKA, Muatan Lokal Nusantara, & Optimasi Cover Blog: Mendukung mata pelajaran Koding & Kecerdasan Artifisial (KKA) lintas jenjang (PAUD-SMK), 13+ preset Bahasa Daerah/Mulok, serta kartu cover blog rasio 16:9 dengan fallback gradien otomatis.

## [5.3.9] - 4 Oktober 2026
- Upload Dokumen & Gambar Referensi Materi: Mendukung upload JPG, JPEG, PDF, Word (.docx), dan Excel (.xlsx) pada Pembuat Soal sebagai stimulus kontekstual AI.
- Integrasi Parser Client-Side: Menggunakan pdfjs-dist, mammoth, dan xlsx untuk memproses file langsung di browser secara aman tanpa beban server.
- Validasi Kuota & Format: Pembatasan maksimal 3 file, 5 MB per file, serta pembatasan teks stimulus hingga 15.000 karakter.

## [5.3.8] - 11 September 2026
- Kepatuhan Google AdSense: Menambahkan file public/ads.txt untuk verifikasi kepemilikan dan otorisasi inventaris penayang (Publisher ID: pub-6672360569413669).
- Sitemap Generator: Menambahkan public/sitemap.xml yang memetakan 12 URL publik prioritas (halaman statis dan seluruh artikel blog) untuk mempercepat indexing mesin pencari.
- Halaman Kontak Resmi: Menambahkan public/contact.html yang dilengkapi kanal bantuan, jam operasional, dan FAQ interaktif (7 pertanyaan umum).
- Pembaruan Kebijakan Privasi: Menulis ulang public/privacy-policy.html dalam Bahasa Indonesia (12 pasal komprehensif) sesuai UU PDP, transparansi pemrosesan data Google AdSense, Cloudflare, dan Google Gemini AI.
- Pembaruan Syarat & Ketentuan: Menulis ulang public/terms-of-service.html dalam Bahasa Indonesia (15 pasal detail) terkait ketentuan lisensi output AI, etika penggunaan, dan batasan tanggung jawab.
- Penyempurnaan Halaman Tentang Kami: Memperluas public/about.html dengan section 6 Kartu Fitur Unggulan, FAQ Accordion (6 pertanyaan), meta description, canonical tag, dan script AdSense.
- Pengayaan Konten Blog Pendidikan: Menambahkan 5 artikel blog baru berkualitas tinggi (1.400–1.800 kata per artikel) dengan struktur SEO lengkap membahas Modul Ajar Kurikulum Merdeka, RPP Standar Nasional, Penilaian HOTS, Supervisi Akademik, dan Administrasi Sekolah Digital.

## [5.3.7] - 3 September 2026
- Standar Kompetensi TKA: Mengintegrasikan muatan Tes Kemampuan Akademik (TKA) untuk domain Literasi dan Numerasi jenjang SD, SMP, dan SMA pada modul Pembuat Soal (BuatSoal.tsx).
- Basis Data TKA: Menambahkan dataset komprehensif kompetensi TKA (src/data/tkaData.ts) yang mencakup domain, subdomain, dan deskripsi capaian pembelajaran.
- Penyempurnaan UI/UX Evaluasi: Merapikan navigasi dan pilihan kurikulum evaluasi pada generator soal agar lebih intuitif bagi pendidik.

## [5.3.6] - 5 Agustus 2026
- Menambahkan file SKILL.md pada folder .agents untuk otomatisasi pemahaman arsitektur oleh AI Agent.

## [5.3.5] - 24 Juni 2026
- Memperbaiki duplikasi deklarasi POLLINATIONS_API_KEY pada bindings API Cloudflare.
- Menyelesaikan masalah TypeScript ('unknown' is not assignable to 'SetStateAction') pada BlogAdminPanel dan BlogPost.
- Menambahkan fitur Client-Side Pagination pada halaman utama Blog (6 artikel per halaman).
- Menambahkan fitur Artikel Terkait (Related Posts) secara acak pada bagian bawah halaman baca artikel.

## [5.3.4] - 21 Juni 2026
- Menambahkan file PRD (Product Requirements Document) dan menampilkannya secara langsung pada tab baru di Admin Dashboard.
- Mengganti ikon utama (favicon) dan logo aplikasi menggunakan desain yang baru.
- Mengganti alamat email tujuan untuk pelaporan bug dan masukan di Dashboard menjadi admin@digen.id.
- Memperluas sistem Programmatic SEO dengan menambahkan dukungan untuk 38 provinsi di Indonesia beserta rute khusus pada sitemap.

## [5.3.3] - 18 Juni 2026
- Mengintegrasikan fitur Native Google Sign-In pada aplikasi Android untuk pengalaman login yang lebih aman dan mulus tanpa peringatan keamanan dari Play Protect.
- Memperbarui antarmuka Download APK (ApkDownloadModal) menjadi lebih ringkas dan menghapus peringatan aplikasi berbahaya seiring dengan peningkatan keamanan aplikasi.

## [5.3.2] - 13 Juni 2026
- Menambahkan fitur generator Barcode/QR Code interaktif dan menyempurnakan teks deskripsi pada modul Invoice Generator.
- Memperbaiki isu kritis Service Worker (PWA) yang menyebabkan siklus error 'net::ERR_FAILED' dan gagal muat pada localhost mode development.

## [5.3.1] - 11 Juni 2026
- Meningkatkan dokumentasi README.md menjadi profesional dengan penambahan badges status, statistik platform, architecture diagram (Mermaid), dan detailed tech stack.
- Menambahkan dokumentasi API endpoints lengkap, database schema, dan troubleshooting guide untuk developer.
- Menambahkan roadmap Q1-Q4 2026, contributing guidelines, FAQ section, license information, dan contact badges ke README.
- Memperkuat SEO llms.txt dengan metadata terstruktur (canonical URL, meta description, OG image) untuk optimasi AI search engines.
- Mengkategorikan keywords SEO menjadi 6 bagian: Modul Ajar, RPP & Administrasi, Soal & Penilaian, AI & Platform, English Keywords, dan Intent-Based Queries.
- Menambahkan daftar lengkap 20+ fitur platform dan structured data/entity information ke llms.txt untuk AI knowledge graph.
- Mengganti og-image.jpg dengan OGI.png di seluruh referensi (index.html dan llms.txt) untuk konsistensi branding.
- Menambahkan enhanced imports ke Dashboard component untuk persiapan fitur analytics dan metrics mendatang.
- Memperbaiki masalah sintaks tag JSX dan penyesuaian nama state variabel (tingkatanKognitif ke levelTaksonomi) pada komponen ModulKokurikuler setelah proses penggabungan branch.

## [5.3.0] - 11 Juni 2026
- Menyinkronkan logika paket Harga (Pricing) di Frontend dengan daftar paket yang tersimpan di Database Cloudflare D1 agar konsisten.
- Menambahkan fitur kontrol penuh bagi Admin untuk menambah atau mengurangi token pengguna secara manual melalui Admin Panel.
- Menambahkan fitur Suspend Sementara (dengan batas hari) pada status pengguna, melengkapi opsi Banned permanen.
- Menambahkan riwayat Log Audit Penggunaan Token (Token Usage Logs) yang dapat dilihat admin untuk memantau aliran masuk dan keluar token tiap pengguna.
- Merapikan tata letak (layout) dan ukuran lebar Modal di perangkat Desktop/Laptop agar tidak terpotong dan elemen tabel admin tidak saling berhimpitan.
- Menyempurnakan Aksi Massal (Bulk Actions) pada Admin Panel yang mencakup Banned, Suspend Sementara, dan Unsuspend.
- Memperbaiki masalah pada Admin Panel dimana data pengguna tidak diperbarui secara otomatis setelah aksi massal atau impor dengan menambahkan mekanisme bypass cache browser.
- Menambahkan kartu statistik (Stats Cards) yang dinamis pada Admin Panel untuk menampilkan jumlah pengguna Suspended/Banned secara real-time dan rincian statistik setiap paket tier (Guru Pertama, Guru Muda, dsb).
- Memperbarui kartu statistik di Admin Panel agar interaktif dan berfungsi sebagai filter langsung pada tabel daftar pengguna.
- Mengoptimalkan visualisasi Grafik Tren Pendaftaran dengan gaya yang lebih modern, interaktif (hover effect & tooltip), sumbu grid, dan label tanggal.
- Mengganti Grafik Tren Pendaftaran berbasis CSS dengan AreaChart interaktif menggunakan pustaka Recharts untuk visualisasi data yang lebih profesional.
- Memperbaiki desain tombol Tab (Paket Administrasi & Paket Lengkap) pada halaman Pricing agar tampil lebih elegan dan proporsional di seluruh ukuran layar (mempertahankan bentuk pill sempurna).
- Mengunci halaman Riwayat Versi (Changelog) dengan sistem sandi keamanan (password protection) menggunakan variabel lingkungan (environment variable) untuk membatasi akses publik.

## [5.2.9] - 10 Juni 2026
- Memastikan kolom users.activeUntil tersedia pada database (runtime migration).
- Menghapus berkas old_landing.txt yang sudah tidak digunakan.
- Menghapus pemanggilan log aktivitas yang tidak terpakai di App.tsx dan menambahkan logo Google pada tombol login.
- Memperbarui penamaan, deskripsi, dan pengelompokkan kategori paket harga (Administrasi, Games, Kombinasi) pada halaman berlangganan.
- Menambahkan 4 game arcade zero-g dengan dukungan pembuat soal AI (AI generation).
- Menambahkan opsi paket Free dan Free Trial pada kategori Administrasi dan Games agar pengguna dapat melakukan eksplorasi fitur gratis.
- Memperbaiki masalah (bug) pada game Fill in the Blanks yang sebelumnya hanya bisa memuat 1 soal dan langsung selesai secara prematur.

## [5.2.8] - 8 Juni 2026
- Merombak total desain kartu Harga (Pricing) menjadi lebih modern dengan gaya bersih (clean) dan penambahan lencana diagonal (ribbon badge) untuk paket unggulan.
- Mengintegrasikan 5 pilihan varian harga paket berlangganan secara dinamis ke dalam panel Admin Dashboard.
- Menambahkan kolom input kode voucher diskon (XXXX) yang memotong harga paket secara otomatis di halaman Berlangganan.
- Mengubah tautan promo banner di Dashboard dan Welcome Popup untuk mengarahkan pengguna ke halaman Berlangganan alih-alih ke WhatsApp Admin.
- Mengubah nama menu dan navigasi breadcrumb dari "Beranda" menjadi "Dashboard".
- Mengubah nama tautan "Halaman Landing" di bagian footer (bawah halaman) menjadi "Beranda".
- Menambahkan fitur Maintenance Mode (Mode Pemeliharaan) di Admin Panel beserta halaman countdown, dilengkapi rute khusus dan akses prioritas untuk Owner/Admin.
- Menyempurnakan halaman Maintenance dengan fitur yang lebih responsif, perbaikan ikon kalender, menampilkan kontak nomor WhatsApp secara eksplisit, dan menambahkan fitur Pesan/Alasan kustom.
- Memperbaiki isu Server Error (500) akibat bentrok nama tabel saat mencatat log aktivitas pada Pengaturan Global di Admin Panel.
- Merombak UI Pop-up native (browser) untuk aksi krusial (seperti Hapus, Hapus Massal, dan Impor Pengguna) dengan Modal interaktif bergaya modern.
- Menambahkan verifikasi ganda (Checkbox Konfirmasi) pada dialog Impor dan Hapus Massal untuk keamanan tambahan.
- Merelokasi widget Grafik Tren Pendaftaran dari atas ke bagian bawah daftar Tabel Pengguna untuk hirarki UI yang lebih fokus.
- Mengoptimalkan tabel Log Sistem dengan fitur Virtualization (maksimal ketinggian) dan Pagination (Muat Lebih Banyak) untuk mencegah halaman memanjang tanpa batas.
- Menambahkan penanda (badge) BETA merah pada menu sidebar untuk fitur Modul P5 dan Rubrik Penilaian sebagai indikator masih dalam tahap penyempurnaan dan pemilik web [Praswara Eko Muryadi](https://pemuryadi.my.id).
- Merombak UI halaman Tentang Kami dengan desain kartu profil melingkar yang modern untuk kolaborator [Praswara Eko Muryadi](https://pemuryadi.my.id) dan [Arif Tirtana](https://ariftirtana.my.id), serta menambahkan blok kemitraan [RuangRiung](https://ruangriung.my.id) yang memukau.
- Memperbaiki tata letak (layout) kotak input dan tombol klaim voucher diskon pada halaman Berlangganan agar tersusun secara vertikal di perangkat mobile sehingga tidak lagi terpotong/melebihi layar.
- Menambahkan fitur Manajemen Uji Coba (Free Trial) di Admin Panel dengan konfigurasi terperinci seperti masa aktif (hari), jumlah token awal, dan pilihan tier (termasuk kontrol watermark).
- Mengimplementasikan fitur Whitelist Email berbasis sistem *badge/tag* di Admin Panel agar akses Free Trial dapat dibatasi hanya untuk daftar email spesifik yang dipilih oleh Admin.

## [5.2.7] - 8 Juni 2026
- Menambahkan modul baru: Modul P5 (Projek Penguatan Profil Pelajar Pancasila) dengan generator dimensi dan alur kegiatan.
- Menambahkan modul baru: Rubrik Penilaian & Asesmen Kurikulum Merdeka lengkap dengan skala skor dan lembar observasi.
- Menambahkan antarmuka daftar tunggu (Whitelist) menggunakan email khusus untuk pengguna uji coba
- Menambahkan modal konfirmasi (popup) dengan ringkasan fitur saat admin mengaktifkan Manajemen Uji Coba
- Menambahkan tautan Halaman Landing pada bagian bawah (footer) aplikasi untuk mempermudah akses navigasi.
- Memperbaiki masalah (bug) gambar latar belakang pada browser mobile (terutama iOS Safari) yang tergulung bersama konten halaman.
- Memperbaiki tata letak tombol simpan di Admin Panel agar tidak tumpang tindih di perangkat seluler

## [5.2.6] - 7 Juni 2026
- Menghapus animasi efek jatuh penuh (sliding lines) dari latar belakang Halaman Utama (Landing Page) agar lebih bersih dan elegan.
- Menerapkan animasi efek cahaya sapuan (shimmer & shine) pada teks lencana sistem AI dan pada fitur-fitur "Mengapa Pendidik Memilih Kami?".
- Menambahkan animasi aliran data (data flow) bercahaya secara horisontal (desktop) dan vertikal (mobile) pada garis penghubung di seksi "Cara Kerja yang Sangat Mudah".

## [5.2.5] - 7 Juni 2026
- Mengganti alur login langsung ke Dashboard dengan Halaman Utama (Landing Page) pemasaran.
- Menambahkan bagian Hero dengan Call-to-Action, metrik statistik (Social Proof), dan 3 langkah Cara Kerja.
- Mengimplementasikan FAQ interaktif berbasis Accordion untuk menjawab keraguan dan optimalisasi SEO.
- Menambahkan seksi Ulasan dan Testimoni Pendidik untuk membangun kepercayaan pengguna baru.
- Menerapkan deteksi transisi halaman via localStorage, agar pengguna baru masuk ke Landing Page sedangkan pengguna lama masuk ke Dashboard.

## [5.2.4] - 7 Juni 2026
- Memperbaiki tampilan tata letak (layout) secara massal di seluruh halaman generator dengan menyeragamkan desain kartu (cards) berlatar belakang putih agar tidak menyatu dengan background.
- Mengganti warna latar dan garis batas (border) pada seluruh kolom input agar lebih kontras dan mudah dibaca.
- Menghapus animasi melompat (bounce/translate-Y) yang mengganggu pada kartu-kartu antarmuka generator saat diarahkan oleh kursor (hover).
- Mengimplementasikan fitur antarmuka akordion (accordion) pada halaman generator dengan form panjang (seperti Modul Kokurikuler, Supervisi, Jurnal Harian, Rencana Pembelajaran Mendalam) agar tampilan tidak terlalu panjang dan mempermudah navigasi pada layar kecil.
- Memperbaiki masalah (bug) layout dan struktur komponen yang sempat rusak pada Modul Kokurikuler dan Modul Ajar pasca penambahan akordion.
- Menambahkan seed (nilai acak) pada parameter AI Image Generation agar gambar visual yang dihasilkan selalu bervariasi dan unik di setiap permintaan.
- Menyematkan indikator loading (spinner visual) pada fitur regenerate (pembuatan ulang) soal individual untuk memberikan umpan balik kepada pengguna.
- Menerapkan aturan CSS secara menyeluruh agar semua elemen interaktif otomatis memunculkan kursor tangan (pointer) saat di-hover.
- Menyempurnakan format spasi baris pada Kunci Jawaban AI di pembuat soal agar tulisan terbaca lebih jelas dan rapi tanpa terpotong.

## [5.2.3] - 7 Juni 2026
- Merombak tata letak antarmuka (UI) menjadi model Kartu (Cards) bersusun vertikal agar terlihat lebih rapi, modern, dan mudah dinavigasi di perangkat mobile maupun desktop, serta tidak saling berhimpitan satu sama lain.
- Memperbaiki masalah dropdown fase/kelas yang kosong saat pergantian jenjang.
- Menyelesaikan masalah layar putih (white screen error) pada Worksheet Generator akibat undefined error.
- Mengembalikan Worksheet Generator untuk menggunakan useState alih-alih useLocalStorage demi menghindari bug.

## [5.2.2] - 6 Juni 2026
- Menambahkan panel informasi instruksi pelaporan Bug & Error pada antarmuka Dashboard.
- Mengintegrasikan pengiriman otomatis form Masukan & Saran (Feedback) langsung ke pesan WhatsApp Admin.
- Menambahkan fitur penyimpanan otomatis (Auto-Save) progress dengan localStorage pada seluruh modul generator.
- Menambahkan instruksi meta AI crawler (llms.txt) untuk optimasi asisten AI.
- Mengintegrasikan Google Analytics untuk pelacakan performa web.

## [5.2.1] - 4 Juni 2026
- Memperbarui branding Footer dengan menambahkan seksi "Global Partners & Tech Support" beserta deretan logo ekosistem AI.
- Merapikan struktur direktori aset publik dengan memindahkan seluruh logo SVG eksternal ke dalam folder khusus /asset.
- Menambahkan menu pintasan khusus "Admin Dashboard" pada dropdown profil untuk hak akses admin/owner.
- Mengimplementasikan sistem navigasi Breadcrumbs dinamis di Topbar sesuai dengan menu yang sedang aktif.
- Memperbaiki error tipe TypeScript terkait HTMLRewriter pada fungsi Cloudflare Pages dan tipe response unknown pada App & AdminPanel.
- Menambahkan teks tautan digen.id pada judul Dashboard dan memberikan warna khusus (sorotan) pada bagian teks "di Gen".
- Memperbarui indikator System Online di Dashboard dengan animasi titik radar berwarna hijau yang berkedip.
- Menambahkan prefix www (https://www.digen.id) pada Authorized redirect URIs dan Authorized JavaScript origins di konsol Google OAuth.

## [5.2.0] - 4 Juni 2026
- Menambahkan lebih banyak variasi kalimat pada animasi mengetik di Dashboard.
- Memperbaiki tampilan nama aplikasi untuk keperluan kelancaran verifikasi Google OAuth.
- Pembersihan kode dan skrip utilitas lama.
- Memperbarui desain OG Image (gambar bagikan sosial media) dengan tema pendidikan yang elegan.
- Meningkatkan fitur Programmatic SEO dan perluasan fitur Admin Panel.
- Penyelesaian konflik kode (merge conflicts) dan perbaikan komponen WelcomePopup.
- Membuat halaman dokumentasi Riwayat Versi (Changelog) interaktif yang dapat diakses langsung dari Footer.

## [5.1.9] - 3 Juni 2026
- Memperbarui instruksi sistem Chatbot AI, UI, dan memperbaiki tampilan modal login.
- Melakukan refaktor besar-besaran pada App.tsx menjadi komponen tata letak (layout) modular.
- Mengamankan sistem autentikasi untuk akses mode pengembang (Dev Mode).
- Pembaruan logo dan branding pada header dan footer digen.id.
- Penguatan keamanan antarmuka dari celah XSS (Penambahan dompurify).

## [5.1.8] - 1 - 2 Juni 2026
- Menerapkan sinkronisasi format administrasi agar sesuai dengan standar Kemendikbud & Kemenag.
- Menyembunyikan kolom tanda tangan (Signature) yang dibiarkan kosong di seluruh halaman cetak dokumen.
- Memperbarui UI antarmuka Profil Singkat (QuickProfile) dan logika Paket Harga (Pricing).
- Memperbaiki pembacaan saldo Token pada paket pengguna gratis (Free Tier).

## [5.1.7] - 30 - 31 Mei 2026
- Menambahkan notifikasi peringatan penggunaan Token bagi pengguna gratis sebelum men-generate modul AI.
- Optimalisasi tampilan tata letak cetak kertas (Print Layouts), manajemen hak akses, dan Ekspor/Impor JSON.
- Penyesuaian tata letak KOP Surat Sekolah dan perbaikan fitur logika cetak khusus Kemenag.
- Meningkatkan fitur AI Image Generation untuk menyertakan pengaturan model AI secara lengkap ke seluruh form visual.
- Penyempurnaan antarmuka modul RPM (Rencana Pembelajaran Mendalam) dan peralihan dari karakter Emoji standar ke Ikon UI.

## [5.1.6] - 29 Mei 2026
- Menambahkan komponen kepatuhan hukum: Kebijakan Privasi (Privacy Policy), Persyaratan Layanan (Terms of Service) dan Meta Tag verifikasi Google Sites.
- Integrasi PWA, optimalisasi caching offline, dan bypass autentikasi untuk localhost.
- Peningkatan UI dan Estetika: Penyesuaian kontras layar, animasi AI Sparkles, peralihan ke react-simple-maps, desain logo baru, animasi Dadu 3D murni dan Ikon Lucide untuk Game Ular Tangga.
- Penyempurnaan Sistem Admin Panel: Sensitivitas peran Admin, CRUD Pengguna, visibilitas Token dan Watermark.
- Pembaruan Sistem Paket Langganan: Perincian masa aktif paket Premium dan pembaruan tabel langganan.
- Perbaikan tata letak kerangka utama (Dashboard grid layout) serta form umpan balik (feedback form) resizable.

## [5.0.0] - 19 April 2026
- Initial Commit: Inisialisasi awal repositori proyek digen.id.
- Menyiapkan fondasi dan kerangka awal sistem dengan integrasi AI Studio.

