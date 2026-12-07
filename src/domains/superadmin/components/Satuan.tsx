"use client";

import { createItemUnit, deleteItemUnit, renameItemUnit, listItemUnitsPage } from "@/domains/inventory/api";
import MasterLookup from "./MasterLookup";

const config = { title: "SATUAN BARANG", singular: "Satuan", example: "Lembar", maxLength: 50, list: listItemUnitsPage, create: createItemUnit, rename: renameItemUnit, remove: deleteItemUnit };

export default function Satuan() {
  return <MasterLookup config={config} />;
}
