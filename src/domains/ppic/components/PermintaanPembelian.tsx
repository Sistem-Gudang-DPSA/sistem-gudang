"use client";

import React, { useEffect, useRef } from 'react';
import { useCan } from '@/domains/auth/user-context';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { formatAngka, formatTanggal } from '@/domains/ppic/data/dokubah';
import { AKSI_LABEL, fetchPermintaan, rekap_pembelian_path, revisiPath, statusTampilanPermintaan, type PermintaanPembelian } from '@/domains/ppic/data/pembelian';
import { useApiData } from '@/shared/lib/use-api-data';
import { getPurchaseRequestMapping } from '@/domains/purchasing/api';
import StatusBadge, { type BadgeTone } from '@/shared/components/StatusBadge';
import type { ApprovalStatus } from '@/domains/ppic/types';

const STATUS_TONE: Record<ApprovalStatus, BadgeTone> = {
  pending: 'amber',
  approved: 'green',
  rejected: 'red',
  revision_requested: 'blue',
  cancelled: 'gray',
};

const cellClass = 'px-4 py-3 border-b border-r border-gray-300';
const readOnlyFieldClass = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-gray-50 cursor-default focus:outline-none';
const dividerClass = 'border-t border-gray-400 my-6';

function Field({ id, label, value }: { id: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="w-36 shrink-0 text-sm font-medium text-gray-800">{label}</label>
      <span className="text-gray-800">:</span>
      <input id={id} type="text" readOnly value={value} className={readOnlyFieldClass} />
    </div>
  );
}

function Lampiran({ label, file }: { label: string; file?: string }) {
  return (
    <div className="flex items-center gap-6">
      <span className="w-32 shrink-0 text-sm font-bold text-gray-900">{label}</span>
      {file ? (
        <span className="px-4 py-1 rounded-full bg-slate-200 text-sm text-gray-800">{file}</span>
      ) : (
        <span className="text-sm text-gray-400 italic">Tidak ada lampiran</span>
      )}
    </div>
  );
}

// `actions` mengganti tampilan status dengan tombol aksi dan `sections` menambah bagian
// (mis. daftar PO) di detail; dipakai halaman peninjauan PPIC dan Purchasing.
export default function PermintaanPembelianPPIC({ backPath = rekap_pembelian_path, title = 'PERMINTAAN PEMBELIAN', actions, sections, detailBarang, showApprovalHistory = true }: { backPath?: string; title?: string; actions?: (permintaan: PermintaanPembelian, reload: () => void) => React.ReactNode; sections?: (permintaan: PermintaanPembelian) => React.ReactNode; detailBarang?: (permintaan: PermintaanPembelian) => React.ReactNode; showApprovalHistory?: boolean }) {
  const { id } = useParams<{ id: string }>();
  const canResubmit = useCan('purchase-request.create');
  const canSeeRealisasi = useCan('purchase-request.approve');
  const { data: permintaan, loading, error, reload } = useApiData(() => fetchPermintaan(id), id, 'Gagal memuat permintaan pembelian.');
  const { data: mapping, reload: reloadMapping } = useApiData(
    () => canSeeRealisasi ? getPurchaseRequestMapping(id) : Promise.resolve(null),
    `mapping|${id}|${canSeeRealisasi}`,
    'Gagal memuat qty realisasi.',
  );

  // Detail ikut menyegarkan diri saat Purchasing mengubah PO atau status.
  const reloadRef = useRef(reload);
  const reloadMappingRef = useRef(reloadMapping);
  useEffect(() => {
    reloadRef.current = reload;
    reloadMappingRef.current = reloadMapping;
  });
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        reloadRef.current();
        reloadMappingRef.current();
      }
    };
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const header = (status?: { api: ApprovalStatus; label: string }) => (
    <div className="flex flex-wrap items-center gap-3 mb-6">
      <Link href={backPath} aria-label="Kembali" className="text-gray-800 hover:opacity-70 transition-opacity">
        <ArrowLeft className="w-5 h-5" strokeWidth={2.5} />
      </Link>
      <h1 className="text-xl font-extrabold text-black tracking-wide uppercase">{title}</h1>
      {status && <StatusBadge tone={STATUS_TONE[status.api]}>{status.label}</StatusBadge>}
    </div>
  );

  if (!permintaan) {
    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
        {header()}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-6 py-10 text-center text-gray-400 italic">
          {loading ? 'Memuat data...' : error || 'Permintaan pembelian tidak ditemukan.'}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      {header({ api: statusTampilanPermintaan(permintaan.statusApi, permintaan.bagian), label: permintaan.status })}

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-base font-bold text-gray-900 text-center mb-6">Permintaan Pembelian</h2>

        {/* Info pengaju */}
        <div className="flex flex-col gap-2 max-w-sm">
          <Field id="permintaan-bagian" label="Bagian/Sub bagian" value={permintaan.bagian} />
          <Field id="permintaan-nama" label="Nama" value={permintaan.nama} />
          <Field id="permintaan-jabatan" label="Jabatan" value={permintaan.jabatan} />
          <Field id="permintaan-tanggal" label="Tanggal Pengajuan" value={formatTanggal(permintaan.tanggal)} />
        </div>

        <hr className={dividerClass} />

        {detailBarang ? detailBarang(permintaan) : (<>
        {/* Detail barang */}
        <h2 className="text-base font-bold text-gray-900 mb-4">Detail Barang</h2>
        <div className="overflow-x-auto border-t border-l border-gray-300 rounded-sm max-w-4xl">
          <table className="w-full text-left text-sm whitespace-nowrap border-collapse">
            <thead className="bg-gray-100 text-gray-800 font-semibold text-xs">
              <tr>
                <th scope="col" className={`${cellClass} w-14`}>No.</th>
                <th scope="col" className={`${cellClass} text-center`}>Nama Barang</th>
                <th scope="col" className={`${cellClass} text-center`}>QTY</th>
                {canSeeRealisasi && <th scope="col" className={`${cellClass} text-center`}>Qty Realisasi</th>}
                <th scope="col" className={`${cellClass} text-center`}>Satuan</th>
                <th scope="col" className={`${cellClass} text-center`}>Proyek</th>
                <th scope="col" className={`${cellClass} text-center`}>No SPK</th>
              </tr>
            </thead>
            <tbody className="text-gray-600">
              {permintaan.barang.map((b, index) => (
                <tr key={`${b.namaBarang}-${index}`}>
                  <td className={cellClass}>{index + 1}.</td>
                  <td className={`${cellClass} font-semibold text-gray-900`}>{b.namaBarang}</td>
                  <td className={`${cellClass} text-center`}>{formatAngka(b.qty)}</td>
                  {canSeeRealisasi && <td className={`${cellClass} text-center`}>{mapping ? formatAngka(mapping.lines.find((line) => line.lineIndex === index)?.mappedQty ?? 0) : '-'}</td>}
                  <td className={`${cellClass} text-center`}>{b.satuan}</td>
                  <td className={`${cellClass} text-center`}>{b.proyek}</td>
                  <td className={`${cellClass} text-center`}>{b.noSpk || '-'}</td>
                </tr>
              ))}
              {permintaan.barang.length === 0 && (
                <tr>
                  <td colSpan={canSeeRealisasi ? 7 : 6} className={`${cellClass} px-6 py-10 text-center text-gray-400 italic`}>
                    Belum ada barang pada permintaan ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        </>)}

        {sections?.(permintaan)}

        <hr className={dividerClass} />

        {/* Lampiran */}
        <h2 className="text-base font-bold text-gray-900 mb-6">Lampiran</h2>
        <div className="flex flex-col gap-4 pb-10">
          <Lampiran label="Rekap Dokubah" file={permintaan.lampiranRekapDokubah} />
          <Lampiran label="Kartu Stok" file={permintaan.lampiranKartuStok} />
        </div>

        {showApprovalHistory && (permintaan.riwayat?.length ?? 0) > 0 && (
          <>
            <hr className={dividerClass} />
            <h2 className="text-base font-bold text-gray-900 mb-4">Riwayat Persetujuan</h2>
            <div className="overflow-x-auto border-t border-l border-gray-300 rounded-sm max-w-4xl">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="bg-gray-100 text-gray-800 font-semibold text-xs">
                  <tr>
                    <th scope="col" className={cellClass}>Tanggal</th>
                    <th scope="col" className={`${cellClass} text-center`}>Putaran</th>
                    <th scope="col" className={`${cellClass} text-center`}>Aksi</th>
                    <th scope="col" className={cellClass}>Oleh</th>
                    <th scope="col" className={cellClass}>Catatan</th>
                  </tr>
                </thead>
                <tbody className="text-gray-600">
                  {permintaan.riwayat?.map((r) => (
                    <tr key={r.id}>
                      <td className={cellClass}>{formatTanggal(r.createdAt.slice(0, 10))}</td>
                      <td className={`${cellClass} text-center`}>{r.cycle}</td>
                      <td className={`${cellClass} text-center font-semibold text-gray-900`}>{AKSI_LABEL[r.action] ?? r.action}</td>
                      <td className={cellClass}>
                        <div>{r.actorName ?? r.actor?.name ?? '-'}</div>
                        {(r.actor?.position || r.actor?.department) && (
                          <div className="text-xs text-gray-500">
                            {[r.actor.position, r.actor.department].filter(Boolean).join(' / ')}
                          </div>
                        )}
                      </td>
                      <td className={cellClass}>{r.note ?? '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Halaman peninjauan menyediakan tombol keputusan sesuai tahap melalui `actions`. */}
      <div className="flex flex-wrap items-center justify-end gap-4 mt-8">
        {actions?.(permintaan, reload) ?? (
          <>
            <p className="text-sm text-gray-600">Status permintaan: <span className="font-bold text-gray-900">{permintaan.status}</span></p>
            {canResubmit && permintaan.statusApi === 'revision_requested' && (
              <Link href={revisiPath(permintaan.id)} className="min-w-24 px-8 py-2.5 bg-[#FF8A00] text-white font-semibold rounded-xl hover:bg-orange-600 shadow-sm shadow-orange-500/20 transition-all text-sm text-center">
                Perbaiki dan Kirim Ulang
              </Link>
            )}
          </>
        )}
      </div>
    </div>
  );
}
