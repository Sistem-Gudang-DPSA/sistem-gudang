"use client";

import { useParams, usePathname } from 'next/navigation';
import { RincianSpkDetail } from '@/domains/keuangan/components/DetailRealisasiSPK';

// Rincian SPK untuk Gudang, PPIC, dan Purchasing: tanpa kolom uang.
export default function DetailRealisasiMaterial() {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const noSpk = decodeURIComponent(id ?? '');
  return <RincianSpkDetail key={noSpk} noSpk={noSpk} mode="material" backHref={pathname.slice(0, pathname.lastIndexOf('/'))} />;
}
