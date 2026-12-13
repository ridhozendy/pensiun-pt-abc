
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "../../../src/lib/prisma";
import { verifySession } from "../../../src/lib/auth";

export const instant = false;

const BUP = 58;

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

// Mengambil bulan dan tahun saat ini berdasarkan zona waktu Indonesia.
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

// Menghitung usia berdasarkan tahun periode - tahun lahir.
function hitungUsia(tanggalLahir: Date, tanggalAcuan: Date) {
  return (
    tanggalAcuan.getUTCFullYear() -
    tanggalLahir.getUTCFullYear()
  );
}

// Menghitung sisa masa kerja berdasarkan BUP dalam bulan.
function hitungSisaBulan(usia: number) {
  return Math.max((BUP - usia) * 12, 0);
}

// Membuat tanggal BUP berdasarkan tanggal lahir + 58 tahun.
function hitungTanggalBUP(tanggalLahir: Date) {
  const tahun = tanggalLahir.getUTCFullYear() + BUP;
  const bulan = tanggalLahir.getUTCMonth();
  const tanggal = tanggalLahir.getUTCDate();

  // Menangani tanggal 29 Februari pada tahun kabisat.
  const hariTerakhir = new Date(
    Date.UTC(tahun, bulan + 1, 0)
  ).getUTCDate();

  return new Date(
    Date.UTC(tahun, bulan, Math.min(tanggal, hariTerakhir))
  );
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

    // 2. Membaca parameter filter dari URL.
    const params = request.nextUrl.searchParams;

    // Menggunakan bulan dan tahun sekarang jika parameter tidak tersedia.
    const periodeSekarang = ambilPeriodeSekarang();

    const bulanParam = params.get("bulan");
    const tahunParam = params.get("tahun");

    const bulanInput =
      bulanParam === null || bulanParam.trim() === ""
        ? periodeSekarang.bulan
        : Number(bulanParam);

    const tahunInput =
      tahunParam === null || tahunParam.trim() === ""
        ? periodeSekarang.tahun
        : Number(tahunParam);

    if (
      !Number.isInteger(bulanInput) ||
      bulanInput < 1 ||
      bulanInput > 12 ||
      !Number.isInteger(tahunInput) ||
      tahunInput < 2000 ||
      tahunInput > 2100
    ) {
      return NextResponse.json(
        { message: "Parameter bulan atau tahun tidak valid." },
        { status: 400 }
      );
    }

    const bulan = bulanInput;
    const tahun = tahunInput;

    const keyword = params.get("q")?.trim() || "";
    const filterGolongan = params.get("golongan") || "";
    const filterStatus = params.get("status") || "SEMUA";

    // 3. Tanggal acuan adalah hari terakhir bulan terpilih.
    const tanggalAcuan = new Date(
      Date.UTC(tahun, bulan, 0)
    );

    // 4. Mengambil data pegawai dari PostgreSQL.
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

    // 5. Menghitung usia, tanggal BUP, sisa bulan, dan status.
    const dataPegawai = pegawai.map((item) => {
      const usia = hitungUsia(
        item.tglLahir,
        tanggalAcuan
      );

      const tanggalPensiun = hitungTanggalBUP(
        item.tglLahir
      );

      const sisaMasaKerjaBulan = hitungSisaBulan(
        usia
      );

      const status =
        usia >= BUP
          ? "PENSIUN"
          : "AKTIF";

      return {
        nip: item.nip,
        nama: item.namaPegawai,
        tanggalLahir: item.tglLahir,
        golongan: item.golongan.kodeGolongan,
        namaPangkat: item.golongan.namaPangkat,
        usia,
        sisaMasaKerjaBulan,
        status,
        tanggalPensiun,
      };
    });

    // 6. Menghitung ringkasan berdasarkan seluruh hasil pencarian.
    const totalAktif = dataPegawai.filter(
      (item) => item.status === "AKTIF"
    ).length;

    const totalPensiun = dataPegawai.filter(
      (item) => item.status === "PENSIUN"
    ).length;

    // 7. Menerapkan filter status.
    const dataTampil = dataPegawai.filter((item) => {
      if (filterStatus === "AKTIF") {
        return item.status === "AKTIF";
      }

      if (filterStatus === "PENSIUN") {
        return item.status === "PENSIUN";
      }

      return true;
    });

    // 8. Mengambil daftar golongan untuk pilihan filter.
    const daftarGolongan = await prisma.golongan.findMany({
      select: {
        kodeGolongan: true,
      },
      orderBy: {
        kodeGolongan: "asc",
      },
    });

    // 9. Mengirim hasil kepada halaman frontend.
    return NextResponse.json({
      periode: {
        bulan,
        namaBulan: namaBulan[bulan - 1],
        tahun,
      },
      ringkasan: {
        totalPegawai: dataPegawai.length,
        totalAktif,
        totalPensiun,
      },
      filter: {
        keyword,
        golongan: filterGolongan,
        status: filterStatus,
      },
      daftarGolongan,
      data: dataTampil,
    });
  } catch (error) {
    console.error("API Sisa Masa Kerja Error:", error);

    return NextResponse.json(
      {
        message: "Terjadi kesalahan saat mengambil data sisa masa kerja.",
      },
      { status: 500 }
    );
  }
}
