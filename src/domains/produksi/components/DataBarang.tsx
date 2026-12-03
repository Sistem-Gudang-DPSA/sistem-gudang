"use client";

import { useState } from "react";
import { useCan } from "@/domains/auth/user-context";
import type { ItemListRow } from "@/domains/inventory/types";
import { DataBarangReport } from "@/domains/keuangan/components/DataBarang";
import ActionIcon from "@/shared/components/ActionIcon";
import RowActions from "@/shared/components/RowActions";
import DetailBarangModal from "./DetailBarangModal";

export default function DataBarang() {
  const canView = useCan("item.view");
  const [detail, setDetail] = useState<ItemListRow | null>(null);
  return (
    <>
      <DataBarangReport
        showPrice={false}
        rowActions={canView ? (item) => (
          <div className="flex justify-center">
            <RowActions label={`Aksi ${item.name}`} items={[{ key: "detail", label: `Lihat Detail ${item.name}`, icon: <ActionIcon action="detail" />, onClick: () => setDetail(item) }]} />
          </div>
        ) : undefined}
      />
      {detail && <DetailBarangModal item={detail} onClose={() => setDetail(null)} />}
    </>
  );
}
