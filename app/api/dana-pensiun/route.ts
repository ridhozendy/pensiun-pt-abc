
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "../../../src/lib/prisma";
import { verifySession } from "../../../src/lib/auth";

export const instant = false;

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

const BUP = 58;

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

// Menghitung tanggal pensiun berdasarkan BUP.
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

// Mengambil total dana berdasarkan golongan utama.
// Contoh III/b akan menggunakan nominal golongan III.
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
        { message: "Sesi tidak valid. Silakan login kembali." },
        { status: 401 }
      );
    }

    // 2. Membaca filter periode.
    const params = request.nextUrl.searchParams;
    const periodeSekarang = ambilPeriodeSekarang();

    const bulanParam = params.get("bulan");
    const tahunParam = params.get("tahun");

    const bulan = bulanParam === null
      ? periodeSekarang.bulan
      : Number(bulanParam);

    const tahun = tahunParam === null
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

    const keyword = params.get("q")?.trim() || "";
    const filterGolongan = params.get("golongan") || "";

    // 3. Mengambil data pegawai beserta golongan.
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
          ? { kodeGolongan: filterGolongan }
          : {}),
      },
      include: {
        golongan: true,
      },
      orderBy: {
        nip: "asc",
      },
    });

    // 4. Menghitung dana pensiun pegawai aktif.
    const dataDana = pegawai
      .map((item) => {
        const usia = hitungUsia(item.tglLahir, tahun);

        const sisaMasaKerjaBulan = hitungSisaBulan(usia);

        const tanggalPensiun = hitungTanggalBUP(item.tglLahir);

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

        // Menghitung iuran bulanan berdasarkan sisa masa kerja dalam bulan.
        const jumlahDana = Math.round(
          totalDanaPensiun / sisaMasaKerjaBulan
        );

        return {
          nip: item.nip,
          nama: item.namaPegawai,
          tanggalLahir: item.tglLahir,
          golongan: item.golongan.kodeGolongan,
          namaPangkat: item.golongan.namaPangkat,

          // Tetap ditampilkan untuk kompatibilitas dengan tampilan lama.
          gajiPokok: Number(item.golongan.gajiPokok),

          usia,
          sisaMasaKerjaBulan,
          tanggalPensiun,

          // Total dana yang menjadi target berdasarkan golongan.
          totalDanaPensiun,

          // Iuran bulanan yang harus dikumpulkan.
          jumlahDana,
          iuranBulanan: jumlahDana,
        };
      })
      .filter((item) => item !== null);

    // 5. Menghitung ringkasan dana.
    // totalDanaPensiun pada ringkasan tetap merupakan jumlah iuran bulanan
    // seluruh pegawai aktif agar tidak mengubah makna field lama.
    const totalDanaPensiun = dataDana.reduce(
      (total, item) => total + item.jumlahDana,
      0
    );

    // Total target dana pensiun seluruh pegawai aktif.
    const totalTargetDanaPensiun = dataDana.reduce(
      (total, item) => total + item.totalDanaPensiun,
      0
    );

    // 6. Mengambil pilihan golongan.
    const daftarGolongan = await prisma.golongan.findMany({
      select: {
        kodeGolongan: true,
      },
      orderBy: {
        kodeGolongan: "asc",
      },
    });

    // 7. Mengirim hasil API.
    return NextResponse.json({
      periode: {
        bulan,
        namaBulan: namaBulan[bulan - 1],
        tahun,
      },
      ringkasan: {
        totalPegawai: dataDana.length,
        totalDanaPensiun,
        totalTargetDanaPensiun,
      },
      filter: {
        keyword,
        golongan: filterGolongan,
      },
      daftarGolongan,
      data: dataDana,
    });
  } catch (error) {
    console.error("API Dana Pensiun Error:", error);

    return NextResponse.json(
      {
        message: "Terjadi kesalahan saat mengambil data dana pensiun.",
      },
      { status: 500 }
    );
  }
}
