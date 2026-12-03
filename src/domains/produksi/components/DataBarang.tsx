"use client";

import { useCan } from "@/domains/auth/user-context";
import { DataBarangScreen } from "@/domains/keuangan/components/DataBarang";

export default function DataBarang() {
  const canView = useCan("item.view");
  if (!canView) return <p role="alert">Anda tidak memiliki izin untuk melihat Data Barang.</p>;
  return <DataBarangScreen exportFilename="Data_Barang_Produksi.csv" description="Lihat master data barang dan stok inventaris gudang." />;
}
