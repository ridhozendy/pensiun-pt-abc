"use client";

import { useCallback, useEffect, useState } from "react";

import {
  Users,
  UserRoundCheck,
  CalendarClock,
  Wallet,
  ChevronDown,
  RefreshCw,
} from "lucide-react";

type ResponsDashboard = {
  periode: {
    bulan: number;
    tahun: number;
  };
  ringkasan: {
    totalPegawai: number;
    totalAktif: number;
    totalPensiun: number;
    mendekatiBUP: number;
  };
  iuran: {
    totalDanaPensiun: number;
    totalPotongan: number;
    totalSubsidi: number;
    totalIuran: number;
  };
  message?: string;
};

const daftarBulan = [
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

  return {
    bulan,
    tahun,
  };
}

const formatRupiah = (nilai: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(nilai);

const formatPersen = (nilai: number) =>
  nilai.toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

/* ---------- Bagian kecil ---------- */

function Skeleton({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none ${className}`}
    />
  );
}

function SelectPeriode({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: number;
  onChange: (nilai: number) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="appearance-none rounded-lg border border-slate-300 bg-white py-2 pl-3.5 pr-9 text-sm text-slate-700 shadow-sm outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100"
      >
        {children}
      </select>
      <ChevronDown
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
      />
    </div>
  );
}

function DonutStatus({
  total,
  persenAktif,
  persenPensiun,
}: {
  total: number;
  persenAktif: number;
  persenPensiun: number;
}) {
  const R = 52;
  const C = 2 * Math.PI * R;
  const jeda = persenAktif > 0 && persenPensiun > 0 ? 3 : 0;
  const panjangAktif = Math.max((C * persenAktif) / 100 - jeda, 0);
  const panjangPensiun = Math.max((C * persenPensiun) / 100 - jeda, 0);

  return (
    <div
      role="img"
      aria-label={`${total.toLocaleString("id-ID")} pegawai: ${formatPersen(
        persenAktif
      )}% aktif dan ${formatPersen(persenPensiun)}% pensiun`}
      className="relative h-44 w-44 shrink-0"
    >
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle
          cx="60"
          cy="60"
          r={R}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="14"
        />
        {total > 0 && (
          <>
            <circle
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke="#2563eb"
              strokeWidth="14"
              strokeDasharray={`${panjangAktif} ${C - panjangAktif}`}
              strokeDashoffset={0}
            />
            <circle
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke="#16a34a"
              strokeWidth="14"
              strokeDasharray={`${panjangPensiun} ${C - panjangPensiun}`}
              strokeDashoffset={-((C * persenAktif) / 100)}
            />
          </>
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold tabular-nums text-[#0a2458]">
          {total.toLocaleString("id-ID")}
        </span>
        <span className="text-xs text-slate-500">Pegawai</span>
      </div>
    </div>
  );
}

/* ---------- Halaman ---------- */

export default function DashboardPage() {
  // Periode awal otomatis mengikuti bulan dan tahun sekarang.
  const [bulan, setBulan] = useState(
    () => ambilPeriodeSekarang().bulan
  );

  const [tahun, setTahun] = useState(
    () => ambilPeriodeSekarang().tahun
  );

  const [data, setData] = useState<ResponsDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const ambilData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        bulan: String(bulan),
        tahun: String(tahun),
      });

      const response = await fetch(
        `/api/dashboard?${params.toString()}`,
        { cache: "no-store" }
      );

      const hasil = await response.json();

      if (!response.ok) {
        throw new Error(
          hasil.message || "Gagal mengambil data dashboard."
        );
      }

      setData(hasil as ResponsDashboard);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat mengambil data dashboard."
      );
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [bulan, tahun]);

  useEffect(() => {
    void ambilData();
  }, [ambilData]);

  const ringkasan = data?.ringkasan;
  const iuran = data?.iuran;

  const totalPegawai = ringkasan?.totalPegawai ?? 0;
  const totalAktif = ringkasan?.totalAktif ?? 0;
  const totalPensiun = ringkasan?.totalPensiun ?? 0;
  const mendekatiBUP = ringkasan?.mendekatiBUP ?? 0;

  const persentaseAktif =
    totalPegawai > 0
      ? (totalAktif / totalPegawai) * 100
      : 0;

  const persentasePensiun =
    totalPegawai > 0
      ? (totalPensiun / totalPegawai) * 100
      : 0;

  const statistik = [
    {
      title: "Pegawai Aktif",
      value: totalAktif.toLocaleString("id-ID"),
      description: "Belum mencapai BUP 58 tahun",
      icon: Users,
      color: "bg-blue-100 text-blue-600",
    },
    {
      title: "Pegawai Pensiun",
      value: totalPensiun.toLocaleString("id-ID"),
      description: "Sudah mencapai BUP 58 tahun",
      icon: UserRoundCheck,
      color: "bg-emerald-100 text-emerald-600",
    },
    {
      title: "Mendekati BUP",
      value: mendekatiBUP.toLocaleString("id-ID"),
      description: "Sisa masa kerja maksimal 12 bulan",
      icon: CalendarClock,
      color: "bg-orange-100 text-orange-600",
    },
    {
      title: "Total Iuran Bulanan",
      value: formatRupiah(iuran?.totalIuran ?? 0),
      description: "Potongan pegawai + subsidi instansi",
      icon: Wallet,
      color: "bg-violet-100 text-violet-600",
    },
  ];

  const rekap = [
    {
      label: "Total Potongan Pegawai (40%)",
      value: iuran?.totalPotongan ?? 0,
    },
    {
      label: "Total Subsidi Instansi (60%)",
      value: iuran?.totalSubsidi ?? 0,
    },
  ];

  const kartu =
    "rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_24px_-12px_rgba(18,58,133,0.25)]";

  return (
    <div className="space-y-6">
      {/* JUDUL HALAMAN + PERIODE */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0a2458]">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ringkasan informasi pengelolaan pensiun pegawai PT ABC.
          </p>
        </div>

        <div className="flex items-center gap-3" role="group" aria-label="Periode laporan">
          <span className="text-sm font-medium text-slate-600">
            Periode
          </span>
          <SelectPeriode label="Bulan" value={bulan} onChange={setBulan}>
            {daftarBulan.map((nama, index) => (
              <option key={nama} value={index + 1}>
                {nama}
              </option>
            ))}
          </SelectPeriode>
          <SelectPeriode label="Tahun" value={tahun} onChange={setTahun}>
            {Array.from({ length: 21 }, (_, index) => 2020 + index).map(
              (nilai) => (
                <option key={nilai} value={nilai}>
                  {nilai}
                </option>
              )
            )}
          </SelectPeriode>
        </div>
      </section>

      {/* PESAN ERROR */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void ambilData()}
            className="inline-flex items-center gap-2 rounded-md font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            <RefreshCw size={15} />
            Coba lagi
          </button>
        </div>
      )}

      {/* KARTU STATISTIK */}
      <section
        aria-busy={loading}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {statistik.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.title}
              className={`${kartu} flex items-center gap-4 p-4`}
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${item.color}`}
              >
                <Icon size={24} aria-hidden="true" />
              </div>

              <div className="min-w-0">
                <p className="text-sm text-slate-500">{item.title}</p>
                <p className="mt-0.5 break-words text-xl font-bold tabular-nums text-[#0a2458]">
                  {loading ? <Skeleton className="h-6 w-24" /> : item.value}
                </p>
                <p className="mt-0.5 text-xs leading-snug text-slate-400">
                  {item.description}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* GRAFIK DAN REKAP IURAN */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* GRAFIK STATUS PEGAWAI */}
        <div className={`${kartu} p-6`}>
          <h2 className="text-lg font-semibold text-[#0a2458]">
            Grafik Status Pegawai
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Perbandingan pegawai aktif dan pensiun.
          </p>

          {loading ? (
            <div className="flex min-h-[220px] items-center justify-center text-sm text-slate-400">
              Memuat grafik...
            </div>
          ) : (
            <div className="flex min-h-[220px] flex-wrap items-center justify-center gap-x-12 gap-y-6 py-6">
              <DonutStatus
                total={totalPegawai}
                persenAktif={persentaseAktif}
                persenPensiun={persentasePensiun}
              />

              <ul className="w-full max-w-[16rem] space-y-4">
                <li className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-2.5 text-sm text-slate-600">
                    <span className="h-3 w-3 rounded-sm bg-blue-600" />
                    Aktif ({formatPersen(persentaseAktif)}%)
                  </span>
                  <span className="font-semibold tabular-nums text-[#0a2458]">
                    {totalAktif.toLocaleString("id-ID")}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-2.5 text-sm text-slate-600">
                    <span className="h-3 w-3 rounded-sm bg-green-600" />
                    Pensiun ({formatPersen(persentasePensiun)}%)
                  </span>
                  <span className="font-semibold tabular-nums text-[#0a2458]">
                    {totalPensiun.toLocaleString("id-ID")}
                  </span>
                </li>
              </ul>
            </div>
          )}
        </div>

        {/* REKAP IURAN BULANAN */}
        <div className={`${kartu} p-6`}>
          <h2 className="text-lg font-semibold text-[#0a2458]">
            Rekap Iuran Bulanan
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Ringkasan potongan dan subsidi pensiun.
          </p>

          <div className="mt-6">
            {rekap.map((baris) => (
              <div
                key={baris.label}
                className="flex items-center justify-between gap-3 border-b border-slate-100 py-4"
              >
                <span className="text-sm text-slate-600">
                  {baris.label}
                </span>
                <span className="text-right text-sm font-semibold tabular-nums text-slate-800">
                  {loading ? (
                    <Skeleton className="h-4 w-28" />
                  ) : (
                    formatRupiah(baris.value)
                  )}
                </span>
              </div>
            ))}

            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-blue-50 px-4 py-4">
              <span className="text-sm font-semibold text-[#0a2458]">
                Total Iuran (100%)
              </span>
              <span className="text-right text-base font-bold tabular-nums text-[#0a2458]">
                {loading ? (
                  <Skeleton className="h-5 w-32 bg-blue-100" />
                ) : (
                  formatRupiah(iuran?.totalIuran ?? 0)
                )}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* KETERANGAN PERIODE */}
      <p className="text-xs text-slate-400">
        Data dashboard berdasarkan periode{" "}
        {daftarBulan[bulan - 1]} {tahun}.
      </p>
    </div>
  );
}
