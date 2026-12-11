import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { installFakeApi, paged } from "@/test/fake-api";
import Page from "@/app/dashboard/ppic/transaksi/pengajuan-edit-barang-keluar/page";

const row = {
  request: { id: 3, outboundId: 8, status: "PENDING", requestedBy: 1, requestedAt: "2026-11-09T02:00:00Z" },
  outbound: { id: 8, noTransaksi: "OUT-000008", clientName: "PT Jaya", spk: "SPK-1", itemName: "Meja" },
  requestedByName: "Admin Gudang",
};

describe("Pengajuan Edit Barang Keluar PPIC", () => {
  it("menyetujui pengajuan tanpa tautan ke halaman Super Admin", async () => {
    const api = installFakeApi({
      "GET /api/v1/outbound/edit-requests": paged([row]),
      "POST /api/v1/outbound/8/edit-request/approve": {},
    });
    render(<Page />);
    fireEvent.click(await screen.findByRole("button", { name: "Setujui edit barang keluar 8" }));
    await waitFor(() => expect(api.calls("POST /api/v1/outbound/8/edit-request/approve")).toHaveLength(1));
    expect(screen.queryByRole("link", { name: "Lihat Riwayat Edit Gudang" })).toBeNull();
  });
});
