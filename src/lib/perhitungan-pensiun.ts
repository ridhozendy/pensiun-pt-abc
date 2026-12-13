
/**
 * ==========================================
 * FUNGSI PERHITUNGAN PENSIUN PT ABC
 * ==========================================
 *
 * Ketentuan:
 * - BUP: 58 tahun
 * - Golongan I: Rp100.000.000
 * - Golongan II: Rp200.000.000
 * - Golongan III: Rp300.000.000
 * - Golongan IV: Rp400.000.000
 * - Potongan pegawai: 40%
 * - Subsidi perusahaan: 60%
 */

// ==========================================
// 1. KONSTANTA
// ==========================================

export const BUP = 58;

export const PERSENTASE_POTONGAN = 0.4;
export const PERSENTASE_SUBSIDI = 0.6;

export const DANA_PENSIUN_GOLONGAN: Record<string, number> = {
  I: 100_000_000,
  II: 200_000_000,
  III: 300_000_000,
  IV: 400_000_000,
};

// ==========================================
// 2. MENGHITUNG USIA PEGAWAI
// ==========================================

/**
 * Menghitung usia berdasarkan tahun periode dikurangi
 * tahun kelahiran, tanpa memperhitungkan tanggal lahir.
 */
export function hitungUsia(
  tanggalLahir: Date,
  tahunPeriode: number
): number {
  return tahunPeriode - tanggalLahir.getUTCFullYear();
}

// ==========================================
// 3. MENGHITUNG SISA MASA KERJA
// ==========================================

/**
 * Menghitung sisa masa kerja dalam tahun.
 */
export function hitungSisaMasaKerjaTahun(
  usia: number
): number {
  return Math.max(BUP - usia, 0);
}

/**
 * Menghitung sisa masa kerja dalam bulan.
 */
export function hitungSisaMasaKerjaBulan(
  sisaTahun: number
): number {
  return sisaTahun * 12;
}

// ==========================================
// 4. MENENTUKAN STATUS PEGAWAI
// ==========================================

/**
 * Pegawai berstatus pensiun jika usia sudah mencapai BUP.
 */
export function tentukanStatusPegawai(
  usia: number
): "AKTIF" | "PENSIUN" {
  return usia >= BUP ? "PENSIUN" : "AKTIF";
}

// ==========================================
// 5. MENGAMBIL TOTAL DANA BERDASARKAN GOLONGAN
// ==========================================

/**
 * Mengambil nominal dana pensiun berdasarkan
 * golongan utama.
 *
 * Contoh:
 * III/b -> Rp300.000.000
 * IV/a  -> Rp400.000.000
 */
export function ambilTotalDanaPensiun(
  kodeGolongan: string
): number {
  const golongan = kodeGolongan
    .trim()
    .toUpperCase()
    .split("/")[0];

  return DANA_PENSIUN_GOLONGAN[golongan] ?? 0;
}

// ==========================================
// 6. MENGHITUNG IURAN BULANAN
// ==========================================

/**
 * Menghitung iuran bulanan berdasarkan total dana
 * dan sisa masa kerja dalam bulan.
 *
 * Potongan pegawai = 40%
 * Subsidi perusahaan = 60%
 */
export function hitungIuranBulanan(
  totalDana: number,
  sisaBulan: number
) {
  if (
    !Number.isFinite(totalDana) ||
    !Number.isFinite(sisaBulan) ||
    totalDana <= 0 ||
    sisaBulan <= 0
  ) {
    return {
      iuranBulanan: 0,
      potongan: 0,
      subsidi: 0,
      totalIuran: 0,
    };
  }

  const iuranBulanan = Math.round(totalDana / sisaBulan);

  const potongan = Math.round(
    iuranBulanan * PERSENTASE_POTONGAN
  );

  // Menggunakan selisih agar total potongan dan subsidi
  // selalu sama dengan iuran bulanan setelah pembulatan.
  const subsidi = iuranBulanan - potongan;

  return {
    iuranBulanan,
    potongan,
    subsidi,
    totalIuran: potongan + subsidi,
  };
}

// ==========================================
// 7. MENDAPATKAN PERIODE SEKARANG
// ==========================================

/**
 * Mengambil bulan dan tahun berdasarkan zona waktu
 * Asia/Jakarta.
 */
export function getPeriodeSekarang() {
  const bagianTanggal = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    month: "numeric",
    year: "numeric",
  }).formatToParts(new Date());

  const bulan = Number(
    bagianTanggal.find((item) => item.type === "month")?.value
  );

  const tahun = Number(
    bagianTanggal.find((item) => item.type === "year")?.value
  );

  return {
    bulan,
    tahun,
  };
}
