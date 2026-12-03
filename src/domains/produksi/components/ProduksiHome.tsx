import { redirect } from "next/navigation";

export default function ProduksiHome() {
  redirect("/dashboard/produksi/master/data-barang");
}
