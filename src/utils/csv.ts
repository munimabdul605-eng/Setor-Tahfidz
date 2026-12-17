import { JenisSetoran, NilaiSetoran, ReferensiSurat, Santri, Setoran } from '../types';

export interface ParsedCsvResult {
  santri: Santri[];
  referensiSurat: ReferensiSurat[];
  setoran: Setoran[];
  detectedType: 'santri' | 'referensi_surat' | 'setoran' | 'mixed' | 'unknown';
  rowCount: number;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeHeader(h: string): string {
  return h
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

function normalizeJenis(val: string): JenisSetoran {
  const lower = val.trim().toLowerCase();
  if (lower.includes('muraja') || lower.includes('muroja') || lower.includes('ulang')) {
    return 'Murajaah';
  }
  return 'Ziyadah';
}

function normalizeNilai(val: string): NilaiSetoran {
  const lower = val.trim().toLowerCase();
  if (lower.includes('ulang') || lower.includes('kurang')) return 'Ulang';
  if (lower.includes('ragu') || lower.includes('cukup')) return 'Ragu';
  return 'Lancar';
}

export function parseCsvText(rawText: string): ParsedCsvResult {
  const cleanText = rawText.replace(/^\uFEFF/, '').trim();
  const empty: ParsedCsvResult = {
    santri: [],
    referensiSurat: [],
    setoran: [],
    detectedType: 'unknown',
    rowCount: 0,
  };

  if (!cleanText) return empty;

  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  if (lines.length < 2) return empty;

  const firstLine = lines[0];
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  if (commaCount === 0 && semiCount === 0) return empty;

  const delimiter = semiCount > commaCount ? ';' : ',';
  const headers = splitCsvLine(firstLine, delimiter).map(normalizeHeader);

  const hasSantriCols =
    headers.includes('nama_santri') ||
    (headers.includes('id_santri') && (headers.includes('nama') || headers.includes('kelas')));
  const hasSetoranCols =
    headers.includes('id_setoran') ||
    (headers.includes('no_surat') && headers.includes('ayat_awal')) ||
    (headers.includes('tanggal') && headers.includes('jenis'));
  const hasSuratCols =
    headers.includes('no_surat') &&
    headers.includes('nama_surat') &&
    headers.includes('jumlah_ayat') &&
    !headers.includes('ayat_awal');

  if (!hasSantriCols && !hasSetoranCols && !hasSuratCols) {
    return empty;
  }

  const santri: Santri[] = [];
  const referensiSurat: ReferensiSurat[] = [];
  const setoran: Setoran[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    if (cols.every((c) => !c)) continue;

    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? '';
    });

    if (hasSuratCols) {
      const noSurat = parseInt(row.no_surat, 10);
      const jumlahAyat = parseInt(row.jumlah_ayat, 10);
      if (!isNaN(noSurat) && row.nama_surat && !isNaN(jumlahAyat)) {
        referensiSurat.push({
          no_surat: noSurat,
          nama_surat: row.nama_surat,
          jumlah_ayat: jumlahAyat,
          juz: parseInt(row.juz, 10) || 30,
        });
      }
    } else if (hasSetoranCols) {
      const noSurat = parseInt(row.no_surat, 10);
      const ayatAwal = parseInt(row.ayat_awal, 10) || 1;
      const ayatAkhir = parseInt(row.ayat_akhir, 10) || ayatAwal;
      const idSantri = row.id_santri || '';
      if (idSantri && !isNaN(noSurat)) {
        setoran.push({
          id_setoran: row.id_setoran || `SET-CSV-${Date.now()}-${i}`,
          id_santri: idSantri,
          tanggal: row.tanggal || new Date().toISOString().slice(0, 10),
          jenis: normalizeJenis(row.jenis || 'Ziyadah'),
          no_surat: noSurat,
          ayat_awal: ayatAwal,
          ayat_akhir: Math.max(ayatAwal, ayatAkhir),
          nilai: normalizeNilai(row.nilai || 'Lancar'),
          catatan: row.catatan || '',
          created_at: Date.now() - i * 1000,
        });
      }
    } else if (hasSantriCols) {
      const nama = row.nama_santri || row.nama || '';
      if (nama) {
        const statusRaw = (row.status_aktif ?? '1').toLowerCase();
        const statusAktif: 0 | 1 =
          statusRaw === '0' || statusRaw === 'nonaktif' || statusRaw === 'false' ? 0 : 1;
        santri.push({
          id_santri: row.id_santri || `S${String(i).padStart(3, '0')}`,
          nama_santri: nama,
          kelas: row.kelas || '',
          halaqah: row.halaqah || '',
          status_aktif: statusAktif,
        });
      }
    }
  }

  let detectedType: ParsedCsvResult['detectedType'] = 'unknown';
  if (santri.length > 0) detectedType = 'santri';
  else if (referensiSurat.length > 0) detectedType = 'referensi_surat';
  else if (setoran.length > 0) detectedType = 'setoran';

  return {
    santri,
    referensiSurat,
    setoran,
    detectedType,
    rowCount: santri.length + referensiSurat.length + setoran.length,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSetoranCsv(
  setoranList: Setoran[],
  santriMap: Map<string, Santri>,
  suratMap: Map<number, ReferensiSurat>
): string {
  const headers = [
    'id_setoran',
    'id_santri',
    'nama_santri',
    'kelas',
    'halaqah',
    'tanggal',
    'jenis',
    'no_surat',
    'nama_surat',
    'ayat_awal',
    'ayat_akhir',
    'nilai',
    'catatan',
  ];

  const rows = setoranList.map((item) => {
    const s = santriMap.get(item.id_santri);
    const sur = suratMap.get(item.no_surat);
    return [
      item.id_setoran,
      item.id_santri,
      s?.nama_santri || '-',
      s?.kelas || '-',
      s?.halaqah || '-',
      item.tanggal,
      item.jenis,
      item.no_surat,
      sur?.nama_surat || `Surat ${item.no_surat}`,
      item.ayat_awal,
      item.ayat_akhir,
      item.nilai,
      item.catatan || '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return '\uFEFF' + [headers.join(','), ...rows].join('\n');
}

export const SAMPLE_SANTRI_CSV_TEMPLATE = `id_santri,nama_santri,kelas,halaqah,status_aktif
S001,Ahmad Fauzan,Kelas 4A,Halaqah Umar,1
S002,Aisyah Azzahra,Kelas 4A,Halaqah Umar,1
S003,Muhammad Rayyan,Kelas 4B,Halaqah Abu Bakar,1`;
