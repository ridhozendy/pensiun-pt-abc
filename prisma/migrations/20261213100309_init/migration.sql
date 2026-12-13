-- CreateEnum
CREATE TYPE "status_pegawai" AS ENUM ('AKTIF', 'PENSIUN');

-- CreateEnum
CREATE TYPE "status_pembayaran" AS ENUM ('SIAP_BAYAR', 'SUDAH_DIBAYAR', 'GAGAL');

-- CreateEnum
CREATE TYPE "status_setoran" AS ENUM ('DRAFT', 'SIAP_DISETORE', 'SUDAH_DISETORE');

-- CreateEnum
CREATE TYPE "role_user" AS ENUM ('ADMIN', 'PETUGAS');

-- CreateTable
CREATE TABLE "users" (
    "id_user" SERIAL NOT NULL,
    "username" VARCHAR(30) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "nama_lengkap" VARCHAR(100) NOT NULL,
    "jabatan" VARCHAR(60) DEFAULT 'Bagian Pensiun',
    "role" "role_user" NOT NULL DEFAULT 'PETUGAS',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id_user")
);

-- CreateTable
CREATE TABLE "golongan" (
    "kode_golongan" VARCHAR(10) NOT NULL,
    "nama_pangkat" VARCHAR(50) NOT NULL,
    "gaji_pokok" DECIMAL(15,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "golongan_pkey" PRIMARY KEY ("kode_golongan")
);

-- CreateTable
CREATE TABLE "divisi" (
    "kode_divisi" VARCHAR(5) NOT NULL,
    "nama_divisi" VARCHAR(50) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "divisi_pkey" PRIMARY KEY ("kode_divisi")
);

-- CreateTable
CREATE TABLE "bank" (
    "kode_bank" VARCHAR(5) NOT NULL,
    "nama_bank" VARCHAR(50) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bank_pkey" PRIMARY KEY ("kode_bank")
);

-- CreateTable
CREATE TABLE "pegawai" (
    "nip" VARCHAR(18) NOT NULL,
    "nama_pegawai" VARCHAR(100) NOT NULL,
    "tgl_lahir" DATE NOT NULL,
    "tgl_masuk" DATE NOT NULL,
    "no_sk_kerja" VARCHAR(40) NOT NULL,
    "kode_golongan" VARCHAR(10) NOT NULL,
    "kode_divisi" VARCHAR(5) NOT NULL,
    "kode_bank" VARCHAR(5) NOT NULL,
    "no_rekening" VARCHAR(30) NOT NULL,
    "status_pegawai" "status_pegawai" NOT NULL DEFAULT 'AKTIF',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pegawai_pkey" PRIMARY KEY ("nip")
);

-- CreateTable
CREATE TABLE "sisa_masa_kerja" (
    "no_sisa" VARCHAR(30) NOT NULL,
    "nip" VARCHAR(18) NOT NULL,
    "tgl_sisa" DATE NOT NULL,
    "periode_bulan" SMALLINT NOT NULL,
    "periode_tahun" SMALLINT NOT NULL,
    "usia_saat_ini" INTEGER NOT NULL,
    "sisa_masa_kerja" INTEGER NOT NULL,
    "status_kerja" "status_pegawai" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sisa_masa_kerja_pkey" PRIMARY KEY ("no_sisa")
);

-- CreateTable
CREATE TABLE "dana_pensiun" (
    "no_dana" VARCHAR(30) NOT NULL,
    "no_sisa" VARCHAR(30) NOT NULL,
    "tgl_dana" DATE NOT NULL,
    "gaji_dasar" DECIMAL(15,2) NOT NULL,
    "sisa_masa_kerja" INTEGER NOT NULL,
    "jumlah_dana" DECIMAL(15,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dana_pensiun_pkey" PRIMARY KEY ("no_dana")
);

-- CreateTable
CREATE TABLE "potongan_subsidi" (
    "no_potsub" VARCHAR(30) NOT NULL,
    "no_dana" VARCHAR(30) NOT NULL,
    "id_setoran" VARCHAR(30),
    "potongan" DECIMAL(15,2) NOT NULL,
    "subsidi" DECIMAL(15,2) NOT NULL,
    "total_iuran" DECIMAL(15,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "potongan_subsidi_pkey" PRIMARY KEY ("no_potsub")
);

-- CreateTable
CREATE TABLE "setoran_iuran" (
    "id_setoran" VARCHAR(30) NOT NULL,
    "kode_bank" VARCHAR(5) NOT NULL,
    "periode_bulan" SMALLINT NOT NULL,
    "periode_tahun" SMALLINT NOT NULL,
    "total_potongan" DECIMAL(15,2) NOT NULL,
    "total_subsidi" DECIMAL(15,2) NOT NULL,
    "total_setoran" DECIMAL(15,2) NOT NULL,
    "status_setoran" "status_setoran" NOT NULL DEFAULT 'DRAFT',
    "tgl_setoran" DATE,
    "id_user" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "setoran_iuran_pkey" PRIMARY KEY ("id_setoran")
);

-- CreateTable
CREATE TABLE "pembayaran_pensiun" (
    "no_bayar" VARCHAR(30) NOT NULL,
    "nip" VARCHAR(18) NOT NULL,
    "tgl_bayar" DATE,
    "periode_bulan" SMALLINT NOT NULL,
    "periode_tahun" SMALLINT NOT NULL,
    "nominal_pembayaran" DECIMAL(15,2) NOT NULL,
    "status_bayar" "status_pembayaran" NOT NULL DEFAULT 'SIAP_BAYAR',
    "id_user" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pembayaran_pensiun_pkey" PRIMARY KEY ("no_bayar")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE INDEX "pegawai_nama_pegawai_idx" ON "pegawai"("nama_pegawai");

-- CreateIndex
CREATE INDEX "pegawai_status_pegawai_idx" ON "pegawai"("status_pegawai");

-- CreateIndex
CREATE INDEX "sisa_masa_kerja_status_kerja_idx" ON "sisa_masa_kerja"("status_kerja");

-- CreateIndex
CREATE UNIQUE INDEX "sisa_masa_kerja_nip_periode_bulan_periode_tahun_key" ON "sisa_masa_kerja"("nip", "periode_bulan", "periode_tahun");

-- CreateIndex
CREATE UNIQUE INDEX "dana_pensiun_no_sisa_key" ON "dana_pensiun"("no_sisa");

-- CreateIndex
CREATE UNIQUE INDEX "potongan_subsidi_no_dana_key" ON "potongan_subsidi"("no_dana");

-- CreateIndex
CREATE INDEX "potongan_subsidi_id_setoran_idx" ON "potongan_subsidi"("id_setoran");

-- CreateIndex
CREATE UNIQUE INDEX "setoran_iuran_kode_bank_periode_bulan_periode_tahun_key" ON "setoran_iuran"("kode_bank", "periode_bulan", "periode_tahun");

-- CreateIndex
CREATE INDEX "pembayaran_pensiun_status_bayar_idx" ON "pembayaran_pensiun"("status_bayar");

-- CreateIndex
CREATE UNIQUE INDEX "pembayaran_pensiun_nip_periode_bulan_periode_tahun_key" ON "pembayaran_pensiun"("nip", "periode_bulan", "periode_tahun");

-- AddForeignKey
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_kode_golongan_fkey" FOREIGN KEY ("kode_golongan") REFERENCES "golongan"("kode_golongan") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_kode_divisi_fkey" FOREIGN KEY ("kode_divisi") REFERENCES "divisi"("kode_divisi") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_kode_bank_fkey" FOREIGN KEY ("kode_bank") REFERENCES "bank"("kode_bank") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sisa_masa_kerja" ADD CONSTRAINT "sisa_masa_kerja_nip_fkey" FOREIGN KEY ("nip") REFERENCES "pegawai"("nip") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dana_pensiun" ADD CONSTRAINT "dana_pensiun_no_sisa_fkey" FOREIGN KEY ("no_sisa") REFERENCES "sisa_masa_kerja"("no_sisa") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "potongan_subsidi" ADD CONSTRAINT "potongan_subsidi_no_dana_fkey" FOREIGN KEY ("no_dana") REFERENCES "dana_pensiun"("no_dana") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "potongan_subsidi" ADD CONSTRAINT "potongan_subsidi_id_setoran_fkey" FOREIGN KEY ("id_setoran") REFERENCES "setoran_iuran"("id_setoran") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "setoran_iuran" ADD CONSTRAINT "setoran_iuran_kode_bank_fkey" FOREIGN KEY ("kode_bank") REFERENCES "bank"("kode_bank") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "setoran_iuran" ADD CONSTRAINT "setoran_iuran_id_user_fkey" FOREIGN KEY ("id_user") REFERENCES "users"("id_user") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pembayaran_pensiun" ADD CONSTRAINT "pembayaran_pensiun_nip_fkey" FOREIGN KEY ("nip") REFERENCES "pegawai"("nip") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pembayaran_pensiun" ADD CONSTRAINT "pembayaran_pensiun_id_user_fkey" FOREIGN KEY ("id_user") REFERENCES "users"("id_user") ON DELETE RESTRICT ON UPDATE CASCADE;
