## 2026-12-23f — Fix loadRaporCapaianResmi: tanpa config/akademik

### Akar
- Portal ortu tanpa Auth Firebase. `config/akademik` hanya `allow read: if isGuru()` → permission error.
- ID dokumen dibangun dari tahunAjaran kosong → snapshot tidak ketemu.

### Perbaikan
- `loadRaporCapaianResmi` query `rapor_capaian_ortu` by `siswaId` (pola `loadRaporStsResmi`), pilih published + gerbang. Tidak membaca config.

### Deploy
- Hosting portal saja (hard refresh). Pastikan rules `rapor_capaian_ortu` allow read: if true sudah di-deploy di penilaian.
