
import { NextResponse } from "next/server";
import { prisma } from "../../../src/lib/prisma";

export async function GET() {
  try {
    const result = await prisma.$queryRaw<
      { database_time: Date }[]
    >`SELECT CURRENT_TIMESTAMP AS database_time`;

    return NextResponse.json({
      success: true,
      message: "Koneksi PostgreSQL berhasil!",
      database: "db_pensiun_pt_abc",
      time: result[0]?.database_time,
    });
  } catch (error) {
    console.error("Database connection error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Koneksi database gagal.",
      },
      { status: 500 }
    );
  }
}
