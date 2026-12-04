import { describe, expect, it } from "vitest";
import { canAccess, visibleNav } from "./nav";
import type { AuthUser } from "./types";

const user = (permissions: string[], isSuperadmin = false): AuthUser => ({
  id: 1, username: "u", email: "u@x", roleId: 1, roleName: "r", isSuperadmin, permissions,
});
const withDomain = (u: AuthUser, domainCode: string | null): AuthUser => ({ ...u, domainCode });
const labels = (u: AuthUser) => visibleNav(u).map((d) => d.key);

describe("visibleNav", () => {
  it("menyembunyikan divisi Gudang Barang Jadi (#6) dan menampilkan Produksi", () => {
    expect(labels(withDomain(user(["item.view"]), "produksi"))).toEqual(["produksi"]);
    expect(labels(withDomain(user(SEEDED.kInventory), "gudang-barang-jadi"))).toEqual([]);
    expect(visibleNav(user([], true)).map((division) => division.key)).toContain("produksi");
    expect(visibleNav(user([], true)).map((division) => division.key)).not.toContain("gudang-barang-jadi");
  });

  it("menampilkan menu Produksi sesuai permission dan domain pengguna", () => {
    const produksi = withDomain(user(["item.view", "purchase-order.view", "material-request.view"]), "produksi");
    const paths = ["/dashboard/produksi/master/data-barang", "/dashboard/produksi/laporan/PO-barang"];
    expect(labels(produksi)).toEqual(["produksi"]);
    expect(itemsOf(produksi, "produksi")).toEqual(["Data Barang", "Lihat PO Barang"]);
    expect(visibleNav(produksi)[0].groups.map((group) => group.title)).toEqual(["Master", "Laporan"]);
    expect(visibleNav(produksi)[0].groups.flatMap((group) => group.items.map((item) => item.href))).toEqual(paths);
    expect(labels(withDomain(user([]), "produksi"))).toEqual([]);
    for (const path of paths) {
      expect(canAccess(produksi, path)).toBe(true);
      expect(canAccess(withDomain(user([]), "produksi"), path)).toBe(false);
      for (const domain of ["inventory", "ppic", "purchasing", "keuangan"]) {
        const otherDivision = withDomain(produksi, domain);
        expect(labels(otherDivision)).not.toContain("produksi");
        expect(canAccess(otherDivision, path)).toBe(false);
      }
    }
  });

  it.each(["material-request.view", "material-request.create"])("menyembunyikan Permintaan Barang walaupun pengguna memiliki %s", (permission) => {
    const produksi = withDomain(user([permission]), "produksi");
    const path = "/dashboard/produksi/transaksi/permintaan-barang";
    expect(labels(produksi)).toEqual([]);
    expect(itemsOf(produksi, "produksi")).toEqual([]);
    expect(itemsOf(user([], true), "produksi")).not.toContain("Permintaan Barang");
    expect(canAccess(produksi, path)).toBe(true);
    expect(canAccess(withDomain(user(["material-request.update"]), "produksi"), path)).toBe(false);
    expect(canAccess(withDomain(user([permission]), "ppic"), path)).toBe(false);
    expect(canAccess(withDomain(user([permission]), "inventory"), path)).toBe(false);
    expect(canAccess(withDomain(user(["item.view", "purchase-order.view"]), "produksi"), path)).toBe(false);
  });

  it.each([
    { permissions: ["item.view"], items: ["Data Barang"], itemAccess: true, poAccess: false },
    { permissions: ["purchase-order.view"], items: ["Lihat PO Barang"], itemAccess: false, poAccess: true },
    { permissions: ["report.view", "purchase-order.create", "purchase-order.update"], items: [], itemAccess: false, poAccess: false },
  ])("menjaga tiap menu Produksi dengan permission baca: $permissions", ({ permissions, items, itemAccess, poAccess }) => {
    const produksi = withDomain(user(permissions), "produksi");
    expect(itemsOf(produksi, "produksi")).toEqual(items);
    expect(canAccess(produksi, "/dashboard/produksi/master/data-barang")).toBe(itemAccess);
    expect(canAccess(produksi, "/dashboard/produksi/laporan/PO-barang")).toBe(poAccess);
  });

  it("membatasi rute Produksi pada master barang dan PO tanpa akses laporan lama atau Purchasing", () => {
    const produksi = withDomain(user(["item.view", "purchase-order.view", "report.view", "purchase-order.update", "item.set-price"]), "produksi");
    expect(canAccess(produksi, "/dashboard/produksi")).toBe(true);
    for (const path of ["/dashboard/produksi/laporan/data-barang", "/dashboard/produksi/laporan/realisasi-spk", "/dashboard/produksi/laporan/realisasi-spk/54", "/dashboard/purchasing/transaksi/buat-po-barang", "/dashboard/purchasing/transaksi/buat-po-barang/edit-po/54"]) {
      expect(canAccess(produksi, path)).toBe(false);
    }
  });

  it("menampilkan menu Keuangan dengan report.view dan menjaga akses divisinya", () => {
    const keuangan = withDomain(user(["report.view"]), "keuangan");
    const paths = ["/dashboard/keuangan/laporan/data-barang", "/dashboard/keuangan/laporan/realisasi-spk"];
    expect(labels(keuangan)).toEqual(["keuangan"]);
    expect(itemsOf(keuangan, "keuangan")).toEqual(["Data Barang", "Realisasi SPK"]);
    expect(visibleNav(keuangan)[0].groups.flatMap((group) => group.items.map((item) => item.href))).toEqual(paths);
    expect(labels(withDomain(user([]), "keuangan"))).toEqual([]);
    for (const path of paths) {
      expect(canAccess(keuangan, path)).toBe(true);
      expect(canAccess(withDomain(user([]), "keuangan"), path)).toBe(false);
      expect(canAccess(withDomain(user(["report.view"]), "ppic"), path)).toBe(false);
      expect(canAccess(withDomain(user(["report.view"]), "purchasing"), path)).toBe(false);
    }
  });

  it("menyembunyikan menu yang belum dipakai di PPIC dan Gudang (#6)", () => {
    const ppic = withDomain(user(SEEDED.ppic), "ppic");
    expect(itemsOf(ppic, "ppic")).not.toContain("Penawaran Harga");
    expect(itemsOf(ppic, "ppic")).not.toContain("Dokubah");
    expect(itemsOf(ppic, "ppic")).not.toContain("SPK Internal & Mutasi Stok");
    expect(itemsOf(ppic, "ppic")).not.toContain("Approval");

    const inventory = withDomain(user(SEEDED.kInventory), "inventory");
    expect(itemsOf(inventory, "gudang")).not.toContain("Checklist Dokubah");
    expect(itemsOf(inventory, "gudang")).not.toContain("Rekap Dokubah");
  });

  it("menampilkan Realisasi SPK di Gudang (dokubah.view) dan PPIC (report.view)", () => {
    const gudang = withDomain(user([...SEEDED.kInventory, "dokubah.view"]), "inventory");
    expect(itemsOf(gudang, "gudang")).toContain("Realisasi SPK");
    const path = "/dashboard/ppic/laporan/realisasi-spk";
    const ppic = withDomain(user(["material-request.create", "report.view"]), "ppic");
    expect(itemsOf(ppic, "ppic")).toContain("Realisasi SPK");
    expect(canAccess(ppic, path)).toBe(true);
    expect(canAccess({ ...ppic, permissions: ["material-request.create"] }, path)).toBe(false);
  });

  it("allows PO readers and creators into PO Barang with their own action permissions", () => {
    const path = "/dashboard/purchasing/transaksi/buat-po-barang";
    for (const permission of ["purchase-order.view", "purchase-order.create"]) {
      const purchasing = withDomain(user(["item.set-price", permission]), "purchasing");
      expect(canAccess(purchasing, path)).toBe(true);
      expect(itemsOf(purchasing, "purchasing")).toContain("PO Barang");
    }
    const withoutPo = withDomain(user(["item.set-price"]), "purchasing");
    expect(canAccess(withoutPo, path)).toBe(false);
    expect(itemsOf(withoutPo, "purchasing")).not.toContain("PO Barang");
  });

  it("guards the purchasing realization report with report.view and its own division", () => {
    const path = "/dashboard/purchasing/laporan/realisasi-spk";
    const purchasing = withDomain(user(["item.set-price", "report.view"]), "purchasing");
    const withoutReport = { ...purchasing, permissions: ["item.set-price"] };
    expect(itemsOf(purchasing, "purchasing")).toContain("Realisasi SPK");
    expect(canAccess(purchasing, path)).toBe(true);
    expect(itemsOf(withoutReport, "purchasing")).not.toContain("Realisasi SPK");
    expect(canAccess(withoutReport, path)).toBe(false);
    expect(canAccess(withDomain(purchasing, "inventory"), path)).toBe(false);
  });

  it("keeps keuangan away from ppic and purchasing users who also hold report.view", () => {
    expect(labels(withDomain(user(SEEDED.ppic), "ppic"))).toEqual(["ppic"]);
    expect(labels(withDomain(user(SEEDED.kPurchasing), "purchasing"))).toEqual(["purchasing"]);
  });

  it("shows every remaining division to a superadmin", () => {
    expect(labels(user([], true))).toEqual(["superadmin", "gudang", "ppic", "purchasing", "keuangan", "produksi"]);
  });

  it("keeps the Super Admin division away from non-superadmins, whatever their permissions", () => {
    const everything = user(["item.view", "location.view", "supplier.view", "inbound.view", "purchase-request.create", "item.set-price"]);
    expect(labels(everything)).not.toContain("superadmin");
  });

  it("shows only the gudang division to an inventory user, without pages outside their permissions", () => {
    const inventory = withDomain(user(["inbound.view", "report.view", "dokubah.view", "item.view", "location.view", "supplier.view"]), "inventory");
    const nav = visibleNav(inventory);
    expect(nav.map((d) => d.key)).toEqual(["gudang"]);
    const hrefs = nav[0].groups.flatMap((g) => g.items.map((i) => i.href));
    expect(hrefs).toContain("/dashboard/gudang/laporan/rekap-permintaan");
    expect(hrefs).not.toContain("/dashboard/gudang/transaksi/barang-keluar");
    expect(hrefs).not.toContain("/dashboard/gudang/laporan/dokubah");
  });

  it("menyembunyikan Gudang Barang Jadi untuk pengguna domain tersebut (#6)", () => {
    const gbj = withDomain(user(SEEDED.kInventory), "gudang-barang-jadi");
    expect(labels(gbj)).toEqual([]);
  });

  it("shows permitted divisions for PPIC and Purchasing users without a domain", () => {
    expect(labels(user(["material-request.create", "item.view"]))).toEqual(["ppic", "produksi"]);
    expect(labels(user(["item.set-price", "supplier.view", "item.view"]))).toEqual(["purchasing", "produksi"]);
  });

  it("falls back to permissions only when the user has no domainCode", () => {
    expect(labels(withDomain(user(SEEDED.ppic), null))).toEqual(["ppic", "keuangan", "produksi"]);
    expect(labels(withDomain(user(SEEDED.kInventory), null))).toEqual(["gudang", "keuangan", "produksi"]);
  });

  it("puts permintaan pembelian under ppic, and also under gudang", () => {
    const hrefs = (u: AuthUser, key: string) => visibleNav(u).find((d) => d.key === key)?.groups.flatMap((g) => g.items.map((i) => i.href)) ?? [];
    const ppic = user(["purchase-request.create", "material-request.create", "item.view"]);
    expect(hrefs(ppic, "ppic")).toContain("/dashboard/ppic/transaksi/permintaan-pembelian");
    expect(hrefs(user(["inbound.view"]), "gudang").some((h) => h.includes("pembelian"))).toBe(false);
  });

  it("also shows permintaan pembelian under gudang, only with purchase-request.create", () => {
    const hrefs = (u: AuthUser) => visibleNav(u).find((d) => d.key === "gudang")?.groups.flatMap((g) => g.items.map((i) => i.href)) ?? [];
    expect(hrefs(user(["inbound.view", "purchase-request.create"]))).toContain("/dashboard/gudang/transaksi/permintaan-pembelian");
    expect(hrefs(withDomain(user(SEEDED.kInventory), "inventory"))).toContain("/dashboard/gudang/transaksi/permintaan-pembelian");
    expect(hrefs(withDomain(user(SEEDED.stafInventory), "inventory"))).toContain("/dashboard/gudang/transaksi/permintaan-pembelian");
  });

  it("shows no division to a user without permissions", () => {
    expect(labels(user([]))).toEqual([]);
  });
});

describe("canAccess", () => {
  const inventory = withDomain(user(["inbound.view", "report.view", "item.view", "location.view"]), "inventory");

  it("allows the overview and pages of the user's own division", () => {
    expect(canAccess(inventory, "/dashboard")).toBe(true);
    expect(canAccess(inventory, "/dashboard/gudang")).toBe(true);
    expect(canAccess(inventory, "/dashboard/gudang/transaksi/barang-masuk")).toBe(true);
  });

  it("denies pages that need a permission the user lacks, including sub-pages", () => {
    expect(canAccess(inventory, "/dashboard/gudang/transaksi/stock-opname")).toBe(false);
    expect(canAccess(inventory, "/dashboard/gudang/transaksi/stock-opname/tambah")).toBe(false);
  });

  it("denies other divisions and superadmin pages", () => {
    expect(canAccess(inventory, "/dashboard/ppic/master/data-barang")).toBe(false);
    expect(canAccess(inventory, "/dashboard/superadmin/users")).toBe(false);
    expect(canAccess(user([], true), "/dashboard/superadmin/users")).toBe(true);
    expect(canAccess(user(["item.view"]), "/dashboard/superadmin/master/data-barang")).toBe(false);
    expect(canAccess(user([], true), "/dashboard/superadmin/master/kategori")).toBe(true);
  });

  it("denies another domain's dashboard even when the permissions match", () => {
    expect(canAccess(withDomain(user(SEEDED.ppic), "ppic"), "/dashboard/purchasing/laporan/rekap-pembelian")).toBe(false);
    expect(canAccess(withDomain(user(SEEDED.kPurchasing), "purchasing"), "/dashboard/ppic/master/data-barang")).toBe(false);
  });

  it("lets unknown paths through so Next.js can answer 404", () => {
    expect(canAccess(inventory, "/dashboard/tidak-ada")).toBe(true);
  });
});

// Permission sets copied from the seeded accounts of the backend (login response, 2026-10-02).
const SEEDED = {
  kInventory: ["purchase-request.create", "inbound.view", "inbound.create", "outbound.view", "outbound.create", "stock-opname.view", "stock-opname.create", "material-request.view", "material-request.update", "report.view", "item.view", "item.create", "item.update", "item.delete", "item.assign-location", "item.adjust-stock", "dokubah.view", "dokubah.approve", "spk-internal.view", "location.view", "location.create", "location.update", "location.delete", "supplier.view"],
  stafInventory: ["purchase-request.create", "inbound.view", "inbound.create", "outbound.view", "outbound.create", "stock-opname.view", "stock-opname.create", "material-request.view", "material-request.update", "report.view", "item.view", "item.create", "item.update", "item.assign-location", "item.adjust-stock", "dokubah.view", "spk-internal.view", "location.view", "location.create", "location.update", "supplier.view"],
  ppic: ["purchase-request.create", "material-request.view", "material-request.create", "report.view", "item.view", "item.create", "item.update", "dokubah.view", "dokubah.create", "dokubah.update", "penawaran-harga.view", "penawaran-harga.create", "penawaran-harga.update", "penawaran-harga.publish", "spk-internal.view", "spk-internal.create", "spk-internal.allocate"],
  kPurchasing: ["purchase-request.approve", "item.view", "item.update", "item.set-price", "purchase-order.view", "purchase-order.create", "supplier.view", "supplier.create", "supplier.update", "supplier.delete", "report.view", "penawaran-harga.view", "penawaran-harga.create", "penawaran-harga.update"],
};

const itemsOf = (u: AuthUser, key: string) =>
  visibleNav(u).find((d) => d.key === key)?.groups.flatMap((g) => g.items.map((i) => i.label)) ?? [];

describe("sidebar per seeded role", () => {
  it("Inventory staff and coordinator see only the Gudang division", () => {
    const koor = withDomain(user(SEEDED.kInventory), "inventory");
    const staf = withDomain(user(SEEDED.stafInventory), "inventory");
    expect(labels(koor)).toEqual(["gudang"]);
    expect(labels(staf)).toEqual(["gudang"]);
    expect(itemsOf(koor, "gudang")).toContain("Rekap Stok Opname");
    expect(itemsOf(koor, "gudang")).not.toContain("Rekap Dokubah");
  });

  it("PPIC sees only the PPIC division even though it holds report.view and item.view", () => {
    const ppic = withDomain(user(SEEDED.ppic), "ppic");
    expect(labels(ppic)).toEqual(["ppic"]);
    expect(itemsOf(ppic, "ppic")).toEqual([
      "Data Barang", "Permintaan Pembelian", "Pengajuan Edit Barang Keluar", "Rekap Pembelian", "Realisasi SPK",
    ]);
    expect(canAccess(ppic, "/dashboard/gudang/laporan/rekap-permintaan")).toBe(false);
    expect(canAccess(ppic, "/dashboard/gudang/master/data-barang")).toBe(false);
  });

  it("PPIC with stock-opname access sees the opname menu", () => {
    const ppic = withDomain(user(["material-request.create", "stock-opname.view", "stock-opname.open"]), "ppic");
    expect(itemsOf(ppic, "ppic")).toContain("Stok Opname");
    expect(canAccess(ppic, "/dashboard/ppic/transaksi/stock-opname")).toBe(true);
  });

  it("Purchasing sees only the Purchasing division with its own pages", () => {
    const p = withDomain(user(SEEDED.kPurchasing), "purchasing");
    expect(labels(p)).toEqual(["purchasing"]);
    expect(itemsOf(p, "purchasing")).toEqual([
      "Data Supplier", "Data Barang", "Permintaan Pembelian", "PO Barang",
      "Rekap Data Barang Masuk", "Rekap Data Barang Keluar", "Realisasi SPK",
    ]);
    expect(canAccess(p, "/dashboard/ppic/transaksi/permintaan-pembelian")).toBe(false);
    expect(canAccess(p, "/dashboard/purchasing/laporan/rekap-pembelian/buat-po/3")).toBe(true);
  });

  it("only PPIC can open the pembelian request pages and only Purchasing approvers see its rekap", () => {
    expect(itemsOf(withDomain(user(SEEDED.kInventory), "inventory"), "gudang")).toContain("Permintaan Pembelian");
    expect(labels(withDomain(user(SEEDED.kInventory), "inventory"))).not.toContain("ppic");
    expect(itemsOf(withDomain(user(SEEDED.kPurchasing), "purchasing"), "purchasing")).toContain("Permintaan Pembelian");
    expect(itemsOf(withDomain(user(["item.set-price"]), "purchasing"), "purchasing")).not.toContain("Permintaan Pembelian");
  });

  it("every nav item declares the permission it needs", () => {
    const all = visibleNav(user([], true)).flatMap((d) => d.groups.flatMap((g) => g.items));
    expect(all.length).toBeGreaterThan(0);
    // A superadmin sees everything, so a missing anyOf would show up as an item reachable with no permission.
    const nobody = visibleNav(user(["inbound.view", "purchase-request.create", "item.set-price"]));
    const leaked = nobody.flatMap((d) => d.groups.flatMap((g) => g.items.filter((i) => !i.anyOf).map((i) => i.label)));
    expect(leaked).toEqual([]);
  });
});


describe("superadmin outbound edit history access", () => {
  const path = "/dashboard/superadmin/laporan/riwayat-edit-barang-keluar";
  it("exposes the history menu only to superadmin", () => {
    expect(itemsOf(user([], true), "superadmin")).toContain("Riwayat Edit Barang Keluar");
    expect(canAccess(user([], true), path)).toBe(true);
    expect(canAccess(user(["outbound.view", "outbound.update", "report.view"]), path)).toBe(false);
    expect(visibleNav(user(["outbound.view", "outbound.update", "report.view"])).flatMap((division) => division.groups.flatMap((group) => group.items)).some((item) => item.href === path)).toBe(false);
  });
});


it('PPIC approvers can review Gudang requests without acquiring creation access in other divisions', () => {
  const path = '/dashboard/ppic/transaksi/permintaan-pembelian';
  const approver = withDomain(user(['purchase-request.approve']), 'ppic');
  expect(canAccess(approver, path)).toBe(true);
  expect(itemsOf(approver, 'ppic')).toContain('Permintaan Pembelian');
  expect(canAccess(withDomain(approver, 'purchasing'), path)).toBe(false);
  expect(labels(user(['purchase-request.approve', 'item.set-price']))).not.toContain('ppic');
});

describe("Lihat PO Barang PPIC", () => {
  const path = "/dashboard/ppic/laporan/PO-barang";
  it("hanya dengan purchase-order.view", () => {
    const base = withDomain(user(["material-request.create"]), "ppic");
    const allowed = withDomain(user(["material-request.create", "purchase-order.view"]), "ppic");
    const hrefs = (u: AuthUser) => visibleNav(u).flatMap((d) => d.groups.flatMap((g) => g.items.map((i) => i.href)));
    expect(hrefs(allowed)).toContain(path);
    expect(hrefs(base)).not.toContain(path);
    expect(canAccess(allowed, path)).toBe(true);
    expect(canAccess(base, path)).toBe(false);
  });
});
