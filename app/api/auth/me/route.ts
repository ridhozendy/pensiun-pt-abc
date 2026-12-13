import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { verifySession } from "../../../../src/lib/auth";

// Mengembalikan data singkat pengguna yang sedang login.
// Dipakai untuk mencantumkan nama pencetak pada laporan PDF.
export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get("sip_session")?.value;

  const session = await verifySession(token);

  if (!session) {
    return NextResponse.json(
      { success: false, message: "Sesi tidak valid." },
      { status: 401 }
    );
  }

  return NextResponse.json({
    success: true,
    username: session.username,
    role: session.role,
  });
}