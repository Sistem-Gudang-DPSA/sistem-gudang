import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import RowActions from './RowActions';

const icon = <svg data-testid="aksi-ikon" />;

describe('RowActions', () => {
  it('menampilkan satu aksi langsung tanpa menu titik tiga', () => {
    const onClick = vi.fn();
    render(<RowActions label="Aksi barang 1" items={[{ key: 'edit', label: 'Edit', icon, onClick }]} />);
    expect(screen.queryByRole('button', { name: 'Aksi barang 1' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('memakai menu titik tiga saat aksi lebih dari satu dan menampilkan ikon tiap aksi', () => {
    render(<RowActions label="Aksi barang 1" items={[
      { key: 'edit', label: 'Edit', icon },
      { key: 'hapus', label: 'Hapus', icon, danger: true },
      { key: 'sembunyi', label: 'Tersembunyi', icon, hidden: true },
    ]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Aksi barang 1' }));
    const menu = screen.getByRole('menu', { name: 'Aksi barang 1' });
    expect(within(menu).getAllByRole('menuitem')).toHaveLength(2);
    for (const item of within(menu).getAllByRole('menuitem')) {
      expect(item.querySelector('[data-testid="aksi-ikon"]')).not.toBeNull();
      expect(item.className).toContain('w-full');
    }
    expect(within(menu).getByText('Edit')).not.toBeNull();
    expect(within(menu).getByText('Hapus')).not.toBeNull();
  });

  it('tidak merender apa pun saat semua aksi tersembunyi', () => {
    const { container } = render(<RowActions label="Aksi" items={[{ key: 'x', label: 'X', hidden: true }]} />);
    expect(container.querySelector('button')).toBeNull();
  });
});
