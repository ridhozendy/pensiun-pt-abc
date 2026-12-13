
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "../../../src/lib/prisma";
import { verifySession } from "../../../src/lib/auth";

export const instant = false;

const BUP = 58;
const POTONGAN_PERSEN = 0.4;

const namaBulan = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

// Total dana pensiun berdasarkan golongan utama.
const DANA_PENSIUN_GOLONGAN: Record<string, number> = {
  I: 100_000_000,
  II: 200_000_000,
  III: 300_000_000,
  IV: 400_000_000,
};

// Mengambil bulan dan tahun sekarang berdasarkan zona waktu Indonesia.
function ambilPeriodeSekarang() {
  const bagianTanggal = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "numeric",
  }).formatToParts(new Date());

  const bulan = Number(
    bagianTanggal.find((item) => item.type === "month")?.value
  );

  const tahun = Number(
    bagianTanggal.find((item) => item.type === "year")?.value
  );

  return { bulan, tahun };
}

// Menghitung tanggal BUP berdasarkan tanggal lahir + 58 tahun.
function hitungTanggalBUP(tanggalLahir: Date) {
  const tahun = tanggalLahir.getUTCFullYear() + BUP;
  const bulan = tanggalLahir.getUTCMonth();
  const tanggal = tanggalLahir.getUTCDate();

  const hariTerakhir = new Date(
    Date.UTC(tahun, bulan + 1, 0)
  ).getUTCDate();

  return new Date(
    Date.UTC(tahun, bulan, Math.min(tanggal, hariTerakhir))
  );
}

// Menghitung usia berdasarkan tahun periode.
function hitungUsia(tanggalLahir: Date, tahunPeriode: number) {
  return tahunPeriode - tanggalLahir.getUTCFullYear();
}

// Menghitung sisa masa kerja dalam bulan.
function hitungSisaBulan(usia: number) {
  const sisaTahun = Math.max(BUP - usia, 0);

  return sisaTahun * 12;
}

// Mengambil total dana pensiun berdasarkan golongan utama.
// Contoh III/b menggunakan nominal golongan III.
function ambilTotalDanaPensiun(kodeGolongan: string) {
  const golonganUtama = kodeGolongan
    .trim()
    .toUpperCase()
    .split("/")[0];

  return DANA_PENSIUN_GOLONGAN[golonganUtama] ?? 0;
}

export async function GET(request: NextRequest) {
  try {
    // 1. Memeriksa sesi login.
    const cookieStore = await cookies();
    const token = cookieStore.get("sip_session")?.value;

    const session = await verifySession(token);

    if (!session) {
      return NextResponse.json(
        {
          message: "Sesi tidak valid. Silakan login kembali.",
        },
        { status: 401 }
      );
    }

    // 2. Membaca parameter periode dan filter.
    const params = request.nextUrl.searchParams;
    const periodeSekarang = ambilPeriodeSekarang();

    const bulanParam = params.get("bulan");
    const tahunParam = params.get("tahun");

    const bulan =
      bulanParam === null
        ? periodeSekarang.bulan
        : Number(bulanParam);

    const tahun =
      tahunParam === null
        ? periodeSekarang.tahun
        : Number(tahunParam);

    // Validasi periode.
    if (
      !Number.isInteger(bulan) ||
      bulan < 1 ||
      bulan > 12 ||
      !Number.isInteger(tahun) ||
      tahun < 2000 ||
      tahun > 2100
    ) {
      return NextResponse.json(
        {
          message: "Bulan atau tahun periode tidak valid.",
        },
        { status: 400 }
      );
    }

    const keyword = params.get("q")?.trim() || "";
    const filterGolongan = params.get("golongan") || "";

    // 3. Mengambil data pegawai dan golongan.
    const pegawai = await prisma.pegawai.findMany({
      where: {
        ...(keyword
          ? {
              OR: [
                {
                  nip: {
                    contains: keyword,
                    mode: "insensitive",
                  },
                },
                {
                  namaPegawai: {
                    contains: keyword,
                    mode: "insensitive",
                  },
                },
              ],
            }
          : {}),
        ...(filterGolongan
          ? {
              kodeGolongan: filterGolongan,
            }
          : {}),
      },
      include: {
        golongan: true,
      },
      orderBy: {
        nip: "asc",
      },
    });

    // 4. Menghitung dana pensiun, potongan, dan subsidi.
    const dataPotongan = pegawai
      .map((item) => {
        const usia = hitungUsia(item.tglLahir, tahun);

        const sisaMasaKerjaBulan = hitungSisaBulan(usia);

        const tanggalPensiun = hitungTanggalBUP(
          item.tglLahir
        );

        // Pegawai yang sudah mencapai BUP tidak dihitung.
        if (sisaMasaKerjaBulan <= 0) {
          return null;
        }

        // Mengambil total dana berdasarkan golongan.
        const totalDanaPensiun = ambilTotalDanaPensiun(
          item.golongan.kodeGolongan
        );

        // Menghindari perhitungan jika golongan tidak dikenali.
        if (totalDanaPensiun <= 0) {
          return null;
        }

        // Iuran bulanan = total dana pensiun / sisa masa kerja (bulan).
        const jumlahDana = Math.round(
          totalDanaPensiun / sisaMasaKerjaBulan
        );

        // Potongan pegawai sebesar 40%.
        const potongan = Math.round(
          jumlahDana * POTONGAN_PERSEN
        );

        // Subsidi perusahaan sebesar 60%.
        // Menggunakan selisih agar total tetap sama dengan iuran.
        const subsidi = jumlahDana - potongan;

        const totalIuran = potongan + subsidi;

        return {
          nip: item.nip,
          nama: item.namaPegawai,
          tanggalLahir: item.tglLahir,
          golongan: item.golongan.kodeGolongan,
          namaPangkat: item.golongan.namaPangkat,

          // Dipertahankan untuk kompatibilitas dengan frontend.
          gajiPokok: Number(item.golongan.gajiPokok),

          usia,
          sisaMasaKerjaBulan,
          tanggalPensiun,

          // Total dana pensiun berdasarkan golongan.
          totalDanaPensiun,

          // Iuran bulanan dan pembagiannya.
          jumlahDana,
          potongan,
          subsidi,
          totalIuran,
        };
      })
      .filter((item) => item !== null);

    // 5. Menghitung rekapitulasi seluruh pegawai.
    const ringkasan = dataPotongan.reduce(
      (total, item) => {
        total.totalPegawai += 1;
        total.totalDanaPensiun += item.jumlahDana;
        total.totalPotongan += item.potongan;
        total.totalSubsidi += item.subsidi;
        total.totalIuran += item.totalIuran;

        return total;
      },
      {
        totalPegawai: 0,
        totalDanaPensiun: 0,
        totalPotongan: 0,
        totalSubsidi: 0,
        totalIuran: 0,
      }
    );

    // 6. Mengambil daftar golongan untuk filter.
    const daftarGolongan = await prisma.golongan.findMany({
      select: {
        kodeGolongan: true,
      },
      orderBy: {
        kodeGolongan: "asc",
      },
    });

    // 7. Mengirim data ke frontend.
    return NextResponse.json({
      periode: {
        bulan,
        namaBulan: namaBulan[bulan - 1],
        tahun,
      },
      ringkasan,
      filter: {
        keyword,
        golongan: filterGolongan,
      },
      daftarGolongan,
      data: dataPotongan,
    });
  } catch (error) {
    console.error(
      "API Potongan dan Subsidi Error:",
      error
    );

    return NextResponse.json(
      {
        message:
          "Terjadi kesalahan saat menghitung potongan dan subsidi.",
      },
      { status: 500 }
    );
  }
}
