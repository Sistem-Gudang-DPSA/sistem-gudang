import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Gudang from "@/app/dashboard/gudang/laporan/realisasi-dokubah/[id]/page";
import Ppic from "@/app/dashboard/ppic/laporan/realisasi-spk/[id]/page";
import Purchasing from "@/app/dashboard/purchasing/laporan/realisasi-spk/[id]/page";

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "SPK%2F01" }),
  usePathname: () => "/dashboard/ppic/laporan/realisasi-spk/SPK%2F01",
}));
vi.mock("@/domains/inventory/components/RealisasiSPK", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/domains/inventory/components/RealisasiSPK")>(),
  loadAllItems: vi.fn(async () => []),
  loadItemSpk: vi.fn(async () => []),
  loadRincianPerItem: vi.fn(async () => new Map()),
  loadRincianSpk: vi.fn(async () => ({
    id: "SPK/01", noSpk: "SPK/01", client: "PT Maju", anggaran: null, totalBiaya: 98765,
    rows: [{ kode: "BRG-1", nama: "Triplex", satuan: "lbr", kuota: 0, qty: 2, harga: 49382.5, biaya: 98765 }],
  })),
}));

describe("rincian Realisasi SPK tanpa kolom uang", () => {
  it("dipakai Gudang, PPIC, dan Purchasing, tanpa harga atau biaya", async () => {
    expect(Gudang).toBe(Ppic);
    expect(Purchasing).toBe(Ppic);
    render(<Ppic />);
    await screen.findByText("Triplex");
    expect(screen.getByRole("columnheader", { name: "Terpakai" })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Rp|Harga|Biaya|Anggaran|98\.765/);
    expect(screen.getByRole("link", { name: /Kembali/ }).getAttribute("href")).toBe("/dashboard/ppic/laporan/realisasi-spk");
  });
});
