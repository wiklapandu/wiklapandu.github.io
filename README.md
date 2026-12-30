# wiklapandu.github.io

Halaman link pribadi dalam bentuk kemah RPG pixel 3D yang interaktif. Dibuat dengan [Astro](https://astro.build) dan [Three.js](https://threejs.org).

Lihat: <https://wiklapandu.github.io/>

## Menjalankan

Butuh Node.js 22.23.4 atau lebih baru.

```sh
npm install
npm run dev      # server lokal
npm run check    # cek tipe
npm test         # tes jalur jalan karakter
npm run build    # hasil di folder dist
```

## Mengubah isi

| Yang diubah | File |
| --- | --- |
| Link (url, nama, teks) | `src/data/links.ts` |
| Ikon pixel 12 x 12 | `src/data/icons.ts` |
| Foto profil (besar) | `src/assets/profile.jpg` |
| Foto wajah di panel nama | `src/assets/portrait.jpg` |
| Nama dan teks halaman | `src/pages/index.astro` |
| Warna dan panel | `src/styles.css` |
| Warna hutan per musim | `src/data/seasons.ts` |
| Posisi tenda | `src/scripts/layout.ts` |
| Bentuk tenda dan benda | `src/scripts/camp.ts` |
| Karakter | `src/scripts/folk.ts` |

`id` sebuah link harus sama dengan nama tenda di `layout.ts`. Link tanpa tenda tetap muncul di bar bawah, tetapi `npm test` akan gagal sampai posisi tenda dan ikonnya dibuat, dan `npm run check` sampai bentuk tendanya dibuat.

Warna hutan mengikuti tanggal di perangkat pengunjung: semi (Maret-Mei), panas (Juni-Agustus), gugur (September-November), dingin (Desember-Februari). Pengunjung bisa memilih musim lain di menu kanan atas.

Hapus data lokasi (GPS) dari foto sebelum disimpan di repo ini, karena repo ini publik.

## Deploy

Setiap push ke `main` dibangun dan dipublikasikan oleh GitHub Actions (`.github/workflows/deploy.yml`). Di GitHub, **Settings → Pages → Source** harus **GitHub Actions**.

## Lisensi

[MIT](LICENSE)
