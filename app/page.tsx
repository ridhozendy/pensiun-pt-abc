"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus_Jakarta_Sans } from "next/font/google";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

/**
 * Foto gedung untuk panel kiri (seperti di mockup).
 * Taruh file di folder `public`, lalu isi path-nya, contoh: "/gedung.jpg".
 * Selama masih null, panel memakai ilustrasi pilar sebagai gantinya.
 */
const HERO_IMAGE: string | null = null;

/* ---------- Ikon & ilustrasi (inline SVG, tanpa dependensi) ---------- */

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

/** Karangan daun: dua cabang berdaun rapat yang mengikuti lengkung, mengecil ke ujung. */
function Laurel({ className = "" }: { className?: string }) {
  const r3 = (n: number) => Number(n.toFixed(3)); // konsisten antara SSR dan client
  const point = (deg: number, r: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: r3(60 + r * Math.cos(rad)), y: r3(60 + r * Math.sin(rad)) };
  };

  const start = 98;
  const end = 244;
  const angles = Array.from({ length: 11 }, (_, i) => start + i * ((end - start) / 10));

  const leaves = angles.flatMap((a, i) => {
    const t = i / (angles.length - 1);
    const len = 10 - t * 3; // daun mengecil ke ujung cabang
    const make = (r: number, tilt: number, side: string) => {
      const { x, y } = point(a, r);
      return (
        <ellipse
          key={`${a}-${side}`}
          cx={x}
          cy={y}
          rx={r3(len)}
          ry={r3(len * 0.36)}
          transform={`rotate(${r3(a + 90 + tilt)} ${x} ${y})`}
          fill="currentColor"
        />
      );
    };
    return [make(53, -30, "outer"), make(44, 30, "inner")];
  });

  const s = point(start, 48.5);
  const e = point(end, 48.5);

  const branch = (
    <g>
      <path
        d={`M${s.x} ${s.y} A48.5 48.5 0 0 1 ${e.x} ${e.y}`}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
      {leaves}
    </g>
  );

  return (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true" className={className}>
      {branch}
      <g transform="translate(120 0) scale(-1 1)">{branch}</g>
    </svg>
  );
}

/** Deretan pilar di dasar panel (dipakai bila belum ada foto gedung). */
function Colonnade() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-72 text-white"
      style={{
        WebkitMaskImage: "linear-gradient(to top, #000 45%, transparent 100%)",
        maskImage: "linear-gradient(to top, #000 45%, transparent 100%)",
      }}
    >
      <div className="absolute inset-x-0 bottom-6 top-0 flex justify-between px-12">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex w-11 flex-col">
            <div className="-mx-1.5 h-3 rounded-sm bg-white/15" />
            <div
              className="flex-1"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, rgba(255,255,255,0.12) 0 3px, rgba(255,255,255,0.03) 3px 8px)",
              }}
            />
            <div className="-mx-1.5 h-3 rounded-sm bg-white/15" />
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0 h-6 bg-white/15" />
    </div>
  );
}

const iconProps = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...iconProps}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-4 3.6-6 8-6s8 2 8 6" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...iconProps}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </svg>
  );
}

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...iconProps}>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  );
}

function LoginIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...iconProps}>
      <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
      <path d="M10 8l4 4-4 4M14 12H3" />
    </svg>
  );
}

function Spinner() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5 animate-spin motion-reduce:animate-none"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/* ---------- Halaman ---------- */

export default function LoginPage() {
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.message || "Login gagal. Periksa kembali username dan password Anda.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi Anda, lalu coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "h-12 w-full rounded-lg border border-slate-300 bg-slate-50 pl-11 text-[15px] text-slate-900 placeholder:text-slate-400 outline-none transition-colors hover:border-slate-400 focus:border-blue-700 focus:bg-white focus:ring-4 focus:ring-blue-100";

  // Dengan foto: overlay biru agar teks tetap terbaca. Tanpa foto: gradasi biru.
  const panelStyle = HERO_IMAGE
    ? {
        backgroundColor: "#123a85",
        backgroundImage: `linear-gradient(180deg, rgba(10,36,88,0.82) 0%, rgba(18,58,133,0.66) 55%, rgba(29,86,196,0.6) 100%), url(${HERO_IMAGE})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : {
        backgroundImage: "linear-gradient(155deg, #0a2458 0%, #123a85 55%, #1d56c4 100%)",
      };

  return (
    <main
      className={`${jakarta.className} min-h-screen bg-[#edf2fa] lg:grid lg:grid-cols-[5fr_6fr]`}
    >
      {/* Panel identitas (desktop) */}
      <section
        style={panelStyle}
        className="relative hidden flex-col items-center justify-center overflow-hidden px-12 pb-44 text-center text-white lg:flex"
      >
        {!HERO_IMAGE && <Colonnade />}

        <div className="relative flex flex-col items-center">
          <div className="relative mb-7 h-36 w-36 text-amber-300">
            <Laurel className="absolute inset-0 h-full w-full" />
            <PensionMark className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 text-amber-100" />
          </div>

          <p className="text-sm font-medium text-blue-100">PT ABC</p>
          <h1 className="mt-2 text-5xl font-extrabold leading-[1.08] tracking-tight">
            Sistem Informasi
            <br />
            Pensiun
          </h1>

          <p className="mt-8 rounded-full bg-white px-5 py-2 text-sm font-medium text-[#0a2458] shadow-sm shadow-blue-950/20">
            Subsistem dari Sistem Informasi Gaji
          </p>
        </div>

        <p className="absolute bottom-6 text-xs text-blue-100/80">
          © 2026 PT ABC. Sistem Informasi Pensiun.
        </p>
      </section>

      {/* Sisi form */}
      <section className="flex min-h-screen flex-col items-center justify-center px-5 py-10 sm:px-8 lg:pl-8 lg:pr-20">
        {/* Header ringkas untuk mobile */}
        <div className="mb-7 flex items-center gap-3 lg:hidden">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0a2458] text-amber-200">
            <PensionMark className="h-7 w-7" />
          </div>
          <div className="text-left">
            <p className="text-xs font-medium text-slate-500">PT ABC</p>
            <p className="text-base font-bold leading-tight tracking-tight text-[#0a2458]">
              Sistem Informasi Pensiun
            </p>
          </div>
        </div>

        <div className="w-full max-w-[28rem] rounded-2xl border border-slate-200/80 bg-white p-8 shadow-[0_24px_48px_-28px_rgba(10,36,88,0.35)] sm:p-10">
          <div className="flex flex-col items-center text-center">
            <div className="hidden h-16 w-16 items-center justify-center rounded-2xl bg-[#0a2458] text-amber-200 lg:flex">
              <PensionMark className="h-9 w-9" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0a2458] lg:mt-5">
              Sistem Informasi Pensiun
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">Login untuk masuk ke aplikasi</p>
          </div>

          <form onSubmit={handleLogin} className="mt-8 space-y-4">
            <div>
              <label htmlFor="username" className="sr-only">
                Username
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                  <UserIcon />
                </span>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Username"
                  autoComplete="username"
                  required
                  className={`${inputClass} pr-4`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="sr-only">
                Password
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                  <LockIcon />
                </span>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  autoComplete="current-password"
                  required
                  className={`${inputClass} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition-colors hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <EyeIcon off={showPassword} />
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-800"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 text-[15px] font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 active:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? <Spinner /> : <LoginIcon />}
              {loading ? "Memproses..." : "Masuk"}
            </button>
          </form>

          <p className="mt-7 text-center text-xs text-slate-500">
            Akses khusus administrator dan petugas PT ABC.
          </p>
        </div>

        <p className="mt-6 text-xs text-slate-500 lg:hidden">
          © 2026 PT ABC. Sistem Informasi Pensiun.
        </p>
      </section>
    </main>
  );
}