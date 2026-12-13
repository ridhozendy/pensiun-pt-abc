"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Search,
  CalendarDays,
  Users,
  UserRoundCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

import PrintButton from "../components/print-button";
import type { LaporanSpec } from "../../../src/lib/laporan/buat-pdf";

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

// Jumlah baris per halaman pada tampilan layar.
// Saat dicetak, seluruh baris tetap dicetak.
const BARIS_PER_HALAMAN = 10;

type Pegawai = {
  nip: string;
  nama: string;
  tanggalLahir: string;
  golongan: string;
  namaPangkat: string;
  usia: number;
  sisaMasaKerjaBulan: number;
  status: "AKTIF" | "PENSIUN";
  tanggalPensiun: string;
};

type ApiResponse = {
  periode: {
    bulan: number;
    namaBulan: string;
    tahun: number;
  };
  ringkasan: {
    totalPegawai: number;
    totalAktif: number;
    totalPensiun: number;
  };
  daftarGolongan: {
    kodeGolongan: string;
  }[];
  data: Pegawai[];
};

function formatTanggal(tanggal: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(tanggal));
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

// Menyusun nomor halaman, contoh: 1 2 3 ... 267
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
  nilai: number;
  keterangan: string;
  ikon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  warna: string;
  loading: boolean;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_24px_-12px_rgba(18,58,133,0.25)]">
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${warna}`}
      >
        <Ikon size={24} aria-hidden={true} />
      </div>
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{judul}</p>
        <p className="mt-0.5 text-xl font-bold tabular-nums text-[#0a2458]">
          {loading ? (
            <span
              aria-hidden="true"
              className="inline-block h-6 w-16 animate-pulse rounded-md bg-slate-200 align-middle motion-reduce:animate-none"
            />
          ) : (
            formatAngka(nilai)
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

export default function SisaMasaKerjaPage() {
  // State filter
  const [bulan, setBulan] = useState(
    () => String(ambilPeriodeSekarang().bulan)
  );

  const [tahun, setTahun] = useState(
    () => String(ambilPeriodeSekarang().tahun)
  );

  const [golongan, setGolongan] = useState("");
  const [status, setStatus] = useState("SEMUA");
  const [keyword, setKeyword] = useState("");

  // State data
  const [dataPegawai, setDataPegawai] = useState<Pegawai[]>([]);
  const [daftarGolongan, setDaftarGolongan] = useState<
    { kodeGolongan: string }[]
  >([]);

  const [ringkasan, setRingkasan] = useState({
    totalPegawai: 0,
    totalAktif: 0,
    totalPensiun: 0,
  });

  const [halaman, setHalaman] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Mengambil data dari API
  const ambilData = useCallback(
    async (filter?: {
      bulan?: string;
      tahun?: string;
      golongan?: string;
      status?: string;
      keyword?: string;
    }) => {
      const parameter = {
        bulan: filter?.bulan ?? bulan,
        tahun: filter?.tahun ?? tahun,
        golongan: filter?.golongan ?? golongan,
        status: filter?.status ?? status,
        keyword: filter?.keyword ?? keyword,
      };

      setLoading(true);
      setError("");

      try {
        const query = new URLSearchParams({
          bulan: parameter.bulan,
          tahun: parameter.tahun,
          golongan: parameter.golongan,
          status: parameter.status,
          q: parameter.keyword,
        });

        const response = await fetch(
          `/api/sisa-masa-kerja?${query.toString()}`,
          {
            method: "GET",
            cache: "no-store",
          }
        );

        const hasil = await response.json();

        if (!response.ok) {
          throw new Error(
            hasil.message || "Gagal mengambil data pegawai."
          );
        }

        const hasilData = hasil as ApiResponse;

        setDataPegawai(hasilData.data);
        setRingkasan(hasilData.ringkasan);
        setDaftarGolongan(hasilData.daftarGolongan);
        setHalaman(1);
      } catch (err) {
        console.error(err);

        setDataPegawai([]);
        setRingkasan({
          totalPegawai: 0,
          totalAktif: 0,
          totalPensiun: 0,
        });
        setHalaman(1);

        setError(
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengambil data."
        );
      } finally {
        setLoading(false);
      }
    },
    [bulan, tahun, golongan, status, keyword]
  );

  // Mengambil data pertama kali halaman dibuka
  useEffect(() => {
    void ambilData();
  }, [ambilData]);

  // Proses filter
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ambilData();
  }

  // Reset filter ke periode saat ini
  function handleReset() {
    const periodeSekarang = ambilPeriodeSekarang();

    const filterAwal = {
      bulan: String(periodeSekarang.bulan),
      tahun: String(periodeSekarang.tahun),
      golongan: "",
      status: "SEMUA",
      keyword: "",
    };

    setBulan(filterAwal.bulan);
    setTahun(filterAwal.tahun);
    setGolongan(filterAwal.golongan);
    setStatus(filterAwal.status);
    setKeyword(filterAwal.keyword);

    void ambilData(filterAwal);
  }

  // Perhitungan pagination (hanya untuk tampilan layar)
  const totalData = dataPegawai.length;
  const totalHalaman = Math.max(1, Math.ceil(totalData / BARIS_PER_HALAMAN));
  const indeksAwal = (halaman - 1) * BARIS_PER_HALAMAN;
  const indeksAkhir = Math.min(indeksAwal + BARIS_PER_HALAMAN, totalData);

  // Menyusun laporan PDF dari data yang sedang tampil di layar.
  const buatLaporan = (): LaporanSpec => {
    const namaStatus =
      status === "AKTIF" ? "Aktif" : status === "PENSIUN" ? "Pensiun" : "Semua";
    const jumlahAktif = dataPegawai.filter((p) => p.status === "AKTIF").length;
    const jumlahPensiun = dataPegawai.length - jumlahAktif;

    return {
      judul: "LAPORAN SISA MASA KERJA PEGAWAI",
      periode: `${namaBulan[Number(bulan) - 1]} ${tahun}`,
      filter: [
        { label: "Golongan", nilai: golongan || "Semua" },
        { label: "Status", nilai: namaStatus },
        ...(keyword.trim()
          ? [{ label: "Pencarian", nilai: keyword.trim() }]
          : []),
      ],
      ringkasan: [
        { label: "Jumlah Pegawai", nilai: `${formatAngka(dataPegawai.length)} orang` },
        { label: "Pegawai Aktif", nilai: `${formatAngka(jumlahAktif)} orang` },
        { label: "Pegawai Pensiun", nilai: `${formatAngka(jumlahPensiun)} orang` },
        { label: "Batas Usia Pensiun", nilai: "58 tahun" },
      ],
      kolom: [
        { judul: "No", lebar: 5, rata: "center" },
        { judul: "NIP", lebar: 22 },
        { judul: "Nama Pegawai", lebar: 34 },
        { judul: "Tgl Lahir", lebar: 15 },
        { judul: "Golongan", lebar: 12 },
        { judul: "Usia (Tahun)", lebar: 12, rata: "center" },
        { judul: "Sisa Masa Kerja (Bulan)", lebar: 16, rata: "center" },
        { judul: "Tanggal BUP", lebar: 15 },
        { judul: "Status", lebar: 12, rata: "center" },
      ],
      baris: dataPegawai.map((item, index) => [
        String(index + 1),
        item.nip,
        item.nama,
        formatTanggal(item.tanggalLahir),
        item.golongan,
        String(item.usia),
        formatAngka(item.sisaMasaKerjaBulan),
        formatTanggal(item.tanggalPensiun),
        item.status === "AKTIF" ? "Aktif" : "Pensiun",
      ]),
      namaFile: `Laporan-Sisa-Masa-Kerja-${tahun}-${String(bulan).padStart(2, "0")}`,
    };
  };

  const th = "px-4 py-3.5 font-semibold";

  return (
    <div className="space-y-6">

      {/* JUDUL HALAMAN */}
      <div className="print:hidden">
        <h1 className="text-3xl font-bold tracking-tight text-[#0a2458]">
          Sisa Masa Kerja
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Perhitungan sisa masa kerja pegawai menuju BUP
          (Batas Usia Pensiun 58 Tahun).
        </p>
      </div>

      {/* RINGKASAN */}
      <div
        aria-busy={loading}
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <KartuRingkasan
          judul="Total Pegawai"
          nilai={ringkasan.totalPegawai}
          keterangan="Seluruh data pegawai"
          ikon={Users}
          warna="bg-blue-100 text-blue-600"
          loading={loading}
        />
        <KartuRingkasan
          judul="Pegawai Aktif"
          nilai={ringkasan.totalAktif}
          keterangan="Belum mencapai BUP"
          ikon={UserRoundCheck}
          warna="bg-emerald-100 text-emerald-600"
          loading={loading}
        />
        <KartuRingkasan
          judul="Pegawai Pensiun"
          nilai={ringkasan.totalPensiun}
          keterangan="Sudah mencapai BUP"
          ikon={CalendarDays}
          warna="bg-violet-100 text-violet-600"
          loading={loading}
        />
      </div>

      {/* FILTER DATA */}
      <section
        aria-label="Filter data pegawai"
        className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_-12px_rgba(18,58,133,0.25)] print:hidden"
      >
        <form
          onSubmit={handleSubmit}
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
              {namaBulan.map((nama, index) => (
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
              {Array.from(
                { length: 11 },
                (_, index) => 2021 + index
              ).map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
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
                type="search"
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

          <FieldSelect
            id="filter-status"
            label="Status"
            value={status}
            onChange={setStatus}
            className="w-36"
          >
            <option value="SEMUA">Semua</option>
            <option value="AKTIF">Aktif</option>
            <option value="PENSIUN">Pensiun</option>
          </FieldSelect>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-900/20 transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Memproses..." : "Proses"}
            </button>

            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200 disabled:opacity-60"
            >
              <RotateCcw size={15} aria-hidden="true" />
              Reset
            </button>
          </div>
        </form>
      </section>

      {/* TABEL PEGAWAI */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_24px_-12px_rgba(18,58,133,0.25)]">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">

          <div>
            <h2 className="text-lg font-semibold text-[#0a2458]">
              Data Sisa Masa Kerja Pegawai
            </h2>

            <p className="mt-0.5 text-xs text-slate-500">
              Periode {namaBulan[Number(bulan) - 1]} {tahun}
            </p>
          </div>

          <PrintButton disabled={loading || totalData === 0} buatLaporan={buatLaporan} />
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
          <table className="w-full min-w-[1050px] text-left text-sm">

            <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-700">
              <tr>
                <th scope="col" className={th}>No</th>
                <th scope="col" className={th}>NIP</th>
                <th scope="col" className={th}>Nama Pegawai</th>
                <th scope="col" className={th}>Tgl Lahir</th>
                <th scope="col" className={th}>Golongan</th>
                <th scope="col" className={`${th} text-center`}>
                  Usia (Tahun)
                </th>
                <th scope="col" className={`${th} text-center`}>
                  Sisa Masa Kerja (Bulan)
                </th>
                <th scope="col" className={th}>Tanggal BUP</th>
                <th scope="col" className={th}>Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">

              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-16 text-center text-slate-500">
                    Sedang mengambil data pegawai...
                  </td>
                </tr>
              ) : totalData > 0 ? (
                dataPegawai.map((item, index) => {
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

                      <td className="px-4 py-3.5 tabular-nums text-slate-700">
                        {item.nip}
                      </td>

                      <td className="px-4 py-3.5 font-medium text-slate-800">
                        {item.nama}
                      </td>

                      <td className="px-4 py-3.5 tabular-nums text-slate-600">
                        {formatTanggal(item.tanggalLahir)}
                      </td>

                      <td className="px-4 py-3.5 text-slate-600">
                        {item.golongan}
                      </td>

                      <td className="px-4 py-3.5 text-center tabular-nums text-slate-700">
                        {item.usia} tahun
                      </td>

                      <td className="px-4 py-3.5 text-center font-semibold tabular-nums text-slate-800">
                        {item.sisaMasaKerjaBulan} bulan
                      </td>

                      <td className="px-4 py-3.5 tabular-nums text-slate-600">
                        {formatTanggal(item.tanggalPensiun)}
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block rounded-md px-2.5 py-1 text-xs font-semibold ${
                            item.status === "AKTIF"
                              ? "bg-green-100 text-green-700"
                              : "bg-violet-100 text-violet-700"
                          }`}
                        >
                          {item.status === "AKTIF" ? "Aktif" : "Pensiun"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="px-4 py-16 text-center">
                    <div className="flex flex-col items-center">
                      <Users
                        size={42}
                        aria-hidden="true"
                        className="mb-3 text-slate-300"
                      />

                      <p className="font-semibold text-slate-600">
                        Belum ada data pegawai
                      </p>

                      <p className="mt-1 text-sm text-slate-400">
                        Data pegawai belum tersedia atau tidak sesuai dengan filter.
                      </p>
                    </div>
                  </td>
                </tr>
              )}

            </tbody>
          </table>
        </div>

        {/* Info jumlah data + navigasi halaman */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4 print:hidden">
          <p className="text-xs text-slate-500" aria-live="polite">
            {loading
              ? "Memuat data..."
              : totalData > 0
              ? `Menampilkan ${formatAngka(indeksAwal + 1)} - ${formatAngka(
                  indeksAkhir
                )} dari ${formatAngka(totalData)} data`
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
      <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 print:hidden">
        <h3 className="text-sm font-semibold text-blue-900">
          Informasi Perhitungan
        </h3>

        <p className="mt-2 max-w-3xl text-sm leading-6 text-blue-800">
          Batas Usia Pensiun (BUP) ditetapkan sebesar 58 tahun.
          Usia pegawai dihitung berdasarkan tanggal lahir dan
          tanggal akhir bulan periode yang dipilih. Sisa masa kerja
          dihitung berdasarkan selisih bulan kalender antara
          tanggal acuan periode dan tanggal BUP pegawai.
          Pegawai yang telah mencapai atau melewati tanggal BUP
          dikategorikan sebagai pensiun.
        </p>
      </div>

    </div>
  );
}