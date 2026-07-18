# Kalkulator HPP UMKM — MVP

Prototipe web app fungsional untuk menghitung HPP dan harga jual pada usaha manufaktur, retail, dan jasa.

## Fitur yang tersedia

- Registrasi dan login lokal.
- Akun demo siap pakai.
- Profil usaha.
- Kalkulator HPP manufaktur, retail, dan jasa.
- Input biaya dinamis serta klasifikasi biaya tetap/variabel.
- Perhitungan margin, markup, pembulatan harga, keuntungan, dan BEP.
- Simulasi margin 10%–50%.
- Dashboard ringkas dan analisis komposisi biaya.
- Penyimpanan otomatis sebagai draft.
- Penyimpanan produk/layanan dan riwayat sederhana.
- Laporan A4 yang dapat dicetak atau disimpan sebagai PDF.
- Ekspor `.xls` yang dapat dibuka di Microsoft Excel.
- Panel admin dasar untuk data prototipe.
- Tampilan responsif desktop dan perangkat seluler.

## Cara menjalankan di Windows

1. Ekstrak folder aplikasi.
2. Klik dua kali `Jalankan Aplikasi.bat`.
3. Browser akan membuka `http://localhost:8080`.

Jika Python belum terpasang, aplikasi juga dapat dibuka langsung dengan mengeklik `index.html`, tetapi menjalankan melalui server lokal lebih disarankan.

## Akun demo

- Email: `demo@umkm.id`
- Kata sandi: `demo123`

## Catatan teknis

Versi ini adalah MVP tanpa backend. Data disimpan pada `localStorage` browser, sehingga hanya tersedia pada browser dan perangkat yang sama. Autentikasi, kontrol akses, enkripsi data, database terpusat, pencadangan, audit log, dan keamanan produksi harus dikembangkan pada tahap implementasi backend.
