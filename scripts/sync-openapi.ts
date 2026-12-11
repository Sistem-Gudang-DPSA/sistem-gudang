// Menyalin spec OpenAPI dari backend yang sedang berjalan ke docs/openapi.json.
// Test kontrak (src/test/integration/api-contract.test.ts) membaca file ini.
// Pakai: bun run sync:openapi  (BACKEND_URL default http://localhost:3001)
const base = process.env.BACKEND_URL ?? "http://localhost:3001";
const res = await fetch(`${base}/openapi.json`);
if (!res.ok) throw new Error(`GET ${base}/openapi.json -> ${res.status}`);
await Bun.write("docs/openapi.json", `${JSON.stringify(await res.json(), null, 2)}\n`);
console.log(`docs/openapi.json diperbarui dari ${base}`);
