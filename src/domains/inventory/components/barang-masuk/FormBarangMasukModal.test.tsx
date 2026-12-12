import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import FormBarangMasukModal from './FormBarangMasukModal';

vi.mock('@/domains/inventory/use-po-penerimaan', () => ({
  barisPoTersedia: () => [],
  usePoPenerimaan: () => ({
    loading: false,
    error: '',
    pos: [
      // Baris yang sudah diterima penuh (sisa 0) tetap ikut menyumbang SPK.
      { id: 1, nomorPo: 'PO-1', supplierName: 'A', barang: [{ noSpk: 'SPK-1', sisa: 0 }, { noSpk: 'SPK-2', sisa: 5 }, { noSpk: 'SPK-1', sisa: 5 }] },
      { id: 2, nomorPo: 'PO-2', supplierName: 'B', barang: [{ noSpk: null, sisa: 5 }] },
    ],
  }),
}));

const pilihPo = (label: RegExp) => {
  fireEvent.click(screen.getByRole('button', { name: 'Nomor PO' }));
  fireEvent.click(screen.getByRole('option', { name: label }));
};

describe('No SPK pada form Barang Masuk', () => {
  it('muncul setelah PO dipilih, tanpa duplikat, dan ikut berganti dengan PO', () => {
    render(<FormBarangMasukModal onClose={() => {}} onSave={async () => {}} />);
    expect(screen.queryByText('No SPK')).toBeNull();

    pilihPo(/PO-1/);
    expect(screen.getByText('No SPK').nextElementSibling?.textContent).toBe('SPK-1, SPK-2');

    pilihPo(/PO-2/);
    expect(screen.getByText('No SPK').nextElementSibling?.textContent).toBe('-');
  });
});
