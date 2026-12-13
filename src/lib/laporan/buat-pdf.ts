import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

import { PROFIL_PERUSAHAAN, WARNA_LAPORAN } from "./config";

/* =========================================
   TIPE DATA LAPORAN
========================================= */

export type KolomLaporan = {
  /** Judul kolom pada header tabel */
  judul: string;
  /** Lebar relatif kolom (dibandingkan kolom lain) */
  lebar: number;
  /** Perataan isi kolom. Bawaan: kiri */
  rata?: "left" | "center" | "right";
};

export type LaporanSpec = {
  /** Judul laporan, contoh: "LAPORAN SISA MASA KERJA PEGAWAI" */
  judul: string;
  /** Periode laporan, contoh: "Januari 2026" */
  periode: string;
  /** Filter yang sedang dipakai (tampil di kotak informasi sebelah kiri) */
  filter?: { label: string; nilai: string }[];
  /** Ringkasan angka (tampil di kotak informasi sebelah kanan) */
  ringkasan?: { label: string; nilai: string }[];
  kolom: KolomLaporan[];
  baris: string[][];
  /**
   * Baris total di akhir tabel. `label` menempati `spanKolom` kolom pertama,
   * `nilai` mengisi sisa kolom (panjangnya = jumlah kolom - spanKolom).
   */
  total?: { label: string; spanKolom: number; nilai: string[] };
  /** Nama file tanpa ekstensi, contoh: "Laporan-Sisa-Masa-Kerja-2026-01" */
  namaFile: string;
  /** Orientasi kertas A4. Bawaan: landscape */
  orientasi?: "landscape" | "portrait";
};

export type KonteksCetak = {
  /** Nama pengguna yang mencetak (tampil di footer) */
  pengguna?: string;
  /** Waktu cetak. Bawaan: sekarang */
  waktu?: Date;
};

/* =========================================
   KONSTANTA TATA LETAK (satuan: mm)
========================================= */

const MARGIN = 15;
const MARGIN_BAWAH = 20;
const MARGIN_ATAS_LANJUTAN = 26;
const TINGGI_TANDA_TANGAN = 36; // tinggi blok tanda tangan
const JARAK_TANDA_TANGAN = 10; // jarak antara tabel dan blok tanda tangan
// Jika tanda tangan tidak muat di halaman terakhir, sekian baris terakhir
// tabel dipindah ke halaman baru bersama tanda tangan (agar tidak sendirian).
const BARIS_PENYERTA = 3;

/* =========================================
   FUNGSI BANTU
========================================= */

// Hapus spasi khusus (NBSP) hasil Intl agar tampil normal di PDF
const bersihkan = (teks: string) => teks.replace(/[\u00A0\u202F]/g, " ");

function formatWaktuIndonesia(waktu: Date) {
  const tanggal = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(waktu);

  const jam = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(waktu);

  return { tanggal: bersihkan(tanggal), jam: bersihkan(jam) };
}

// Potong teks yang terlalu panjang agar tidak keluar dari kotak
function potong(doc: jsPDF, teks: string, lebarMaks: number) {
  if (doc.getTextWidth(teks) <= lebarMaks) return teks;

  let hasil = teks;
  while (hasil.length > 1 && doc.getTextWidth(`${hasil}...`) > lebarMaks) {
    hasil = hasil.slice(0, -1);
  }
  return `${hasil.trimEnd()}...`;
}

/** Logo gedung berpilar (sama dengan logo aplikasi), digambar sebagai vektor. */
function gambarLogo(doc: jsPDF, x: number, y: number, ukuran: number) {
  const s = ukuran / 64;
  const [r, g, b] = WARNA_LAPORAN.navy;

  doc.setFillColor(r, g, b);

  // Atap segitiga
  doc.triangle(
    x + 32 * s, y + 8 * s,
    x + 8 * s, y + 22 * s,
    x + 56 * s, y + 22 * s,
    "F"
  );

  // Balok di atas pilar
  doc.rect(x + 9 * s, y + 24 * s, 46 * s, 3.5 * s, "F");

  // Lima pilar
  [14, 23, 32, 41, 50].forEach((px) => {
    doc.rect(x + (px - 2) * s, y + 30 * s, 4 * s, 18 * s, "F");
  });

  // Dasar bangunan
  doc.rect(x + 9 * s, y + 50 * s, 46 * s, 3.5 * s, "F");
  doc.rect(x + 5 * s, y + 55 * s, 54 * s, 3.5 * s, "F");
}

/* =========================================
   BAGIAN-BAGIAN HALAMAN
========================================= */

/** Kop surat di halaman pertama. Mengembalikan posisi Y berikutnya. */
function gambarKop(doc: jsPDF, lebarHalaman: number) {
  const [r, g, b] = WARNA_LAPORAN.navy;
  const tengah = lebarHalaman / 2;

  gambarLogo(doc, MARGIN, 11, 22);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(r, g, b);
  doc.text(PROFIL_PERUSAHAAN.nama, tengah, 19, { align: "center" });

  doc.setFontSize(10.5);
  doc.setTextColor(20, 20, 20);
  doc.text(PROFIL_PERUSAHAAN.unit, tengah, 25, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...WARNA_LAPORAN.teksRedup);
  doc.text(PROFIL_PERUSAHAAN.alamat, tengah, 30, { align: "center" });
  doc.text(PROFIL_PERUSAHAAN.kontak, tengah, 34, { align: "center" });

  // Garis ganda khas kop surat: tebal di atas, tipis di bawah
  doc.setDrawColor(r, g, b);
  doc.setLineWidth(1.1);
  doc.line(MARGIN, 38.5, lebarHalaman - MARGIN, 38.5);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, 40.3, lebarHalaman - MARGIN, 40.3);

  return 40.3;
}

/** Judul dan periode laporan. Mengembalikan posisi Y berikutnya. */
function gambarJudul(
  doc: jsPDF,
  spec: LaporanSpec,
  lebarHalaman: number,
  yAwal: number
) {
  const tengah = lebarHalaman / 2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 15, 15);
  doc.text(spec.judul, tengah, yAwal + 9, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Periode ${spec.periode}`, tengah, yAwal + 15, { align: "center" });

  return yAwal + 21;
}

/** Kotak informasi: filter di kiri, ringkasan di kanan. Mengembalikan Y bawah kotak. */
function gambarKotakInfo(
  doc: jsPDF,
  spec: LaporanSpec,
  lebarHalaman: number,
  yAwal: number
) {
  const kiri = [
    { label: "Periode", nilai: spec.periode },
    ...(spec.filter ?? []),
  ];
  const kanan = spec.ringkasan ?? [];

  const jumlahBaris = Math.max(kiri.length, kanan.length);
  const tinggiBaris = 5;
  const padding = 3.5;
  const tinggi = padding * 2 + jumlahBaris * tinggiBaris - 1;
  const lebar = lebarHalaman - MARGIN * 2;
  const tengah = MARGIN + lebar / 2;

  doc.setFillColor(...WARNA_LAPORAN.kotakInfo);
  doc.setDrawColor(...WARNA_LAPORAN.garis);
  doc.setLineWidth(0.25);
  doc.roundedRect(MARGIN, yAwal, lebar, tinggi, 1.5, 1.5, "FD");

  const gambarKolom = (
    daftar: { label: string; nilai: string }[],
    x: number,
    lebarKolom: number
  ) => {
    const lebarLabel = 38;

    daftar.forEach((item, i) => {
      const y = yAwal + padding + 3.2 + i * tinggiBaris;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...WARNA_LAPORAN.teksRedup);
      doc.text(item.label, x, y);
      doc.text(":", x + lebarLabel, y);

      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 15, 15);
      doc.text(
        potong(doc, bersihkan(item.nilai), lebarKolom - lebarLabel - 4),
        x + lebarLabel + 3,
        y
      );
    });
  };

  gambarKolom(kiri, MARGIN + 4, lebar / 2 - 6);
  gambarKolom(kanan, tengah + 4, lebar / 2 - 6);

  return yAwal + tinggi;
}

/** Header ringkas di halaman lanjutan (halaman 2 dan seterusnya). */
function gambarHeaderLanjutan(
  doc: jsPDF,
  spec: LaporanSpec,
  lebarHalaman: number
) {
  const [r, g, b] = WARNA_LAPORAN.navy;

  gambarLogo(doc, MARGIN, 8, 10);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(r, g, b);
  doc.text(
    `${PROFIL_PERUSAHAAN.nama} - ${PROFIL_PERUSAHAAN.unit}`,
    MARGIN + 13,
    12.2
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...WARNA_LAPORAN.teksRedup);
  doc.text(`${spec.judul} - Periode ${spec.periode}`, MARGIN + 13, 16.6);

  doc.setDrawColor(r, g, b);
  doc.setLineWidth(0.5);
  doc.line(MARGIN, 20.5, lebarHalaman - MARGIN, 20.5);
}

/** Blok tanda tangan di akhir laporan. */
function gambarTandaTangan(
  doc: jsPDF,
  lebarHalaman: number,
  yAwal: number,
  tanggalCetak: string
) {
  const lebarBlok = 70;
  const xKiri = MARGIN + 18;
  const xKanan = lebarHalaman - MARGIN - 18 - lebarBlok;
  const { mengetahui, petugas } = PROFIL_PERUSAHAAN.penandatangan;

  doc.setTextColor(15, 15, 15);
  doc.setFontSize(10);

  // Kota dan tanggal (di atas blok kanan)
  doc.setFont("helvetica", "normal");
  doc.text(
    `${PROFIL_PERUSAHAAN.kota}, ${tanggalCetak}`,
    xKanan + lebarBlok / 2,
    yAwal,
    { align: "center" }
  );

  const blok = (
    x: number,
    sapaan: string,
    jabatan: string,
    nama: string
  ) => {
    const tengah = x + lebarBlok / 2;

    doc.setFont("helvetica", "normal");
    doc.text(sapaan, tengah, yAwal + 6, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.text(jabatan, tengah, yAwal + 11, { align: "center" });

    const yNama = yAwal + 11 + 22;

    if (nama) {
      doc.text(nama, tengah, yNama, { align: "center" });
      const lebarNama = doc.getTextWidth(nama);
      doc.setLineWidth(0.3);
      doc.setDrawColor(15, 15, 15);
      doc.line(tengah - lebarNama / 2, yNama + 1, tengah + lebarNama / 2, yNama + 1);
    } else {
      doc.setFont("helvetica", "normal");
      doc.text("(................................)", tengah, yNama, {
        align: "center",
      });
    }
  };

  blok(xKiri, "Mengetahui,", mengetahui.jabatan, mengetahui.nama);
  blok(xKanan, "Dibuat oleh,", petugas.jabatan, petugas.nama);
}

/** Footer di setiap halaman: waktu cetak, pencetak, dan nomor halaman. */
function gambarFooter(
  doc: jsPDF,
  lebarHalaman: number,
  tinggiHalaman: number,
  konteks: { tanggal: string; jam: string; pengguna?: string }
) {
  const total = doc.getNumberOfPages();
  const yGaris = tinggiHalaman - 14;

  for (let i = 1; i <= total; i++) {
    doc.setPage(i);

    doc.setDrawColor(...WARNA_LAPORAN.garis);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, yGaris, lebarHalaman - MARGIN, yGaris);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...WARNA_LAPORAN.teksRedup);

    const pencetak = konteks.pengguna ? ` oleh ${konteks.pengguna}` : "";
    doc.text(
      `Dicetak pada ${konteks.tanggal}, ${konteks.jam} WIB${pencetak}`,
      MARGIN,
      yGaris + 4.5
    );
    doc.text(
      `Dokumen ini dihasilkan oleh ${PROFIL_PERUSAHAAN.namaSistem} ${PROFIL_PERUSAHAAN.nama}.`,
      MARGIN,
      yGaris + 8.5
    );

    doc.setFont("helvetica", "bold");
    doc.text(`Halaman ${i} dari ${total}`, lebarHalaman - MARGIN, yGaris + 4.5, {
      align: "right",
    });
  }
}

/* =========================================
   FUNGSI UTAMA
========================================= */

/** Menggambar tabel data. Mengembalikan posisi Y di bawah tabel. */
function gambarTabel(
  doc: jsPDF,
  spec: LaporanSpec,
  lebarHalaman: number,
  baris: string[][],
  startY: number,
  denganTotal: boolean
) {
  const lebarTersedia = lebarHalaman - MARGIN * 2;
  const jumlahBobot = spec.kolom.reduce((sum, k) => sum + k.lebar, 0);

  const columnStyles = Object.fromEntries(
    spec.kolom.map((k, i) => [
      i,
      {
        cellWidth: (k.lebar / jumlahBobot) * lebarTersedia,
        halign: k.rata ?? "left",
      },
    ])
  );

  const foot =
    denganTotal && spec.total
      ? [
          [
            {
              content: bersihkan(spec.total.label),
              colSpan: spec.total.spanKolom,
              styles: { halign: "right" as const },
            },
            ...spec.total.nilai.map((nilai, i) => ({
              content: bersihkan(nilai),
              styles: {
                halign: spec.kolom[spec.total!.spanKolom + i]?.rata ?? "left",
              },
            })),
          ],
        ]
      : undefined;

  autoTable(doc, {
    startY,
    head: [spec.kolom.map((k) => k.judul)],
    body: baris.map((b) => b.map(bersihkan)),
    foot,
    showHead: "everyPage",
    showFoot: foot ? "lastPage" : "never",
    theme: "grid",
    rowPageBreak: "avoid",
    margin: {
      left: MARGIN,
      right: MARGIN,
      top: MARGIN_ATAS_LANJUTAN,
      bottom: MARGIN_BAWAH,
    },
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: { top: 2.2, bottom: 2.2, left: 2.2, right: 2.2 },
      lineColor: WARNA_LAPORAN.garis,
      lineWidth: 0.2,
      textColor: [25, 25, 25],
      valign: "middle",
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: WARNA_LAPORAN.navy,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      lineColor: WARNA_LAPORAN.navy,
    },
    footStyles: {
      fillColor: [226, 234, 248],
      textColor: WARNA_LAPORAN.navy,
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: WARNA_LAPORAN.barisSelang },
    columnStyles,
    didDrawPage: () => {
      const nomor = doc.getCurrentPageInfo().pageNumber;
      if (nomor > 1) gambarHeaderLanjutan(doc, spec, lebarHalaman);
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((doc as any).lastAutoTable?.finalY as number | undefined) ?? startY;
}

/**
 * Menyusun satu dokumen lengkap.
 * `pisahDi`: bila diisi, tabel dipecah pada indeks baris tersebut dan
 * bagian akhirnya dimulai di halaman baru (bersama tanda tangan).
 */
function susun(spec: LaporanSpec, konteks: KonteksCetak, pisahDi?: number) {
  const waktu = konteks.waktu ?? new Date();
  const { tanggal, jam } = formatWaktuIndonesia(waktu);

  const doc = new jsPDF({
    orientation: spec.orientasi ?? "landscape",
    unit: "mm",
    format: "a4",
  });

  const lebarHalaman = doc.internal.pageSize.getWidth();
  const tinggiHalaman = doc.internal.pageSize.getHeight();
  const batasBawah = tinggiHalaman - MARGIN_BAWAH;

  doc.setProperties({
    title: `${spec.judul} - Periode ${spec.periode}`,
    subject: spec.judul,
    author: PROFIL_PERUSAHAAN.nama,
    creator: `${PROFIL_PERUSAHAAN.nama} - ${PROFIL_PERUSAHAAN.unit}`,
  });

  /* Halaman pertama: kop, judul, informasi */
  let y = gambarKop(doc, lebarHalaman);
  y = gambarJudul(doc, spec, lebarHalaman, y);
  y = gambarKotakInfo(doc, spec, lebarHalaman, y);

  /* Tabel */
  let akhirTabel: number;

  if (pisahDi === undefined) {
    akhirTabel = gambarTabel(doc, spec, lebarHalaman, spec.baris, y + 6, true);
  } else {
    gambarTabel(doc, spec, lebarHalaman, spec.baris.slice(0, pisahDi), y + 6, false);
    doc.addPage();
    akhirTabel = gambarTabel(
      doc,
      spec,
      lebarHalaman,
      spec.baris.slice(pisahDi),
      MARGIN_ATAS_LANJUTAN,
      true
    );
  }

  /* Tanda tangan */
  let yTtd = akhirTabel + JARAK_TANDA_TANGAN;
  let tandaTanganHalamanBaru = false;

  if (yTtd + TINGGI_TANDA_TANGAN > batasBawah) {
    tandaTanganHalamanBaru = true;
    doc.addPage();
    gambarHeaderLanjutan(doc, spec, lebarHalaman);
    yTtd = MARGIN_ATAS_LANJUTAN + 6;
  }

  gambarTandaTangan(doc, lebarHalaman, yTtd, tanggal);

  /* Footer semua halaman */
  gambarFooter(doc, lebarHalaman, tinggiHalaman, {
    tanggal,
    jam,
    pengguna: konteks.pengguna,
  });

  return { doc, tandaTanganHalamanBaru };
}

export function buatLaporanPdf(spec: LaporanSpec, konteks: KonteksCetak = {}) {
  const percobaan = susun(spec, konteks);

  // Tanda tangan tidak boleh sendirian di halaman kosong:
  // pindahkan beberapa baris terakhir tabel bersamanya.
  if (percobaan.tandaTanganHalamanBaru && spec.baris.length > BARIS_PENYERTA) {
    return susun(spec, konteks, spec.baris.length - BARIS_PENYERTA).doc;
  }

  return percobaan.doc;
}