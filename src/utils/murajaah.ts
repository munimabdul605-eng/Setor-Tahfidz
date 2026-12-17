import {
  AppSettings,
  MurajaahQueueItem,
  PrioritasMurajaah,
  ReferensiSurat,
  Santri,
  Setoran,
} from '../types';

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDaysFromToday(dateStr: string): number {
  const todayStr = getTodayIsoDate();
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [sy, sm, sd] = dateStr.split('-').map(Number);
  if (!sy || !sm || !sd) return 0;

  const todayUtc = Date.UTC(ty, tm - 1, td);
  const targetUtc = Date.UTC(sy, sm - 1, sd);
  const diff = Math.floor((todayUtc - targetUtc) / 86400000);
  return Math.max(0, diff);
}

export function formatTanggalIndo(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const bulan = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  return `${d} ${bulan[m - 1] ?? m} ${y}`;
}

export function computeMurajaahQueue(
  santriList: Santri[],
  setoranList: Setoran[],
  suratMap: Map<number, ReferensiSurat>,
  settings: AppSettings
): MurajaahQueueItem[] {
  const activeSantriMap = new Map<string, Santri>();
  santriList
    .filter((s) => s.status_aktif === 1)
    .forEach((s) => activeSantriMap.set(s.id_santri, s));

  // Ambil setoran terbaru untuk setiap kombinasi (id_santri + no_surat)
  const latestPerPair = new Map<string, Setoran>();

  for (const item of setoranList) {
    if (!activeSantriMap.has(item.id_santri)) continue;
    const key = `${item.id_santri}__${item.no_surat}`;
    const existing = latestPerPair.get(key);
    if (!existing) {
      latestPerPair.set(key, item);
    } else {
      const isNewerDate = item.tanggal > existing.tanggal;
      const isSameDateNewerCreated =
        item.tanggal === existing.tanggal && (item.created_at ?? 0) > (existing.created_at ?? 0);
      if (isNewerDate || isSameDateNewerCreated) {
        latestPerPair.set(key, item);
      }
    }
  }

  const highThreshold = Math.max(1, settings.ambangTinggiHari || 14);
  const mediumThreshold = Math.max(1, Math.min(highThreshold - 1, settings.ambangSedangHari || 7));

  const queue: MurajaahQueueItem[] = [];

  latestPerPair.forEach((latest, key) => {
    const santri = activeSantriMap.get(latest.id_santri);
    const surat = suratMap.get(latest.no_surat);
    if (!santri || !surat) return;

    const selisihHari = diffDaysFromToday(latest.tanggal);

    let prioritas: PrioritasMurajaah = 'Aman';
    let alasan = '';

    if (latest.nilai === 'Ulang' || selisihHari >= highThreshold) {
      prioritas = 'Tinggi';
      if (latest.nilai === 'Ulang' && selisihHari >= highThreshold) {
        alasan = `Nilai terakhir Ulang · ${selisihHari} hari lalu`;
      } else if (latest.nilai === 'Ulang') {
        alasan = `Perlu diulang (nilai terakhir Ulang)`;
      } else {
        alasan = `Belum diulang ${selisihHari} hari (≥ ${highThreshold} hari)`;
      }
    } else if (latest.nilai === 'Ragu' || (selisihHari >= mediumThreshold && selisihHari < highThreshold)) {
      prioritas = 'Sedang';
      if (latest.nilai === 'Ragu' && selisihHari >= mediumThreshold) {
        alasan = `Nilai Ragu · ${selisihHari} hari lalu`;
      } else if (latest.nilai === 'Ragu') {
        alasan = `Masih ragu (nilai terakhir Ragu)`;
      } else {
        alasan = `Belum diulang ${selisihHari} hari (${mediumThreshold}–${highThreshold - 1} hari)`;
      }
    }

    if (prioritas !== 'Aman') {
      queue.push({
        key,
        santri,
        surat,
        latestSetoran: latest,
        selisihHari,
        prioritas,
        alasan,
      });
    }
  });

  // Urutkan otomatis: Prioritas Tinggi dulu, lalu selisih hari terbanyak
  queue.sort((a, b) => {
    const rank = { Tinggi: 0, Sedang: 1, Aman: 2 };
    if (rank[a.prioritas] !== rank[b.prioritas]) {
      return rank[a.prioritas] - rank[b.prioritas];
    }
    if (a.latestSetoran.nilai === 'Ulang' && b.latestSetoran.nilai !== 'Ulang') return -1;
    if (b.latestSetoran.nilai === 'Ulang' && a.latestSetoran.nilai !== 'Ulang') return 1;
    return b.selisihHari - a.selisihHari;
  });

  return queue;
}

export function calculateJuzProgressPercentage(
  setoranList: Setoran[],
  referensiSurat: ReferensiSurat[],
  targetJuz = 30
): number {
  const juzSurats = referensiSurat.filter((s) => s.juz === targetJuz);
  const totalAyatJuz = juzSurats.reduce((sum, s) => sum + s.jumlah_ayat, 0);
  if (totalAyatJuz === 0) return 0;

  const juzSuratIds = new Set(juzSurats.map((s) => s.no_surat));
  const coveredMap = new Map<number, Set<number>>();

  for (const item of setoranList) {
    if (!juzSuratIds.has(item.no_surat)) continue;
    // Hanya hitung ayat yang sudah disetor minimal Ragu atau Lancar (atau semua jika sudah disetor)
    if (item.nilai === 'Ulang') continue;
    if (!coveredMap.has(item.no_surat)) {
      coveredMap.set(item.no_surat, new Set<number>());
    }
    const set = coveredMap.get(item.no_surat)!;
    for (let a = item.ayat_awal; a <= item.ayat_akhir; a++) {
      set.add(a);
    }
  }

  let coveredCount = 0;
  coveredMap.forEach((ayatSet) => {
    coveredCount += ayatSet.size;
  });

  return Math.min(100, Math.round((coveredCount / totalAyatJuz) * 100));
}

export interface WeeklyBarBucket {
  label: string;
  ziyadah: number;
  murajaah: number;
  total: number;
}

export function buildWeeklyBuckets(setoranList: Setoran[], weeks = 4): WeeklyBarBucket[] {
  const today = new Date();
  const buckets: WeeklyBarBucket[] = [];

  for (let w = weeks - 1; w >= 0; w--) {
    const end = new Date(today);
    end.setDate(today.getDate() - w * 7);
    const start = new Date(end);
    start.setDate(end.getDate() - 6);

    const startStr = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
    const endStr = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;

    const label =
      w === 0
        ? 'Minggu Ini'
        : `${start.getDate()}/${start.getMonth() + 1}–${end.getDate()}/${end.getMonth() + 1}`;

    let ziyadah = 0;
    let murajaah = 0;
    for (const s of setoranList) {
      if (s.tanggal >= startStr && s.tanggal <= endStr) {
        if (s.jenis === 'Ziyadah') ziyadah++;
        else murajaah++;
      }
    }
    buckets.push({
      label,
      ziyadah,
      murajaah,
      total: ziyadah + murajaah,
    });
  }

  return buckets;
}

export function buildWhatsAppSummary(params: {
  settings: AppSettings;
  santriName: string;
  periodeLabel: string;
  totalSetoran: number;
  kelancaranPct: number;
  progresJuzPct: number;
  recentItems: Array<{
    tanggal: string;
    jenis: string;
    namaSurat: string;
    ayatAwal: number;
    ayatAkhir: number;
    nilai: string;
    catatan: string;
  }>;
}): string {
  const sekolah = params.settings.namaSekolah.trim() || 'SD Islam Terpadu';
  const guru = params.settings.namaGuru.trim() || 'Guru Tahfiz';
  const halaqah = params.settings.namaHalaqah.trim() || 'Halaqah Tahfiz';

  const lines: string[] = [
    `*LAPORAN SETORAN TAHFIZ*`,
    `${sekolah}`,
    `${halaqah} · Pengampu: ${guru}`,
    ``,
    `Nama Santri: *${params.santriName}*`,
    `Periode: ${params.periodeLabel}`,
    `Total Setoran: ${params.totalSetoran} kali`,
    `Kelancaran: ${params.kelancaranPct}%`,
    `Progres Juz 30: ${params.progresJuzPct}%`,
  ];

  if (params.recentItems.length > 0) {
    lines.push(``, `*Riwayat Terbaru:*`);
    params.recentItems.slice(0, 5).forEach((r, idx) => {
      const note = r.catatan ? ` _(${r.catatan})_` : '';
      lines.push(
        `${idx + 1}. ${formatTanggalIndo(r.tanggal)} · ${r.jenis}: QS. ${r.namaSurat} (${r.ayatAwal}–${r.ayatAkhir}) [${r.nilai}]${note}`
      );
    });
  }

  lines.push(``, `Mohon dukungan murajaah ananda di rumah. Jazakumullahu khairan.`);
  return lines.join('\n');
}
