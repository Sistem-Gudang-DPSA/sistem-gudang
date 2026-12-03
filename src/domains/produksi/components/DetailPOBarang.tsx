"use client";

import { DetailPOBarangScreen } from "@/domains/purchasing/components/DetailPOBarang";
import { poBarangPath } from "../paths";

export default function DetailPOBarang() {
  return <DetailPOBarangScreen readOnly backPath={poBarangPath} />;
}
