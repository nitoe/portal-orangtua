/**
 * kegiatan-rumah.js — kuesioner «Kegiatan Ananda di Rumah» (Portal Orang Tua)
 *
 * Modul MANDIRI: tidak mengimpor firebase.js (agar tidak menambah salinan modul — ANTIREGRESI §32).
 * Memakai window.__fb yang diisi firebase.js (dimuat lewat shell-nav.js di halaman pemanggil).
 *
 * Alur:
 *  1. cariGerbangBuka(kelas): wali kelas sudah «membuka» isian? (kuesioner_rumah_gerbang, baca publik).
 *  2. pastikanMasuk(siswaId, nisn?): Cloud Function loginOrtuPortal → signInWithCustomToken.
 *     Token ini HANYA untuk menulis kuesioner dan foto anaknya sendiri (ANTIREGRESI SDM01Penilaian §Kuesioner.Rumah).
 *  3. muatIsian / simpanIsian / unggahFoto / hapusFoto.
 */
import { VERSI_BANK, BANK } from './kegiatan-rumah-bank.js?v=20261210c';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
export const REGION = 'asia-southeast2';
export const KUNCI_NISN = 'po_ortu_nisn';
export const MAKS_FOTO_PER_KEBIASAAN = 2;
export const BATAS_CERITA = 500;
const MAKS_BYTE_FOTO = 1400 * 1024; // < 1,5 MB (batas storage.rules)
const SISI_MAKS = 1280;

const KUNCI_DEMO = 'po_demo_kegiatan_rumah';
/** Petunjuk lokal: status «sudah terkirim» untuk kartu Beranda (rules kuesioner_rumah butuh auth ortuPortal). */
const AWALAN_TERKIRIM = 'po_kr_terkirim_';

export const slugTa = (ta) => String(ta || '').replace(/\//g, '-');
export const kunciTerkirimLokal = (siswaId, g) =>
  `${AWALAN_TERKIRIM}${siswaId}_${slugTa(g && g.tahunAjaran)}_${(g && g.semester) || ''}`;
export function catatTerkirimLokal(siswaId, g) {
  try { localStorage.setItem(kunciTerkirimLokal(siswaId, g), '1'); } catch (_) {}
}
export function bacaTerkirimLokal(siswaId, g) {
  try { return localStorage.getItem(kunciTerkirimLokal(siswaId, g)) === '1'; } catch (_) { return false; }
}
export const idDokumen = (siswaId, g) => `${siswaId}_${slugTa(g.tahunAjaran)}_${g.semester}`;
export const awalanFoto = (kelas, siswaId, g) =>
  `kuesioner_rumah/${slugTa(g.tahunAjaran)}/${g.semester}/${kelas}/${siswaId}/`;

const fb = () => (typeof window !== 'undefined' ? window.__fb || null : null);
export const modeDemo = () => !fb();

/* ------------------------------------------------------------------ Gerbang */

/**
 * Periode yang sedang DIBUKA wali kelas untuk kelas ini, atau null bila tidak ada.
 * Bila lebih dari satu terbuka, ambil yang terbaru (tahun ajaran, lalu semester).
 */
export async function cariGerbangBuka(kelas) {
  const k = String(kelas || '').trim().toUpperCase();
  if (!k) return null;
  const f = fb();
  if (!f) return { kelas: k, tahunAjaran: '2026/2027', semester: '1', demo: true };
  const { db, fsMod } = f;
  const q = fsMod.query(
    fsMod.collection(db, 'kuesioner_rumah_gerbang'),
    fsMod.where('kelas', '==', k),
    fsMod.where('buka', '==', true)
  );
  const snap = await fsMod.getDocs(q);
  const baris = [];
  snap.forEach((d) => {
    const x = d.data();
    if (x.buka === true && x.tahunAjaran && (x.semester === '1' || x.semester === '2')) {
      baris.push({ kelas: k, tahunAjaran: String(x.tahunAjaran), semester: x.semester });
    }
  });
  baris.sort((a, b) => `${b.tahunAjaran}_${b.semester}`.localeCompare(`${a.tahunAjaran}_${a.semester}`));
  return baris[0] || null;
}

/* ------------------------------------------------------------------ Masuk (token) */

export function pesanGalatMasuk(err) {
  const code = String(err?.code || '');
  if (code.includes('permission-denied')) return 'NISN tidak sesuai.';
  if (code.includes('resource-exhausted')) return err.message || 'Terlalu banyak percobaan. Coba lagi nanti.';
  if (code.includes('failed-precondition')) return err.message || 'NISN ananda belum terdaftar. Hubungi wali kelas.';
  if (code.includes('invalid-argument')) return 'Isian tidak lengkap.';
  if (code === 'perlu-nisn') return 'Masukkan NISN ananda untuk mengisi.';
  return 'Belum dapat masuk untuk mengisi. Periksa koneksi lalu coba lagi.';
}

/**
 * Pastikan Firebase Auth memegang token orang tua untuk siswaId ini.
 * @param {string} siswaId
 * @param {string} [nisn] NISN yang baru diketik (bila tidak ada, dipakai yang tersimpan sementara saat login)
 * @returns {Promise<{kelas:string}>} kelas dari claim token (sumber kebenaran untuk path/ID)
 * @throws galat dengan code 'perlu-nisn' bila NISN tidak tersedia
 */
export async function pastikanMasuk(siswaId, nisn) {
  const f = fb();
  if (!f) return { kelas: '' };
  const { app, auth, authMod } = f;
  try { if (auth.authStateReady) await auth.authStateReady(); } catch (_) {}

  const uid = 'ortu_portal_' + siswaId;
  if (auth.currentUser && auth.currentUser.uid === uid) {
    const t = await auth.currentUser.getIdTokenResult();
    if (t.claims && t.claims.ortuPortal === true && t.claims.siswaId === siswaId) {
      return { kelas: String(t.claims.kelas || '') };
    }
  }

  let nomor = String(nisn || '').trim();
  if (!nomor) {
    try { nomor = String(sessionStorage.getItem(KUNCI_NISN) || '').trim(); } catch (_) {}
  }
  if (!nomor) throw Object.assign(new Error('Perlu NISN'), { code: 'perlu-nisn' });

  const fnMod = await import(SDK + 'firebase-functions.js');
  const fns = fnMod.getFunctions(app, REGION);
  const hasil = await fnMod.httpsCallable(fns, 'loginOrtuPortal')({ siswaId, nisn: nomor });
  await authMod.signInWithCustomToken(auth, hasil.data.token);
  try { sessionStorage.removeItem(KUNCI_NISN); } catch (_) {}
  return { kelas: String(hasil.data?.sesi?.kelas || '') };
}

/* ------------------------------------------------------------------ Isian */

function bersihJawaban(raw) {
  const out = {};
  const src = raw && typeof raw === 'object' ? raw : {};
  for (const g of BANK) {
    for (const p of g.pertanyaan) {
      const v = src[p.id];
      if (Number.isInteger(v) && v >= 0 && v <= 3) out[p.id] = v;
    }
  }
  return out;
}

/** Isian yang sudah ada (atau null bila belum pernah menyimpan). */
export async function muatIsian(siswaId, g) {
  const f = fb();
  if (!f) {
    try {
      const all = JSON.parse(localStorage.getItem(KUNCI_DEMO) || '{}');
      const row = all[idDokumen(siswaId, g)] || null;
      if (row && row.terkirim) catatTerkirimLokal(siswaId, g);
      return row;
    } catch (_) { return null; }
  }
  const { db, fsMod } = f;
  const snap = await fsMod.getDoc(fsMod.doc(db, 'kuesioner_rumah', idDokumen(siswaId, g)));
  if (!snap.exists()) return null;
  const d = snap.data();
  const out = {
    jawaban: bersihJawaban(d.jawaban),
    foto: Array.isArray(d.foto) ? d.foto.filter((x) => typeof x === 'string') : [],
    cerita: String(d.cerita || '').slice(0, BATAS_CERITA),
    terkirim: !!d.dikirimAt,
    ditinjau: !!d.ditinjauAt,
  };
  if (out.terkirim) catatTerkirimLokal(siswaId, g);
  return out;
}

/**
 * Simpan isian. kirim=true menandai «terkirim» (dikirimAt); kirim=false hanya menyimpan perubahan
 * (dipakai otomatis setelah unggah/hapus foto agar daftar foto selalu tercatat).
 * @param {{siswaId:string,kelas:string,g:object,jawaban:object,cerita:string,foto:string[],ada:boolean,kirim:boolean}} p
 *   ada = dokumen sudah ada (update) atau belum (create)
 */
export async function simpanIsian({ siswaId, kelas, g, jawaban, cerita, foto, ada, kirim }) {
  const j = bersihJawaban(jawaban);
  const teks = String(cerita || '').trim().slice(0, BATAS_CERITA);
  const f = fb();
  if (!f) {
    const all = JSON.parse(localStorage.getItem(KUNCI_DEMO) || '{}');
    const lama = all[idDokumen(siswaId, g)] || {};
    const terkirim = kirim || !!lama.terkirim;
    all[idDokumen(siswaId, g)] = { jawaban: j, cerita: teks, foto, terkirim, ditinjau: false };
    localStorage.setItem(KUNCI_DEMO, JSON.stringify(all));
    if (terkirim) catatTerkirimLokal(siswaId, g);
    return;
  }
  const { db, fsMod } = f;
  const ref = fsMod.doc(db, 'kuesioner_rumah', idDokumen(siswaId, g));
  const ubah = {
    jawaban: j,
    foto: foto.slice(0, MAKS_FOTO_PER_KEBIASAAN * BANK.length),
    cerita: teks,
    versiBank: VERSI_BANK,
    updatedAt: fsMod.serverTimestamp(),
  };
  if (kirim) ubah.dikirimAt = fsMod.serverTimestamp();
  if (ada) {
    await fsMod.updateDoc(ref, ubah);
  } else {
    await fsMod.setDoc(ref, {
      siswaId,
      kelas,
      tahunAjaran: g.tahunAjaran,
      semester: g.semester,
      ...ubah,
    });
  }
  if (kirim) catatTerkirimLokal(siswaId, g);
}

/* ------------------------------------------------------------------ Foto */

const HEIC2ANY_SRC = 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js';
let _heic2anyPromise = null;

/** Nama berkas terlihat seperti gambar (fallback bila MIME kosong — umum di Android). */
function namaSepertiGambar(name) {
  return /\.(jpe?g|png|gif|webp|bmp|heic|heif)$/i.test(String(name || ''));
}

/**
 * Android kadang memberi type kosong / application/octet-stream saat pilih dari galeri.
 * Jangan menolak hanya karena MIME kosong bila ekstensi terlihat gambar.
 */
export function bolehSebagaiGambar(file) {
  if (!file) return false;
  const t = String(file.type || '').toLowerCase();
  if (/^image\//.test(t)) return true;
  if (!t || t === 'application/octet-stream') return namaSepertiGambar(file.name);
  return false;
}

function isHeic(file) {
  const t = String(file && file.type || '').toLowerCase();
  const n = String(file && file.name || '').toLowerCase();
  return t.includes('heic') || t.includes('heif') || n.endsWith('.heic') || n.endsWith('.heif');
}

/** Muat heic2any sekali (UMD dari CDN) untuk konversi HEIC/HEIF → JPEG di browser. */
function muatHeic2Any() {
  if (typeof window !== 'undefined' && window.heic2any) return Promise.resolve(window.heic2any);
  if (_heic2anyPromise) return _heic2anyPromise;
  _heic2anyPromise = new Promise((ok, gagal) => {
    const s = document.createElement('script');
    s.src = HEIC2ANY_SRC;
    s.async = true;
    s.onload = () => {
      if (window.heic2any) ok(window.heic2any);
      else gagal(new Error('Konverter HEIC tidak tersedia.'));
    };
    s.onerror = () => {
      _heic2anyPromise = null;
      gagal(new Error('Gagal memuat konverter HEIC. Periksa koneksi internet lalu coba lagi.'));
    };
    document.head.appendChild(s);
  });
  return _heic2anyPromise;
}

/**
 * Ubah HEIC/HEIF menjadi Blob JPEG. Banyak HP Android/iPhone menyimpan foto kamera sebagai HEIC;
 * Chrome/Android WebView sering tidak bisa menampilkannya di <img>/canvas tanpa konversi ini.
 */
async function heicKeJpegBlob(file) {
  const heic2any = await muatHeic2Any();
  const hasil = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.9 });
  const blob = Array.isArray(hasil) ? hasil[0] : hasil;
  if (!blob || !blob.size) throw new Error('Konversi HEIC menghasilkan berkas kosong.');
  return blob;
}

/** Muat file sebagai sumber gambar (ImageBitmap atau HTMLImageElement). Beberapa jalur untuk Android. */
async function muatSebagaiGambar(file) {
  // 1) createImageBitmap + orientasi EXIF (Chrome desktop / Android modern)
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch (_) { /* lanjut */ }
    try {
      return await createImageBitmap(file);
    } catch (_) { /* lanjut */ }
  }
  // 2) Image + object URL (pola LMS buktiProyekStem / kompresFotoBukti)
  try {
    return await new Promise((ok, gagal) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); ok(img); };
      img.onerror = () => { URL.revokeObjectURL(url); gagal(new Error('obj-url')); };
      img.src = url;
    });
  } catch (_) { /* lanjut */ }
  // 3) FileReader → data URL (beberapa WebView Android lebih stabil)
  return new Promise((ok, gagal) => {
    const reader = new FileReader();
    reader.onerror = () => gagal(new Error('read-fail'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => gagal(new Error('decode-fail'));
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function gambarKeJpegBlob(bmp) {
  const w0 = bmp.width || bmp.naturalWidth || 0;
  const h0 = bmp.height || bmp.naturalHeight || 0;
  if (!w0 || !h0) {
    if (bmp.close) try { bmp.close(); } catch (_) {}
    throw new Error('Gambar tidak dapat dibaca (ukuran 0). Coba foto lain.');
  }
  let sisi = SISI_MAKS;
  for (let putaran = 0; putaran < 5; putaran++) {
    const skala = Math.min(1, sisi / Math.max(w0, h0));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w0 * skala));
    canvas.height = Math.max(1, Math.round(h0 * skala));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (bmp.close) try { bmp.close(); } catch (_) {}
      throw new Error('Peramban tidak mendukung pemrosesan gambar.');
    }
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    for (const mutu of [0.82, 0.7, 0.58, 0.45]) {
      const blob = await new Promise((ok) => {
        if (canvas.toBlob) canvas.toBlob(ok, 'image/jpeg', mutu);
        else ok(null);
      });
      if (blob && blob.size <= MAKS_BYTE_FOTO) {
        if (bmp.close) try { bmp.close(); } catch (_) {}
        return blob;
      }
      // Fallback WebView lama tanpa toBlob
      if (!blob && typeof canvas.toDataURL === 'function') {
        try {
          const data = canvas.toDataURL('image/jpeg', mutu);
          const bin = atob(data.split(',')[1] || '');
          const arr = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          const b = new Blob([arr], { type: 'image/jpeg' });
          if (b.size <= MAKS_BYTE_FOTO) {
            if (bmp.close) try { bmp.close(); } catch (_) {}
            return b;
          }
        } catch (_) { /* lanjut */ }
      }
    }
    sisi = Math.round(sisi * 0.8);
  }
  if (bmp.close) try { bmp.close(); } catch (_) {}
  throw new Error('Foto terlalu besar. Coba foto lain atau potong dulu di galeri.');
}

/**
 * Perkecil + ubah ke JPEG lewat canvas (metadata EXIF/lokasi otomatis hilang).
 * HEIC/HEIF (sering dari kamera Android/iPhone) dikonversi dulu lewat heic2any.
 */
export async function mampatkanFoto(file) {
  if (!bolehSebagaiGambar(file)) {
    throw new Error('Pilih berkas gambar (JPG, PNG, WEBP, atau foto kamera).');
  }

  // HEIC/HEIF: konversi ke JPEG sebelum decode (browser biasanya tidak bisa drawImage HEIC).
  let sumber = file;
  if (isHeic(file)) {
    try {
      const jpeg = await heicKeJpegBlob(file);
      sumber = new File([jpeg], String(file.name || 'foto').replace(/\.hei[cf]$/i, '.jpg'), {
        type: 'image/jpeg',
      });
    } catch (e) {
      console.error(e);
      throw new Error(
        'Tidak bisa membaca foto HEIC/HEIF. Pastikan ada koneksi internet (konverter dimuat sekali), atau di galeri ubah/simpan sebagai JPG lalu unggah lagi.'
      );
    }
  }

  let bmp;
  try {
    bmp = await muatSebagaiGambar(sumber);
  } catch (e) {
    // Kadang MIME kosong padahal isinya HEIC — coba konversi sekali.
    if (!isHeic(file)) {
      try {
        const jpeg = await heicKeJpegBlob(file);
        const asFile = new File([jpeg], 'foto.jpg', { type: 'image/jpeg' });
        bmp = await muatSebagaiGambar(asFile);
        return gambarKeJpegBlob(bmp);
      } catch (e2) {
        console.error(e, e2);
      }
    }
    throw new Error('Gambar tidak dapat dibaca. Coba foto lain (JPG atau PNG) dari galeri.');
  }
  return gambarKeJpegBlob(bmp);
}

async function storageTools() {
  const f = fb();
  const sMod = await import(SDK + 'firebase-storage.js');
  return { sMod, storage: sMod.getStorage(f.app) };
}

/**
 * Unggah satu foto untuk kebiasaan tertentu (slot 1 atau 2). Mengembalikan path Storage.
 * Tidak ada di mode demo (mengembalikan path palsu tanpa unggah).
 */
export async function unggahFoto({ siswaId, kelas, g, kebiasaanId, slot, file }) {
  const path = `${awalanFoto(kelas, siswaId, g)}${kebiasaanId}_${slot}.jpg`;
  const blob = await mampatkanFoto(file);
  if (!fb()) return path;
  const { sMod, storage } = await storageTools();
  await sMod.uploadBytes(sMod.ref(storage, path), blob, { contentType: 'image/jpeg' });
  return path;
}

export async function hapusFoto(path) {
  if (!fb()) return;
  const { sMod, storage } = await storageTools();
  try {
    await sMod.deleteObject(sMod.ref(storage, path));
  } catch (e) {
    if (!String(e?.code || '').includes('object-not-found')) throw e;
  }
}

export async function urlFoto(path) {
  if (!fb()) return '';
  const { sMod, storage } = await storageTools();
  return sMod.getDownloadURL(sMod.ref(storage, path));
}

/** Kebiasaan asal sebuah path foto: «…/olahraga_1.jpg» → «olahraga». */
export function kebiasaanDariPath(path) {
  const nama = String(path || '').split('/').pop() || '';
  const m = nama.match(/^([A-Za-z]+)_[12]\.jpg$/);
  return m ? m[1] : null;
}
