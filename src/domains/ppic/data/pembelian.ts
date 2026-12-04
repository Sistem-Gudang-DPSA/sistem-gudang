import { getApprovalDetail, listApprovals } from '@/domains/ppic/api';
import type { ApprovalAction, ApprovalRequest, ApprovalStatus, PurchaseRequestItem } from '@/domains/ppic/types';

// Langkah workflow purchase-request di backend (approval_workflow_steps): PPIC lalu Purchasing.
export const PPIC_STEP = 1;
export const PURCHASING_STEP = 2;

export type StatusPermintaan = 'Belum Disetujui' | 'Disetujui' | 'Perlu Revisi' | 'Ditolak' | 'Dibatalkan' | 'Menunggu PPIC' | 'Menunggu Purchasing';

export type BarangPermintaan = PurchaseRequestItem;

export interface PermintaanPembelian {
  id: number;
  tanggal: string; // YYYY-MM-DD
  permintaan: string;
  status: StatusPermintaan;
  statusApi: ApprovalStatus;
  currentStepOrder?: number;
  bagian: string;
  nama: string;
  jabatan: string;
  barang: BarangPermintaan[];
  periode?: string;
  requestedBy?: number;
  // Progres pembelian dari backend: dihitung dari qty PO aktif (tidak termasuk PO batal).
  purchaseStatus?: 'NOT_PURCHASED' | 'PARTIALLY_PURCHASED' | 'PURCHASED';
  catatan?: string;
  riwayat?: ApprovalAction[];
  lampiranRekapDokubah?: string;
  lampiranKartuStok?: string;
}

export const rekap_pembelian_path = '/dashboard/ppic/laporan/rekap-pembelian';

export const lihatPermintaanPath = (id: number | string) => `${rekap_pembelian_path}/permintaan-pembelian/${id}`;

export const STATUS_LABEL: Record<ApprovalStatus, StatusPermintaan> = {
  pending: 'Belum Disetujui',
  approved: 'Disetujui',
  revision_requested: 'Perlu Revisi',
  rejected: 'Ditolak',
  cancelled: 'Dibatalkan',
};

export const isPemohonPpic = (bagian?: string) => bagian?.trim().toUpperCase() === 'PPIC';

export const statusTampilanPermintaan = (status: ApprovalStatus, bagian?: string): ApprovalStatus =>
  status === 'pending' && isPemohonPpic(bagian) ? 'approved' : status;

export const statusPersetujuanPermintaan = (request: Pick<ApprovalRequest, 'status' | 'currentStepOrder' | 'payload'>): StatusPermintaan =>
  statusTampilanPermintaan(request.status, request.payload?.bagian) === 'approved' ? 'Disetujui'
    : request.status === 'pending' && request.currentStepOrder === PPIC_STEP ? 'Menunggu PPIC'
    : request.status === 'pending' && request.currentStepOrder === PURCHASING_STEP ? 'Menunggu Purchasing'
      : STATUS_LABEL[request.status];

const toPermintaan = (req: ApprovalRequest): PermintaanPembelian => {
  const p = req.payload;
  const barang = p?.items ?? [];
  return {
    id: req.id,
    tanggal: (p?.tanggalPengajuan ?? req.createdAt).slice(0, 10),
    permintaan: p?.notes || `${p?.bagian ?? '-'} - ${barang.length} barang`,
    status: statusPersetujuanPermintaan(req),
    currentStepOrder: req.currentStepOrder,
    statusApi: req.status,
    // The payload is what the printed form showed. The snapshot covers rows stored before the payload had it.
    bagian: p?.bagian ?? req.requester?.department ?? '-',
    nama: p?.namaPemohon ?? req.requester?.name ?? '-',
    jabatan: p?.jabatan ?? req.requester?.position ?? '-',
    barang,
    periode: p?.periode,
    requestedBy: req.requestedBy,
    purchaseStatus: req.purchaseStatus,
    catatan: p?.notes,
    // Lampiran belum ada di payload purchase-request, jadi selalu kosong.
  };
};

export const fetchPermintaanList = async ({ page = 1, pageSize = 20, search = '', sortBy, sortDir, startDate, endDate }: { page?: number; pageSize?: number; search?: string; sortBy?: string; sortDir?: 'asc' | 'desc'; startDate?: string; endDate?: string } = {}) => {
  const res = await listApprovals({ page, pageSize, type: 'purchase-request', search: search.trim() || undefined, sortBy, sortDir, startDate, endDate });
  return { rows: res.rows.map(toPermintaan), total: res.total };
};

export const fetchPermintaan = async (id: string): Promise<PermintaanPembelian> => {
  const { request, actions } = await getApprovalDetail(id);
  const riwayat = actions.map((action) => action.action === 'approved' && /^Auto-approved:\s*requester's own domain\.?$/i.test(action.note?.trim() ?? '')
    ? action.stepOrder === PPIC_STEP || isPemohonPpic(request.payload?.bagian)
      ? { ...action, note: 'Permintaan dibuat dan disetujui otomatis oleh PPIC.' }
      : { ...action, action: 'submitted', note: 'Pengajuan permintaan oleh pemohon.' }
    : action);
  return { ...toPermintaan(request), riwayat };
};

export const permintaan_pembelian_path = '/dashboard/ppic/transaksi/permintaan-pembelian';

export const revisiPath = (id: number | string) => `${permintaan_pembelian_path}/${id}/revisi`;

export const AKSI_LABEL: Record<string, string> = {
  submitted: 'Diajukan',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  revision_requested: 'Minta Revisi',
  cancelled: 'Dibatalkan',
};
