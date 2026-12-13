
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "../../../src/lib/prisma";
import { verifySession } from "../../../src/lib/auth";

export const instant = false;

const BUP = 58;
const POTONGAN_PERSEN = 0.4;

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

  return {
    bulan,
    tahun,
  };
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
    // 1. Periksa sesi login.
    const cookieStore = await cookies();
    const token = cookieStore.get("sip_session")?.value;
    const session = await verifySession(token);

    if (!session) {
      return NextResponse.json(
        { message: "Sesi tidak valid. Silakan login kembali." },
        { status: 401 }
      );
    }

    // 2. Ambil periode dari parameter URL.
    const params = request.nextUrl.searchParams;

    // Default periode mengikuti tanggal sekarang.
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
        { message: "Bulan atau tahun periode tidak valid." },
        { status: 400 }
      );
    }

    // 3. Ambil seluruh pegawai beserta golongannya.
    const pegawai = await prisma.pegawai.findMany({
      include: {
        golongan: true,
      },
      orderBy: {
        nip: "asc",
      },
    });

    let totalAktif = 0;
    let totalPensiun = 0;
    let mendekatiBUP = 0;

    let totalDanaPensiun = 0;
    let totalPotongan = 0;
    let totalSubsidi = 0;

    // 4. Menghitung ringkasan pegawai dan iuran.
    for (const item of pegawai) {
      const usia = hitungUsia(item.tglLahir, tahun);

      const sisaBulan = hitungSisaBulan(usia);

      // Pegawai yang sudah mencapai BUP.
      if (usia >= BUP) {
        totalPensiun++;
        continue;
      }

      totalAktif++;

      // Pegawai yang memiliki sisa masa kerja maksimal 12 bulan.
      if (sisaBulan > 0 && sisaBulan <= 12) {
        mendekatiBUP++;
      }

      // Mengambil total dana berdasarkan golongan.
      const totalDana = ambilTotalDanaPensiun(
        item.golongan.kodeGolongan
      );

      // Lewati perhitungan jika golongan tidak dikenali.
      if (totalDana <= 0 || sisaBulan <= 0) {
        continue;
      }

      // Iuran bulanan = total dana / sisa masa kerja dalam bulan.
      const jumlahDana = Math.round(totalDana / sisaBulan);

      // Potongan pegawai sebesar 40%.
      const potongan = Math.round(
        jumlahDana * POTONGAN_PERSEN
      );

      // Subsidi perusahaan adalah sisa 60%.
      const subsidi = jumlahDana - potongan;

      totalDanaPensiun += jumlahDana;
      totalPotongan += potongan;
      totalSubsidi += subsidi;
    }

    // 5. Mengirim ringkasan ke frontend.
    return NextResponse.json({
      periode: {
        bulan,
        tahun,
      },
      ringkasan: {
        totalPegawai: pegawai.length,
        totalAktif,
        totalPensiun,
        mendekatiBUP,
      },
      iuran: {
        totalDanaPensiun,
        totalPotongan,
        totalSubsidi,
        totalIuran: totalPotongan + totalSubsidi,
      },
    });
  } catch (error) {
    console.error("API Dashboard Error:", error);

    return NextResponse.json(
      {
        message: "Terjadi kesalahan saat mengambil ringkasan dashboard.",
      },
      { status: 500 }
    );
  }
}
