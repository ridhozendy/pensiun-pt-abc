/**
 * Profil perusahaan untuk kop dan penutup laporan PDF.
 *
 * PENTING: nilai di bawah hanyalah contoh. Ganti dengan data resmi PT ABC
 * (alamat, kontak, kota, dan nama penandatangan) sebelum laporan dipakai.
 */
export const PROFIL_PERUSAHAAN = {
  nama: "PT ABC",
  unit: "SISTEM INFORMASI PENSIUN",
  namaSistem: "Sistem Informasi Pensiun",
  keterangan: "Subsistem dari Sistem Informasi Gaji",
  alamat: "Jl. Melati Alamat No. 1, Padang, Sumatera Barat",
  kontak: "Telp. (0751) 000-0000  |  Email: info@ptabc.co.id",

  // Kota yang tertulis di atas tanggal pada blok tanda tangan
  kota: "Padang",

  // Blok tanda tangan. Kosongkan `nama` agar tercetak garis titik-titik
  // untuk diisi tulisan tangan.
  penandatangan: {
    mengetahui: { jabatan: "Pimpinan PT ABC", nama: "" },
    petugas: { jabatan: "Petugas Bagian Pensiun", nama: "" },
  },
} as const;

/** Warna utama laporan (sama dengan warna primary aplikasi). */
export const WARNA_LAPORAN = {
  navy: [10, 36, 88] as [number, number, number],
  garis: [200, 207, 220] as [number, number, number],
  barisSelang: [246, 248, 252] as [number, number, number],
  kotakInfo: [240, 244, 251] as [number, number, number],
  teksRedup: [90, 98, 115] as [number, number, number],
};