
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../src/lib/prisma";
import { verifySession } from "../../../../src/lib/auth";
import { cookies } from "next/headers";

export const instant = false;

const STATUS_VALID = [
  "SIAP_BAYAR",
  "SUDAH_DIBAYAR",
  "GAGAL",
] as const;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ noBayar: string }> }
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("sip_session")?.value;
    const session = await verifySession(token);

    if (!session) {
      return NextResponse.json(
        { message: "Sesi tidak valid. Silakan login kembali." },
        { status: 401 }
      );
    }

    const { noBayar } = await context.params;
    const body = await request.json();

    const pembayaran = await prisma.pembayaranPensiun.findUnique({
      where: { noBayar },
    });

    if (!pembayaran) {
      return NextResponse.json(
        { message: "Data pembayaran tidak ditemukan." },
        { status: 404 }
      );
    }

    const dataUpdate: {
      statusBayar?: "SIAP_BAYAR" | "SUDAH_DIBAYAR" | "GAGAL";
      nominalPembayaran?: number;
      tglBayar?: Date | null;
    } = {};

    if (body.status !== undefined) {
      if (!STATUS_VALID.includes(body.status)) {
        return NextResponse.json(
          { message: "Status pembayaran tidak valid." },
          { status: 400 }
        );
      }

      dataUpdate.statusBayar = body.status;

      dataUpdate.tglBayar =
        body.status === "SUDAH_DIBAYAR" ? new Date() : null;
    }

    if (body.nominalPembayaran !== undefined) {
      const nominal = Number(body.nominalPembayaran);

      if (!Number.isFinite(nominal) || nominal < 0) {
        return NextResponse.json(
          { message: "Nominal pembayaran tidak valid." },
          { status: 400 }
        );
      }

      dataUpdate.nominalPembayaran = nominal;
    }

    if (Object.keys(dataUpdate).length === 0) {
      return NextResponse.json(
        { message: "Tidak ada perubahan yang dikirim." },
        { status: 400 }
      );
    }

    const hasil = await prisma.pembayaranPensiun.update({
      where: { noBayar },
      data: dataUpdate,
    });

    return NextResponse.json({
      message: "Data pembayaran berhasil diperbarui.",
      data: {
        noBayar: hasil.noBayar,
        nominalPembayaran: Number(hasil.nominalPembayaran),
        status: hasil.statusBayar,
        tanggalBayar: hasil.tglBayar,
      },
    });
  } catch (error) {
    console.error("PATCH Pembayaran Pensiun Error:", error);

    return NextResponse.json(
      { message: "Gagal memperbarui pembayaran pensiun." },
      { status: 500 }
    );
  }
}
