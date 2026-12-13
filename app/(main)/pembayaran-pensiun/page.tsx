"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Banknote,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Pencil,
  RotateCcw,
  Search,
  Users,
  X,
} from "lucide-react";

import PrintButton from "../components/print-button";
import type { LaporanSpec } from "../../../src/lib/laporan/buat-pdf";

// Jumlah baris per halaman pada tampilan layar.
// Saat dicetak, seluruh baris tetap dicetak.
const BARIS_PER_HALAMAN = 10;

type StatusPembayaran =
  | "SIAP_BAYAR"
  | "SUDAH_DIBAYAR"
  | "GAGAL";

type Pembayaran = {
  noBayar: string;
  nip: string;
  nama: string;
  golongan: string;
  namaPangkat: string;
  tanggalPensiun: string;
  namaBank: string;
  noRekening: string;
  nominalPembayaran: number;
  status: StatusPembayaran;
  tanggalBayar: string | null;
};

type ResponsAPI = {
  periode: {
    bulan: number;
    namaBulan: string;
    tahun: number;
  };
  ringkasan: {
    totalPegawaiPensiun: number;
    totalPembayaran: number;
  };
  data: Pembayaran[];
  message?: string;
};

const daftarBulan = [
  "Januari", "Februari", "Maret", "April",
  "Mei", "Juni", "Juli", "Agustus",
  "September", "Oktober", "November", "Desember",
];

// Mengambil bulan dan tahun sekarang berdasarkan zona waktu Indonesia.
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

const formatRupiah = (nilai: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(nilai);

const formatAngka = (nilai: number) => nilai.toLocaleString("id-ID");

const formatTanggal = (tanggal: string) =>
  new Date(tanggal).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });

function labelStatus(status: StatusPembayaran) {
  switch (status) {
    case "SUDAH_DIBAYAR":
      return "Sudah Dibayar";
    case "GAGAL":
      return "Gagal";
    default:
      return "Siap Bayar";
  }
}

function warnaStatus(status: StatusPembayaran) {
  switch (status) {
    case "SUDAH_DIBAYAR":
      return "bg-green-100 text-green-700 hover:bg-green-200";
    case "GAGAL":
      return "bg-red-100 text-red-700 hover:bg-red-200";
    default:
      return "bg-blue-100 text-blue-700 hover:bg-blue-200";
  }
}

// Menyusun nomor halaman, contoh: 1 2 3 ... 17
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
  autoFocus = false,
  children,
}: {
  id: string;
  label: string;
  value: string | number;
  onChange: (nilai: string) => void;
  className?: string;
  autoFocus?: boolean;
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
          autoFocus={autoFocus}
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
              className="inline-block h-6 w-28 animate-pulse rounded-md bg-slate-200 align-middle motion-reduce:animate-none"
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
    <nav
      aria-label="Navigasi halaman"
      className="flex items-center gap-1.5 print:hidden"
    >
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

export default function PembayaranPensiunPage() {
  const [bulan, setBulan] = useState(
    () => ambilPeriodeSekarang().bulan
  );

  const [tahun, setTahun] = useState(
    () => ambilPeriodeSekarang().tahun
  );

  const [keyword, setKeyword] = useState("");
  const [keywordAktif, setKeywordAktif] = useState("");

  const [data, setData] = useState<Pembayaran[]>([]);
  const [totalPegawai, setTotalPegawai] = useState(0);
  const [totalPembayaran, setTotalPembayaran] = useState(0);

  const [halaman, setHalaman] = useState(1);
  const [loading, setLoading] = useState(false);
  const [memproses, setMemproses] = useState(false);
  const [pesan, setPesan] = useState("");
  const [error, setError] = useState("");

  const [modalTerbuka, setModalTerbuka] = useState(false);
  const [pembayaranDipilih, setPembayaranDipilih] =
    useState<Pembayaran | null>(null);

  const [statusBaru, setStatusBaru] =
    useState<StatusPembayaran>("SIAP_BAYAR");

  const [nominalBaru, setNominalBaru] = useState("");

  const ambilData = useCallback(async () => {
    setLoading(true);
    setError("");
    setPesan("");

    try {
      const params = new URLSearchParams({
        bulan: String(bulan),
        tahun: String(tahun),
        q: keywordAktif,
      });

      const response = await fetch(
        `/api/pembayaran-pensiun?${params.toString()}`,
        { cache: "no-store" }
      );

      const hasil: ResponsAPI = await response.json();

      if (!response.ok) {
        throw new Error(
          hasil.message || "Gagal mengambil data pembayaran."
        );
      }

      setData(hasil.data || []);
      setTotalPegawai(
        hasil.ringkasan?.totalPegawaiPensiun || 0
      );
      setTotalPembayaran(
        hasil.ringkasan?.totalPembayaran || 0
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat mengambil data."
      );
    } finally {
      setLoading(false);
    }
  }, [bulan, tahun, keywordAktif]);

  useEffect(() => {
    void ambilData();
  }, [ambilData]);

  // Menutup modal dengan tombol Escape
  useEffect(() => {
    if (!modalTerbuka) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalTerbuka(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalTerbuka]);

  async function prosesPembayaran() {
    const konfirmasi = window.confirm(
      `Proses pembayaran pensiun periode ${daftarBulan[bulan - 1]} ${tahun} secara otomatis?`
    );

    if (!konfirmasi) return;

    setMemproses(true);
    setError("");
    setPesan("");

    try {
      const response = await fetch(
        "/api/pembayaran-pensiun",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ bulan, tahun }),
        }
      );

      const hasil = await response.json();

      if (!response.ok) {
        throw new Error(
          hasil.message || "Gagal memproses pembayaran."
        );
      }

      setPesan(
        `${hasil.message} ${hasil.jumlahDiproses} transaksi berhasil diproses.`
      );

      await ambilData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memproses pembayaran."
      );
    } finally {
      setMemproses(false);
    }
  }

  function bukaModal(item: Pembayaran) {
    setPembayaranDipilih(item);
    setStatusBaru(item.status);
    setNominalBaru(String(item.nominalPembayaran));
    setModalTerbuka(true);
    setError("");
    setPesan("");
  }

  async function simpanPerubahan() {
    if (!pembayaranDipilih) return;

    const nominal = Number(nominalBaru);

    if (!Number.isFinite(nominal) || nominal < 0) {
      setError("Nominal pembayaran harus berupa angka yang valid.");
      return;
    }

    setLoading(true);
    setError("");
    setPesan("");

    try {
      const response = await fetch(
        `/api/pembayaran-pensiun/${encodeURIComponent(
          pembayaranDipilih.noBayar
        )}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: statusBaru,
            nominalPembayaran: nominal,
          }),
        }
      );

      const hasil = await response.json();

      if (!response.ok) {
        throw new Error(
          hasil.message || "Gagal memperbarui pembayaran."
        );
      }

      setModalTerbuka(false);
      setPembayaranDipilih(null);
      setPesan("Data pembayaran berhasil diperbarui.");

      await ambilData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memperbarui pembayaran."
      );
    } finally {
      setLoading(false);
    }
  }

  function cariData(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setKeywordAktif(keyword.trim());
    setHalaman(1);
  }

  function resetFilter() {
    const periodeSekarang = ambilPeriodeSekarang();

    setBulan(periodeSekarang.bulan);
    setTahun(periodeSekarang.tahun);
    setKeyword("");
    setKeywordAktif("");
    setHalaman(1);
  }

  const totalNominalDitampilkan = data.reduce(
    (total, item) => total + item.nominalPembayaran,
    0
  );

  // Perhitungan pagination (hanya untuk tampilan layar)
  const totalData = data.length;
  const totalHalaman = Math.max(1, Math.ceil(totalData / BARIS_PER_HALAMAN));
  const halamanAktif = Math.min(halaman, totalHalaman);
  const indeksAwal = (halamanAktif - 1) * BARIS_PER_HALAMAN;
  const indeksAkhir = Math.min(indeksAwal + BARIS_PER_HALAMAN, totalData);

  // Menyusun laporan PDF dari data yang sedang tampil di layar.
  const buatLaporan = (): LaporanSpec => {
    const hitung = (status: StatusPembayaran) =>
      data.filter((item) => item.status === status).length;
    const totalNominal = data.reduce(
      (total, item) => total + item.nominalPembayaran,
      0
    );

    return {
      judul: "LAPORAN PEMBAYARAN PENSIUN PEGAWAI",
      periode: `${daftarBulan[bulan - 1]} ${tahun}`,
      filter: keywordAktif.trim()
        ? [{ label: "Pencarian", nilai: keywordAktif.trim() }]
        : [],
      ringkasan: [
        { label: "Jumlah Pegawai Pensiun", nilai: `${formatAngka(data.length)} orang` },
        { label: "Sudah Dibayar", nilai: `${formatAngka(hitung("SUDAH_DIBAYAR"))} orang` },
        { label: "Siap Bayar", nilai: `${formatAngka(hitung("SIAP_BAYAR"))} orang` },
        { label: "Gagal", nilai: `${formatAngka(hitung("GAGAL"))} orang` },
      ],
      kolom: [
        { judul: "No", lebar: 5, rata: "center" },
        { judul: "NIP", lebar: 20 },
        { judul: "Nama Pegawai", lebar: 28 },
        { judul: "Golongan Terakhir", lebar: 13 },
        { judul: "Tgl Pensiun", lebar: 13 },
        { judul: "Bank Mitra", lebar: 15 },
        { judul: "No. Rekening", lebar: 17 },
        { judul: "Nominal Pembayaran", lebar: 19, rata: "right" },
        { judul: "Status", lebar: 14, rata: "center" },
      ],
      baris: data.map((item, index) => [
        String(index + 1),
        item.nip,
        item.nama,
        item.golongan,
        formatTanggal(item.tanggalPensiun),
        item.namaBank,
        item.noRekening,
        formatRupiah(item.nominalPembayaran),
        labelStatus(item.status),
      ]),
      total: {
        label: "Total pembayaran",
        spanKolom: 7,
        nilai: [formatRupiah(totalNominal), ""],
      },
      namaFile: `Laporan-Pembayaran-Pensiun-${tahun}-${String(bulan).padStart(2, "0")}`,
    };
  };

  const th = "px-4 py-3.5 font-semibold";
  const nominalModal = Number(nominalBaru);

  return (
    <div className="space-y-6 print-page">
      {/* JUDUL HALAMAN */}
      <section className="print:hidden">
        <h1 className="text-3xl font-bold tracking-tight text-[#0a2458]">
          Pembayaran Pensiun
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Rekap pembayaran pensiun kepada pegawai yang telah
          mencapai BUP (58 Tahun).
        </p>
      </section>

      {/* PESAN */}
      {pesan && (
        <div
          role="status"
          className="print:hidden rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          {pesan}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="print:hidden rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* KARTU RINGKASAN */}
      <section
        aria-busy={loading}
        className="print:hidden grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        <KartuRingkasan
          judul="Total Pegawai Pensiun"
          nilai={formatAngka(totalPegawai)}
          keterangan="Pegawai yang memiliki transaksi pada periode ini"
          ikon={Users}
          warna="bg-blue-100 text-blue-600"
          loading={loading}
        />
        <KartuRingkasan
          judul="Total Pembayaran Periode Ini"
          nilai={formatRupiah(totalPembayaran)}
          keterangan="Akumulasi nominal pembayaran pensiun"
          ikon={Banknote}
          warna="bg-violet-100 text-violet-600"
          loading={loading}
        />
      </section>

      {/* FILTER */}
      <section
        aria-label="Filter data pembayaran"
        className={`print:hidden ${gayaKartu} p-5`}
      >
        <div className="flex flex-wrap items-end gap-x-4 gap-y-4">
          <div className="flex items-end gap-2">
            <FieldSelect
              id="filter-bulan"
              label="Periode"
              value={bulan}
              onChange={(nilai) => {
                setBulan(Number(nilai));
                setHalaman(1);
              }}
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
              onChange={(nilai) => {
                setTahun(Number(nilai));
                setHalaman(1);
              }}
              className="w-28"
            >
              {Array.from(
                { length: 21 },
                (_, index) => 2020 + index
              ).map((nilai) => (
                <option key={nilai} value={nilai}>
                  {nilai}
                </option>
              ))}
            </FieldSelect>
          </div>

          <form onSubmit={cariData} className="flex min-w-[260px] flex-1 items-end gap-2">
            <div className="min-w-0 flex-1">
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

            <button
              type="submit"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
            >
              Cari
            </button>
          </form>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={prosesPembayaran}
              disabled={memproses}
              className="rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-900/20 transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {memproses ? "Memproses..." : "Proses"}
            </button>

            <button
              type="button"
              onClick={resetFilter}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
            >
              <RotateCcw size={15} aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>
      </section>

      {/* TABEL PEMBAYARAN */}
      <section className={`${gayaKartu} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[#0a2458]">
              Data Pembayaran Pensiun Pegawai
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Periode {daftarBulan[bulan - 1]} {tahun}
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
                <th scope="col" className={th}>Golongan Terakhir</th>
                <th scope="col" className={th}>Tgl Pensiun</th>
                <th scope="col" className={th}>No. Rekening (Bank Mitra)</th>
                <th scope="col" className={`${th} text-right`}>
                  Nominal Pembayaran
                </th>
                <th scope="col" className={th}>Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                    Memuat data pembayaran...
                  </td>
                </tr>
              ) : totalData === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-14 text-center">
                    <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                      <Users size={27} aria-hidden="true" />
                    </div>
                    <p className="font-semibold text-slate-700">
                      Belum ada data pembayaran
                    </p>
                    <p className="mt-1 text-sm text-slate-400">
                      Klik tombol Proses untuk membuat pembayaran
                      pensiun secara otomatis.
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
                      key={item.noBayar}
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

                      <td className="px-4 py-3.5 tabular-nums text-slate-600">
                        {formatTanggal(item.tanggalPensiun)}
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="tabular-nums text-slate-700">
                          {item.noRekening}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {item.namaBank}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-[#0a2458]">
                        {formatRupiah(item.nominalPembayaran)}
                      </td>

                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => bukaModal(item)}
                          title="Klik untuk mengubah status atau nominal"
                          aria-label={`Ubah pembayaran ${item.nama}, status ${labelStatus(item.status)}`}
                          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${warnaStatus(item.status)}`}
                        >
                          {item.status === "SUDAH_DIBAYAR" ? (
                            <CheckCircle2 size={14} aria-hidden="true" />
                          ) : item.status === "GAGAL" ? (
                            <X size={14} aria-hidden="true" />
                          ) : (
                            <Clock3 size={14} aria-hidden="true" />
                          )}
                          {labelStatus(item.status)}
                          <Pencil size={12} aria-hidden="true" className="opacity-60 print:hidden" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50 font-bold text-[#0a2458]">
                <td colSpan={6} className="px-4 py-3.5 text-right">
                  Total pembayaran seluruh data
                </td>
                <td className="px-4 py-3.5 text-right tabular-nums">
                  {formatRupiah(totalNominalDitampilkan)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Info jumlah data + navigasi halaman */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4">
          <p className="text-xs text-slate-500" aria-live="polite">
            {loading
              ? "Memuat data..."
              : totalData > 0
              ? `Menampilkan ${formatAngka(indeksAwal + 1)} - ${formatAngka(
                  indeksAkhir
                )} dari ${formatAngka(totalData)} data pada periode ${
                  daftarBulan[bulan - 1]
                } ${tahun}`
              : "Tidak ada data yang ditampilkan."}
          </p>

          {!loading && totalData > BARIS_PER_HALAMAN && (
            <Pagination
              halaman={halamanAktif}
              totalHalaman={totalHalaman}
              onChange={setHalaman}
            />
          )}
        </div>
      </section>

      {/* MODAL EDIT STATUS DAN NOMINAL */}
      {modalTerbuka && pembayaranDipilih && (
        <div className="print:hidden fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Tutup modal"
            tabIndex={-1}
            onClick={() => setModalTerbuka(false)}
            className="absolute inset-0 bg-slate-950/50"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="judul-modal"
            className="relative w-full max-w-lg rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2
                  id="judul-modal"
                  className="text-lg font-semibold text-[#0a2458]"
                >
                  Update Pembayaran Pensiun
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {pembayaranDipilih.nama} - {pembayaranDipilih.nip}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalTerbuka(false)}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                aria-label="Tutup modal"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <FieldSelect
                id="modal-status"
                label="Status Pembayaran"
                value={statusBaru}
                autoFocus
                onChange={(nilai) =>
                  setStatusBaru(nilai as StatusPembayaran)
                }
              >
                <option value="SIAP_BAYAR">Siap Bayar</option>
                <option value="SUDAH_DIBAYAR">Sudah Dibayar</option>
                <option value="GAGAL">Gagal</option>
              </FieldSelect>

              <div>
                <label
                  htmlFor="modal-nominal"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  Nominal Pembayaran (Rp)
                </label>

                <input
                  id="modal-nominal"
                  type="number"
                  min="0"
                  step="1"
                  value={nominalBaru}
                  onChange={(e) => setNominalBaru(e.target.value)}
                  className={`${gayaInput} px-3.5 tabular-nums`}
                />
                <p className="mt-1.5 text-xs text-slate-400">
                  {nominalBaru !== "" && Number.isFinite(nominalModal) && nominalModal >= 0
                    ? `Setara ${formatRupiah(nominalModal)}. `
                    : ""}
                  Nominal dapat disesuaikan berdasarkan ketentuan instansi.
                </p>
              </div>

              <div className="flex items-center gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
                <CalendarDays size={17} aria-hidden="true" />
                Periode {daftarBulan[bulan - 1]} {tahun}
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 px-5 py-4">
              <button
                type="button"
                onClick={() => setModalTerbuka(false)}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
              >
                Batal
              </button>

              <button
                type="button"
                onClick={simpanPerubahan}
                disabled={loading}
                className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-900/20 transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}