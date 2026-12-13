
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Wallet,
  Users,
  Search,
  RefreshCw,
  CircleDollarSign,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

import PrintButton from "../components/print-button";
import type { LaporanSpec } from "../../../src/lib/laporan/buat-pdf";

// Jumlah baris per halaman pada tampilan layar.
// Saat dicetak, seluruh baris tetap dicetak.
const BARIS_PER_HALAMAN = 10;

type DanaPensiun = {
  nip: string;
  nama: string;
  tanggalLahir: string;
  golongan: string;
  namaPangkat: string;
  gajiPokok: number;
  usia: number;
  sisaMasaKerjaBulan: number;
  tanggalPensiun: string;
  totalDanaPensiun: number;
  jumlahDana: number;
};

type ApiResponse = {
  periode: {
    bulan: number;
    namaBulan: string;
    tahun: number;
  };
  ringkasan: {
    totalPegawai: number;
    totalDanaPensiun: number;
  };
  daftarGolongan: {
    kodeGolongan: string;
  }[];
  data: DanaPensiun[];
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

const formatRupiah = (angka: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(angka);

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

  const set = new Set<number>([
    1,
    total,
    saatIni - 1,
    saatIni,
    saatIni + 1,
  ]);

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

function KartuRingkasan({
  judul,
  nilai,
  keterangan,
  ikon: Ikon,
  warna,
  loading,
}: {
  judul: string;
  nilai: string;
  keterangan: string;
  ikon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  warna: string;
  loading: boolean;
}) {
  return (
    <div className={`${gayaKartu} flex items-center gap-4 p-4`}>
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${warna}`}
      >
        <Ikon size={24} aria-hidden={true} />
      </div>
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{judul}</p>
        <p className="mt-0.5 break-words text-xl font-bold tabular-nums text-[#0a2458]">
          {loading ? (
            <span
              aria-hidden="true"
              className="inline-block h-6 w-24 animate-pulse rounded-md bg-slate-200 align-middle motion-reduce:animate-none"
            />
          ) : (
            nilai
          )}
        </p>
        <p className="mt-0.5 text-xs text-slate-400">{keterangan}</p>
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
          <span
            key={`titik-${i}`}
            className="px-1 text-slate-400"
            aria-hidden="true"
          >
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

export default function DanaPensiunPage() {
  // State filter
  const [bulan, setBulan] = useState(
    () => String(ambilPeriodeSekarang().bulan)
  );

  const [tahun, setTahun] = useState(
    () => String(ambilPeriodeSekarang().tahun)
  );

  const [golongan, setGolongan] = useState("");
  const [keyword, setKeyword] = useState("");

  // State data
  const [data, setData] = useState<DanaPensiun[]>([]);
  const [daftarGolongan, setDaftarGolongan] = useState<
    { kodeGolongan: string }[]
  >([]);

  const [totalPegawai, setTotalPegawai] = useState(0);
  const [totalDana, setTotalDana] = useState(0);

  const [halaman, setHalaman] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const namaBulan = daftarBulan[Number(bulan) - 1];

  const ambilData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        bulan,
        tahun,
        q: keyword.trim(),
        golongan,
      });

      const response = await fetch(
        `/api/dana-pensiun?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const hasil: ApiResponse = await response.json();

      if (!response.ok) {
        throw new Error(
          hasil.message || "Gagal mengambil data dana pensiun."
        );
      }

      setData(hasil.data || []);
      setDaftarGolongan(hasil.daftarGolongan || []);
      setTotalPegawai(hasil.ringkasan.totalPegawai);
      setTotalDana(hasil.ringkasan.totalDanaPensiun);
      setHalaman(1);
    } catch (err) {
      console.error("Gagal mengambil data:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat mengambil data."
      );
      setData([]);
      setTotalPegawai(0);
      setTotalDana(0);
      setHalaman(1);
    } finally {
      setLoading(false);
    }
  }, [bulan, tahun, keyword, golongan]);

  // Mengambil data pertama kali halaman dibuka.
  useEffect(() => {
    void ambilData();
  }, [ambilData]);

  // Reset filter ke periode saat ini.
  const resetFilter = () => {
    const periodeSekarang = ambilPeriodeSekarang();

    setBulan(String(periodeSekarang.bulan));
    setTahun(String(periodeSekarang.tahun));
    setGolongan("");
    setKeyword("");
  };


  // Perhitungan pagination (hanya untuk tampilan layar)
  const totalData = data.length;
  const totalHalaman = Math.max(
    1,
    Math.ceil(totalData / BARIS_PER_HALAMAN)
  );
  const indeksAwal = (halaman - 1) * BARIS_PER_HALAMAN;
  const indeksAkhir = Math.min(
    indeksAwal + BARIS_PER_HALAMAN,
    totalData
  );

  // Menyusun laporan PDF dari data yang sedang tampil di layar.
  const buatLaporan = (): LaporanSpec => {
    const totalTarget = data.reduce((total, item) => total + item.totalDanaPensiun, 0);
    const totalIuran = data.reduce((total, item) => total + item.jumlahDana, 0);

    return {
      judul: "LAPORAN DANA PENSIUN PEGAWAI",
      periode: `${namaBulan} ${tahun}`,
      filter: [
        { label: "Golongan", nilai: golongan || "Semua" },
        ...(keyword.trim()
          ? [{ label: "Pencarian", nilai: keyword.trim() }]
          : []),
      ],
      ringkasan: [
        { label: "Pegawai Dihitung", nilai: `${formatAngka(data.length)} orang` },
        { label: "Total Target Dana", nilai: formatRupiah(totalTarget) },
        { label: "Total Iuran Bulanan", nilai: formatRupiah(totalIuran) },
      ],
      kolom: [
        { judul: "No", lebar: 5, rata: "center" },
        { judul: "NIP", lebar: 21 },
        { judul: "Nama Pegawai", lebar: 31 },
        { judul: "Golongan", lebar: 11 },
        { judul: "Gaji Pokok", lebar: 16, rata: "right" },
        { judul: "Usia (Tahun)", lebar: 10, rata: "center" },
        { judul: "Sisa Masa Kerja (Bulan)", lebar: 13, rata: "center" },
        { judul: "Target Dana Pensiun", lebar: 20, rata: "right" },
        { judul: "Iuran Bulanan", lebar: 17, rata: "right" },
      ],
      baris: data.map((item, index) => [
        String(index + 1),
        item.nip,
        item.nama,
        item.golongan,
        formatRupiah(item.gajiPokok),
        String(item.usia),
        formatAngka(item.sisaMasaKerjaBulan),
        formatRupiah(item.totalDanaPensiun),
        formatRupiah(item.jumlahDana),
      ]),
      total: {
        label: "Total",
        spanKolom: 7,
        nilai: [formatRupiah(totalTarget), formatRupiah(totalIuran)],
      },
      namaFile: `Laporan-Dana-Pensiun-${tahun}-${String(bulan).padStart(2, "0")}`,
    };
  };

  const th = "px-4 py-3.5 font-semibold";

  return (
    <div className="space-y-6">
      {/* JUDUL HALAMAN */}
      <section>
        <h1 className="text-3xl font-bold tracking-tight text-[#0a2458]">
          Dana Pensiun
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Perhitungan target dana pensiun dan iuran bulanan
          berdasarkan golongan serta sisa masa kerja pegawai.
        </p>
      </section>

      {/* KARTU RINGKASAN */}
      <section
        aria-busy={loading}
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        <KartuRingkasan
          judul="Pegawai Dihitung"
          nilai={formatAngka(totalPegawai)}
          keterangan="Pegawai aktif yang belum mencapai BUP"
          ikon={Users}
          warna="bg-blue-100 text-blue-600"
          loading={loading}
        />
        <KartuRingkasan
          judul="Total Iuran Bulanan"
          nilai={formatRupiah(totalDana)}
          keterangan="Akumulasi iuran bulanan periode terpilih"
          ikon={CircleDollarSign}
          warna="bg-violet-100 text-violet-600"
          loading={loading}
        />
      </section>

      {/* FILTER DATA */}
      <section
        aria-label="Filter data dana pensiun"
        className={`${gayaKartu} p-5 print:hidden`}
      >
        <div className="flex flex-wrap items-end gap-x-4 gap-y-4">
          <div className="flex items-end gap-2">
            <FieldSelect
              id="filter-bulan"
              label="Periode"
              value={bulan}
              onChange={setBulan}
              className="w-36"
            >
              {daftarBulan.map((item, index) => (
                <option key={item} value={index + 1}>
                  {item}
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
              {Array.from({ length: 16 }, (_, index) => 2020 + index).map(
                (item) => (
                  <option key={item} value={item}>
                    {item}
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
                onKeyDown={(e) => {
                  if (e.key === "Enter") void ambilData();
                }}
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
              type="button"
              onClick={() => void ambilData()}
              disabled={loading}
              className="rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-900/20 transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Memproses..." : "Proses"}
            </button>

            <button
              type="button"
              onClick={resetFilter}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RotateCcw size={15} aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>
      </section>

      {/* TABEL DATA */}
      <section className={`${gayaKartu} overflow-hidden`}>
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-[#0a2458]">
              Data Perhitungan Dana Pensiun Pegawai
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Periode {namaBulan} {tahun}
            </p>
          </div>

          <PrintButton disabled={loading || data.length === 0} buatLaporan={buatLaporan} />
        </div>

        {error && (
          <div
            role="alert"
            className="m-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1200px] border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-700">
              <tr>
                <th scope="col" className={th}>No</th>
                <th scope="col" className={th}>NIP</th>
                <th scope="col" className={th}>Nama Pegawai</th>
                <th scope="col" className={th}>Golongan</th>
                <th scope="col" className={`${th} text-right`}>
                  Gaji Pokok
                </th>
                <th scope="col" className={`${th} text-center`}>
                  Usia
                </th>
                <th scope="col" className={`${th} text-center`}>
                  Sisa Masa Kerja
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Target Dana Pensiun
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Iuran Bulanan
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    <RefreshCw
                      className="mx-auto mb-2 animate-spin motion-reduce:animate-none"
                      size={24}
                      aria-hidden="true"
                    />
                    Memuat data dana pensiun...
                  </td>
                </tr>
              ) : totalData === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center">
                    <Wallet
                      className="mx-auto mb-3 text-slate-300"
                      size={38}
                      aria-hidden="true"
                    />
                    <p className="font-semibold text-slate-700">
                      Belum ada data dana pensiun
                    </p>
                    <p className="mt-1 text-sm text-slate-400">
                      Data tidak tersedia atau tidak sesuai dengan filter.
                    </p>
                  </td>
                </tr>
              ) : (
                data.map((item, index) => {
                  // Baris di luar halaman aktif disembunyikan di layar,
                  // tetapi tetap ikut tercetak pada laporan.
                  const tampil =
                    index >= indeksAwal && index < indeksAkhir;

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

                      <td className="px-4 py-3.5 tabular-nums text-slate-700">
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

                      <td className="px-4 py-3.5 text-right tabular-nums text-slate-700">
                        {formatRupiah(item.gajiPokok)}
                      </td>

                      <td className="px-4 py-3.5 text-center tabular-nums text-slate-700">
                        {item.usia} tahun
                      </td>

                      <td className="px-4 py-3.5 text-center tabular-nums text-slate-700">
                        {formatAngka(item.sisaMasaKerjaBulan)} bulan
                      </td>

                      <td className="px-4 py-3.5 text-right font-medium tabular-nums text-[#0a2458]">
                        {formatRupiah(item.totalDanaPensiun)}
                      </td>

                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-blue-700">
                        {formatRupiah(item.jumlahDana)}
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
                )} dari ${formatAngka(totalData)} data pada periode ${namaBulan} ${tahun}`
              : "Tidak ada data yang ditampilkan."}
          </p>

          {!loading && totalData > BARIS_PER_HALAMAN && (
            <div className="print:hidden">
              <Pagination
                halaman={halaman}
                totalHalaman={totalHalaman}
                onChange={setHalaman}
              />
            </div>
          )}
        </div>
      </section>

      {/* INFORMASI PERHITUNGAN */}
      <section className="rounded-xl border border-blue-100 bg-blue-50/70 p-5">
        <h3 className="text-sm font-semibold text-blue-900">
          Informasi Perhitungan
        </h3>

        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Dana pensiun ditentukan berdasarkan golongan utama pegawai.
          Golongan I memperoleh target dana Rp100.000.000,
          golongan II Rp200.000.000, golongan III Rp300.000.000,
          dan golongan IV Rp400.000.000. Iuran bulanan dihitung
          dengan membagi target dana pensiun dengan sisa masa kerja
          dalam bulan. Perhitungan berlaku bagi pegawai yang belum
          mencapai Batas Usia Pensiun (BUP) 58 tahun.
        </p>

        <div className="mt-3 rounded-lg bg-white p-3 text-sm font-medium tabular-nums text-blue-800">
          Iuran Bulanan = Target Dana Pensiun ÷ Sisa Masa Kerja (Bulan)
        </div>
      </section>
    </div>
  );
}
