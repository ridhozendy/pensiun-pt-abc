"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";

import {
  LayoutDashboard,
  Clock3,
  Wallet,
  HandCoins,
  Banknote,
  Bell,
  Menu,
  X,
  LogOut,
  LoaderCircle,
} from "lucide-react";

// Font yang sama dengan halaman login.
// Jika sudah dimuat di app/layout.tsx, hapus import ini dan pakai dari layout.
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

// Daftar menu navigasi aplikasi
const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Sisa Masa Kerja", href: "/sisa-masa-kerja", icon: Clock3 },
  { name: "Dana Pensiun", href: "/dana-pensiun", icon: Wallet },
  { name: "Potongan dan Subsidi", href: "/potongan-subsidi", icon: HandCoins },
  { name: "Pembayaran Pensiun", href: "/pembayaran-pensiun", icon: Banknote },
];

// Fokus keyboard: terang untuk latar navy, gelap untuk latar putih
const fokusGelap =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300";
const fokusTerang =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600";

/** Logo gedung berpilar, sama dengan yang dipakai di halaman login. */
function PensionMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <path d="M32 8 8 22h48L32 8Z" fill="currentColor" />
      <rect x="9" y="24" width="46" height="3.5" rx="1" fill="currentColor" />
      {[14, 23, 32, 41, 50].map((x) => (
        <rect key={x} x={x - 2} y="30" width="4" height="18" rx="1" fill="currentColor" />
      ))}
      <rect x="9" y="50" width="46" height="3.5" rx="1" fill="currentColor" />
      <rect x="5" y="55" width="54" height="3.5" rx="1" fill="currentColor" />
    </svg>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  // Menu mobile terbuka: tutup dengan Escape dan kunci scroll halaman
  useEffect(() => {
    if (!mobileOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  // Proses logout
  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setLogoutError("");

    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });

      if (!response.ok) {
        throw new Error("Logout gagal.");
      }

      router.replace("/");
      router.refresh();
    } catch (error) {
      console.error("Logout error:", error);
      setLogoutError("Gagal keluar. Silakan coba kembali.");
      setLoggingOut(false);
    }
  }

  // Komponen sidebar. compact = hanya ikon (desktop saat dilipat)
  const renderSidebar = (compact: boolean) => (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#0a2458] to-[#0d2f70] text-white">
      {/* Logo dan identitas aplikasi */}
      <div
        className={`flex h-[68px] shrink-0 items-center gap-3 border-b border-white/10 ${
          compact ? "justify-center px-2" : "px-5"
        }`}
      >
        <PensionMark
          className={`shrink-0 text-amber-300 ${compact ? "h-8 w-8" : "h-9 w-9"}`}
        />

        {!compact && (
          <div className="leading-tight">
            <p className="text-lg font-extrabold tracking-tight">SIP</p>
            <p className="text-xs text-blue-200">Sistem Informasi Pensiun</p>
          </div>
        )}
      </div>

      {/* Menu navigasi */}
      <nav
        aria-label="Menu utama"
        className={`flex-1 space-y-1 overflow-y-auto py-5 ${compact ? "px-2" : "px-3"}`}
      >
        {navigation.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              title={compact ? item.name : undefined}
              onClick={() => setMobileOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg py-3 text-sm transition-colors ${fokusGelap} ${
                compact ? "justify-center px-0" : "px-3.5"
              } ${
                active
                  ? "bg-blue-700 font-semibold text-white"
                  : "font-medium text-blue-100/80 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon size={19} aria-hidden="true" className="shrink-0" />
              <span className={compact ? "sr-only" : ""}>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Tombol logout */}
      <div className={`shrink-0 border-t border-white/10 py-3 ${compact ? "px-2" : "px-3"}`}>
        {logoutError && (
          <p
            role="alert"
            className="mb-2 rounded-lg border-l-4 border-red-400 bg-red-500/15 px-3 py-2 text-xs leading-relaxed text-red-100"
          >
            {logoutError}
          </p>
        )}

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          title={compact ? "Keluar" : undefined}
          className={`flex w-full items-center gap-3 rounded-lg py-3 text-sm font-medium text-blue-100/80 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-60 ${fokusGelap} ${
            compact ? "justify-center px-0" : "px-3.5"
          }`}
        >
          {loggingOut ? (
            <LoaderCircle
              size={19}
              aria-hidden="true"
              className="shrink-0 animate-spin motion-reduce:animate-none"
            />
          ) : (
            <LogOut size={19} aria-hidden="true" className="shrink-0" />
          )}

          <span className={compact ? "sr-only" : ""}>
            {loggingOut ? "Sedang keluar..." : "Keluar"}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className={`${jakarta.className} min-h-screen bg-[#edf2fa]`}>
      {/* Lompat ke konten (untuk pengguna keyboard) */}
      <a
        href="#konten"
        className="sr-only rounded-lg bg-white px-4 py-2 text-sm font-semibold text-[#0a2458] focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:outline-none focus:ring-2 focus:ring-blue-600"
      >
        Lewati ke konten
      </a>

      {/* SIDEBAR DESKTOP */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 motion-reduce:transition-none md:block ${
          collapsed ? "w-[76px]" : "w-[260px]"
        }`}
      >
        {renderSidebar(collapsed)}
      </aside>

      {/* SIDEBAR MOBILE */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi"
          className="fixed inset-0 z-50 md:hidden"
        >
          {/* Latar belakang */}
          <button
            type="button"
            aria-label="Tutup menu"
            className="absolute inset-0 bg-slate-950/50"
            onClick={() => setMobileOpen(false)}
          />

          {/* Panel sidebar */}
          <aside className="relative h-full w-[280px] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className={`absolute right-3 top-5 z-10 rounded-md p-1 text-white transition-colors hover:bg-white/10 ${fokusGelap}`}
              aria-label="Tutup sidebar"
            >
              <X size={22} />
            </button>

            {renderSidebar(false)}
          </aside>
        </div>
      )}

      {/* KONTEN UTAMA */}
      <div
        className={`min-h-screen transition-[margin] duration-200 motion-reduce:transition-none ${
          collapsed ? "md:ml-[76px]" : "md:ml-[260px]"
        }`}
      >
        {/* HEADER */}
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-slate-200 bg-white px-5 md:px-8">
          {/* Bagian kiri header */}
          <div className="flex items-center gap-3">
            {/* Tombol menu mobile */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className={`rounded-lg p-2 text-slate-700 transition-colors hover:bg-slate-100 md:hidden ${fokusTerang}`}
              aria-label="Buka menu"
            >
              <Menu size={22} />
            </button>

            {/* Tombol lipat sidebar desktop */}
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className={`hidden rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 md:inline-flex ${fokusTerang}`}
              aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
              aria-expanded={!collapsed}
            >
              <Menu size={23} />
            </button>

            {/* Identitas ringkas (mobile) */}
            <div className="flex items-center gap-2 md:hidden">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0a2458] text-amber-300">
                <PensionMark className="h-5 w-5" />
              </span>
              <p className="font-extrabold tracking-tight text-[#0a2458]">SIP</p>
            </div>
          </div>

          {/* Bagian kanan header */}
          <div className="flex items-center gap-3">
            {/* Notifikasi */}
            <button
              type="button"
              aria-label="Notifikasi"
              className={`relative rounded-full p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 ${fokusTerang}`}
            >
              <Bell size={20} />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
            </button>

            <span aria-hidden="true" className="h-8 w-px bg-slate-200" />

            {/* Profil pengguna */}
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0a2458] text-sm font-bold text-white"
              >
                A
              </span>

              <div className="hidden leading-tight sm:block">
                <p className="text-sm font-semibold text-[#0a2458]">Admin</p>
                <p className="text-xs text-slate-500">Bagian Pensiun</p>
              </div>
            </div>
          </div>
        </header>

        {/* AREA HALAMAN */}
        <main id="konten" className="min-h-[calc(100vh-68px)] p-5 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
