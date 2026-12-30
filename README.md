# ChronoAtlas — Ensiklopedia Sejarah Dunia Interaktif

Website ensiklopedia sejarah dunia lengkap dan interaktif dalam Bahasa Indonesia yang terhubung dengan **Supabase**, **GitHub**, **Vercel**, **v0**, dan **Figma** melalui **Composio**.

## Fitur Utama
- **Linimasa Sejarah Dunia:** 18 peristiwa kunci lintas 6 era dan 4 wilayah (termasuk Sriwijaya, Candi Borobudur, Majapahit, dan Proklamasi Kemerdekaan Indonesia 1945) dengan modal detail dan filter pencarian.
- **Peta Peradaban Dunia (D3 + TopoJSON):** 10 pusat peradaban besar dunia pada peta vektor interaktif.
- **Galeri Tokoh Besar:** 12 tokoh penentu sejarah dunia dengan filter era.
- **Perbandingan Peradaban (Chart.js):** Grafik interaktif perbandingan durasi dan rentang tahun peradaban besar.
- **Kuis Sejarah Dunia:** 10 soal pilihan ganda dengan umpan balik langsung dan riwayat skor tersimpan di Supabase.
- **Arsip Tersimpan (Bookmark):** Tersinkronisasi secara permanen dengan database Supabase (`chronoatlas_bookmarks`).
- **Mode Gelap/Terang:** Tema *Obsidian Museum* dan *Perkamen Terang*.

## Struktur Proyek
- `index.html` — Aplikasi web utama (single-file HTML + Tailwind + JS + Supabase)
- `figma-tokens.json` — Design tokens untuk impor ke Figma (plugin **Tokens Studio**)
- `vercel.json` — Konfigurasi hosting statis Vercel
- `README.md` — Dokumentasi proyek

## Database Supabase
Project Ref: `zadvhrrlncyrhmemousf` (`eu-central-1`)
- `public.chronoatlas_bookmarks`
- `public.chronoatlas_quiz_scores`

## Cara Menjalankan Lokal
1. `git clone https://github.com/muhammadariqriandri-afk/chronoatlas-sejarah-dunia.git`
2. Buka `index.html` di browser modern atau jalankan `python3 -m http.server 8000`.
