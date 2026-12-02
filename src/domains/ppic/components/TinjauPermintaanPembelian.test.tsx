import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { installFakeApi, paged, fail } from '@/test/fake-api';
import { withUser } from '@/test/as-user';
import Inbox from './DaftarPermintaanPembelian';
import Tinjau from './TinjauPermintaanPembelian';
import Purchasing from '@/domains/purchasing/components/PermintaanPembelian';
import TambahPpic from '@/app/dashboard/ppic/transaksi/permintaan-pembelian/tambah/page';

const nav = vi.hoisted(() => ({ redirect: vi.fn((path: string): never => { throw new Error(`Redirect:${path}`); }) }));
vi.mock('next/navigation', () => ({ useParams: () => ({ id: '7' }), useRouter: () => ({ push: vi.fn() }), usePathname: () => '/dashboard/ppic/transaksi/permintaan-pembelian', redirect: nav.redirect }));
const row = (step = 2, status = 'pending') => ({
  id: 7, type: 'purchase-request', requestedBy: 12, requestedByDomainId: 1, currentStepOrder: step, cycle: 1, status, createdAt: '2026-11-23T00:00:00Z',
  payload: { bagian: 'Gudang', namaPemohon: 'imel', jabatan: 'Staff', tanggalPengajuan: '2026-11-23', items: [{ namaBarang: 'Triplex', qty: 2, satuan: 'Lbr', proyek: 'PT MAJU JAYA' }] },
});
const autoApproval = {
  id: 1, approvalRequestId: 7, stepOrder: 1, cycle: 1, domainId: 1, actorId: 12, actorName: 'admin',
  action: 'approved', note: "Auto-approved: requester's own domain.", createdAt: '2026-11-23T00:00:00Z',
};

it.each([[1, 1], [2, 1], [3, 2]])('permintaan buatan PPIC langsung tampil Disetujui pada tahap backend %s dan riwayat langkah %s', async (step, historyStep) => {
  const request = row(step);
  request.payload.bagian = 'PPIC';
  const api = installFakeApi({
    'GET /api/v1/approvals/7': { request, actions: [{ ...autoApproval, stepOrder: historyStep, actorName: 'PPIC Pemohon' }] },
  });
  render(withUser(<Tinjau />, ['purchase-request.create']));
  const approved = (await screen.findByText('PPIC Pemohon')).closest('tr')!;
  expect(within(approved).getByText('Disetujui')).not.toBeNull();
  expect(within(approved).getByText('Permintaan dibuat dan disetujui otomatis oleh PPIC.')).not.toBeNull();
  expect(screen.queryByText('Diajukan')).toBeNull();
  expect(screen.getByText('Disetujui', { selector: 'span' }).className).toContain('bg-green-100');
  expect(screen.getByText('Permintaan dibuat PPIC dan disetujui otomatis.')).not.toBeNull();
  expect(screen.queryByText('Menunggu PPIC')).toBeNull();
  for (const name of ['Setuju', 'Tolak', 'Revisi']) expect(screen.queryByRole('button', { name })).toBeNull();
  expect(api.calls('POST /api/v1/approvals/7/approve')).toHaveLength(0);
});

it.each(["Auto-approved: requester's own domain.", "Auto-approved: requester's own domain"])('menampilkan pengajuan otomatis sebagai Diajukan sebelum PPIC menyetujui: %s', async (note) => {
  const api = installFakeApi({ 'GET /api/v1/approvals/7': { request: row(), actions: [{ ...autoApproval, note }] } });
  render(withUser(<Tinjau />, ['purchase-request.approve']));
  const historyRow = (await screen.findByText('Diajukan')).closest('tr')!;
  expect(within(historyRow).getByText('admin')).not.toBeNull();
  expect(within(historyRow).getByText('23/11/2026')).not.toBeNull();
  expect(within(historyRow).getByText('Pengajuan permintaan oleh pemohon.')).not.toBeNull();
  expect(screen.queryByText('Disetujui')).toBeNull();
  expect(screen.queryByText(note)).toBeNull();
  expect(screen.getByText('Menunggu PPIC')).not.toBeNull();
  for (const name of ['Setuju', 'Tolak', 'Revisi']) expect(screen.getByRole('button', { name })).not.toBeNull();
  expect(api.calls('POST /api/v1/approvals/7/approve')).toHaveLength(0);
});

it('menampilkan keputusan Disetujui setelah PPIC menekan Setuju dan riwayat berhasil dimuat ulang', async () => {
  let approved = false;
  const manualApproval = { ...autoApproval, id: 2, stepOrder: 2, actorId: 22, actorName: 'Koordinator PPIC', note: null };
  const api = installFakeApi({
    'GET /api/v1/approvals/7': () => ({ request: row(approved ? 3 : 2), actions: approved ? [autoApproval, manualApproval] : [autoApproval] }),
    'POST /api/v1/approvals/7/approve': () => { approved = true; return null; },
  });
  render(withUser(<Tinjau />, ['purchase-request.approve']));
  await screen.findByText('Diajukan');
  expect(screen.queryByText('Disetujui')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Setuju' }));
  const decisionRow = (await screen.findByText('Disetujui')).closest('tr')!;
  expect(within(decisionRow).getByText('Koordinator PPIC')).not.toBeNull();
  expect(screen.getByText('Diajukan')).not.toBeNull();
  expect(screen.getByText('Menunggu Purchasing')).not.toBeNull();
  expect(screen.queryByRole('button', { name: 'Setuju' })).toBeNull();
  expect(api.calls('POST /api/v1/approvals/7/approve')).toHaveLength(1);
});

it('tidak menampilkan persetujuan ketika aksi Setuju gagal disimpan', async () => {
  installFakeApi({
    'GET /api/v1/approvals/7': { request: row(), actions: [autoApproval] },
    'POST /api/v1/approvals/7/approve': fail(500, 'Persetujuan gagal disimpan'),
  });
  render(withUser(<Tinjau />, ['purchase-request.approve']));
  fireEvent.click(await screen.findByRole('button', { name: 'Setuju' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Persetujuan gagal disimpan');
  expect(screen.getByText('Diajukan')).not.toBeNull();
  expect(screen.queryByText('Disetujui')).toBeNull();
  expect(screen.getByRole('button', { name: 'Setuju' })).toHaveProperty('disabled', false);
});

it('mempertahankan keputusan nyata putaran sebelumnya dan hanya mengubah label pengajuan otomatis', async () => {
  const previous = [
    { ...autoApproval, id: 2, stepOrder: 2, actorName: 'PPIC Lama', note: 'Barang sesuai' },
    { ...autoApproval, id: 3, stepOrder: 3, actorName: 'Purchasing Lama', action: 'revision_requested', note: 'Perbaiki jumlah' },
  ];
  installFakeApi({ 'GET /api/v1/approvals/7': { request: { ...row(), cycle: 2 }, actions: [...previous, { ...autoApproval, id: 4, cycle: 2 }] } });
  render(withUser(<Tinjau />, ['purchase-request.approve']));
  const submitted = (await screen.findByText('Diajukan')).closest('tr')!;
  expect(within(submitted).getByText('2')).not.toBeNull();
  const approved = screen.getByText('Disetujui').closest('tr')!;
  expect(within(approved).getByText('PPIC Lama')).not.toBeNull();
  expect(within(approved).getByText('1')).not.toBeNull();
  expect(within(approved).getByText('Barang sesuai')).not.toBeNull();
  expect(screen.getByText('Minta Revisi')).not.toBeNull();
  expect(screen.getByText('Perbaiki jumlah')).not.toBeNull();
  expect(screen.getByRole('button', { name: 'Setuju' })).not.toBeNull();
});

it('tetap menampilkan pengajuan tanpa persetujuan palsu untuk pembaca tanpa izin menyetujui', async () => {
  const api = installFakeApi({ 'GET /api/v1/approvals/7': { request: row(), actions: [autoApproval] } });
  render(withUser(<Tinjau />, ['approval.view']));
  await screen.findByText('Diajukan');
  expect(screen.queryByText('Disetujui')).toBeNull();
  for (const name of ['Setuju', 'Tolak', 'Revisi']) expect(screen.queryByRole('button', { name })).toBeNull();
  expect(api.calls('POST /api/v1/approvals/7/approve')).toHaveLength(0);
});

it('PPIC sees incoming requests with review links and its own new-request action, no requester editing', async () => {
  installFakeApi({ 'GET /api/v1/approvals': paged([row()]) });
  render(withUser(<Inbox />, ['purchase-request.approve', 'purchase-request.create']));
  expect(await screen.findByText('Diajukan')).not.toBeNull();
  expect(screen.getByText('imel')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Aksi permintaan 7' }));
  expect(screen.getByRole('menuitem', { name: 'Tinjau Permintaan' }).getAttribute('href')).toBe('/dashboard/ppic/transaksi/permintaan-pembelian/7');
  expect(screen.getByRole('link', { name: 'Ajukan Permintaan Pembelian' }).getAttribute('href')).toBe('/dashboard/ppic/transaksi/permintaan-pembelian/tambah');
  expect(screen.queryByRole('menuitem', { name: 'Edit' })).toBeNull();
  expect(screen.queryByRole('menuitem', { name: 'Batalkan' })).toBeNull();
  expect(screen.getByRole('menuitem', { name: 'Cetak' })).not.toBeNull();
});

it('menampilkan qty realisasi dan menyegarkan detail saat jendela kembali fokus', async () => {
  const api = installFakeApi({
    'GET /api/v1/approvals/7': { request: row(3), actions: [] },
    'GET /api/v1/approvals/7/mapping': {
      approvalRequestId: 7, status: 'PARTIAL',
      lines: [{ lineIndex: 0, namaBarang: 'Triplex', qty: 2, satuan: 'Lbr', proyek: 'PT MAJU JAYA', noSpk: '', mappedQty: 1, remainingQty: 1, mappings: [] }],
    },
  });
  render(withUser(<Tinjau />, ['purchase-request.approve']));
  const baris = (await screen.findByText('Triplex')).closest('tr')!;
  expect(screen.getByRole('columnheader', { name: 'Qty Realisasi' })).not.toBeNull();
  await waitFor(() => expect(within(baris).getByText('1')).not.toBeNull());

  const sebelum = api.calls('GET /api/v1/approvals/7').length;
  fireEvent(window, new Event('focus'));
  await waitFor(() => expect(api.calls('GET /api/v1/approvals/7').length).toBe(sebelum + 1));
});

it('PPIC create URL membuka form dengan identitas terisi dari akun', () => {
  nav.redirect.mockClear();
  installFakeApi({ 'GET /api/v1/tracking/spk': [], 'GET /api/v1/items': paged([]) });
  render(withUser(<TambahPpic />, ['purchase-request.create']));
  expect(screen.getByLabelText('Nama Barang baris 1')).toBeTruthy();
  expect((screen.getByLabelText('Bagian / Sub Bagian') as HTMLInputElement).value).toBe('PPIC');
  expect((screen.getByLabelText('Nama pemohon') as HTMLInputElement).value).toBe('u');
  expect((screen.getByLabelText('Jabatan') as HTMLInputElement).value).toBe('Role');
  expect(nav.redirect).not.toHaveBeenCalled();
});

it('PPIC approval advances to Purchasing without approving the whole request or showing PO creation', async () => {
  let current = row();
  const api = installFakeApi({
    'GET /api/v1/approvals/7': () => ({ request: current, actions: [] }),
    'POST /api/v1/approvals/7/approve': () => { current = row(3); return null; },
  });
  render(withUser(<Tinjau />, ['purchase-request.approve']));
  fireEvent.click(await screen.findByRole('button', { name: 'Setuju' }));
  expect(await screen.findByText('Menunggu persetujuan Purchasing.')).not.toBeNull();
  expect(screen.getByText('Menunggu Purchasing')).not.toBeNull();
  expect(screen.queryByRole('button', { name: 'Setuju' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Buat PO' })).toBeNull();
  expect(screen.getByLabelText('Kembali').getAttribute('href')).toBe('/dashboard/ppic/transaksi/permintaan-pembelian');
  expect(api.calls('POST /api/v1/approvals/7/approve')).toHaveLength(1);
});

it.each([
  ['Tolak', 'penolakan', 'reject', 'rejected'],
  ['Revisi', 'revisi', 'request-revision', 'revision_requested'],
])('PPIC %s requires and sends its note, then reloads the result', async (button, label, endpoint, status) => {
  let current = row();
  const api = installFakeApi({
    'GET /api/v1/approvals/7': () => ({ request: current, actions: [] }),
    [`POST /api/v1/approvals/7/${endpoint}`]: () => { current = row(1, status); return null; },
  });
  render(withUser(<Tinjau />, ['purchase-request.approve']));
  fireEvent.click(await screen.findByRole('button', { name: button }));
  fireEvent.click(screen.getByRole('button', { name: 'Kirim' }));
  expect(screen.getByRole('alert').textContent).toBe('Catatan wajib diisi.');
  expect(api.calls(`POST /api/v1/approvals/7/${endpoint}`)).toHaveLength(0);
  fireEvent.change(screen.getByLabelText(`Catatan ${label}`), { target: { value: ' Perbaiki jumlah barang ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Kirim' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Kirim' })).toBeNull());
  expect(api.calls(`POST /api/v1/approvals/7/${endpoint}`)[0].body).toEqual({ note: 'Perbaiki jumlah barang' });
});

it('keeps the decision form open and preserves the note if the server rejects it', async () => {
  installFakeApi({ 'GET /api/v1/approvals/7': { request: row(), actions: [] }, 'POST /api/v1/approvals/7/reject': fail(403, 'Tidak berwenang') });
  render(withUser(<Tinjau />, ['purchase-request.approve']));
  fireEvent.click(await screen.findByRole('button', { name: 'Tolak' }));
  fireEvent.change(screen.getByLabelText('Catatan penolakan'), { target: { value: 'Tidak sesuai' } });
  fireEvent.click(screen.getByRole('button', { name: 'Kirim' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Tidak berwenang');
  expect((screen.getByLabelText('Catatan penolakan') as HTMLTextAreaElement).value).toBe('Tidak sesuai');
});

it('users without approval permission cannot approve, reject or request a revision in PPIC', async () => {
  const api = installFakeApi({ 'GET /api/v1/approvals/7': { request: row(), actions: [] } });
  render(withUser(<Tinjau />, ['approval.view']));
  await screen.findByText('Anda tidak memiliki izin menyetujui permintaan pembelian.');
  expect(screen.queryByRole('columnheader', { name: 'Qty Realisasi' })).toBeNull();
  for (const name of ['Setuju', 'Tolak', 'Revisi']) expect(screen.queryByRole('button', { name })).toBeNull();
  expect(api.calls('POST /api/v1/approvals/7/approve')).toHaveLength(0);
});

it('Purchasing waits for PPIC and does not expose its own decisions early', async () => {
  installFakeApi({ 'GET /api/v1/approvals/7': { request: row(), actions: [] }, 'GET /api/v1/purchase-orders': paged([]) });
  render(withUser(<Purchasing />, ['purchase-request.approve', 'purchase-order.create']));
  await screen.findByText('Menunggu persetujuan PPIC.');
  expect(screen.queryByRole('button', { name: 'Setuju' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Buat PO' })).toBeNull();
});

it('Purchasing langsung menyiapkan PO tanpa tombol persetujuan terpisah', async () => {
  const api = installFakeApi({
    'GET /api/v1/approvals/7': { request: row(3), actions: [] },
    'GET /api/v1/purchase-orders': paged([]),
    'GET /api/v1/suppliers': paged([]),
  });
  render(withUser(<Purchasing />, ['purchase-request.approve', 'purchase-order.create']));
  expect(await screen.findByRole('button', { name: 'Generate PO' })).not.toBeNull();
  expect(await screen.findByLabelText('Qty Dibeli baris 1 supplier 1')).toHaveProperty('value', '2');
  for (const name of ['Setuju', 'Tolak', 'Revisi']) expect(screen.queryByRole('button', { name })).toBeNull();
  expect(api.calls('POST /api/v1/approvals/7/approve')).toHaveLength(0);
});
