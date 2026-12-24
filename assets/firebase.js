/**
 * firebase.js — Portal Orang Tua
 * SD Muhammadiyah 01 Kukusan
 *
 * Memakai Firebase project yang SAMA dengan SDM01Penilaian
 * (nitoe/SDM01Penilaian → project sdm01kukusan-2e735).
 *
 * Admin login = akun admin yang sudah ada di aplikasi penilaian
 * (https://penilaian.sdmuhammadiyah01kks.sch.id). Jangan buat akun admin baru.
 *
 * Config dibaca dari assets/firebase-config.js (tidak di-commit).
 * Salin dari firebase-config.example.js bila belum ada.
 * DEMO_MODE hanya aktif jika config kosong / placeholder, ATAU
 * localStorage.setItem('po_force_demo','1') untuk uji UI offline.
 */

import { firebaseConfig } from './firebase-config.js';

const forceDemo =
  typeof localStorage !== 'undefined' && localStorage.getItem('po_force_demo') === '1';

export const DEMO_MODE =
  forceDemo ||
  !firebaseConfig.apiKey ||
  firebaseConfig.apiKey.startsWith('TODO') ||
  firebaseConfig.apiKey.startsWith('ganti_');

let app = null,
  auth = null,
  db = null;

if (!DEMO_MODE) {
  const { initializeApp } = await import(
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'
  );
  const authMod = await import(
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'
  );
  const fsMod = await import(
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js'
  );

  app = initializeApp(firebaseConfig);
  auth = authMod.getAuth(app);
  db = fsMod.getFirestore(app);
  window.__fb = { app, auth, db, authMod, fsMod };
} else {
  console.warn(
    '%c[Portal Orang Tua] DEMO_MODE aktif — data simulasi lokal.',
    'color:#c9882a;font-weight:bold;'
  );
}

export { app, auth, db };

/* --------------------------------------------------------------------------
   DEMO data (hanya jika DEMO_MODE)
   -------------------------------------------------------------------------- */
const DEMO_SESSION_KEY = 'po_demo_session';
const DEMO_USERS_KEY = 'po_demo_users';
const DEMO_SISWA_KEY = 'po_demo_siswa';

function _seedDemo() {
  if (!localStorage.getItem(DEMO_SISWA_KEY)) {
    const siswa = [
      { id: 's1', nama: 'Ahmad Fauzan', nis: '2024001', kelas: '5A' },
      { id: 's2', nama: 'Siti Aisyah', nis: '2024002', kelas: '5A' },
      { id: 's3', nama: 'Muhammad Rizki', nis: '2024003', kelas: '5A' },
      { id: 's4', nama: 'Nurul Hidayah', nis: '2024004', kelas: '5B' },
      { id: 's5', nama: 'Budi Santoso', nis: '2024005', kelas: '5B' },
      { id: 's6', nama: 'Fatimah Zahra', nis: '2024006', kelas: '4A' },
      { id: 's7', nama: 'Raka Pratama', nis: '2024007', kelas: '4A' },
      { id: 's8', nama: 'Anisa Putri', nis: '2024008', kelas: '6A' },
    ];
    localStorage.setItem(DEMO_SISWA_KEY, JSON.stringify(siswa));
  }
  if (!localStorage.getItem(DEMO_USERS_KEY)) {
    // Hanya untuk uji UI offline. Admin produksi = akun di Firebase SDM01Penilaian.
    const users = [
      {
        email: 'demo-admin-offline@local',
        password: 'demo-only',
        nama: 'Admin (demo offline)',
        role: 'admin',
      },
      {
        email: 'ortu.fauzan@contoh.com',
        password: 'ortu123',
        nama: 'Bapak Fauzan',
        role: 'orangtua',
        anakIds: ['s1'],
      },
      {
        email: 'ortu.aisyah@contoh.com',
        password: 'ortu123',
        nama: 'Ibu Aisyah',
        role: 'orangtua',
        anakIds: ['s2'],
      },
      {
        email: 'ortu.rizki@contoh.com',
        password: 'ortu123',
        nama: 'Bapak Rizki',
        role: 'orangtua',
        anakIds: ['s3'],
      },
    ];
    localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(users));
  }
}

/**
 * Muat daftar kelas → siswa untuk dropdown login.
 * @returns {Promise<Record<string, Array<{id:string,nama:string,nis:string}>>>}
 */
export async function loadKelasDanSiswa() {
  if (DEMO_MODE) {
    _seedDemo();
    await new Promise((r) => setTimeout(r, 200));
    const list = JSON.parse(localStorage.getItem(DEMO_SISWA_KEY) || '[]');
    const byKelas = {};
    list.forEach((s) => {
      if (!byKelas[s.kelas]) byKelas[s.kelas] = [];
      byKelas[s.kelas].push({ id: s.id, nama: s.nama, nis: s.nis || '' });
    });
    return byKelas;
  }

  const { db, fsMod } = window.__fb;
  // Koleksi siswa dilindungi rules: guest (belum login) tidak boleh list.
  // Gagal permission → kembalikan {} agar form admin tetap bisa dipakai;
  // dropdown ortu akan kosong sampai ada endpoint/roster publik atau login.
  try {
    const snap = await fsMod.getDocs(fsMod.collection(db, 'siswa'));
    const byKelas = {};
    snap.forEach((doc) => {
      const d = doc.data();
      const kelas = d.kelas || '—';
      if (!byKelas[kelas]) byKelas[kelas] = [];
      byKelas[kelas].push({
        id: doc.id,
        nama: d.nama || doc.id,
        // Jangan kirim NISN ke dropdown (password login)
        nis: '',
      });
    });
    Object.keys(byKelas).forEach((k) => {
      byKelas[k].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    });
    return byKelas;
  } catch (err) {
    console.warn(
      '[Portal] loadKelasDanSiswa ditolak rules (perlu login / roster publik):',
      err && err.code ? err.code : err
    );
    return {};
  }
}

/**
 * Login orang tua: pilih siswa + password.
 * Produksi: cari user role=orangtua yang anakIds mengandung siswaId,
 * lalu signInWithEmailAndPassword (email dari profil ortu).
 * Password = password akun Firebase Auth orang tua.
 */
export async function loginOrangtua({ siswaId, password }) {
  if (!siswaId || !password) throw new Error('Pilih siswa dan isi NISN.');

  const nisnInput = String(password).trim();

  if (DEMO_MODE) {
    _seedDemo();
    await new Promise((r) => setTimeout(r, 250));
    const list = JSON.parse(localStorage.getItem(DEMO_SISWA_KEY) || '[]');
    const siswa = list.find((s) => s.id === siswaId);
    if (!siswa) {
      throw Object.assign(new Error('Siswa tidak ditemukan.'), { code: 'auth/user-not-found' });
    }
    // Demo: NISN = field nis, atau fallback ortu123
    const ok =
      String(siswa.nis || '') === nisnInput ||
      nisnInput === 'ortu123';
    if (!ok) {
      throw Object.assign(new Error('NISN tidak sesuai.'), { code: 'auth/invalid-credential' });
    }
    const session = {
      uid: 'ortu-' + siswaId,
      email: null,
      nama: 'Orang tua · ' + siswa.nama,
      role: 'orangtua',
      anakIds: [siswaId],
      siswaAktifId: siswaId,
      authMode: 'nisn',
    };
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
    return session;
  }

  const { db, fsMod } = window.__fb;
  const snap = await fsMod.getDoc(fsMod.doc(db, 'siswa', siswaId));
  if (!snap.exists()) {
    throw Object.assign(new Error('Siswa tidak ditemukan.'), { code: 'auth/user-not-found' });
  }
  const d = snap.data();
  if (d.aktif === false) {
    throw Object.assign(new Error('Data siswa tidak aktif.'), { code: 'auth/user-disabled' });
  }

  // Password = NISN (prioritas), fallback NIS bila NISN kosong
  const nisn = String(d.nisn || '').trim();
  const nis = String(d.nis || d.nipd || '').trim();
  const match =
    (nisn && nisn === nisnInput) ||
    (!nisn && nis && nis === nisnInput);

  if (!match) {
    throw Object.assign(new Error('NISN tidak sesuai.'), { code: 'auth/invalid-credential' });
  }

  const session = {
    uid: 'ortu-' + siswaId,
    email: null,
    nama: 'Orang tua · ' + (d.nama || siswaId),
    role: 'orangtua',
    anakIds: [siswaId],
    siswaAktifId: siswaId,
    authMode: 'nisn',
    siswaNama: d.nama || '',
    siswaKelas: d.kelas || '',
  };
  // Sesi ortu berbasis NISN (bukan Firebase Auth email)
  localStorage.setItem('po_ortu_session', JSON.stringify(session));
  return session;
}

export const loginOrangtuaBySiswa = loginOrangtua;

export async function loginAdmin(emailOrOpts, passwordMaybe) {
  // Terima loginAdmin({ email, password }) ATAU loginAdmin(email, password)
  let email, password;
  if (emailOrOpts && typeof emailOrOpts === 'object') {
    email = emailOrOpts.email;
    password = emailOrOpts.password;
  } else {
    email = emailOrOpts;
    password = passwordMaybe;
  }
  if (!email || !password) throw new Error('Isi email dan password admin.');

  if (DEMO_MODE) {
    _seedDemo();
    await new Promise((r) => setTimeout(r, 300));
    const users = JSON.parse(localStorage.getItem(DEMO_USERS_KEY) || '[]');
    const admin = users.find(
      (u) =>
        u.role === 'admin' &&
        u.email.toLowerCase() === email.trim().toLowerCase() &&
        u.password === password
    );
    if (!admin) {
      throw Object.assign(new Error('Email atau password admin salah (mode demo).'), {
        code: 'auth/invalid-credential',
      });
    }
    const session = {
      uid: 'demo-admin',
      email: admin.email,
      nama: admin.nama,
      role: 'admin',
    };
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
    return session;
  }

  const { auth, db, authMod, fsMod } = window.__fb;
  const cred = await authMod.signInWithEmailAndPassword(
    auth,
    email.trim().toLowerCase(),
    password
  );
  const uid = cred.user.uid;
  const snap = await fsMod.getDoc(fsMod.doc(db, 'users', uid));
  if (!snap.exists()) {
    await authMod.signOut(auth);
    throw new Error(
      'Akun login ada di Firebase, tetapi profil staf tidak ditemukan. Hubungi administrator.'
    );
  }
  const profile = snap.data();
  if (profile.role !== 'admin') {
    await authMod.signOut(auth);
    throw new Error('Akun ini bukan admin. Gunakan tab Orang Tua untuk akun orang tua.');
  }
  if (profile.aktif === false) {
    await authMod.signOut(auth);
    throw new Error('Akun ini dinonaktifkan. Hubungi administrator.');
  }
  return {
    uid,
    email: cred.user.email,
    nama: profile.nama || cred.user.email,
    role: 'admin',
  };
}

export async function logout() {
  localStorage.removeItem('po_ortu_session');
  localStorage.removeItem(DEMO_SESSION_KEY);
  if (DEMO_MODE) return;
  try {
    const { auth, authMod } = window.__fb;
    if (auth && authMod) await authMod.signOut(auth);
  } catch (_) {}
}

/**
 * Sesi saat ini (sync untuk gate halaman).
 * Di produksi Firebase, null sampai onAuthChange mengisi cache.
 */
let _sessionCache = null;

export function currentSession() {
  // Sesi ortu (NISN) — tidak memakai Firebase Auth
  try {
    const ortu = localStorage.getItem('po_ortu_session');
    if (ortu) return JSON.parse(ortu);
  } catch (_) {}
  if (DEMO_MODE) {
    try {
      const raw = localStorage.getItem(DEMO_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  return _sessionCache;
}

/**
 * Dengarkan perubahan auth. Callback(session | null).
 */
export function onAuthChange(callback) {
  if (DEMO_MODE) {
    const s = currentSession();
    callback(s);
    return () => {};
  }
  const { auth, db, authMod, fsMod } = window.__fb;
  return authMod.onAuthStateChanged(auth, async (user) => {
    if (!user) {
      _sessionCache = null;
      callback(null);
      return;
    }
    try {
      const snap = await fsMod.getDoc(fsMod.doc(db, 'users', user.uid));
      if (!snap.exists()) {
        _sessionCache = null;
        callback(null);
        return;
      }
      const p = snap.data();
      _sessionCache = {
        uid: user.uid,
        email: user.email,
        nama: p.nama || user.email,
        role: p.role,
        anakIds: p.anakIds || [],
        siswaAktifId: null,
      };
      callback(_sessionCache);
    } catch (err) {
      console.error(err);
      _sessionCache = null;
      callback(null);
    }
  });
}

/**
 * Ambil detail siswa by list of IDs (NIS / doc id).
 * @returns {Promise<Array<{id,nama,nis,kelas}>>}
 */
export async function loadSiswaByIds(ids) {
  if (!ids || !ids.length) return [];
  if (DEMO_MODE) {
    _seedDemo();
    await new Promise((r) => setTimeout(r, 150));
    const list = JSON.parse(localStorage.getItem(DEMO_SISWA_KEY) || '[]');
    const map = Object.fromEntries(list.map((s) => [s.id, s]));
    return ids.map((id) => {
      const s = map[id];
      return s
        ? { id: s.id, nama: s.nama, nis: s.nis || '', kelas: s.kelas || '' }
        : { id, nama: id, nis: '', kelas: '' };
    });
  }
  const { db, fsMod } = window.__fb;
  const results = [];
  for (const id of ids) {
    const snap = await fsMod.getDoc(fsMod.doc(db, 'siswa', id));
    if (snap.exists()) {
      const d = snap.data();
      results.push({
        id: snap.id,
        nama: d.nama || snap.id,
        nis: d.nis || '',
        nisn: d.nisn || '',
        kelas: d.kelas || '',
      });
    } else {
      results.push({ id, nama: id, nis: '', kelas: '' });
    }
  }
  return results;
}

/**
 * Nilai STS yang sudah dipublish untuk satu siswa.
 * @returns {Promise<{published:boolean, periodeLabel:string, publishedAt:string|null, items:Array}>}
 */
export async function loadNilaiStsPublished(siswaId) {
  if (DEMO_MODE) {
    _seedDemo();
    await new Promise((r) => setTimeout(r, 300));
    const periodeLabel = 'STS · Semester 1 · 2025/2026';
    if (siswaId === 's1') {
      return {
        published: true,
        periodeLabel,
        publishedAt: '12 Okt 2025',
        items: [
          { mapel: 'Pendidikan Agama Islam', nilai: 88, predikat: 'Baik', keterangan: 'Rata-rata STS' },
          { mapel: 'Bahasa Indonesia', nilai: 85, predikat: 'Baik', keterangan: 'Rata-rata STS' },
          { mapel: 'Matematika', nilai: 78, predikat: 'Cukup', keterangan: 'Rata-rata STS' },
          { mapel: 'IPAS', nilai: 82, predikat: 'Baik', keterangan: 'Rata-rata STS' },
        ],
      };
    }
    if (siswaId === 's2') {
      return {
        published: true,
        periodeLabel,
        publishedAt: '12 Okt 2025',
        items: [
          { mapel: 'Matematika', nilai: 94, predikat: 'Sangat Baik', keterangan: 'Rata-rata STS' },
          { mapel: 'Bahasa Indonesia', nilai: 89, predikat: 'Baik', keterangan: 'Rata-rata STS' },
        ],
      };
    }
    return { published: false, periodeLabel, publishedAt: null, items: [] };
  }

  const { db, fsMod } = window.__fb;

  // Periode aktif dari config/akademik
  let semester = '1';
  let tahunAjaran = '';
  let periodeLabel = 'Semester berjalan';
  try {
    const cfg = await fsMod.getDoc(fsMod.doc(db, 'config', 'akademik'));
    if (cfg.exists()) {
      const c = cfg.data();
      semester = String(c.semesterAktif || c.semester || '1');
      tahunAjaran = String(c.tahunAjaran || '');
      if (tahunAjaran) {
        periodeLabel = `STS · Semester ${semester} · ${tahunAjaran}`;
      } else {
        periodeLabel = `STS · Semester ${semester}`;
      }
    }
  } catch (_) {}

  // Data siswa (kelas) untuk cek publikasi
  let kelas = '';
  try {
    const sSnap = await fsMod.getDoc(fsMod.doc(db, 'siswa', siswaId));
    if (sSnap.exists()) kelas = String(sSnap.data().kelas || '');
  } catch (_) {}

  // Gerbang publish (opsional): sts_publikasi/{kelas}_{tahunAjaran}_{semester}
  let publishDoc = null;
  let publishedForced = null; // null = tidak ada gerbang
  if (kelas && tahunAjaran) {
    const pubId = `${kelas}_${tahunAjaran}_${semester}`.replace(/\//g, '-');
    try {
      const p = await fsMod.getDoc(fsMod.doc(db, 'sts_publikasi', pubId));
      if (p.exists()) {
        publishDoc = p.data();
        publishedForced = publishDoc.published === true;
      }
    } catch (_) {}
  }

  // Ambil nilai_sts untuk siswa (+ filter periode bila field ada)
  const byMapel = {}; // mapel -> [nilai]
  try {
    const q = fsMod.query(
      fsMod.collection(db, 'nilai_sts'),
      fsMod.where('siswaId', '==', siswaId)
    );
    const snap = await fsMod.getDocs(q);
    snap.forEach((doc) => {
      const d = doc.data();
      if (tahunAjaran && d.tahunAjaran && String(d.tahunAjaran) !== tahunAjaran) return;
      if (d.semester != null && String(d.semester) !== String(semester)) return;
      const mapel = String(d.mapel || '').trim() || 'Mapel';
      const n = Number(d.nilai);
      if (!Number.isFinite(n)) return;
      if (!byMapel[mapel]) byMapel[mapel] = [];
      byMapel[mapel].push(n);
    });
  } catch (err) {
    console.warn('nilai_sts:', err);
  }

  const items = Object.keys(byMapel)
    .sort((a, b) => a.localeCompare(b, 'id'))
    .map((mapel) => {
      const arr = byMapel[mapel];
      const avg = arr.reduce((s, x) => s + x, 0) / arr.length;
      const nilai = Math.round(avg * 10) / 10;
      let predikat = '—';
      if (nilai >= 90) predikat = 'Sangat Baik';
      else if (nilai >= 80) predikat = 'Baik';
      else if (nilai >= 70) predikat = 'Cukup';
      else predikat = 'Perlu bimbingan';
      return {
        mapel,
        nilai,
        predikat,
        keterangan: arr.length > 1 ? `Rata-rata ${arr.length} TP (STS)` : 'Nilai STS',
      };
    });

  let publishedAt = null;
  if (publishDoc && publishDoc.publishedAt) {
    try {
      const ts = publishDoc.publishedAt.toDate
        ? publishDoc.publishedAt.toDate()
        : new Date(publishDoc.publishedAt);
      publishedAt = ts.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch (_) {}
  }

  // Kebijakan portal: STS hanya tampil setelah guru mempublikasikan
  // (dokumen sts_publikasi). Tanpa dokumen → dianggap belum dipublish.
  // Demo & data uji: jika tidak ada gerbang sama sekali di project,
  // fallback menampilkan nilai agar development tidak macet —
  // set window.__PO_REQUIRE_PUBLISH = true untuk memaksa gerbang ketat.
  let published;
  const requirePublish =
    typeof window !== 'undefined' && window.__PO_REQUIRE_PUBLISH === true;
  if (publishedForced === false) published = false;
  else if (publishedForced === true) published = items.length > 0;
  else published = requirePublish ? false : items.length > 0;

  return {
    published,
    periodeLabel,
    publishedAt,
    items: published ? items : [],
  };
}



/**
 * Agregasi nilai STS per mapel TANPA gerbang publikasi.
 * Untuk chart capaian — menampilkan data yang sudah diisi guru meski belum dipublish.
 */
export async function loadNilaiStsRaw(siswaId) {
  const result = await loadNilaiStsPublished(siswaId);
  // Paksa baca ulang items jika published=false tetapi data mungkin ada
  if (result.items && result.items.length) return result;

  if (DEMO_MODE) {
    return result; // demo sudah di-handle di loadNilaiStsPublished
  }

  const { db, fsMod } = window.__fb;
  let semester = '1';
  let tahunAjaran = '';
  let periodeLabel = 'Semester berjalan';
  try {
    const cfg = await fsMod.getDoc(fsMod.doc(db, 'config', 'akademik'));
    if (cfg.exists()) {
      const c = cfg.data();
      semester = String(c.semesterAktif || c.semester || '1');
      tahunAjaran = String(c.tahunAjaran || '');
      periodeLabel = tahunAjaran
        ? `STS · Semester ${semester} · ${tahunAjaran}`
        : `STS · Semester ${semester}`;
    }
  } catch (_) {}

  const byMapel = {};
  try {
    const q = fsMod.query(
      fsMod.collection(db, 'nilai_sts'),
      fsMod.where('siswaId', '==', siswaId)
    );
    const snap = await fsMod.getDocs(q);
    snap.forEach((doc) => {
      const d = doc.data();
      if (tahunAjaran && d.tahunAjaran && String(d.tahunAjaran) !== tahunAjaran) return;
      if (d.semester != null && String(d.semester) !== String(semester)) return;
      const mapel = String(d.mapel || '').trim() || 'Mapel';
      const n = Number(d.nilai);
      if (!Number.isFinite(n)) return;
      if (!byMapel[mapel]) byMapel[mapel] = [];
      byMapel[mapel].push(n);
    });
  } catch (err) {
    console.warn('loadNilaiStsRaw:', err);
  }

  const items = Object.keys(byMapel)
    .sort((a, b) => a.localeCompare(b, 'id'))
    .map((mapel) => {
      const arr = byMapel[mapel];
      const avg = arr.reduce((s, x) => s + x, 0) / arr.length;
      const nilai = Math.round(avg * 10) / 10;
      let predikat = '—';
      if (nilai >= 90) predikat = 'Sangat Baik';
      else if (nilai >= 80) predikat = 'Baik';
      else if (nilai >= 70) predikat = 'Cukup';
      else predikat = 'Perlu bimbingan';
      return { mapel, nilai, predikat, keterangan: arr.length > 1 ? `Rata-rata ${arr.length} TP` : 'Nilai STS' };
    });

  return {
    published: result.published,
    periodeLabel,
    publishedAt: result.publishedAt,
    items,
    hasData: items.length > 0,
  };
}


/**
 * Perbandingan STS vs kelas: rata-rata kelas + ranking per mapel.
 * @returns {{
 *   periodeLabel: string,
 *   published: boolean,
 *   kelas: string,
 *   nSiswaKelas: number,
 *   rows: Array<{
 *     mapel: string,
 *     nilai: number,
 *     predikat: string,
 *     rataKelas: number|null,
 *     delta: number|null,
 *     pita: 'atas'|'setara'|'bawah'|null,
 *     ranking: number|null,
 *     dari: number,
 *   }>
 * }}
 */
export async function loadNilaiStsPerbandingan(siswaId) {
  const predikatOf = (nilai) => {
    if (nilai >= 90) return 'Sangat Baik';
    if (nilai >= 80) return 'Baik';
    if (nilai >= 70) return 'Cukup';
    return 'Perlu bimbingan';
  };
  const pitaOf = (nilai, rata) => {
    if (rata == null || !Number.isFinite(rata)) return null;
    const d = nilai - rata;
    if (d >= 3) return 'atas';
    if (d <= -3) return 'bawah';
    return 'setara';
  };

  if (DEMO_MODE) {
    _seedDemo();
    await new Promise((r) => setTimeout(r, 200));
    // Demo: 2 siswa di 1A
    const rows = [
      {
        mapel: 'Pendidikan Agama Islam',
        nilai: 88,
        predikat: predikatOf(88),
        rataKelas: 82,
        delta: 6,
        pita: 'atas',
        ranking: 1,
        dari: 2,
      },
      {
        mapel: 'Bahasa Indonesia',
        nilai: 85,
        predikat: predikatOf(85),
        rataKelas: 84,
        delta: 1,
        pita: 'setara',
        ranking: 1,
        dari: 2,
      },
      {
        mapel: 'Matematika',
        nilai: 78,
        predikat: predikatOf(78),
        rataKelas: 86,
        delta: -8,
        pita: 'bawah',
        ranking: 2,
        dari: 2,
      },
      {
        mapel: 'IPAS',
        nilai: 82,
        predikat: predikatOf(82),
        rataKelas: 80,
        delta: 2,
        pita: 'setara',
        ranking: 1,
        dari: 2,
      },
    ];
    return {
      periodeLabel: 'STS · Semester 1 · 2025/2026',
      published: true,
      kelas: '1A',
      nSiswaKelas: 2,
      rows,
    };
  }

  const { db, fsMod } = window.__fb;

  // Periode
  let semester = '1';
  let tahunAjaran = '';
  let periodeLabel = 'Semester berjalan';
  try {
    const cfg = await fsMod.getDoc(fsMod.doc(db, 'config', 'akademik'));
    if (cfg.exists()) {
      const c = cfg.data();
      semester = String(c.semesterAktif || c.semester || '1');
      tahunAjaran = String(c.tahunAjaran || '');
      periodeLabel = tahunAjaran
        ? `STS · Semester ${semester} · ${tahunAjaran}`
        : `STS · Semester ${semester}`;
    }
  } catch (_) {}

  // Siswa → kelas
  let kelas = '';
  try {
    const sSnap = await fsMod.getDoc(fsMod.doc(db, 'siswa', siswaId));
    if (sSnap.exists()) kelas = String(sSnap.data().kelas || '');
  } catch (_) {}

  // Publish flag (opsional)
  let published = false;
  if (kelas && tahunAjaran) {
    const pubId = `${kelas}_${tahunAjaran}_${semester}`.replace(/\//g, '-');
    try {
      const p = await fsMod.getDoc(fsMod.doc(db, 'sts_publikasi', pubId));
      if (p.exists() && p.data().published === true) published = true;
    } catch (_) {}
  }

  // Ambil nilai_sts: prioritaskan filter kelas bila ada (satu query untuk ranking)
  const scoresByMapel = {}; // mapel -> { siswaId: [nilai, ...] }
  try {
    let snap;
    if (kelas) {
      const q = fsMod.query(
        fsMod.collection(db, 'nilai_sts'),
        fsMod.where('kelas', '==', kelas)
      );
      snap = await fsMod.getDocs(q);
    } else {
      const q = fsMod.query(
        fsMod.collection(db, 'nilai_sts'),
        fsMod.where('siswaId', '==', siswaId)
      );
      snap = await fsMod.getDocs(q);
    }
    snap.forEach((doc) => {
      const d = doc.data();
      if (tahunAjaran && d.tahunAjaran && String(d.tahunAjaran) !== tahunAjaran) return;
      if (d.semester != null && String(d.semester) !== String(semester)) return;
      const mapel = String(d.mapel || '').trim() || 'Mapel';
      const sid = String(d.siswaId || '');
      const n = Number(d.nilai);
      if (!sid || !Number.isFinite(n)) return;
      if (!scoresByMapel[mapel]) scoresByMapel[mapel] = {};
      if (!scoresByMapel[mapel][sid]) scoresByMapel[mapel][sid] = [];
      scoresByMapel[mapel][sid].push(n);
    });
  } catch (err) {
    console.warn('loadNilaiStsPerbandingan:', err);
  }

  // Rata-rata per siswa per mapel
  const avgByMapel = {}; // mapel -> { siswaId: avg }
  Object.keys(scoresByMapel).forEach((mapel) => {
    avgByMapel[mapel] = {};
    Object.keys(scoresByMapel[mapel]).forEach((sid) => {
      const arr = scoresByMapel[mapel][sid];
      avgByMapel[mapel][sid] = arr.reduce((s, x) => s + x, 0) / arr.length;
    });
  });

  const siswaSet = new Set();
  Object.values(avgByMapel).forEach((m) => Object.keys(m).forEach((id) => siswaSet.add(id)));
  const nSiswaKelas = siswaSet.size || 1;

  const rows = Object.keys(avgByMapel)
    .sort((a, b) => a.localeCompare(b, 'id'))
    .map((mapel) => {
      const mapScores = avgByMapel[mapel];
      const my = mapScores[siswaId];
      if (my == null || !Number.isFinite(my)) return null;

      const nilai = Math.round(my * 10) / 10;
      const allAvgs = Object.values(mapScores).filter((x) => Number.isFinite(x));
      const rataKelas =
        allAvgs.length > 0
          ? Math.round((allAvgs.reduce((s, x) => s + x, 0) / allAvgs.length) * 10) / 10
          : null;

      // Ranking: nilai lebih tinggi = ranking lebih kecil (1 terbaik)
      // Competition rank: sama nilai = sama ranking
      const sorted = [...allAvgs].sort((a, b) => b - a);
      let ranking = 1;
      for (let i = 0; i < sorted.length; i++) {
        if (sorted[i] > nilai + 1e-9) ranking = i + 2;
        // adjust: count how many strictly greater
      }
      ranking = sorted.filter((x) => x > nilai + 1e-9).length + 1;

      const delta = rataKelas != null ? Math.round((nilai - rataKelas) * 10) / 10 : null;
      return {
        mapel,
        nilai,
        predikat: predikatOf(nilai),
        rataKelas,
        delta,
        pita: pitaOf(nilai, rataKelas),
        ranking,
        dari: allAvgs.length,
      };
    })
    .filter(Boolean);

  // Jika tidak ada baris untuk siswa ini tapi published false, rows kosong OK
  return {
    periodeLabel,
    published,
    kelas,
    nSiswaKelas,
    rows,
  };
}

export async function listAkunOrangtua() {
  if (DEMO_MODE) {
    _seedDemo();
    await new Promise((r) => setTimeout(r, 200));
    const users = JSON.parse(localStorage.getItem(DEMO_USERS_KEY) || '[]');
    return users
      .filter((u) => u.role === 'orangtua')
      .map((u, i) => ({
        uid: 'demo-ortu-' + i,
        email: u.email,
        nama: u.nama,
        status: u.status || 'approved',
        aktif: u.aktif !== false,
        anakIds: u.anakIds || [],
        createdAt: null,
      }));
  }
  const { db, fsMod } = window.__fb;
  const q = fsMod.query(
    fsMod.collection(db, 'users'),
    fsMod.where('role', '==', 'orangtua')
  );
  const snap = await fsMod.getDocs(q);
  const list = [];
  snap.forEach((doc) => {
    const d = doc.data();
    list.push({
      uid: doc.id,
      email: d.email || '',
      nama: d.nama || '',
      status: d.status || 'pending',
      aktif: d.aktif !== false,
      anakIds: Array.isArray(d.anakIds) ? d.anakIds : [],
      createdAt: d.createdAt || null,
    });
  });
  list.sort((a, b) => {
    // pending dulu, lalu nama
    if (a.status === 'pending' && b.status !== 'pending') return -1;
    if (b.status === 'pending' && a.status !== 'pending') return 1;
    return String(a.nama || a.email).localeCompare(String(b.nama || b.email), 'id');
  });
  return list;
}

/**
 * Update profil orang tua (status, aktif, anakIds, nama).
 * Hanya field yang diizinkan rules untuk admin.
 */
export async function updateAkunOrangtua(uid, patch) {
  if (!uid) throw new Error('UID wajib.');
  if (DEMO_MODE) {
    _seedDemo();
    const users = JSON.parse(localStorage.getItem(DEMO_USERS_KEY) || '[]');
    // demo: match by synthetic
    const idx = users.findIndex(
      (u, i) => u.role === 'orangtua' && 'demo-ortu-' + i === uid
    );
    if (idx < 0) throw new Error('Akun tidak ditemukan (demo).');
    if (patch.nama != null) users[idx].nama = patch.nama;
    if (patch.status != null) users[idx].status = patch.status;
    if (patch.aktif != null) users[idx].aktif = patch.aktif;
    if (patch.anakIds != null) users[idx].anakIds = patch.anakIds;
    localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(users));
    return;
  }
  const { db, fsMod } = window.__fb;
  const ref = fsMod.doc(db, 'users', uid);
  const data = {};
  if (patch.nama != null) data.nama = String(patch.nama).trim();
  if (patch.status != null) data.status = patch.status;
  if (patch.aktif != null) data.aktif = !!patch.aktif;
  if (patch.anakIds != null) {
    data.anakIds = Array.isArray(patch.anakIds) ? patch.anakIds : [];
  }
  data.updatedAt = fsMod.serverTimestamp();
  await fsMod.updateDoc(ref, data);
}

/**
 * Semua siswa ringkas untuk picker anak (admin sudah login → rules izinkan).
 * @returns {Promise<Array<{id,nama,nis,kelas}>>}
 */
export async function listSemuaSiswa() {
  if (DEMO_MODE) {
    _seedDemo();
    const list = JSON.parse(localStorage.getItem(DEMO_SISWA_KEY) || '[]');
    return list.map((s) => ({
      id: s.id,
      nama: s.nama,
      nis: s.nis || '',
      kelas: s.kelas || '',
    }));
  }
  const { db, fsMod } = window.__fb;
  const snap = await fsMod.getDocs(fsMod.collection(db, 'siswa'));
  const list = [];
  snap.forEach((doc) => {
    const d = doc.data();
    if (d.aktif === false) return;
    list.push({
      id: doc.id,
      nama: d.nama || doc.id,
      nis: d.nis || d.nisn || d.nipd || '',
      kelas: d.kelas || '',
    });
  });
  list.sort((a, b) => {
    const kc = String(a.kelas).localeCompare(String(b.kelas), 'id', { numeric: true });
    if (kc !== 0) return kc;
    return a.nama.localeCompare(b.nama, 'id');
  });
  return list;
}

/**
 * Kirim email reset password Firebase ke alamat ortu.
 * Tidak mengubah password langsung (butuh Admin SDK / Cloud Function).
 */
export async function kirimResetPasswordOrangtua(email) {
  if (!email) throw new Error('Email wajib.');
  if (DEMO_MODE) {
    await new Promise((r) => setTimeout(r, 400));
    return { ok: true, demo: true };
  }
  const { auth, authMod } = window.__fb;
  await authMod.sendPasswordResetEmail(auth, email.trim().toLowerCase());
  return { ok: true };
}

export function terjemahkanErrorLogin(err) {
  const code = err && err.code ? String(err.code) : '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'NISN tidak sesuai atau email/password salah.';
  }
  if (code === 'auth/user-not-found') {
    return 'Akun tidak ditemukan.';
  }
  if (code === 'auth/user-disabled') {
    return 'Akun dinonaktifkan atau belum disetujui.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Terlalu banyak percobaan. Coba lagi nanti.';
  }
  if (code === 'auth/invalid-email') {
    return 'Format email tidak valid.';
  }
  if (err && err.message) return err.message;
  return 'Gagal masuk. Coba lagi.';
}

/**
 * Rapor STS resmi (salinan cetak aplikasi penilaian).
 * Koleksi `rapor_sts_ortu`, ditulis saat wali/admin mempublikasikan.
 * Portal tidak menghitung ulang nilai.
 * Mengembalikan { published, rapor } atau { published:false, reason }.
 */
export async function loadRaporStsResmi(siswaId) {
  if (!siswaId) return { published: false, reason: 'kosong' };
  if (DEMO_MODE) return { published: false, reason: 'demo' };

  const { db, fsMod } = window.__fb;
  const q = fsMod.query(
    fsMod.collection(db, 'rapor_sts_ortu'),
    fsMod.where('siswaId', '==', siswaId),
  );
  const snap = await fsMod.getDocs(q);
  const semua = [];
  snap.forEach((docSnap) => {
    const d = docSnap.data() || {};
    semua.push(d);
  });
  semua.sort((a, b) => {
    const ta = String(b.tahunAjaran || '').localeCompare(String(a.tahunAjaran || ''), 'id');
    if (ta) return ta;
    return String(b.semester || '').localeCompare(String(a.semester || ''));
  });

  let jadwalAt = null;
  let jadwalLabel = null;
  let periodeLabel = null;
  let reason = semua.length ? 'gerbang' : 'kosong';

  for (const d of semua) {
    const pubId = `${d.kelas}_${d.tahunAjaran}_${d.semester}`.replace(/\//g, '-');
    if (!periodeLabel && d.tahunAjaran && d.semester) {
      periodeLabel = `Semester ${d.semester} · ${d.tahunAjaran}`;
    }
    try {
      const p = await fsMod.getDoc(fsMod.doc(db, 'sts_publikasi', pubId));
      if (p.exists()) {
        const pd = p.data() || {};
        if (pd.published === true && d.published === true) {
          return { published: true, rapor: d };
        }
        // Cek jadwal jika belum published
        if (!jadwalAt && pd.jadwalAt && pd.published !== true) {
          const raw = pd.jadwalAt;
          const dt = raw?.toDate ? raw.toDate() : raw ? new Date(raw) : null;
          if (dt && !Number.isNaN(dt.getTime())) {
            jadwalAt = dt.toISOString();
            jadwalLabel = dt.toLocaleString('id-ID', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
          }
        }
      }
    } catch (err) {
      console.warn('[Portal] sts_publikasi:', err);
    }
  }
  return {
    published: false,
    reason,
    jadwalAt,
    jadwalLabel,
    periodeLabel,
  };
}


/**
 * 5 Besar Capaian per kelas (dan seluruh sekolah).
 * Sumber: rapor_sts_ortu yang published + gerbang sts_publikasi.published.
 * Ranking berdasarkan rata-rata nilaiAkhir lintas mapel (nilai resmi rapor).
 * Tidak menghitung ulang rumus; hanya agregasi dokumen yang sudah dipublikasikan.
 *
 * @returns {{
 *   periodeLabel: string,
 *   tahunAjaran: string,
 *   semester: string,
 *   byKelas: Record<string, Array<{
 *     ranking: number,
 *     siswaId: string,
 *     nama: string,
 *     kelas: string,
 *     rata: number,
 *     nMapel: number,
 *   }>>,
 *   kelasList: string[],
 * }}
 */
export async function loadLimaBesarCapaian() {
  if (DEMO_MODE) {
    _seedDemo();
    await new Promise((r) => setTimeout(r, 180));
    const demo = {
      '5A': [
        { ranking: 1, siswaId: 's1', nama: 'Ahmad Fauzan', kelas: '5A', rata: 91.2, nMapel: 6 },
        { ranking: 2, siswaId: 's2', nama: 'Siti Aisyah', kelas: '5A', rata: 88.5, nMapel: 6 },
        { ranking: 3, siswaId: 's3', nama: 'Muhammad Rizki', kelas: '5A', rata: 86.0, nMapel: 6 },
        { ranking: 4, siswaId: 's-demo-4', nama: 'Anisa Putri', kelas: '5A', rata: 84.3, nMapel: 6 },
        { ranking: 5, siswaId: 's-demo-5', nama: 'Dimas Pratama', kelas: '5A', rata: 82.1, nMapel: 6 },
      ],
      '5B': [
        { ranking: 1, siswaId: 's4', nama: 'Nurul Hidayah', kelas: '5B', rata: 90.0, nMapel: 6 },
        { ranking: 2, siswaId: 's5', nama: 'Budi Santoso', kelas: '5B', rata: 87.4, nMapel: 6 },
        { ranking: 3, siswaId: 's-demo-6', nama: 'Laila Salsabila', kelas: '5B', rata: 85.2, nMapel: 6 },
        { ranking: 4, siswaId: 's-demo-7', nama: 'Rafi Akbar', kelas: '5B', rata: 83.0, nMapel: 6 },
        { ranking: 5, siswaId: 's-demo-8', nama: 'Zahra Melati', kelas: '5B', rata: 81.5, nMapel: 6 },
      ],
      '4A': [
        { ranking: 1, siswaId: 's6', nama: 'Fatimah Zahra', kelas: '4A', rata: 92.5, nMapel: 5 },
        { ranking: 2, siswaId: 's7', nama: 'Raka Pratama', kelas: '4A', rata: 89.0, nMapel: 5 },
        { ranking: 3, siswaId: 's-demo-9', nama: 'Kirana Dewi', kelas: '4A', rata: 86.8, nMapel: 5 },
        { ranking: 4, siswaId: 's-demo-10', nama: 'Omar Faruq', kelas: '4A', rata: 84.0, nMapel: 5 },
        { ranking: 5, siswaId: 's-demo-11', nama: 'Nadia Safira', kelas: '4A', rata: 82.7, nMapel: 5 },
      ],
    };
    return {
      periodeLabel: 'STS · Semester 1 · 2025/2026',
      tahunAjaran: '2025/2026',
      semester: '1',
      byKelas: demo,
      kelasList: Object.keys(demo).sort((a, b) => a.localeCompare(b, 'id', { numeric: true })),
    };
  }

  const { db, fsMod } = window.__fb;

  // Periode aktif
  let semester = '1';
  let tahunAjaran = '';
  try {
    const cfg = await fsMod.getDoc(fsMod.doc(db, 'config', 'akademik'));
    if (cfg.exists()) {
      const c = cfg.data() || {};
      semester = String(c.semesterAktif || c.semester || '1');
      tahunAjaran = String(c.tahunAjaran || '');
    }
  } catch (err) {
    console.warn('[Portal] config akademik:', err);
  }

  const periodeLabel = tahunAjaran
    ? `STS · Semester ${semester} · ${tahunAjaran}`
    : `STS · Semester ${semester}`;

  // Gerbang: kelas mana yang sudah published untuk periode ini
  const publishedKelas = new Set();
  try {
    const pubSnap = await fsMod.getDocs(fsMod.collection(db, 'sts_publikasi'));
    pubSnap.forEach((docSnap) => {
      const d = docSnap.data() || {};
      if (d.published !== true) return;
      const ta = String(d.tahunAjaran || '');
      const sm = String(d.semester || '');
      if (tahunAjaran && ta && ta !== tahunAjaran) return;
      if (sm && sm !== semester) return;
      if (d.kelas) publishedKelas.add(String(d.kelas));
    });
  } catch (err) {
    console.warn('[Portal] sts_publikasi list:', err);
  }

  // Ambil semua rapor_sts_ortu periode ini yang published
  let raporSnap;
  try {
    if (tahunAjaran) {
      raporSnap = await fsMod.getDocs(
        fsMod.query(
          fsMod.collection(db, 'rapor_sts_ortu'),
          fsMod.where('tahunAjaran', '==', tahunAjaran),
          fsMod.where('semester', '==', semester),
        ),
      );
    } else {
      raporSnap = await fsMod.getDocs(
        fsMod.query(
          fsMod.collection(db, 'rapor_sts_ortu'),
          fsMod.where('semester', '==', semester),
        ),
      );
    }
  } catch (err) {
    console.warn('[Portal] rapor_sts_ortu list:', err);
    return {
      periodeLabel,
      tahunAjaran,
      semester,
      byKelas: {},
      kelasList: [],
    };
  }

  /** @type {Record<string, Array<{siswaId:string,nama:string,kelas:string,rata:number,nMapel:number}>>} */
  const buckets = {};

  raporSnap.forEach((docSnap) => {
    const d = docSnap.data() || {};
    if (d.published !== true) return;
    const kelas = String(d.kelas || '').trim();
    if (!kelas) return;
    // Jika ada gerbang published, hanya kelas yang published
    if (publishedKelas.size > 0 && !publishedKelas.has(kelas)) return;

    const siswaId = String(d.siswaId || docSnap.id || '');
    const nama =
      (d.siswa && (d.siswa.nama || d.siswa.namaLengkap)) ||
      d.namaSiswa ||
      d.nama ||
      'Siswa';
    const baris = Array.isArray(d.baris) ? d.baris : [];
    const nilaiList = [];
    for (const b of baris) {
      const n = b && b.nilaiAkhir != null && b.nilaiAkhir !== '' ? Number(b.nilaiAkhir) : NaN;
      if (Number.isFinite(n)) nilaiList.push(n);
    }
    if (nilaiList.length === 0) return;

    // Peringkat memakai JUMLAH nilai akhir mapel (sama dengan Leger STS di aplikasi penilaian),
    // bukan rata-rata yang sudah dibulatkan. `rata` hanya untuk tampilan.
    const total = nilaiList.reduce((s, x) => s + x, 0);
    const rata = Math.round((total / nilaiList.length) * 10) / 10;

    if (!buckets[kelas]) buckets[kelas] = [];
    buckets[kelas].push({
      siswaId,
      nama: String(nama),
      kelas,
      rata,
      total,
      nMapel: nilaiList.length,
    });
  });

  /** @type {Record<string, Array<{ranking:number,siswaId:string,nama:string,kelas:string,rata:number,nMapel:number}>>} */
  const byKelas = {};
  /** Per kelas: jumlah mapel yang menjadi dasar peringkat & jumlah siswa yang belum lengkap. */
  const infoKelas = {};
  for (const kelas of Object.keys(buckets)) {
    // Hanya siswa dengan nilai mapel LENGKAP (jumlah mapel terbanyak di kelas) yang diperingkat:
    // jumlah/rata-rata dari mapel yang tidak sama banyak tidak sebanding (ANTIREGRESI §18).
    const nLengkap = buckets[kelas].reduce((m, x) => Math.max(m, x.nMapel), 0);
    const layak = buckets[kelas].filter((x) => x.nMapel === nLengkap);
    infoKelas[kelas] = {
      nMapelLengkap: nLengkap,
      belumLengkap: buckets[kelas].length - layak.length,
    };
    const sorted = layak.sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      return a.nama.localeCompare(b.nama, 'id');
    });
    // Competition rank pada jumlah nilai (seri = peringkat sama)
    const ranked = [];
    for (let i = 0; i < sorted.length; i++) {
      const item = sorted[i];
      let ranking = 1;
      if (i > 0) {
        const prev = ranked[i - 1];
        ranking = item.total < prev.total ? i + 1 : prev.ranking;
      }
      ranked.push({ ranking, ...item });
    }
    byKelas[kelas] = ranked.filter((r) => r.ranking <= 5);
  }

  const kelasList = Object.keys(byKelas).sort((a, b) =>
    a.localeCompare(b, 'id', { numeric: true }),
  );

  return {
    periodeLabel,
    tahunAjaran,
    semester,
    byKelas,
    kelasList,
    infoKelas,
  };
}


/* ========== Try Out TKA (kelas 6, snapshot publish) ========== */

const TAHAP_TKA = ['I', 'II', 'III', 'IV', 'V'];
const NAMA_TAHAP_TKA = {
  I: 'Try Out I',
  II: 'Try Out II',
  III: 'Try Out III',
  IV: 'Try Out IV',
  V: 'Try Out V',
};

/**
 * Muat status publikasi + hasil anak untuk semua tahap.
 * Hanya relevan kelas 6A/6B.
 * @returns {Promise<{kelas:string, tahapList: Array}>}
 */
export async function loadTryOutTkaAnak(siswaId, kelas) {
  const k = String(kelas || '').toUpperCase();
  if (k !== '6A' && k !== '6B') {
    return { kelas: k, tahapList: [], khususKelas6: false };
  }
  if (!siswaId) return { kelas: k, tahapList: [], khususKelas6: true };

  if (DEMO_MODE) {
    return {
      kelas: k,
      khususKelas6: true,
      tahapList: [
        {
          tahap: 'I',
          nama: NAMA_TAHAP_TKA.I,
          published: true,
          publishedAt: '12 Nov 2026',
          catatanOrtu: 'Demo: Try Out I (BI & Matematika).',
          nilai: { BI: 78, MTK: 82, IPA: null },
          rataRata: 80,
          peringkat: 5,
          jumlahPesertaRanking: 52,
        },
        {
          tahap: 'II',
          nama: NAMA_TAHAP_TKA.II,
          published: false,
          publishedAt: null,
          catatanOrtu: '',
          nilai: null,
          rataRata: null,
          peringkat: null,
          jumlahPesertaRanking: 0,
        },
      ],
      top10ByTahap: {
        I: [
          { peringkat: 1, siswaNama: 'Siswa Demo A', kelas: '6A', rataRata: 95 },
          { peringkat: 2, siswaNama: 'Siswa Demo B', kelas: '6B', rataRata: 92 },
        ],
      },
    };
  }

  const { db, fsMod } = window.__fb;
  const tahapList = [];
  const top10ByTahap = {};

  await Promise.all(
    TAHAP_TKA.map(async (tahap) => {
      const pubId = `${k}_${tahap}`;
      const hasilId = `${k}_${tahap}_${siswaId}`;
      let published = false;
      let publishedAt = null;
      let catatanOrtu = '';
      let nilai = null;
      let rataRata = null;
      let peringkat = null;
      let jumlahPesertaRanking = 0;
      let sebaran = null;
      let rankingId = null;
      let sementara = false;
      let jumlahSiswaGabungan = 0;
      let rankingTertunda = false;
      let topMeta = null;

      try {
        const pubSnap = await fsMod.getDoc(fsMod.doc(db, 'lms_tka_publikasi', pubId));
        if (pubSnap.exists()) {
          const p = pubSnap.data();
          published = p.published === true;
          catatanOrtu = p.catatanOrtu || '';
          if (p.publishedAt) {
            const ts = p.publishedAt.toDate ? p.publishedAt.toDate() : new Date(p.publishedAt);
            publishedAt = ts.toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
          }
        }
      } catch (e) {
        console.warn('loadTryOutTka publikasi', pubId, e);
      }

      if (published) {
        try {
          const hSnap = await fsMod.getDoc(fsMod.doc(db, 'lms_tka_hasil_ortu', hasilId));
          if (hSnap.exists()) {
            const h = hSnap.data();
            if (h.published === false) {
              published = false;
            } else {
              nilai = h.nilai || null;
              rataRata = typeof h.rataRata === 'number' ? h.rataRata : null;
              peringkat = typeof h.peringkat === 'number' ? h.peringkat : null;
              jumlahPesertaRanking =
                typeof h.jumlahPesertaRanking === 'number' ? h.jumlahPesertaRanking : 0;
              rankingId = typeof h.rankingId === 'string' ? h.rankingId : null;
              sementara = h.sementara === true;
              jumlahSiswaGabungan =
                typeof h.jumlahSiswaGabungan === 'number' ? h.jumlahSiswaGabungan : 0;
              if (h.catatanOrtu) catatanOrtu = h.catatanOrtu;
              if (h.sebaran && typeof h.sebaran === 'object') sebaran = h.sebaran;
            }
          }
        } catch (e) {
          console.warn('loadTryOutTka hasil', hasilId, e);
        }

        try {
          const rSnap = await fsMod.getDoc(fsMod.doc(db, 'lms_tka_peringkat', tahap));
          if (rSnap.exists()) {
            const r = rSnap.data();
            top10ByTahap[tahap] = Array.isArray(r.top10) ? r.top10 : [];
            topMeta = {
              rankingId: typeof r.rankingId === 'string' ? r.rankingId : null,
              jumlahPeserta: typeof r.jumlahPeserta === 'number' ? r.jumlahPeserta : 0,
            };
          }
        } catch (e) {
          console.warn('loadTryOutTka peringkat', tahap, e);
        }
      }

      // Konsistensi peringkat ananda (dokumen siswa) vs 10 besar (dokumen gabungan): keduanya
      // snapshot terpisah. Bila tidak cocok, JANGAN tampilkan peringkat yang saling bertentangan.
      if (published && topMeta && (peringkat != null || (top10ByTahap[tahap] || []).length)) {
        const top = top10ByTahap[tahap] || [];
        let cocok = true;
        if (rankingId && topMeta.rankingId) {
          cocok = rankingId === topMeta.rankingId;
        } else {
          if (jumlahPesertaRanking !== topMeta.jumlahPeserta) cocok = false;
          const saya = top.find((x) => x.siswaId === siswaId);
          if (saya) {
            if (Number(saya.peringkat) !== peringkat) cocok = false;
            if (rataRata != null && Math.abs(Number(saya.rataRata) - rataRata) > 0.051) cocok = false;
          } else if (peringkat != null && peringkat <= top.length) {
            cocok = false; // peringkat 10 besar tetapi tidak ada di tabel 10 besar
          } else if (
            rataRata != null && top.length >= 10 && rataRata > Number(top[top.length - 1].rataRata) + 0.051
          ) {
            cocok = false; // rata-rata di atas peringkat ke-10 tetapi tidak masuk 10 besar
          }
        }
        if (!cocok) {
          // Hanya peringkat ananda yang disembunyikan (dokumen siswa basi). Tabel 10 besar tetap
          // tampil: dokumen itu ditulis ulang tiap publish sehingga selalu yang terbaru.
          rankingTertunda = true;
          peringkat = null;
          jumlahPesertaRanking = 0;
        }
      }

      tahapList.push({
        tahap,
        nama: NAMA_TAHAP_TKA[tahap] || tahap,
        published,
        publishedAt,
        catatanOrtu,
        nilai: published ? nilai : null,
        rataRata: published ? rataRata : null,
        peringkat: published ? peringkat : null,
        jumlahPesertaRanking: published ? jumlahPesertaRanking : 0,
        sebaran: published ? sebaran : null,
        sementara: published ? sementara : false,
        jumlahSiswaGabungan: published ? jumlahSiswaGabungan : 0,
        rankingTertunda,
      });
    }),
  );

  tahapList.sort((a, b) => TAHAP_TKA.indexOf(a.tahap) - TAHAP_TKA.indexOf(b.tahap));
  return { kelas: k, khususKelas6: true, tahapList, top10ByTahap };
}


/**
 * Snapshot analisis per-soal TKA untuk portal (lms_tka_analisis_ortu).
 * Hanya mengembalikan dokumen published. Independen dari skor/ranking.
 * ANTIREGRESI §Tka.AnalisisOrtu (portal).
 */
export async function loadAnalisisTkaAnak(siswaId, kelas, tahap) {
  const k = String(kelas || '').toUpperCase();
  const th = String(tahap || '');
  if ((k !== '6A' && k !== '6B') || !siswaId || !th) return null;

  if (DEMO_MODE) {
    if (th !== 'I') return null;
    return {
      id: `${k}_${th}_${siswaId}`,
      kelas: k,
      tahap: th,
      siswaId,
      siswaNama: 'Ananda Demo',
      status: 'published',
      published: true,
      mapel: {
        BI: {
          mapel: 'BI',
          label: 'Bahasa Indonesia',
          skor: 16,
          skorMaks: 20,
          nilai100: 80,
          soal: [
            {
              no: 1,
              soalId: 'd1',
              tipe: 'pg',
              teksSoal: 'Ide pokok paragraf pertama adalah …',
              jawabTeks: 'Manfaat membaca setiap hari',
              kunciTeks: 'Manfaat membaca setiap hari',
              status: 'benar',
              skor: 2,
              skorMaks: 2,
              pembahasan: 'Ide pokok biasanya terdapat di kalimat utama paragraf.',
            },
            {
              no: 2,
              soalId: 'd2',
              tipe: 'pg',
              teksSoal: 'Sinonim kata «rajin» adalah …',
              jawabTeks: 'malas',
              kunciTeks: 'tekun',
              status: 'salah',
              skor: 0,
              skorMaks: 2,
              pembahasan: 'Rajin dan tekun memiliki makna yang dekat.',
            },
          ],
        },
        MTK: {
          mapel: 'MTK',
          label: 'Matematika',
          skor: 18,
          skorMaks: 20,
          nilai100: 90,
          soal: [
            {
              no: 1,
              soalId: 'm1',
              tipe: 'pg',
              teksSoal: 'Hasil dari 12 × 8 adalah …',
              jawabTeks: '96',
              kunciTeks: '96',
              status: 'benar',
              skor: 2,
              skorMaks: 2,
            },
          ],
        },
      },
    };
  }

  const { db, fsMod } = window.__fb;
  const id = `${k}_${th}_${siswaId}`;
  try {
    const snap = await fsMod.getDoc(fsMod.doc(db, 'lms_tka_analisis_ortu', id));
    if (!snap.exists()) return null;
    const d = snap.data() || {};
    if (d.published !== true && d.status !== 'published') return null;
    return {
      id: snap.id,
      kelas: String(d.kelas || k),
      tahap: d.tahap || th,
      siswaId: String(d.siswaId || siswaId),
      siswaNama: String(d.siswaNama || ''),
      status: 'published',
      published: true,
      mapel: d.mapel && typeof d.mapel === 'object' ? d.mapel : {},
      catatanGuru: typeof d.catatanGuru === 'string' ? d.catatanGuru : '',
    };
  } catch (e) {
    console.warn('loadAnalisisTkaAnak', id, e);
    return null;
  }
}

export function isKelasEnamTka(kelas) {
  const k = String(kelas || '').toUpperCase();
  return k === '6A' || k === '6B';
}


/* ========== Riwayat Tugas (snapshot nilai + status + tenggat yang dibagikan guru) ========== */

/**
 * Muat riwayat tugas anak dari `lms_tugas_hasil_ortu` (ditulis LMS saat guru menekan «Bagikan ke orang tua»).
 * Hanya dokumen `published === true` milik `siswaId`. Portal HANYA membaca: tidak menghitung nilai
 * apa pun dan tidak menyentuh koleksi tugas mentah LMS (lms_nilai_tugas, lms_pengumpulan).
 * Field tambahan (opsional, dokumen lama tanpa field ini tetap valid):
 *  - tenggat (Timestamp) — tenggat tugas
 *  - statusKumpul: 'belum_kumpul' | 'sudah_kumpul'
 * @returns {Promise<{items: Array}>} items diurutkan: prioritas perlu perhatian dulu, lalu terbaru.
 */
export async function loadRiwayatTugasAnak(siswaId) {
  if (!siswaId) return { items: [] };

  if (DEMO_MODE) {
    const now = Date.now();
    const day = 86400000;
    return {
      items: [
        {
          id: 'demo1', tugasId: 'demo1', judul: 'Poster Daur Air', mapel: 'IPAS', kelas: '5A',
          nilai: 88, predikat: 'A-', status: 'dinilai', statusKumpul: 'sudah_kumpul',
          tenggatMs: now - 2 * day, publishedAtMs: now - day,
        },
        {
          id: 'demo2', tugasId: 'demo2', judul: 'Menulis Teks Prosedur', mapel: 'Bahasa Indonesia', kelas: '5A',
          nilai: 72, predikat: 'B-', status: 'perbaikan', statusKumpul: 'sudah_kumpul',
          tenggatMs: now + 2 * day, publishedAtMs: now - 3 * day,
        },
        {
          id: 'demo3', tugasId: 'demo3', judul: 'Latihan Pecahan', mapel: 'Matematika', kelas: '5A',
          nilai: null, predikat: '', status: 'belum', statusKumpul: 'belum_kumpul',
          tenggatMs: now + day, publishedAtMs: now - 5 * day,
        },
        {
          id: 'demo4', tugasId: 'demo4', judul: 'Laporan Pengamatan Tumbuhan', mapel: 'IPAS', kelas: '5A',
          nilai: null, predikat: '', status: 'belum', statusKumpul: 'sudah_kumpul',
          tenggatMs: now - day, publishedAtMs: now - 6 * day,
        },
        {
          id: 'demo5', tugasId: 'demo5', judul: 'Membaca Cerita Rakyat', mapel: 'Bahasa Indonesia', kelas: '5A',
          nilai: null, predikat: '', status: 'belum', statusKumpul: 'belum_kumpul',
          tenggatMs: now - 3 * day, publishedAtMs: now - 7 * day,
        },
      ],
    };
  }

  const { db, fsMod } = window.__fb;
  const q = fsMod.query(
    fsMod.collection(db, 'lms_tugas_hasil_ortu'),
    fsMod.where('siswaId', '==', siswaId),
    fsMod.where('published', '==', true)
  );
  const snap = await fsMod.getDocs(q);
  const STATUS_OK = ['dinilai', 'perbaikan', 'belum'];
  const KUMPUL_OK = ['belum_kumpul', 'sudah_kumpul'];

  function tsMs(v) {
    if (!v) return 0;
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (typeof v.seconds === 'number') return v.seconds * 1000;
    const n = Number(new Date(v));
    return Number.isFinite(n) ? n : 0;
  }

  const items = snap.docs.map((d) => {
    const x = d.data();
    const statusKumpul = KUMPUL_OK.includes(x.statusKumpul) ? x.statusKumpul : '';
    return {
      id: d.id,
      tugasId: String(x.tugasId || ''),
      judul: String(x.judul || 'Tugas'),
      mapel: String(x.mapel || ''),
      kelas: String(x.kelas || ''),
      nilai: typeof x.nilai === 'number' ? x.nilai : null,
      predikat: typeof x.predikat === 'string' ? x.predikat : '',
      status: STATUS_OK.includes(x.status) ? x.status : 'belum',
      statusKumpul,
      tenggatMs: tsMs(x.tenggat),
      publishedAtMs: tsMs(x.publishedAt),
    };
  });

  // Prioritas tampil: butuh perhatian (belum kumpul / lewat tenggat / perbaikan) → lalu terbaru
  function prioritas(x) {
    const now = Date.now();
    const lewat = x.tenggatMs > 0 && x.tenggatMs < now;
    if (x.status === 'perbaikan') return 0;
    if (x.status === 'belum' && x.statusKumpul === 'belum_kumpul' && lewat) return 1;
    if (x.status === 'belum' && x.statusKumpul === 'belum_kumpul') return 2;
    if (x.status === 'belum' && x.statusKumpul === 'sudah_kumpul') return 3;
    if (x.status === 'belum') return 4;
    return 5;
  }
  items.sort((a, b) => {
    const pa = prioritas(a);
    const pb = prioritas(b);
    if (pa !== pb) return pa - pb;
    return (b.publishedAtMs || 0) - (a.publishedAtMs || 0) || a.judul.localeCompare(b.judul, 'id');
  });
  return { items };
}


/**
 * Riwayat kuis dari guru (lms_jawaban) untuk anak di portal ortu.
 * Portal memakai sesi NISN (tanpa Auth) → rules baca terbuka (ANTIREGRESI §Latihan.Mandiri.Portal).
 * @returns {Promise<{items: Array}>}
 */
export async function loadRiwayatKuisGuruAnak(siswaId) {
  if (!siswaId) return { items: [] };

  if (DEMO_MODE) {
    const now = Date.now();
    const day = 86400000;
    return {
      items: [
        {
          id: 'kg1', sumber: 'guru', judul: 'Latihan Pecahan Biasa', mapel: 'Matematika',
          jenisPenilaian: 'latihan', skorOtomatis: 18, totalPoin: 20, persen: 90,
          percobaan: 1, createdAtMs: now - day,
        },
        {
          id: 'kg2', sumber: 'guru', judul: 'Kuis IPAS Organ Gerak', mapel: 'IPAS',
          jenisPenilaian: 'slm', skorOtomatis: 14, totalPoin: 20, persen: 70,
          percobaan: 1, createdAtMs: now - 3 * day,
        },
        {
          id: 'kg3', sumber: 'guru', judul: 'Ulangan Singkat Kosakata', mapel: 'Bahasa Indonesia',
          jenisPenilaian: 'sts', skorOtomatis: 16, totalPoin: 20, persen: 80,
          percobaan: 2, createdAtMs: now - 5 * day,
        },
      ],
    };
  }

  const { db, fsMod } = window.__fb;
  const q = fsMod.query(
    fsMod.collection(db, 'lms_jawaban'),
    fsMod.where('siswaId', '==', siswaId),
  );
  const snap = await fsMod.getDocs(q);

  function tsMs(v) {
    if (!v) return 0;
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (typeof v.seconds === 'number') return v.seconds * 1000;
    const n = Number(new Date(v));
    return Number.isFinite(n) ? n : 0;
  }

  const items = snap.docs.map((d) => {
    const x = d.data();
    const skor = Number(x.skorOtomatis) || 0;
    const total = Number(x.totalPoin) || 0;
    const persen = total > 0 ? Math.round((skor / total) * 1000) / 10 : 0;
    return {
      id: d.id,
      sumber: 'guru',
      kuisId: String(x.kuisId || ''),
      judul: String(x.judulKuis || 'Kuis'),
      mapel: String(x.mapel || ''),
      kelas: String(x.kelas || ''),
      jenisPenilaian: String(x.jenisPenilaian || 'latihan'),
      skorOtomatis: skor,
      totalPoin: total,
      persen,
      percobaan: Number(x.percobaan) || 1,
      status: String(x.status || 'selesai'),
      createdAtMs: tsMs(x.createdAt),
    };
  });

  items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  return { items };
}

/**
 * Riwayat latihan mandiri siswa (lms_latihan_mandiri).
 * @returns {Promise<{items: Array}>}
 */
export async function loadRiwayatKuisMandiriAnak(siswaId) {
  if (!siswaId) return { items: [] };

  if (DEMO_MODE) {
    const now = Date.now();
    const day = 86400000;
    return {
      items: [
        {
          id: 'km1', sumber: 'mandiri', judul: 'Bank Bilangan L1', mapel: 'Matematika',
          paketJudul: 'Bank Bilangan L1', skorOtomatis: 22, totalPoin: 25, persen: 88,
          jumlahSoal: 25, benar: 22, salah: 3, createdAtMs: now - 0.5 * day,
        },
        {
          id: 'km2', sumber: 'mandiri', judul: 'Teks Deskripsi', mapel: 'Bahasa Indonesia',
          paketJudul: 'Teks Deskripsi', skorOtomatis: 12, totalPoin: 15, persen: 80,
          jumlahSoal: 15, benar: 12, salah: 3, createdAtMs: now - 2 * day,
        },
      ],
    };
  }

  const { db, fsMod } = window.__fb;
  const q = fsMod.query(
    fsMod.collection(db, 'lms_latihan_mandiri'),
    fsMod.where('siswaId', '==', siswaId),
  );
  const snap = await fsMod.getDocs(q);

  function tsMs(v) {
    if (!v) return 0;
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (typeof v.seconds === 'number') return v.seconds * 1000;
    const n = Number(new Date(v));
    return Number.isFinite(n) ? n : 0;
  }

  const items = snap.docs.map((d) => {
    const x = d.data();
    const skor = Number(x.skorOtomatis) || 0;
    const total = Number(x.totalPoin) || 0;
    const persen =
      typeof x.persen === 'number'
        ? x.persen
        : total > 0
          ? Math.round((skor / total) * 1000) / 10
          : 0;
    return {
      id: d.id,
      sumber: 'mandiri',
      judul: String(x.paketJudul || 'Latihan mandiri'),
      paketJudul: String(x.paketJudul || ''),
      mapel: String(x.mapel || ''),
      kelas: String(x.kelas || ''),
      skorOtomatis: skor,
      totalPoin: total,
      persen,
      jumlahSoal: Number(x.jumlahSoal) || 0,
      benar: Number(x.benar) || 0,
      salah: Number(x.salah) || 0,
      tipeDiminta: Array.isArray(x.tipeDiminta) ? x.tipeDiminta : [],
      createdAtMs: tsMs(x.createdAt),
    };
  });

  items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  return { items };
}

/**
 * 10 besar Leger Rapor (nilai akhir semester) — HANYA snapshot publish.
 * Sumber: rapor_peringkat_ortu + rapor_peringkat_publikasi (ditulis aplikasi penilaian).
 * JANGAN hitung ulang dari nilai_tp / nilai_sts / nilai_sas / rapor_sts_ortu
 * (ANTIREGRESI §Peringkat-Rapor.Portal — beda dengan 5 Besar STS).
 *
 * @returns {Promise<{
 *   periodeLabel: string,
 *   tahunAjaran: string,
 *   semester: string,
 *   byKelas: Record<string, Array<{ranking:number,siswaId:string,nama:string,kelas:string,rata:number,total:number|null,nTerisi:number,nMapelLengkap:number}>>,
 *   kelasList: string[],
 *   infoKelas: Record<string, {nMapelLengkap:number, nSiswaBerNilai:number, aturan?:string}>,
 *   kosong: boolean,
 * }>}
 */
export async function loadSepuluhBesarRapor() {
  if (DEMO_MODE) {
    await new Promise((r) => setTimeout(r, 150));
    const demo = {
      '5A': [
        { ranking: 1, siswaId: 's1', nama: 'Ahmad Fauzan', kelas: '5A', rata: 91.25, total: 548, nTerisi: 6, nMapelLengkap: 6 },
        { ranking: 2, siswaId: 's2', nama: 'Siti Aisyah', kelas: '5A', rata: 88.5, total: 531, nTerisi: 6, nMapelLengkap: 6 },
        { ranking: 3, siswaId: 's3', nama: 'Muhammad Rizki', kelas: '5A', rata: 86.0, total: 516, nTerisi: 6, nMapelLengkap: 6 },
        { ranking: 4, siswaId: 's-demo-4', nama: 'Anisa Putri', kelas: '5A', rata: 84.33, total: 506, nTerisi: 6, nMapelLengkap: 6 },
        { ranking: 5, siswaId: 's-demo-5', nama: 'Dimas Pratama', kelas: '5A', rata: 82.17, total: 493, nTerisi: 6, nMapelLengkap: 6 },
      ],
    };
    return {
      periodeLabel: 'Rapor · Semester 1 · 2025/2026',
      tahunAjaran: '2025/2026',
      semester: '1',
      byKelas: demo,
      kelasList: ['5A'],
      infoKelas: { '5A': { nMapelLengkap: 6, nSiswaBerNilai: 28, aturan: 'Demo' } },
      kosong: false,
    };
  }

  const { db, fsMod } = window.__fb;

  let semester = '1';
  let tahunAjaran = '';
  try {
    const cfg = await fsMod.getDoc(fsMod.doc(db, 'config', 'akademik'));
    if (cfg.exists()) {
      const c = cfg.data() || {};
      semester = String(c.semesterAktif || c.semester || '1');
      tahunAjaran = String(c.tahunAjaran || '');
    }
  } catch (err) {
    console.warn('[Portal] config akademik:', err);
  }

  const periodeLabel = tahunAjaran
    ? `Rapor · Semester ${semester} · ${tahunAjaran}`
    : `Rapor · Semester ${semester}`;

  /** @type {Record<string, any[]>} */
  const byKelas = {};
  /** @type {Record<string, {nMapelLengkap:number, nSiswaBerNilai:number, aturan?:string}>} */
  const infoKelas = {};

  try {
    const snap = await fsMod.getDocs(fsMod.collection(db, 'rapor_peringkat_ortu'));
    snap.forEach((docSnap) => {
      const d = docSnap.data() || {};
      if (d.published !== true) return;
      // Selaraskan periode aktif bila config ada
      if (tahunAjaran && d.tahunAjaran && String(d.tahunAjaran) !== tahunAjaran) return;
      if (d.semester != null && String(d.semester) !== String(semester)) return;

      const kelas = String(d.kelas || '').trim();
      if (!kelas) return;
      const nMapelLengkap = Number(d.nMapelLengkap) || 0;
      const top = Array.isArray(d.top) ? d.top : [];
      const rows = top
        .map((t) => ({
          ranking: typeof t.ranking === 'number' ? t.ranking : Number(t.ranking) || 0,
          siswaId: String(t.siswaId || ''),
          nama: String(t.nama || ''),
          kelas,
          rata: typeof t.rata === 'number' ? t.rata : Number(t.rata) || 0,
          total: t.total == null ? null : Number(t.total),
          nTerisi: Number(t.nTerisi) || 0,
          nMapelLengkap,
        }))
        .filter((r) => r.ranking > 0 && r.nama)
        .sort((a, b) => a.ranking - b.ranking || a.nama.localeCompare(b.nama, 'id'));

      if (!rows.length) return;
      byKelas[kelas] = rows;
      infoKelas[kelas] = {
        nMapelLengkap,
        nSiswaBerNilai: Number(d.nSiswaBerNilai) || rows.length,
        aturan: typeof d.aturan === 'string' ? d.aturan : '',
      };
    });
  } catch (err) {
    console.warn('[Portal] rapor_peringkat_ortu:', err);
  }

  const kelasList = Object.keys(byKelas).sort((a, b) =>
    a.localeCompare(b, 'id', { numeric: true }),
  );

  return {
    periodeLabel,
    tahunAjaran,
    semester,
    byKelas,
    kelasList,
    infoKelas,
    kosong: kelasList.length === 0,
  };
}


/**
 * Capaian Rapor Semester (nilai akhir Leger Rapor) — snapshot saja.
 * BUKAN capaian STS (`rapor_sts_ortu`) dan BUKAN lembar rapor lengkap.
 * Koleksi: rapor_capaian_ortu + gerbang rapor_capaian_publikasi.
 *
 * @returns {Promise<{ published: boolean, data: object|null, alasan?: string }>}
 */
export async function loadRaporCapaianResmi(siswaId) {
  /**
   * Capaian Rapor Semester — snapshot `rapor_capaian_ortu` saja.
   * Portal tanpa Auth: JANGAN baca config/akademik (rules hanya isGuru).
   * Pola sama loadRaporStsResmi: query by siswaId, pilih published + gerbang.
   */
  if (!siswaId) return { published: false, data: null, alasan: 'Siswa tidak ditemukan.', reason: 'kosong' };
  if (DEMO_MODE) {
    await new Promise((r) => setTimeout(r, 120));
    return {
      published: true,
      data: {
        siswaId: 's-demo',
        nama: 'Siswa Demo',
        kelas: '5A',
        semester: '1',
        tahunAjaran: '2025/2026',
        jenis: 'rapor_semester',
        baris: [
          {
            mapel: 'Pendidikan Agama Islam dan Budi Pekerti',
            muatan: 'wajib',
            nilaiAkhir: 88,
            capaian: [
              'Menunjukkan penguasaan yang baik dalam memahami makna ibadah.',
              'Perlu peningkatan dalam menghafal doa sehari-hari.',
            ],
          },
          {
            mapel: 'Matematika',
            muatan: 'wajib',
            nilaiAkhir: 91,
            capaian: ['Sangat baik dalam menyelesaikan operasi hitung bilangan.'],
          },
        ],
      },
    };
  }

  const { db, fsMod } = window.__fb;
  let snap;
  try {
    const q = fsMod.query(
      fsMod.collection(db, 'rapor_capaian_ortu'),
      fsMod.where('siswaId', '==', siswaId),
    );
    snap = await fsMod.getDocs(q);
  } catch (err) {
    console.warn('[Portal] rapor_capaian_ortu query:', err);
    return {
      published: false,
      data: null,
      alasan: 'Gagal memuat capaian. Periksa rules rapor_capaian_ortu (allow read).',
      reason: 'error',
    };
  }

  const semua = [];
  snap.forEach((docSnap) => {
    semua.push(docSnap.data() || {});
  });
  semua.sort((a, b) => {
    const ta = String(b.tahunAjaran || '').localeCompare(String(a.tahunAjaran || ''), 'id');
    if (ta) return ta;
    return String(b.semester || '').localeCompare(String(a.semester || ''));
  });

  if (!semua.length) {
    return {
      published: false,
      data: null,
      alasan: 'Capaian rapor semester belum dipublikasikan wali kelas.',
      reason: 'kosong',
    };
  }

  for (const d of semua) {
    if (d.published !== true) continue;
    const kelas = String(d.kelas || '');
    const ta = String(d.tahunAjaran || '');
    const sem = String(d.semester || '1');
    // Gerbang kelas (opsional): bila dokumen gerbang ada, wajib published
    if (kelas && ta) {
      const pubId = `${kelas}_${ta}_${sem}`.replace(/\//g, '-');
      try {
        const g = await fsMod.getDoc(fsMod.doc(db, 'rapor_capaian_publikasi', pubId));
        if (g.exists() && g.data()?.published !== true) continue;
      } catch (err) {
        console.warn('[Portal] rapor_capaian_publikasi:', err);
        // baca gerbang gagal → tetap izinkan jika snapshot published
      }
    }
    return {
      published: true,
      data: {
        siswaId: String(d.siswaId || siswaId),
        nama: String(d.nama || ''),
        kelas,
        semester: sem,
        tahunAjaran: ta,
        jenis: 'rapor_semester',
        baris: Array.isArray(d.baris) ? d.baris : [],
      },
    };
  }

  return {
    published: false,
    data: null,
    alasan: 'Capaian rapor semester belum dipublikasikan wali kelas.',
    reason: 'gerbang',
  };
}
