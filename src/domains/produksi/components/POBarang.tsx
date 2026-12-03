"use client";

import { POBarangScreen } from "@/domains/purchasing/components/POBarang";
import { poBarangPath } from "../paths";

export default function POBarang() {
  return <POBarangScreen readOnly basePath={poBarangPath} />;
}
