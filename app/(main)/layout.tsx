
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AppShell from "./components/app-shell";
import { verifySession } from "../../src/lib/auth";

// Izinkan halaman menggunakan rendering yang menunggu data dinamis
export const instant = false;

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get("sip_session")?.value;

  const session = await verifySession(token);

  if (!session) {
    redirect("/");
  }

  return <AppShell>{children}</AppShell>;
}
