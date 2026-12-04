import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PermintaanBarang from '@/app/dashboard/produksi/transaksi/permintaan-barang/page';
import { AuthUserProvider } from '@/domains/auth/user-context';
import { fail, installFakeApi, paged, type FakeRequest } from '@/test/fake-api';
import type { MaterialRequestDetail } from '@/domains/inventory/types';
import * as inventoryApi from '@/domains/inventory/api';
import * as printApi from '@/domains/inventory/components/barang-keluar/cetak';

vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard/produksi/transaksi/permintaan-barang' }));
vi.mock('@/domains/produksi/features', () => ({ PERMINTAAN_BARANG_ENABLED: true, PERMINTAAN_BARANG_PRINT_ENABLED: false }));

const detail: MaterialRequestDetail = {
  id: 1, requestDate: '2026-12-03', spk: 'SPK-1', clientName: 'PT A', productionItem: 'Meja',
  toolGroup: 'Kayu', status: 'PENDING', notes: 'Untuk rangka', createdBy: 1,
  createdAt: '2026-12-03T00:00:00Z', updatedAt: '2026-12-03T00:00:00Z',
  lines: [{ itemId: 1, itemCode: 'BRG-1', itemName: 'Triplex', unit: 'Lembar', locationCode: 'A01', qty: 2 }],
};
const row = { ...detail, lineCount: 1 };
const mount = (permissions: string[]) => render(
  <AuthUserProvider user={{ id: 1, username: 'produksi', email: 'p@example.test', roleId: 2, roleName: 'Produksi', domainCode: 'produksi', isSuperadmin: false, permissions }}>
    <PermintaanBarang />
  </AuthUserProvider>,
);
const formApi = {
  'GET /api/v1/tracking/clients': [{ client: 'PT A' }],
  'GET /api/v1/tracking/spk': [{ noSpk: 'SPK-1', client: 'PT A' }],
  'GET /api/v1/tracking/spk/SPK-1': { noSpk: 'SPK-1', client: 'PT A', products: [{ name: 'Meja', qty: 1, unit: 'unit' }] },
  'GET /api/v1/items': paged([{ id: 1, code: 'BRG-1', name: 'Triplex', unit: 'Lembar', stock: 30 }]),
};
const choose = async (label: string, option: string) => {
  fireEvent.click(screen.getByRole('button', { name: label }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
};
const fillForm = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Buat Permintaan' }));
  fireEvent.click(screen.getByRole('button', { name: 'Permintaan Barang SPK' }));
  fireEvent.change(screen.getByLabelText('Tanggal'), { target: { value: '2026-12-03' } });
  fireEvent.change(screen.getByLabelText('Nama Pengambil'), { target: { value: 'Kayu' } });
  await choose('Client', 'PT A');
  await choose('SPK', 'SPK-1');
  await choose('Nama Item', 'Meja (1 unit)');
  fireEvent.click(screen.getByRole('button', { name: 'Input Manual' }));
  await choose('Nama material baris 1', 'Triplex (BRG-1)');
  fireEvent.change(screen.getByLabelText('Pengambilan Triplex'), { target: { value: '2' } });
};
const confirm = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Konfirmasi Simpan' }));
};

describe('Permintaan Barang Produksi', () => {
  it('membaca daftar dan detail tanpa tombol pengajuan untuk izin baca', async () => {
    const api = installFakeApi({ 'GET /api/v1/material-requests': paged([row]), 'GET /api/v1/material-requests/1': detail });
    mount(['material-request.view', 'material-request.update']);
    await screen.findByText('SPK-1');
    expect(screen.queryByRole('button', { name: 'Buat Permintaan' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Lihat Detail' }));
    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByText('Triplex')).toBeTruthy();
    expect(within(dialog).getByText('Untuk rangka')).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: /Ubah|Proses|Selesai/ })).toBeNull();
    expect(api.calls('GET /api/v1/material-requests/1')).toHaveLength(1);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tutup' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.all().every((request) => request.method === 'GET')).toBe(true);
  });

  it('mengirim pencarian ke server dan kembali ke halaman pertama', async () => {
    const api = installFakeApi({ 'GET /api/v1/material-requests': (request: FakeRequest) => paged([row], { total: 21, page: Number(request.query.get('page')) }) });
    mount(['material-request.view']);
    await screen.findByText('SPK-1');
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    await waitFor(() => expect(api.calls('GET /api/v1/material-requests').at(-1)?.query.get('page')).toBe('2'));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cari permintaan barang' }), { target: { value: 'PT A' } });
    await waitFor(() => expect(api.calls('GET /api/v1/material-requests').at(-1)?.query.get('search')).toBe('PT A'));
    expect(api.calls('GET /api/v1/material-requests').at(-1)?.query.get('page')).toBe('1');
    expect(api.calls('GET /api/v1/material-requests').at(-1)?.query.get('pageSize')).toBe('20');
  });

  it('menampilkan kegagalan daftar dan menyediakan coba lagi', async () => {
    let count = 0;
    installFakeApi({ 'GET /api/v1/material-requests': () => ++count === 1 ? fail(500, 'Gagal dari server') : paged([row]) });
    mount(['material-request.view']);
    expect((await screen.findByRole('alert')).textContent).toContain('Gagal dari server');
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    await screen.findByText('SPK-1');
  });

  it('menolak baca dan pengajuan tanpa permission yang sesuai', () => {
    const api = installFakeApi({});
    mount(['item.view', 'purchase-order.view']);
    expect(screen.getByRole('alert').textContent).toContain('tidak memiliki izin');
    expect(screen.queryByRole('button', { name: 'Buat Permintaan' })).toBeNull();
    expect(api.all()).toHaveLength(0);
  });

  it('mengajukan dari akun create-only tanpa membaca daftar, dan mengirim hanya field API', async () => {
    const api = installFakeApi({ ...formApi, 'POST /api/v1/material-requests': detail });
    mount(['material-request.create']);
    expect(api.calls('GET /api/v1/material-requests')).toHaveLength(0);
    await fillForm();
    expect(screen.getByRole('button', { name: 'Client' }).textContent).toContain('PT A');
    await confirm();
    await screen.findByText('Permintaan barang untuk SPK-1 berhasil diajukan.');
    expect(api.calls('POST /api/v1/material-requests')).toHaveLength(1);
    expect(api.calls('POST /api/v1/material-requests')[0].body).toEqual({
      requestDate: '2026-12-03', spk: 'SPK-1', productionItem: 'Meja', toolGroup: 'Kayu',
      recipientType: 'PRODUKSI', lines: [{ itemId: 1, qty: 2 }],
    });
    expect(api.calls('POST /api/v1/material-requests')[0].headers.get('Idempotency-Key')).toBeTruthy();
    expect(api.calls('GET /api/v1/material-requests')).toHaveLength(0);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('tidak membuang baris kosong dan menolak jumlah di luar batas', async () => {
    const api = installFakeApi(formApi);
    mount(['material-request.create']);
    await fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Input Manual' }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(within(screen.getByRole('dialog')).getByRole('alert').textContent).toContain('setiap baris');
    expect(api.calls('POST /api/v1/material-requests')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Hapus baris 2' }));
    fireEvent.change(screen.getByLabelText('Pengambilan Triplex'), { target: { value: '1000001' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(await within(screen.getByRole('dialog')).findByText(/Jumlah pengambilan harus lebih dari 0, maksimal 1000000/)).toBeTruthy();
    expect(api.calls('POST /api/v1/material-requests')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Nama Item' }).textContent).toContain('Meja');
  });

  it('menyimpan seluruh baris barang dan memuat ulang daftar setelah pengajuan', async () => {
    let saved = false;
    const api = installFakeApi({
      ...formApi,
      'GET /api/v1/items': paged([{ id: 1, code: 'BRG-1', name: 'Triplex', unit: 'Lembar', stock: 30 }, { id: 2, code: 'BRG-2', name: 'Lem', unit: 'Botol', stock: 10 }]),
      'GET /api/v1/material-requests': () => paged(saved ? [row] : []),
      'POST /api/v1/material-requests': () => { saved = true; return detail; },
    });
    mount(['material-request.view', 'material-request.create']);
    await screen.findByText('Belum ada permintaan barang.');
    await fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Input Manual' }));
    await choose('Nama material baris 2', 'Lem (BRG-2)');
    fireEvent.change(screen.getByLabelText('Pengambilan Lem'), { target: { value: '3' } });
    await confirm();
    await screen.findByText('SPK-1');
    expect(api.calls('POST /api/v1/material-requests')[0].body).toMatchObject({ lines: [{ itemId: 1, qty: 2 }, { itemId: 2, qty: 3 }] });
    expect(api.calls('GET /api/v1/material-requests')).toHaveLength(2);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('mempertahankan isian dan idempotency key saat mencoba ulang, serta mengganti key jika payload berubah', async () => {
    const api = installFakeApi({ ...formApi, 'POST /api/v1/material-requests': fail(500, 'Simpan gagal') });
    mount(['material-request.create']);
    await fillForm();
    await confirm();
    await screen.findByText('Simpan gagal');
    expect(screen.getByRole('dialog').textContent).toContain('Triplex');
    fireEvent.click(screen.getByRole('button', { name: 'Konfirmasi Simpan' }));
    await waitFor(() => expect(api.calls('POST /api/v1/material-requests')).toHaveLength(2));
    await screen.findByText('Simpan gagal');
    fireEvent.click(screen.getByRole('button', { name: 'Kembali Edit' }));
    fireEvent.change(screen.getByLabelText('Pengambilan Triplex'), { target: { value: '3' } });
    await confirm();
    await waitFor(() => expect(api.calls('POST /api/v1/material-requests')).toHaveLength(3));
    const keys = api.calls('POST /api/v1/material-requests').map((request) => request.headers.get('Idempotency-Key'));
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[1]);
  });

  it('mencegah pengajuan ganda dan penutupan form saat sedang menyimpan', async () => {
    let resolve!: (value: MaterialRequestDetail) => void;
    const pending = new Promise<MaterialRequestDetail>((done) => { resolve = done; });
    installFakeApi(formApi);
    const save = vi.spyOn(inventoryApi, 'createMaterialRequest').mockImplementation(() => pending);
    mount(['material-request.create']);
    await fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    const submit = await screen.findByRole('button', { name: 'Konfirmasi Simpan' });
    fireEvent.click(submit);
    fireEvent.click(submit);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeTruthy();
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    resolve(detail);
    await screen.findByText('Permintaan barang untuk SPK-1 berhasil diajukan.');
    save.mockRestore();
  });

  it.each(['SPK', 'Stok / Internal'])('membuka pilihan dan form %s dengan input manual tanpa scan', async (mode) => {
    const api = installFakeApi(formApi);
    mount(['material-request.create']);
    fireEvent.click(screen.getByRole('button', { name: 'Buat Permintaan' }));
    expect(screen.getByText('Pilih Jenis Permintaan Barang')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: `Permintaan Barang ${mode}` }));
    expect(screen.getByRole('dialog', { name: `Form Permintaan Barang ${mode}` })).toBeTruthy();
    expect(screen.getByLabelText('Nama Pengambil')).toBeTruthy();
    expect(screen.getByLabelText('Tanggal')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Input Manual' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Simpan + Cetak' })).toBeTruthy();
    expect(screen.queryByText(/Scan Barang|Terscan/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Kamera|Scan Barang/ })).toBeNull();
    expect(screen.queryByLabelText('Hasil scan')).toBeNull();
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['No', 'Nama Material', 'Satuan/Vol', 'Kode', 'Pengambilan']);
    if (mode === 'SPK') expect(screen.getByRole('button', { name: 'Client' })).toBeTruthy();
    else expect(screen.getByLabelText('ID Stok / Internal')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kembali ke pilihan jenis permintaan barang' }));
    expect(screen.getByText('Pilih Jenis Permintaan Barang')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.calls('POST /api/v1/outbound')).toHaveLength(0);
  });

  it('menyimpan dan mencetak permintaan Stok/Internal tanpa membuat barang keluar', async () => {
    const printed = vi.spyOn(printApi, 'cetakBarangKeluar').mockResolvedValue(undefined);
    const internal = { ...detail, spk: 'STOK-123', clientName: 'Internal', recipientType: 'INTERNAL' };
    const api = installFakeApi({ ...formApi, 'POST /api/v1/material-requests': internal });
    mount(['material-request.create']);
    fireEvent.click(screen.getByRole('button', { name: 'Buat Permintaan' }));
    fireEvent.click(screen.getByRole('button', { name: 'Permintaan Barang Stok / Internal' }));
    fireEvent.change(screen.getByLabelText('Nama Pengambil'), { target: { value: 'rudi' } });
    fireEvent.change(screen.getByLabelText('ID Stok / Internal'), { target: { value: 'STOK-123' } });
    fireEvent.change(screen.getByLabelText('Nama Item'), { target: { value: 'Rak Stok' } });
    fireEvent.click(screen.getByRole('button', { name: 'Input Manual' }));
    await choose('Nama material baris 1', 'Triplex (BRG-1)');
    fireEvent.click(screen.getByRole('button', { name: 'Simpan + Cetak' }));
    expect(screen.getByText('Pengajuan tidak mengurangi stok gudang.', { exact: false })).toBeTruthy();
    expect(screen.queryByRole('columnheader', { name: 'Sisa Setelah Keluar' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Konfirmasi + Cetak' }));
    await screen.findByText('Permintaan barang untuk STOK-123 berhasil diajukan.');
    expect(api.calls('POST /api/v1/material-requests')[0].body).toMatchObject({ recipientType: 'INTERNAL', spk: 'STOK-123', productionItem: 'Rak Stok', toolGroup: 'Rudi', lines: [{ itemId: 1, qty: 1 }] });
    await waitFor(() => expect(printed).toHaveBeenCalledOnce());
    expect(printed).toHaveBeenCalledWith(expect.objectContaining({ referenceLabel: 'ID STOK/INTERNAL', client: 'Internal', spk: 'STOK-123' }));
    expect(api.calls('POST /api/v1/outbound')).toHaveLength(0);
    printed.mockRestore();
  });
});
