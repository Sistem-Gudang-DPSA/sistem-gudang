import JumlahInput from '../JumlahInput';
import { inputClass } from './styles';
import { MAX_ALASAN, peringatanJumlahMasuk, peringatanQc, totalQc, type useFormBarangMasuk } from './useFormBarangMasuk';

type QcForm = Pick<ReturnType<typeof useFormBarangMasuk>, 'baris' | 'preview' | 'patchBaris'>;

const barisClass = 'flex items-start justify-between gap-4 py-1';
const angka = (value: string | number) => Number(value).toLocaleString('id-ID', { maximumFractionDigits: 3 });
const KOLOM = [['qtyLolos', 'Barang lolos QC'], ['qtyGagal', 'Barang tidak lolos QC']] as const;

export default function HasilQc({ f }: { f: QcForm }) {
  if (f.baris.length === 0) return null;
  return (
    <section aria-label="Hasil QC" className="mt-5 space-y-3">
      <h3 className="text-sm font-bold text-gray-900">Hasil QC</h3>
      {f.baris.map((row, index) => {
        const name = row.name || `baris ${index + 1}`;
        const siap = !!row.itemId && !peringatanJumlahMasuk(row.qtyArrived, 'kedatangan');
        const terisi = !!(row.qtyLolos || row.qtyGagal);
        const cocok = siap && totalQc(row) === Number(row.qtyArrived);
        return (
          <div key={row.key} role="group" aria-label={`Hasil QC ${name}`} className="max-w-md rounded-lg border border-gray-200 p-3 text-sm text-gray-800">
            <p className="mb-1 font-semibold">{index + 1}. {name} <span className="font-normal text-gray-500">(kedatangan: {siap ? `${angka(row.qtyArrived)} ${row.unit}` : '-'})</span></p>
            {KOLOM.map(([field, label]) => (
              <div key={field} className={barisClass}>
                <span>{label}</span>
                {f.preview ? <span className="font-semibold">{angka(row[field])}</span> : (
                  <JumlahInput validate={peringatanQc} aria-label={`${label} ${name}`} value={row[field]} disabled={!siap} placeholder="0"
                    onValueChange={(value) => f.patchBaris(row.key, { [field]: value })}
                    className="w-24 rounded-md border border-gray-300 px-2 py-1 text-center text-sm disabled:bg-gray-100" />
                )}
              </div>
            ))}
            <div className={`${barisClass} border-t border-gray-400 font-semibold ${terisi && !cocok ? 'text-red-600' : ''}`}>
              <span>Total</span>
              <span>{angka(totalQc(row))} / {siap ? angka(row.qtyArrived) : '-'}</span>
            </div>
            {Number(row.qtyGagal) > 0 && (f.preview ? <p className="mt-1">Alasan tidak lolos: {row.alasan}</p> : (
              <input type="text" aria-label={`Alasan tidak lolos ${name}`} value={row.alasan} maxLength={MAX_ALASAN} placeholder="Alasan tidak lolos QC"
                onChange={(event) => f.patchBaris(row.key, { alasan: event.target.value })} className={`${inputClass} mt-2`} />
            ))}
          </div>
        );
      })}
    </section>
  );
}
