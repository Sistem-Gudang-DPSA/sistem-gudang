"use client";

import { useState } from "react";
import { useCan } from "@/domains/auth/user-context";
import type { ItemListRow } from "@/domains/inventory/types";
import { DataBarangReport } from "@/domains/keuangan/components/DataBarang";
import ActionIcon from "@/shared/components/ActionIcon";
import DetailBarangModal from "./DetailBarangModal";

export default function DataBarang() {
  const canView = useCan("item.view");
  const [detail, setDetail] = useState<ItemListRow | null>(null);
  if (!canView) return <p role="alert">Anda tidak memiliki izin untuk melihat Data Barang.</p>;
  return (
    <>
      <DataBarangReport
        showPrice={false}
        rowActions={(item) => (
          <div className="flex justify-center">
            <button type="button" aria-label={`Lihat Detail ${item.name}`} onClick={() => setDetail(item)} className="flex h-10 items-center gap-2 rounded-lg px-2 text-sm font-medium text-gray-600 hover:bg-blue-100">
              <ActionIcon action="detail" /> Detail
            </button>
          </div>
        )}
      />
      {detail && <DetailBarangModal item={detail} onClose={() => setDetail(null)} />}
    </>
  );
}
