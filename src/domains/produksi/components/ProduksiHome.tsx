"use client";

import { redirect } from "next/navigation";
import { useCan, useCanAny } from "@/domains/auth/user-context";
import { permintaanBarangPath } from "../paths";
import { PERMINTAAN_BARANG_ENABLED } from "../features";

export default function ProduksiHome() {
  const canViewItems = useCan("item.view");
  const canViewPo = useCan("purchase-order.view");
  const canViewRequests = useCanAny("material-request.view", "material-request.create");
  if (canViewItems) redirect("/dashboard/produksi/master/data-barang");
  if (canViewPo) redirect("/dashboard/produksi/transaksi/po-barang");
  if (PERMINTAAN_BARANG_ENABLED && canViewRequests) redirect(permintaanBarangPath);
  return <p role="alert">Anda tidak memiliki izin untuk melihat menu Produksi.</p>;
}
