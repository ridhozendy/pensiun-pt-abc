"use client";

import { useCallback, useEffect, useState } from "react";
import {
  HandCoins,
  Building2,
  CircleDollarSign,
  Search,
  RotateCcw,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import PrintButton from "../components/print-button";
import type { LaporanSpec } from "../../../src/lib/laporan/buat-pdf";

// Jumlah baris per halaman pada tampilan layar.
// Saat dicetak, seluruh baris tetap dicetak.
const BARIS_PER_HALAMAN = 10;

type DataPotongan = {
  nip: string;
  nama: string;
  tanggalLahir: string;
  golongan: string;
  namaPangkat: string;
  gajiPokok: number;
  sisaMasaKerjaBulan: number;
  sisaMasaKerjaTahun: number;
  tanggalPensiun: string;
  jumlahDana: number;
  potongan: number;
  subsidi: number;
  totalIuran: number;
};

type Ringkasan = {
  totalPegawai: number;
  totalDanaPensiun: number;
  totalPotongan: number;
  totalSubsidi: number;
  totalIuran: number;
};

type ApiResponse = {
  periode: {
    bulan: number;
    namaBulan: string;
    tahun: number;
  };
  ringkasan: Ringkasan;
  daftarGolongan: {
    kodeGolongan: string;
  }[];
  data: DataPotongan[];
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

function formatRupiah(nilai: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(nilai);
}

const formatAngka = (nilai: number) => nilai.toLocaleString("id-ID");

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

// Menyusun nomor halaman, contoh: 1 2 3 ... 125
function buatDaftarHalaman(saatIni: number, total: number) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const set = new Set<number>([1, total, saatIni - 1, saatIni, saatIni + 1]);

  if (saatIni <= 3) {
    set.add(2);
    set.add(3);
  }

  if (saatIni >= total - 2) {
    set.add(total - 1);
    set.add(total - 2);
  }

  const urut = [...set]
    .filter((n) => n >= 1 && n <= total)
    .sort((a, b) => a - b);

  const hasil: (number | "...")[] = [];

  urut.forEach((n, i) => {
    if (i > 0 && n - urut[i - 1] > 1) hasil.push("...");
    hasil.push(n);
  });

  return hasil;
}

/* ---------- Bagian kecil ---------- */

const gayaInput =
  "w-full rounded-lg border border-slate-300 bg-white py-2.5 text-sm text-slate-700 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-100";

const gayaKartu =
  "rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_24px_-12px_rgba(18,58,133,0.25)]";

function FieldSelect({
  id,
  label,
  value,
  onChange,
  className = "",
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (nilai: string) => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-medium text-slate-600"
      >
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${gayaInput} appearance-none pl-3.5 pr-9`}
        >
          {children}
        </select>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
        />
      </div>
    </div>
  );
}

function KartuIuran({
  judul,
  nilai,
  keterangan,
  ikon: Ikon,
  gaya,
  loading,
}: {
  judul: string;
  nilai: number;
  keterangan: string;
  ikon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  gaya: { kartu: string; ikon: string; judul: string; nilai: string };
  loading: boolean;
}) {
  return (
    <div className={`flex items-center gap-4 rounded-2xl border p-4 ${gaya.kartu}`}>
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm ${gaya.ikon}`}
      >
        <Ikon size={24} aria-hidden={true} />
      </div>
      <div className="min-w-0">
        <p className={`text-sm font-medium ${gaya.judul}`}>{judul}</p>
        <p
          className={`mt-0.5 break-words text-xl font-bold tabular-nums ${gaya.nilai}`}
        >
          {loading ? (
            <span
              aria-hidden="true"
              className="inline-block h-6 w-28 animate-pulse rounded-md bg-white/70 align-middle motion-reduce:animate-none"
            />
          ) : (
            formatRupiah(nilai)
          )}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">{keterangan}</p>
      </div>
    </div>
  );
}

function Pagination({
  halaman,
  totalHalaman,
  onChange,
}: {
  halaman: number;
  totalHalaman: number;
  onChange: (halaman: number) => void;
}) {
  const tombol =
    "flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300";

  return (
    <nav aria-label="Navigasi halaman" className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => onChange(halaman - 1)}
        disabled={halaman <= 1}
        aria-label="Halaman sebelumnya"
        className={`${tombol} border-slate-200 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40`}
      >
        <ChevronLeft size={16} />
      </button>

      {buatDaftarHalaman(halaman, totalHalaman).map((item, i) =>
        item === "..." ? (
          <span key={`titik-${i}`} className="px-1 text-slate-400" aria-hidden="true">
            ...
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onChange(item)}
            aria-label={`Halaman ${item}`}
            aria-current={item === halaman ? "page" : undefined}
            className={`${tombol} tabular-nums ${
              item === halaman
                ? "border-blue-600 bg-blue-600 font-semibold text-white"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {item}
          </button>
        )
      )}

      <button
        type="button"
        onClick={() => onChange(halaman + 1)}
        disabled={halaman >= totalHalaman}
        aria-label="Halaman berikutnya"
        className={`${tombol} border-slate-200 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40`}
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}

/* ---------- Halaman ---------- */

export default function PotonganSubsidiPage() {
  const [bulan, setBulan] = useState(
    () => String(ambilPeriodeSekarang().bulan)
  );

  const [tahun, setTahun] = useState(
    () => String(ambilPeriodeSekarang().tahun)
  );

  const [golongan, setGolongan] = useState("");
  const [keyword, setKeyword] = useState("");

  const [data, setData] = useState<DataPotongan[]>([]);
  const [ringkasan, setRingkasan] = useState<Ringkasan>({
    totalPegawai: 0,
    totalDanaPensiun: 0,
    totalPotongan: 0,
    totalSubsidi: 0,
    totalIuran: 0,
  });

  const [daftarGolongan, setDaftarGolongan] = useState<
    { kodeGolongan: string }[]
  >([]);

  const [halaman, setHalaman] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [periodeTampil, setPeriodeTampil] = useState(() => {
    const periodeSekarang = ambilPeriodeSekarang();

    return {
      bulan: periodeSekarang.bulan,
      tahun: periodeSekarang.tahun,
      namaBulan: daftarBulan[periodeSekarang.bulan - 1],
    };
  });

  // Mengambil data dari API.
  const ambilData = useCallback(
    async (filter?: {
      bulan?: string;
      tahun?: string;
      golongan?: string;
      keyword?: string;
    }) => {
      setLoading(true);
      setError("");

      const filterAktif = {
        bulan: filter?.bulan ?? bulan,
        tahun: filter?.tahun ?? tahun,
        golongan: filter?.golongan ?? golongan,
        keyword: filter?.keyword ?? keyword,
      };

      const params = new URLSearchParams({
        bulan: filterAktif.bulan,
        tahun: filterAktif.tahun,
        golongan: filterAktif.golongan,
        q: filterAktif.keyword,
      });

      try {
        const response = await fetch(
          `/api/potongan-subsidi?${params.toString()}`,
          {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
          }
        );

        const hasil: ApiResponse = await response.json();

        if (!response.ok) {
          throw new Error(
            hasil.message || "Gagal mengambil data potongan dan subsidi."
          );
        }

        setData(hasil.data || []);
        setRingkasan(
          hasil.ringkasan || {
            totalPegawai: 0,
            totalDanaPensiun: 0,
            totalPotongan: 0,
            totalSubsidi: 0,
            totalIuran: 0,
          }
        );

        setDaftarGolongan(hasil.daftarGolongan || []);

        setPeriodeTampil({
          bulan: hasil.periode.bulan,
          tahun: hasil.periode.tahun,
          namaBulan: hasil.periode.namaBulan,
        });

        setHalaman(1);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengambil data."
        );
        setData([]);
        setHalaman(1);
      } finally {
        setLoading(false);
      }
    },
    [bulan, tahun, golongan, keyword]
  );

  // Mengambil data pertama kali halaman dibuka.
  useEffect(() => {
    void ambilData();
  }, [ambilData]);

  function handleProses(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ambilData();
  }

  // Reset filter ke periode saat ini.
  function handleReset() {
    const periodeSekarang = ambilPeriodeSekarang();

    const filterAwal = {
      bulan: String(periodeSekarang.bulan),
      tahun: String(periodeSekarang.tahun),
      golongan: "",
      keyword: "",
    };

    setBulan(filterAwal.bulan);
    setTahun(filterAwal.tahun);
    setGolongan(filterAwal.golongan);
    setKeyword(filterAwal.keyword);

    void ambilData(filterAwal);
  }


  // Perhitungan pagination (hanya untuk tampilan layar)
  const totalData = data.length;
  const totalHalaman = Math.max(1, Math.ceil(totalData / BARIS_PER_HALAMAN));
  const indeksAwal = (halaman - 1) * BARIS_PER_HALAMAN;
  const indeksAkhir = Math.min(indeksAwal + BARIS_PER_HALAMAN, totalData);

  // Menyusun laporan PDF dari data yang sedang tampil di layar.
  const buatLaporan = (): LaporanSpec => {
    const jumlah = (ambil: (item: DataPotongan) => number) =>
      data.reduce((total, item) => total + ambil(item), 0);

    const totalDana = jumlah((item) => item.jumlahDana);
    const totalPotongan = jumlah((item) => item.potongan);
    const totalSubsidi = jumlah((item) => item.subsidi);
    const totalIuran = jumlah((item) => item.totalIuran);

    return {
      judul: "LAPORAN POTONGAN DAN SUBSIDI PENSIUN",
      periode: `${periodeTampil.namaBulan} ${periodeTampil.tahun}`,
      filter: [
        { label: "Golongan", nilai: golongan || "Semua" },
        ...(keyword.trim()
          ? [{ label: "Pencarian", nilai: keyword.trim() }]
          : []),
      ],
      ringkasan: [
        { label: "Jumlah Pegawai", nilai: `${formatAngka(data.length)} orang` },
        { label: "Potongan Pegawai (40%)", nilai: formatRupiah(totalPotongan) },
        { label: "Subsidi Instansi (60%)", nilai: formatRupiah(totalSubsidi) },
        { label: "Total Iuran (100%)", nilai: formatRupiah(totalIuran) },
      ],
      kolom: [
        { judul: "No", lebar: 5, rata: "center" },
        { judul: "NIP", lebar: 22 },
        { judul: "Nama Pegawai", lebar: 33 },
        { judul: "Golongan", lebar: 12 },
        { judul: "Dana Pensiun", lebar: 17, rata: "right" },
        { judul: "Potongan (40%)", lebar: 17, rata: "right" },
        { judul: "Subsidi (60%)", lebar: 17, rata: "right" },
        { judul: "Total Iuran", lebar: 17, rata: "right" },
      ],
      baris: data.map((item, index) => [
        String(index + 1),
        item.nip,
        item.nama,
        item.golongan,
        formatRupiah(item.jumlahDana),
        formatRupiah(item.potongan),
        formatRupiah(item.subsidi),
        formatRupiah(item.totalIuran),
      ]),
      total: {
        label: "Total",
        spanKolom: 4,
        nilai: [
          formatRupiah(totalDana),
          formatRupiah(totalPotongan),
          formatRupiah(totalSubsidi),
          formatRupiah(totalIuran),
        ],
      },
      namaFile: `Laporan-Potongan-Subsidi-${periodeTampil.tahun}-${String(periodeTampil.bulan).padStart(2, "0")}`,
    };
  };

  const th = "px-4 py-3.5 font-semibold";

  return (
    <div className="space-y-6">
      {/* JUDUL HALAMAN */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-[#0a2458]">
          Potongan dan Subsidi
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Perhitungan potongan pegawai (40%) dan subsidi
          instansi (60%) dari dana pensiun.
        </p>
      </div>

      {/* KARTU RINGKASAN */}
      <div
        aria-busy={loading}
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        <KartuIuran
          judul="Total Potongan Pegawai (40%)"
          nilai={ringkasan.totalPotongan}
          keterangan="Kontribusi dari pegawai"
          ikon={HandCoins}
          loading={loading}
          gaya={{
            kartu: "border-blue-100 bg-blue-50",
            ikon: "text-blue-600",
            judul: "text-blue-900",
            nilai: "text-blue-700",
          }}
        />
        <KartuIuran
          judul="Total Subsidi Instansi (60%)"
          nilai={ringkasan.totalSubsidi}
          keterangan="Kontribusi dari instansi"
          ikon={Building2}
          loading={loading}
          gaya={{
            kartu: "border-emerald-100 bg-emerald-50",
            ikon: "text-emerald-600",
            judul: "text-emerald-900",
            nilai: "text-emerald-700",
          }}
        />
        <KartuIuran
          judul="Total Iuran (100%)"
          nilai={ringkasan.totalIuran}
          keterangan="Akumulasi potongan dan subsidi"
          ikon={CircleDollarSign}
          loading={loading}
          gaya={{
            kartu: "border-violet-100 bg-violet-50",
            ikon: "text-violet-600",
            judul: "text-violet-900",
            nilai: "text-violet-700",
          }}
        />
      </div>

      {/* FILTER DATA */}
      <section
        aria-label="Filter data potongan dan subsidi"
        className={`${gayaKartu} p-5 print:hidden`}
      >
        <form
          onSubmit={handleProses}
          className="flex flex-wrap items-end gap-x-4 gap-y-4"
        >
          <div className="flex items-end gap-2">
            <FieldSelect
              id="filter-bulan"
              label="Periode"
              value={bulan}
              onChange={setBulan}
              className="w-36"
            >
              {daftarBulan.map((nama, index) => (
                <option key={nama} value={index + 1}>
                  {nama}
                </option>
              ))}
            </FieldSelect>

            <FieldSelect
              id="filter-tahun"
              label="Tahun"
              value={tahun}
              onChange={setTahun}
              className="w-28"
            >
              {Array.from({ length: 11 }, (_, index) => 2026 + index).map(
                (year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                )
              )}
            </FieldSelect>
          </div>

          <div className="min-w-[220px] flex-1">
            <label
              htmlFor="filter-keyword"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Cari NIP atau Nama Pegawai
            </label>
            <div className="relative">
              <Search
                size={17}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="filter-keyword"
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Masukkan NIP atau nama pegawai"
                className={`${gayaInput} pl-10 pr-4`}
              />
            </div>
          </div>

          <FieldSelect
            id="filter-golongan"
            label="Golongan"
            value={golongan}
            onChange={setGolongan}
            className="w-36"
          >
            <option value="">Semua</option>
            {daftarGolongan.map((item) => (
              <option
                key={item.kodeGolongan}
                value={item.kodeGolongan}
              >
                {item.kodeGolongan}
              </option>
            ))}
          </FieldSelect>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-900/20 transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && (
                <Loader2
                  size={16}
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
              )}
              Proses
            </button>

            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RotateCcw size={15} aria-hidden="true" />
              Reset
            </button>
          </div>
        </form>
      </section>

      {/* PESAN ERROR */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">
              Gagal mengambil data
            </p>
            <p className="mt-1">{error}</p>
            <button
              type="button"
              onClick={() => void ambilData()}
              className="mt-2 rounded font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
            >
              Coba lagi
            </button>
          </div>
        </div>
      )}

      {/* TABEL DATA */}
      <section className={`${gayaKartu} overflow-hidden`}>
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-[#0a2458]">
              Data Potongan dan Subsidi Pegawai
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Periode {periodeTampil.namaBulan}{" "}
              {periodeTampil.tahun}
            </p>
          </div>

          <PrintButton disabled={loading || data.length === 0} buatLaporan={buatLaporan} />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-700">
              <tr>
                <th scope="col" className={th}>No</th>
                <th scope="col" className={th}>NIP</th>
                <th scope="col" className={th}>Nama Pegawai</th>
                <th scope="col" className={th}>Golongan</th>
                <th scope="col" className={`${th} text-right`}>Dana Pensiun</th>
                <th scope="col" className={`${th} text-right`}>Potongan (40%)</th>
                <th scope="col" className={`${th} text-right`}>Subsidi (60%)</th>
                <th scope="col" className={`${th} text-right`}>Total Iuran</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-16 text-center">
                    <Loader2
                      size={30}
                      aria-hidden="true"
                      className="mx-auto animate-spin text-blue-600 motion-reduce:animate-none"
                    />
                    <p className="mt-3 text-slate-500">
                      Sedang mengambil data...
                    </p>
                  </td>
                </tr>
              ) : totalData === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-16 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                      <HandCoins size={27} aria-hidden="true" />
                    </div>
                    <p className="mt-3 font-semibold text-slate-700">
                      Belum ada data potongan dan subsidi
                    </p>
                    <p className="mt-1 text-sm text-slate-400">
                      Tidak ditemukan pegawai aktif pada periode atau
                      filter yang dipilih.
                    </p>
                  </td>
                </tr>
              ) : (
                data.map((item, index) => {
                  // Baris di luar halaman aktif disembunyikan di layar,
                  // tetapi tetap ikut tercetak pada laporan.
                  const tampil = index >= indeksAwal && index < indeksAkhir;

                  return (
                    <tr
                      key={item.nip}
                      className={`transition-colors hover:bg-blue-50/50 ${
                        tampil ? "" : "hidden print:table-row"
                      }`}
                    >
                      <td className="px-4 py-3.5 tabular-nums text-slate-500">
                        {index + 1}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-slate-700">
                        {item.nip}
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-800">
                          {item.nama}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {item.namaPangkat}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 text-slate-700">
                        {item.golongan}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums text-slate-700">
                        {formatRupiah(item.jumlahDana)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-medium tabular-nums text-blue-700">
                        {formatRupiah(item.potongan)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-medium tabular-nums text-emerald-700">
                        {formatRupiah(item.subsidi)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-[#0a2458]">
                        {formatRupiah(item.totalIuran)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Info jumlah data + navigasi halaman */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4">
          <p className="text-xs text-slate-500" aria-live="polite">
            {loading
              ? "Memuat data..."
              : totalData > 0
              ? `Menampilkan ${formatAngka(indeksAwal + 1)} - ${formatAngka(
                  indeksAkhir
                )} dari ${formatAngka(totalData)} data pada periode ${
                  periodeTampil.namaBulan
                } ${periodeTampil.tahun}`
              : "Tidak ada data yang ditampilkan."}
          </p>

          {!loading && totalData > BARIS_PER_HALAMAN && (
            <Pagination
              halaman={halaman}
              totalHalaman={totalHalaman}
              onChange={setHalaman}
            />
          )}
        </div>
      </section>

      {/* INFORMASI PERHITUNGAN */}
      <section className="rounded-xl border border-blue-100 bg-blue-50/70 p-5">
        <h2 className="text-sm font-semibold text-blue-900">
          Informasi Perhitungan
        </h2>

        <div className="mt-3 max-w-3xl space-y-2 text-sm leading-6 text-slate-600">
          <p>
            <strong>Potongan Pegawai:</strong> 40% × Dana Pensiun.
          </p>
          <p>
            <strong>Subsidi Instansi:</strong> 60% × Dana Pensiun.
          </p>
          <p>
            <strong>Total Iuran:</strong> Potongan Pegawai + Subsidi
            Instansi.
          </p>
          <p className="text-xs text-slate-400">
            Pembulatan dilakukan pada nilai potongan pegawai.
            Subsidi merupakan selisih antara dana pensiun dan
            potongan agar total iuran tetap sama dengan dana pensiun.
          </p>
        </div>
      </section>

    </div>
  );
}