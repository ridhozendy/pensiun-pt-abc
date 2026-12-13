
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "../../../src/lib/prisma";
import { verifySession } from "../../../src/lib/auth";

export const instant = false;

const BUP = 58;
const PERSENTASE_PEMBAYARAN = 0.75;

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

// Periode default untuk GET menggunakan bulan dan tahun sekarang.
function ambilPeriode(params: URLSearchParams) {
  const periodeSekarang = ambilPeriodeSekarang();

  const bulanInput =
    Number(params.get("bulan")) || periodeSekarang.bulan;

  const tahunInput =
    Number(params.get("tahun")) || periodeSekarang.tahun;

  return {
    bulan: Math.min(12, Math.max(1, bulanInput)),
    tahun: Math.min(2100, Math.max(2000, tahunInput)),
  };
}

async function periksaSesi() {
  const cookieStore = await cookies();
  const token = cookieStore.get("sip_session")?.value;

  return verifySession(token);
}

// GET: Mengambil data pembayaran pada periode terpilih.
export async function GET(request: NextRequest) {
  try {
    const session = await periksaSesi();

    if (!session) {
      return NextResponse.json(
        { message: "Sesi tidak valid. Silakan login kembali." },
        { status: 401 }
      );
    }

    const params = request.nextUrl.searchParams;
    const { bulan, tahun } = ambilPeriode(params);

    const keyword = params.get("q")?.trim().toLowerCase() || "";

    const pembayaran = await prisma.pembayaranPensiun.findMany({
      where: {
        periodeBulan: bulan,
        periodeTahun: tahun,
      },
      include: {
        pegawai: {
          include: {
            golongan: true,
            bank: true,
          },
        },
      },
      orderBy: {
        nip: "asc",
      },
    });

    const data = pembayaran
      .filter((item) => {
        const nama = item.pegawai.namaPegawai.toLowerCase();
        const nip = item.nip.toLowerCase();

        return (
          !keyword ||
          nama.includes(keyword) ||
          nip.includes(keyword)
        );
      })
      .map((item) => {
        const tanggalPensiun = hitungTanggalBUP(
          item.pegawai.tglLahir
        );

        return {
          noBayar: item.noBayar,
          nip: item.nip,
          nama: item.pegawai.namaPegawai,
          golongan: item.pegawai.kodeGolongan,
          namaPangkat: item.pegawai.golongan.namaPangkat,
          tanggalPensiun,
          namaBank: item.pegawai.bank.namaBank,
          noRekening: item.pegawai.noRekening,
          nominalPembayaran: Number(item.nominalPembayaran),
          status: item.statusBayar,
          tanggalBayar: item.tglBayar,
        };
      });

    const totalPembayaran = data.reduce(
      (total, item) => total + item.nominalPembayaran,
      0
    );

    return NextResponse.json({
      periode: {
        bulan,
        namaBulan: namaBulan[bulan - 1],
        tahun,
      },
      ringkasan: {
        totalPegawaiPensiun: data.length,
        totalPembayaran,
      },
      filter: {
        keyword,
      },
      data,
    });
  } catch (error) {
    console.error("GET Pembayaran Pensiun Error:", error);

    return NextResponse.json(
      { message: "Gagal mengambil data pembayaran pensiun." },
      { status: 500 }
    );
  }
}

// POST: Memproses pembayaran pensiun secara otomatis.
export async function POST(request: NextRequest) {
  try {
    const session = await periksaSesi();

    if (!session) {
      return NextResponse.json(
        { message: "Sesi tidak valid. Silakan login kembali." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const bulan = Number(body.bulan);
    const tahun = Number(body.tahun);

    if (
      !Number.isInteger(bulan) ||
      bulan < 1 ||
      bulan > 12 ||
      !Number.isInteger(tahun) ||
      tahun < 2000 ||
      tahun > 2100
    ) {
      return NextResponse.json(
        { message: "Periode bulan atau tahun tidak valid." },
        { status: 400 }
      );
    }

    // Tanggal acuan adalah hari terakhir periode terpilih.
    const tanggalAcuan = new Date(
      Date.UTC(tahun, bulan, 0)
    );

    // Mengambil seluruh pegawai beserta golongan terakhir.
    const pegawai = await prisma.pegawai.findMany({
      include: {
        golongan: true,
      },
      orderBy: {
        nip: "asc",
      },
    });

    // Memilih pegawai yang sudah mencapai BUP pada periode tersebut.
    const pegawaiPensiun = pegawai
      .map((item) => {
        const tanggalPensiun = hitungTanggalBUP(
          item.tglLahir
        );

        return {
          item,
          tanggalPensiun,
        };
      })
      .filter(
        ({ tanggalPensiun }) =>
          tanggalAcuan >= tanggalPensiun
      );

    let jumlahDiproses = 0;

    for (const { item } of pegawaiPensiun) {
      const gajiPokok = Number(item.golongan.gajiPokok);

      // Nominal pembayaran = 75% dari gaji pokok terakhir.
      const nominalPembayaran = Math.round(
        gajiPokok * PERSENTASE_PEMBAYARAN
      );

      // Upsert mencegah pembayaran ganda untuk periode yang sama.
      // Jika sudah ada, nominal diperbarui tetapi status tidak diubah.
      await prisma.pembayaranPensiun.upsert({
        where: {
          nip_periodeBulan_periodeTahun: {
            nip: item.nip,
            periodeBulan: bulan,
            periodeTahun: tahun,
          },
        },
        update: {
          nominalPembayaran,
        },
        create: {
          nip: item.nip,
          periodeBulan: bulan,
          periodeTahun: tahun,
          nominalPembayaran,
          statusBayar: "SIAP_BAYAR",
          idUser: session.userId,
        },
      });

      jumlahDiproses++;
    }

    return NextResponse.json({
      message: "Proses pembayaran pensiun berhasil.",
      periode: {
        bulan,
        namaBulan: namaBulan[bulan - 1],
        tahun,
      },
      jumlahPegawaiPensiun: pegawaiPensiun.length,
      jumlahDiproses,
    });
  } catch (error) {
    console.error("POST Pembayaran Pensiun Error:", error);

    return NextResponse.json(
      { message: "Gagal memproses pembayaran pensiun." },
      { status: 500 }
    );
  }
}
