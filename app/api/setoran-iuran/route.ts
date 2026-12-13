
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "../../../src/lib/prisma";
import { verifySession } from "../../../src/lib/auth";

export const instant = false;

const BUP = 58;
const POTONGAN_PERSEN = 0.4;

const DANA_PENSIUN_GOLONGAN: Record<string, number> = {
  I: 100_000_000,
  II: 200_000_000,
  III: 300_000_000,
  IV: 400_000_000,
};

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

// Mengambil periode sekarang berdasarkan zona waktu Indonesia.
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

// Memeriksa sesi login.
async function periksaSesi() {
  const cookieStore = await cookies();
  const token = cookieStore.get("sip_session")?.value;

  return verifySession(token);
}

// Menghitung usia berdasarkan tahun periode.
function hitungUsia(tanggalLahir: Date, tahunPeriode: number) {
  return tahunPeriode - tanggalLahir.getUTCFullYear();
}

// Menghitung sisa masa kerja dalam bulan.
function hitungSisaBulan(usia: number) {
  return Math.max(BUP - usia, 0) * 12;
}

// Mengambil target dana berdasarkan golongan utama.
function ambilTotalDanaPensiun(kodeGolongan: string) {
  const golonganUtama = kodeGolongan
    .trim()
    .toUpperCase()
    .split("/")[0];

  return DANA_PENSIUN_GOLONGAN[golonganUtama] ?? 0;
}

// Memvalidasi periode.
function validasiPeriode(bulan: number, tahun: number) {
  return (
    Number.isInteger(bulan) &&
    bulan >= 1 &&
    bulan <= 12 &&
    Number.isInteger(tahun) &&
    tahun >= 2000 &&
    tahun <= 2100
  );
}

// GET: Mengambil daftar setoran iuran berdasarkan periode.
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

    if (!validasiPeriode(bulan, tahun)) {
      return NextResponse.json(
        { message: "Bulan atau tahun periode tidak valid." },
        { status: 400 }
      );
    }

    const keyword = params.get("q")?.trim().toLowerCase() || "";

    const setoran = await prisma.setoranIuran.findMany({
      where: {
        periodeBulan: bulan,
        periodeTahun: tahun,
      },
      include: {
        bank: true,
        user: {
          select: {
            namaLengkap: true,
          },
        },
        potonganSubsidi: {
          include: {
            danaPensiun: {
              include: {
                sisaMasaKerjaRef: {
                  include: {
                    pegawai: {
                      include: {
                        golongan: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: {
        kodeBank: "asc",
      },
    });

    // Mengubah data relasi menjadi struktur respons frontend.
    const data = setoran
      .map((item) => {
        const rincian = item.potonganSubsidi
          .map((potongan) => {
            const pegawai =
              potongan.danaPensiun.sisaMasaKerjaRef.pegawai;

            return {
              nip: pegawai.nip,
              nama: pegawai.namaPegawai,
              golongan: pegawai.kodeGolongan,
              namaPangkat: pegawai.golongan.namaPangkat,
              usia:
                potongan.danaPensiun.sisaMasaKerjaRef.usiaSaatIni,
              sisaMasaKerjaBulan:
                potongan.danaPensiun.sisaMasaKerjaBulan,
              totalDanaPensiun: ambilTotalDanaPensiun(
                pegawai.kodeGolongan
              ),
              jumlahDana: Number(potongan.totalIuran),
              potongan: Number(potongan.potongan),
              subsidi: Number(potongan.subsidi),
              totalIuran: Number(potongan.totalIuran),
            };
          })
          .filter((pegawai) => {
            if (!keyword) return true;

            return (
              pegawai.nama.toLowerCase().includes(keyword) ||
              pegawai.nip.toLowerCase().includes(keyword)
            );
          });

        return {
          idSetoran: item.idSetoran,
          kodeBank: item.kodeBank,
          namaBank: item.bank.namaBank,
          periodeBulan: item.periodeBulan,
          periodeTahun: item.periodeTahun,
          totalPegawai: item.potonganSubsidi.length,
          totalPotongan: Number(item.totalPotongan),
          totalSubsidi: Number(item.totalSubsidi),
          totalSetoran: Number(item.totalSetoran),
          statusSetoran: item.statusSetoran,
          tanggalSetoran: item.tglSetoran,
          petugas: item.user.namaLengkap,
          rincian,
        };
      })
      .filter((item) => !keyword || item.rincian.length > 0);

    const ringkasan = data.reduce(
      (total, item) => {
        total.totalBank += 1;
        total.totalPegawai += item.totalPegawai;
        total.totalPotongan += item.totalPotongan;
        total.totalSubsidi += item.totalSubsidi;
        total.totalSetoran += item.totalSetoran;

        return total;
      },
      {
        totalBank: 0,
        totalPegawai: 0,
        totalPotongan: 0,
        totalSubsidi: 0,
        totalSetoran: 0,
      }
    );

    return NextResponse.json({
      periode: {
        bulan,
        namaBulan: namaBulan[bulan - 1],
        tahun,
      },
      ringkasan,
      filter: {
        keyword,
      },
      data,
    });
  } catch (error) {
    console.error("GET Setoran Iuran Error:", error);

    return NextResponse.json(
      { message: "Gagal mengambil data setoran iuran." },
      { status: 500 }
    );
  }
}

// POST: Membuat pencatatan setoran iuran bulanan pegawai aktif.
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

    if (!validasiPeriode(bulan, tahun)) {
      return NextResponse.json(
        { message: "Bulan atau tahun periode tidak valid." },
        { status: 400 }
      );
    }

    // Tanggal pencatatan menggunakan tanggal pertama periode.
    const tanggalPeriode = new Date(
      Date.UTC(tahun, bulan - 1, 1)
    );

    // Mengambil pegawai aktif beserta golongan dan bank.
    const pegawai = await prisma.pegawai.findMany({
      where: {
        statusPegawai: "AKTIF",
      },
      include: {
        golongan: true,
        bank: true,
      },
      orderBy: {
        nip: "asc",
      },
    });

    // Menghitung iuran setiap pegawai.
    const dataIuran = pegawai
      .map((item) => {
        const usia = hitungUsia(item.tglLahir, tahun);
        const sisaMasaKerjaBulan = hitungSisaBulan(usia);

        // Pegawai yang sudah mencapai BUP tidak dihitung.
        if (sisaMasaKerjaBulan <= 0) {
          return null;
        }

        const totalDanaPensiun = ambilTotalDanaPensiun(
          item.golongan.kodeGolongan
        );

        if (totalDanaPensiun <= 0) {
          return null;
        }

        // Iuran bulanan berdasarkan sisa masa kerja dalam bulan.
        const jumlahDana = Math.round(
          totalDanaPensiun / sisaMasaKerjaBulan
        );

        // Potongan pegawai 40%.
        const potongan = Math.round(
          jumlahDana * POTONGAN_PERSEN
        );

        // Subsidi perusahaan 60%.
        const subsidi = jumlahDana - potongan;

        return {
          item,
          usia,
          sisaMasaKerjaBulan,
          totalDanaPensiun,
          jumlahDana,
          potongan,
          subsidi,
        };
      })
      .filter((item) => item !== null);

    if (dataIuran.length === 0) {
      return NextResponse.json(
        {
          message:
            "Tidak ada pegawai aktif yang memenuhi syarat perhitungan iuran pensiun.",
        },
        { status: 400 }
      );
    }

    // Mengelompokkan iuran berdasarkan bank pegawai.
    const kelompokBank = new Map<
      string,
      {
        data: typeof dataIuran;
        totalPotongan: number;
        totalSubsidi: number;
        totalSetoran: number;
      }
    >();

    for (const data of dataIuran) {
      const kodeBank = data.item.kodeBank;

      if (!kelompokBank.has(kodeBank)) {
        kelompokBank.set(kodeBank, {
          data: [],
          totalPotongan: 0,
          totalSubsidi: 0,
          totalSetoran: 0,
        });
      }

      const kelompok = kelompokBank.get(kodeBank)!;

      kelompok.data.push(data);
      kelompok.totalPotongan += data.potongan;
      kelompok.totalSubsidi += data.subsidi;
      kelompok.totalSetoran += data.jumlahDana;
    }

    // Membuat seluruh catatan secara atomik.
    const hasil = await prisma.$transaction(async (tx) => {
      const daftarKodeBank = Array.from(kelompokBank.keys());

      // Mencegah pembuatan setoran ganda pada periode yang sama.
      const setoranLama = await tx.setoranIuran.findMany({
        where: {
          kodeBank: {
            in: daftarKodeBank,
          },
          periodeBulan: bulan,
          periodeTahun: tahun,
        },
        select: {
          kodeBank: true,
        },
      });

      if (setoranLama.length > 0) {
        throw new Error("SETORAN_PERIODE_SUDAH_ADA");
      }

      const daftarSetoran = [];

      for (const [kodeBank, kelompok] of kelompokBank) {
        // Membuat rekap setoran per bank.
        const setoran = await tx.setoranIuran.create({
          data: {
            kodeBank,
            periodeBulan: bulan,
            periodeTahun: tahun,
            totalPotongan: kelompok.totalPotongan,
            totalSubsidi: kelompok.totalSubsidi,
            totalSetoran: kelompok.totalSetoran,
            statusSetoran: "DRAFT",
            idUser: session.userId,
          },
        });

        // Menyimpan rincian iuran setiap pegawai.
        for (const data of kelompok.data) {
          const item = data.item;

          // Membuat atau memperbarui sisa masa kerja.
          const sisaMasaKerja = await tx.sisaMasaKerja.upsert({
            where: {
              nip_periodeBulan_periodeTahun: {
                nip: item.nip,
                periodeBulan: bulan,
                periodeTahun: tahun,
              },
            },
            update: {
              tglSisa: tanggalPeriode,
              usiaSaatIni: data.usia,
              sisaMasaKerjaBulan: data.sisaMasaKerjaBulan,
              statusKerja: "AKTIF",
            },
            create: {
              nip: item.nip,
              tglSisa: tanggalPeriode,
              periodeBulan: bulan,
              periodeTahun: tahun,
              usiaSaatIni: data.usia,
              sisaMasaKerjaBulan: data.sisaMasaKerjaBulan,
              statusKerja: "AKTIF",
            },
          });

          // Membuat atau memperbarui perhitungan dana pensiun.
          const danaPensiun = await tx.danaPensiun.upsert({
            where: {
              noSisa: sisaMasaKerja.noSisa,
            },
            update: {
              tglDana: tanggalPeriode,
              gajiDasar: item.golongan.gajiPokok,
              sisaMasaKerjaBulan: data.sisaMasaKerjaBulan,
              jumlahDana: data.jumlahDana,
            },
            create: {
              noSisa: sisaMasaKerja.noSisa,
              tglDana: tanggalPeriode,
              gajiDasar: item.golongan.gajiPokok,
              sisaMasaKerjaBulan: data.sisaMasaKerjaBulan,
              jumlahDana: data.jumlahDana,
            },
          });

          // Membuat atau memperbarui rincian potongan dan subsidi.
          await tx.potonganSubsidi.upsert({
            where: {
              noDana: danaPensiun.noDana,
            },
            update: {
              idSetoran: setoran.idSetoran,
              potongan: data.potongan,
              subsidi: data.subsidi,
              totalIuran: data.jumlahDana,
            },
            create: {
              noDana: danaPensiun.noDana,
              idSetoran: setoran.idSetoran,
              potongan: data.potongan,
              subsidi: data.subsidi,
              totalIuran: data.jumlahDana,
            },
          });
        }

        daftarSetoran.push({
          idSetoran: setoran.idSetoran,
          kodeBank,
          namaBank: kelompok.data[0].item.bank.namaBank,
          totalPegawai: kelompok.data.length,
          totalPotongan: kelompok.totalPotongan,
          totalSubsidi: kelompok.totalSubsidi,
          totalSetoran: kelompok.totalSetoran,
          statusSetoran: setoran.statusSetoran,
        });
      }

      return daftarSetoran;
    });

    return NextResponse.json(
      {
        message: "Pencatatan setoran iuran berhasil dibuat.",
        periode: {
          bulan,
          namaBulan: namaBulan[bulan - 1],
          tahun,
        },
        ringkasan: {
          totalBank: hasil.length,
          totalPegawai: dataIuran.length,
          totalPotongan: hasil.reduce(
            (total, item) => total + item.totalPotongan,
            0
          ),
          totalSubsidi: hasil.reduce(
            (total, item) => total + item.totalSubsidi,
            0
          ),
          totalSetoran: hasil.reduce(
            (total, item) => total + item.totalSetoran,
            0
          ),
        },
        data: hasil,
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "SETORAN_PERIODE_SUDAH_ADA"
    ) {
      return NextResponse.json(
        {
          message:
            "Setoran untuk salah satu bank pada periode tersebut sudah pernah dibuat. Tidak ada data yang diubah.",
        },
        { status: 409 }
      );
    }

    console.error("POST Setoran Iuran Error:", error);

    return NextResponse.json(
      { message: "Gagal membuat pencatatan setoran iuran." },
      { status: 500 }
    );
  }
}

// PATCH: Mengubah status setoran iuran.
export async function PATCH(request: NextRequest) {
  try {
    const session = await periksaSesi();

    if (!session) {
      return NextResponse.json(
        { message: "Sesi tidak valid. Silakan login kembali." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const idSetoran = body.idSetoran;
    const statusTujuan = body.statusSetoran;

    if (
      typeof idSetoran !== "string" ||
      !idSetoran.trim()
    ) {
      return NextResponse.json(
        { message: "ID setoran wajib diisi." },
        { status: 400 }
      );
    }

    if (
      statusTujuan !== "SIAP_DISETORE" &&
      statusTujuan !== "SUDAH_DISETORE"
    ) {
      return NextResponse.json(
        { message: "Status setoran tidak valid." },
        { status: 400 }
      );
    }

    const hasil = await prisma.$transaction(async (tx) => {
      const setoran = await tx.setoranIuran.findUnique({
        where: {
          idSetoran,
        },
      });

      if (!setoran) {
        throw new Error("SETORAN_TIDAK_DITEMUKAN");
      }

      // Mencegah perubahan ke status yang sama.
      if (setoran.statusSetoran === statusTujuan) {
        throw new Error("STATUS_SUDAH_SESUAI");
      }

      // DRAFT hanya boleh berubah menjadi SIAP_DISETORE.
      if (
        setoran.statusSetoran === "DRAFT" &&
        statusTujuan !== "SIAP_DISETORE"
      ) {
        throw new Error("PERUBAHAN_STATUS_TIDAK_VALID");
      }

      // SIAP_DISETORE hanya boleh berubah menjadi SUDAH_DISETORE.
      if (
        setoran.statusSetoran === "SIAP_DISETORE" &&
        statusTujuan !== "SUDAH_DISETORE"
      ) {
        throw new Error("PERUBAHAN_STATUS_TIDAK_VALID");
      }

      // Status yang sudah selesai tidak dapat diubah kembali.
      if (setoran.statusSetoran === "SUDAH_DISETORE") {
        throw new Error("SETORAN_SUDAH_SELESAI");
      }

      const dataUpdate = {
        statusSetoran: statusTujuan,
        ...(statusTujuan === "SUDAH_DISETORE"
          ? { tglSetoran: new Date() }
          : {}),
      };

      return tx.setoranIuran.update({
        where: {
          idSetoran,
        },
        data: dataUpdate,
        include: {
          bank: true,
        },
      });
    });

    return NextResponse.json({
      message: "Status setoran berhasil diperbarui.",
      data: {
        idSetoran: hasil.idSetoran,
        kodeBank: hasil.kodeBank,
        namaBank: hasil.bank.namaBank,
        periodeBulan: hasil.periodeBulan,
        periodeTahun: hasil.periodeTahun,
        totalSetoran: Number(hasil.totalSetoran),
        statusSetoran: hasil.statusSetoran,
        tanggalSetoran: hasil.tglSetoran,
      },
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "SETORAN_TIDAK_DITEMUKAN") {
        return NextResponse.json(
          { message: "Data setoran tidak ditemukan." },
          { status: 404 }
        );
      }

      if (error.message === "STATUS_SUDAH_SESUAI") {
        return NextResponse.json(
          { message: "Setoran sudah memiliki status tersebut." },
          { status: 409 }
        );
      }

      if (error.message === "PERUBAHAN_STATUS_TIDAK_VALID") {
        return NextResponse.json(
          { message: "Urutan perubahan status tidak valid." },
          { status: 409 }
        );
      }

      if (error.message === "SETORAN_SUDAH_SELESAI") {
        return NextResponse.json(
          {
            message:
              "Setoran sudah selesai dan tidak dapat diubah kembali.",
          },
          { status: 409 }
        );
      }
    }

    console.error("PATCH Setoran Iuran Error:", error);

    return NextResponse.json(
      { message: "Gagal memperbarui status setoran." },
      { status: 500 }
    );
  }
}
