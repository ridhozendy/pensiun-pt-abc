-- CreateIndex
CREATE INDEX "setoran_iuran_periode_tahun_periode_bulan_idx" ON "setoran_iuran"("periode_tahun", "periode_bulan");

-- CreateIndex
CREATE INDEX "sisa_masa_kerja_periode_tahun_periode_bulan_idx" ON "sisa_masa_kerja"("periode_tahun", "periode_bulan");
