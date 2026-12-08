/**
 * Bank pertanyaan «Kegiatan Ananda di Rumah» — SALINAN dari SDM01Penilaian
 * (src/types/kuesionerRumah.ts, VERSI_BANK_KUESIONER = 2).
 * Portal tidak bisa mengimpor TypeScript, jadi disalin manual. JANGAN mengubah isi/urutan/id di sini
 * tanpa mengubah sumbernya di SDM01Penilaian (dan firestore.rules: kunciJawabanRumah) lalu menaikkan versi.
 * Id kebiasaan = id 7KAIH di SDM01Penilaian (mis. «olahraga»). Teks tidak menyebut nama program.
 */
export const VERSI_BANK = 2;

/** Urut dari paling jarang (indeks 0) ke paling sering (indeks 3). Disimpan sebagai indeks 0..3. */
export const OPSI_FREKUENSI = [
  "Hampir tidak pernah",
  "Kadang-kadang",
  "Sering",
  "Selalu"
];

/** Keterangan kecil di bawah tiap pilihan. */
export const OPSI_KETERANGAN = [
  "kurang dari 1 hari seminggu",
  "1–2 hari seminggu",
  "3–6 hari seminggu",
  "setiap hari"
];

export const BANK = [
  {
    "kebiasaanId": "bangunPagi",
    "judul": "Pagi hari",
    "pertanyaan": [
      {
        "id": "bangunPagi_1",
        "teks": "Anak bangun tidur pada jam yang kurang lebih sama setiap pagi."
      },
      {
        "id": "bangunPagi_2",
        "teks": "Anak perlu dibangunkan berulang kali sampai benar-benar bangun."
      },
      {
        "id": "bangunPagi_3",
        "teks": "Setelah bangun, anak merapikan tempat tidurnya sendiri."
      },
      {
        "id": "bangunPagi_4",
        "teks": "Anak sudah siap berangkat sekolah tepat waktu tanpa terburu-buru."
      }
    ]
  },
  {
    "kebiasaanId": "beribadah",
    "judul": "Ibadah",
    "pertanyaan": [
      {
        "id": "beribadah_1",
        "teks": "Anak menjalankan ibadah wajib sesuai agama yang dianutnya."
      },
      {
        "id": "beribadah_2",
        "teks": "Anak berdoa sebelum dan sesudah kegiatan penting (makan, belajar, tidur)."
      },
      {
        "id": "beribadah_3",
        "teks": "Anak perlu disuruh atau diingatkan berkali-kali untuk beribadah."
      },
      {
        "id": "beribadah_4",
        "teks": "Anak ikut kegiatan keagamaan di rumah atau lingkungan (mengaji, ibadah bersama, kegiatan di rumah ibadah)."
      }
    ]
  },
  {
    "kebiasaanId": "olahraga",
    "judul": "Bergerak dan berolahraga",
    "pertanyaan": [
      {
        "id": "olahraga_1",
        "teks": "Anak bergerak aktif minimal 30 menit sehari (bermain di luar, bersepeda, olahraga)."
      },
      {
        "id": "olahraga_2",
        "teks": "Anak berolahraga atau bermain aktif atas kemauannya sendiri."
      },
      {
        "id": "olahraga_3",
        "teks": "Anak mengeluh malas atau menolak ketika diajak bergerak atau berolahraga."
      },
      {
        "id": "olahraga_4",
        "teks": "Anak berolahraga atau bermain aktif bersama keluarga atau teman."
      }
    ]
  },
  {
    "kebiasaanId": "makanSehat",
    "judul": "Makan dan minum",
    "pertanyaan": [
      {
        "id": "makanSehat_1",
        "teks": "Anak sarapan sebelum berangkat sekolah."
      },
      {
        "id": "makanSehat_2",
        "teks": "Anak makan sayur dan/atau buah."
      },
      {
        "id": "makanSehat_3",
        "teks": "Anak minum air putih sepanjang hari."
      },
      {
        "id": "makanSehat_4",
        "teks": "Anak makan atau minum yang manis, gorengan, atau jajanan kemasan dalam jumlah banyak."
      }
    ]
  },
  {
    "kebiasaanId": "gemarBelajar",
    "judul": "Belajar di rumah",
    "pertanyaan": [
      {
        "id": "gemarBelajar_1",
        "teks": "Anak membaca buku (di luar buku pelajaran wajib) di rumah."
      },
      {
        "id": "gemarBelajar_2",
        "teks": "Anak mengerjakan tugas atau mengulang pelajaran tanpa harus terus disuruh."
      },
      {
        "id": "gemarBelajar_3",
        "teks": "Anak bercerita atau bertanya tentang hal baru yang ia pelajari."
      },
      {
        "id": "gemarBelajar_4",
        "teks": "Anak menunda atau menolak belajar sampai harus dimarahi atau dipaksa."
      }
    ]
  },
  {
    "kebiasaanId": "bermasyarakat",
    "judul": "Bersama keluarga dan lingkungan",
    "pertanyaan": [
      {
        "id": "bermasyarakat_1",
        "teks": "Anak membantu pekerjaan rumah sederhana (merapikan, menyapu, mencuci piring, dll.)."
      },
      {
        "id": "bermasyarakat_2",
        "teks": "Anak menyapa dan bersikap sopan kepada tetangga dan orang yang lebih tua."
      },
      {
        "id": "bermasyarakat_3",
        "teks": "Anak ikut bermain atau berkegiatan bersama teman atau tetangga (kerja bakti, kegiatan lingkungan)."
      },
      {
        "id": "bermasyarakat_4",
        "teks": "Anak bertengkar dengan saudara atau teman hingga perlu dilerai orang dewasa."
      }
    ]
  },
  {
    "kebiasaanId": "tidurCepat",
    "judul": "Malam hari",
    "pertanyaan": [
      {
        "id": "tidurCepat_1",
        "teks": "Anak tidur pada jam yang kurang lebih sama setiap malam."
      },
      {
        "id": "tidurCepat_2",
        "teks": "Anak sudah tidur sebelum pukul 21.00."
      },
      {
        "id": "tidurCepat_3",
        "teks": "Satu jam sebelum tidur, anak masih bermain gawai atau menonton televisi."
      },
      {
        "id": "tidurCepat_4",
        "teks": "Anak perlu dibujuk atau dimarahi berkali-kali agar mau tidur."
      }
    ]
  }
];
