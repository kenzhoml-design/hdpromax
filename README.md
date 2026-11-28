# HD Image Upscaler & Resolution Studio

Aplikasi web untuk memperbesar resolusi gambar (upscale 2x, 3x, 4x, Preset HD/4K, maupun resolusi kustom) sekaligus meningkatkan ketajaman detail dan kontras mikro secara lokal di browser.

## Fitur Utama
- **Multi-Step Progressive Upscaling**: Memperbesar gambar secara bertahap agar tepi objek lebih halus dibanding resize standar.
- **Penjernihan HD (Unsharp Mask & Micro-Contrast)**: Mengatur tingkat ketajaman detail, kejernihan, dan pengurangan noise.
- **Pengubah Resolusi Fleksibel**: Mendukung skala kelipatan (`1x` - `4x`), resolusi kustom dengan kunci rasio aspek, serta preset `720p`, `1080p`, `2K`, dan `4K`.
- **Perbandingan Interaktif Before / After**: Geser pembatas secara langsung untuk membandingkan piksel asli dengan hasil HD.
- **Ekspor Multi-Format**: Unduh hasil dalam format `PNG`, `JPEG`, atau `WEBP`.

## Cara Deploy ke GitHub & Vercel
1. Ekstrak file ZIP ini dan upload seluruh isinya ke repository baru di **GitHub**.
2. Buka dashboard **Vercel** (`vercel.com`), klik **Add New Project**, lalu pilih repository GitHub tersebut.
3. Biarkan pengaturan build default (Static Site) dan klik **Deploy**. Website langsung aktif secara online.
