"use client";

import { useState } from "react";
import { LoaderCircle, Printer } from "lucide-react";

import type { LaporanSpec } from "../../../src/lib/laporan/buat-pdf";

type Props = {
  /** Menyusun isi laporan dari data yang sedang tampil di halaman. */
  buatLaporan: () => LaporanSpec;
  disabled?: boolean;
};

// Mengambil nama pengguna yang sedang login untuk dicantumkan di footer laporan.
async function ambilPengguna(): Promise<string | undefined> {
  try {
    const response = await fetch("/api/auth/me", { cache: "no-store" });
    if (!response.ok) return undefined;

    const hasil = await response.json();
    return typeof hasil.username === "string" ? hasil.username : undefined;
  } catch {
    return undefined;
  }
}

export default function PrintButton({ buatLaporan, disabled = false }: Props) {
  const [memproses, setMemproses] = useState(false);
  const [error, setError] = useState("");

  async function handleCetak() {
    if (memproses) return;

    setMemproses(true);
    setError("");

    // Tab dibuka lebih dulu (saat klik) agar tidak diblokir pop-up blocker.
    const tab = window.open("", "_blank");

    if (tab) {
      tab.document.title = "Menyiapkan laporan...";
      tab.document.body.style.cssText =
        "margin:0;height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;color:#475569";
      tab.document.body.textContent = "Menyiapkan laporan PDF...";
    }

    try {
      // Data diambil saat tombol diklik, sesuai yang tampil di layar.
      const spec = buatLaporan();

      // Library PDF baru dimuat saat dibutuhkan agar halaman tetap ringan.
      const [{ buatLaporanPdf }, pengguna] = await Promise.all([
        import("../../../src/lib/laporan/buat-pdf"),
        ambilPengguna(),
      ]);

      const doc = buatLaporanPdf(spec, { pengguna });
      const url = URL.createObjectURL(doc.output("blob"));

      if (tab && !tab.closed) {
        // Tampil di penampil PDF browser: bisa dicetak atau disimpan dari sana.
        tab.location.href = url;
      } else {
        // Tab ditutup atau diblokir: unduh langsung sebagai file.
        doc.save(`${spec.namaFile}.pdf`);
      }

      setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
    } catch (err) {
      console.error("Gagal membuat laporan:", err);
      tab?.close();
      setError("Gagal membuat laporan PDF. Silakan coba lagi.");
    } finally {
      setMemproses(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5 print:hidden">
      <button
        type="button"
        onClick={handleCetak}
        disabled={disabled || memproses}
        aria-busy={memproses}
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-green-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-green-900/20 transition hover:bg-green-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-200 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {memproses ? (
          <LoaderCircle
            size={17}
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
          />
        ) : (
          <Printer size={17} aria-hidden="true" />
        )}
        {memproses ? "Menyiapkan..." : "Cetak Laporan (PDF)"}
      </button>

      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}