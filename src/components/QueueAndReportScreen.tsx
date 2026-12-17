import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Printer,
  RotateCcw,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  MurajaahQueueItem,
  ReferensiSurat,
  Santri,
  Setoran,
} from '../types';
import { buildSetoranCsv } from '../utils/csv';
import {
  buildWeeklyBuckets,
  buildWhatsAppSummary,
  calculateJuzProgressPercentage,
  diffDaysFromToday,
  formatTanggalIndo,
  getTodayIsoDate,
} from '../utils/murajaah';
import {
  buildPrintableRaporHtml,
  exportTextFileNativeOrWeb,
  shareTextNativeOrWeb,
} from '../utils/nativeExport';
import { RecordPreset } from './QuickRecordScreen';

interface QueueAndReportScreenProps {
  mode: 'murajaah' | 'rapor';
  onModeChange: (mode: 'murajaah' | 'rapor') => void;
  settings: AppSettings;
  santriList: Santri[];
  setoranList: Setoran[];
  referensiSurat: ReferensiSurat[];
  suratMap: Map<number, ReferensiSurat>;
  queueItems: MurajaahQueueItem[];
  onStartMurajaah: (preset: RecordPreset) => void;
  onDeleteSetoran: (idSetoran: string) => void;
}

type PeriodeFilter = 'mingguan' | 'bulanan' | 'semua';

export const QueueAndReportScreen: React.FC<QueueAndReportScreenProps> = ({
  mode,
  onModeChange,
  settings,
  santriList,
  setoranList,
  referensiSurat,
  suratMap,
  queueItems,
  onStartMurajaah,
  onDeleteSetoran,
}) => {
  const [queueFilter, setQueueFilter] = useState<'semua' | 'Tinggi' | 'Sedang'>('semua');
  const [selectedSantriId, setSelectedSantriId] = useState<string>('ALL');
  const [periode, setPeriode] = useState<PeriodeFilter>('bulanan');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Print & WA Share modals
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [waPreviewText, setWaPreviewText] = useState<string | null>(null);
  const [copiedToast, setCopiedToast] = useState(false);
  const [exportToast, setExportToast] = useState<string>('');

  const showToast = (msg: string) => {
    setExportToast(msg);
    window.setTimeout(() => setExportToast(''), 4000);
  };

  const santriMap = useMemo(
    () => new Map(santriList.map((s) => [s.id_santri, s])),
    [santriList]
  );

  // Filtered Murajaah Queue
  const visibleQueue = useMemo(() => {
    if (queueFilter === 'semua') return queueItems;
    return queueItems.filter((item) => item.prioritas === queueFilter);
  }, [queueItems, queueFilter]);

  const highCount = queueItems.filter((q) => q.prioritas === 'Tinggi').length;
  const mediumCount = queueItems.filter((q) => q.prioritas === 'Sedang').length;

  // Filtered Setoran for Rapor
  const filteredSetoran = useMemo(() => {
    const maxDays = periode === 'mingguan' ? 7 : periode === 'bulanan' ? 30 : Infinity;

    return setoranList
      .filter((item) => {
        if (selectedSantriId !== 'ALL' && item.id_santri !== selectedSantriId) return false;
        if (maxDays !== Infinity && diffDaysFromToday(item.tanggal) > maxDays) return false;
        return true;
      })
      .sort((a, b) => {
        if (b.tanggal !== a.tanggal) return b.tanggal.localeCompare(a.tanggal);
        return (b.created_at ?? 0) - (a.created_at ?? 0);
      });
  }, [setoranList, selectedSantriId, periode]);

  const reportStats = useMemo(() => {
    const total = filteredSetoran.length;
    const ziyadah = filteredSetoran.filter((s) => s.jenis === 'Ziyadah').length;
    const murajaah = filteredSetoran.filter((s) => s.jenis === 'Murajaah').length;
    const lancar = filteredSetoran.filter((s) => s.nilai === 'Lancar').length;
    const kelancaranPct = total > 0 ? Math.round((lancar / total) * 100) : 0;

    // Progres Juz 30 dihitung dari seluruh riwayat santri terpilih (atau rata-rata santri aktif jika Semua)
    let progresJuzPct = 0;
    if (selectedSantriId !== 'ALL') {
      const allForSantri = setoranList.filter((s) => s.id_santri === selectedSantriId);
      progresJuzPct = calculateJuzProgressPercentage(allForSantri, referensiSurat, 30);
    } else {
      const activeSantri = santriList.filter((s) => s.status_aktif === 1);
      if (activeSantri.length > 0) {
        const sumPct = activeSantri.reduce((acc, santri) => {
          const sSetoran = setoranList.filter((st) => st.id_santri === santri.id_santri);
          return acc + calculateJuzProgressPercentage(sSetoran, referensiSurat, 30);
        }, 0);
        progresJuzPct = Math.round(sumPct / activeSantri.length);
      }
    }

    return { total, ziyadah, murajaah, kelancaranPct, progresJuzPct };
  }, [filteredSetoran, selectedSantriId, setoranList, referensiSurat, santriList]);

  const weeklyBuckets = useMemo(() => {
    const base =
      selectedSantriId === 'ALL'
        ? setoranList
        : setoranList.filter((s) => s.id_santri === selectedSantriId);
    return buildWeeklyBuckets(base, 4);
  }, [setoranList, selectedSantriId]);

  const maxBucketTotal = Math.max(1, ...weeklyBuckets.map((b) => b.total));

  const periodeLabel =
    periode === 'mingguan'
      ? '7 Hari Terakhir (Mingguan)'
      : periode === 'bulanan'
      ? '30 Hari Terakhir (Bulanan)'
      : 'Semua Periode';

  const selectedSantriLabel =
    selectedSantriId === 'ALL'
      ? 'Semua Santri'
      : santriMap.get(selectedSantriId)?.nama_santri || selectedSantriId;

  const handleExportCsv = async () => {
    const csvContent = buildSetoranCsv(filteredSetoran, santriMap, suratMap);
    const res = await exportTextFileNativeOrWeb({
      content: csvContent,
      fileName: `setortahfiz_laporan_${getTodayIsoDate()}.csv`,
      mimeType: 'text/csv;charset=utf-8;',
      shareTitle: `Laporan CSV SetorTahfiz (${selectedSantriLabel})`,
      dialogTitle: 'Simpan / Bagikan Laporan CSV',
    });
    showToast(res.message);
  };

  const handleExportPrintableRapor = async () => {
    const html = buildPrintableRaporHtml({
      namaSekolah: settings.namaSekolah.trim() || 'SD Islam Terpadu',
      namaHalaqah: settings.namaHalaqah.trim() || 'Halaqah Tahfiz',
      namaGuru: settings.namaGuru.trim() || 'Ust. Anggara',
      tanggalCetak: formatTanggalIndo(getTodayIsoDate()),
      periodeLabel,
      santriLabel: selectedSantriLabel,
      totalSetoran: reportStats.total,
      kelancaranPct: reportStats.kelancaranPct,
      progresJuzPct: reportStats.progresJuzPct,
      rows: filteredSetoran.map((item) => ({
        tanggal: item.tanggal,
        namaSantri: santriMap.get(item.id_santri)?.nama_santri || item.id_santri,
        jenis: item.jenis,
        suratAyat: `${suratMap.get(item.no_surat)?.nama_surat || item.no_surat} (${item.ayat_awal}–${item.ayat_akhir})`,
        nilai: item.nilai,
        catatan: item.catatan || '-',
      })),
    });

    const res = await exportTextFileNativeOrWeb({
      content: html,
      fileName: `rapor_setortahfiz_${getTodayIsoDate()}.html`,
      mimeType: 'text/html;charset=utf-8;',
      shareTitle: `Rapor SetorTahfiz - ${selectedSantriLabel}`,
      dialogTitle: 'Simpan / Bagikan File Rapor',
    });
    showToast(res.message);
  };

  const handleSafePrint = () => {
    try {
      if (typeof window.print === 'function') {
        window.print();
      } else {
        void handleExportPrintableRapor();
      }
    } catch {
      void handleExportPrintableRapor();
    }
  };

  const handlePrepareWa = async () => {
    const message = buildWhatsAppSummary({
      settings,
      santriName: selectedSantriLabel,
      periodeLabel,
      totalSetoran: reportStats.total,
      kelancaranPct: reportStats.kelancaranPct,
      progresJuzPct: reportStats.progresJuzPct,
      recentItems: filteredSetoran.slice(0, 5).map((item) => ({
        tanggal: item.tanggal,
        jenis: item.jenis,
        namaSurat: suratMap.get(item.no_surat)?.nama_surat || `No. ${item.no_surat}`,
        ayatAwal: item.ayat_awal,
        ayatAkhir: item.ayat_akhir,
        nilai: item.nilai,
        catatan: item.catatan,
      })),
    });

    try {
      await navigator.clipboard.writeText(message);
      setCopiedToast(true);
      window.setTimeout(() => setCopiedToast(false), 3000);
    } catch {
      // Fallback: user can copy from preview dialog
    }
    setWaPreviewText(message);
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation between Antrean Murajaah and Rapor & Laporan */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F294A]">
            {mode === 'murajaah' ? 'Antrean Murajaah' : 'Rapor & Laporan Capaian'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {mode === 'murajaah'
              ? `Urutan otomatis: Nilai Ulang atau ≥ ${settings.ambangTinggiHari} hari (Tinggi), Ragu atau ${settings.ambangSedangHari}–${Math.max(settings.ambangSedangHari, settings.ambangTinggiHari - 1)} hari (Sedang).`
              : 'Pantau perkembangan hafalan santri dan bagikan laporan ke wali santri.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 bg-white rounded-2xl border border-slate-200/80 shadow-sm shrink-0">
          <button
            type="button"
            onClick={() => onModeChange('murajaah')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
              mode === 'murajaah'
                ? 'bg-[#0F294A] text-white'
                : 'text-slate-600 hover:text-[#0F294A]'
            }`}
          >
            Antrean ({queueItems.length})
          </button>
          <button
            type="button"
            onClick={() => onModeChange('rapor')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
              mode === 'rapor'
                ? 'bg-[#059669] text-white'
                : 'text-slate-600 hover:text-[#0F294A]'
            }`}
          >
            Rapor &amp; Ekspor
          </button>
        </div>
      </div>

      {/* Toast Feedback Ekspor / Bagikan */}
      {exportToast && (
        <div
          role="status"
          className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-semibold flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
          <span>{exportToast}</span>
        </div>
      )}

      {/* MODE A: ANTREAN MURAJAAH */}
      {mode === 'murajaah' && (
        <div className="space-y-4">
          {/* Priority Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setQueueFilter('semua')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                queueFilter === 'semua'
                  ? 'bg-[#0F294A] text-white border-[#0F294A]'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              Semua ({queueItems.length})
            </button>
            <button
              type="button"
              onClick={() => setQueueFilter('Tinggi')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                queueFilter === 'Tinggi'
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Prioritas Tinggi ({highCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setQueueFilter('Sedang')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                queueFilter === 'Sedang'
                  ? 'bg-[#F59E0B] text-[#0F294A] border-[#F59E0B]'
                  : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Prioritas Sedang ({mediumCount})</span>
            </button>
          </div>

          {visibleQueue.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center">
              <CheckCircle2 className="w-10 h-10 text-[#059669] mx-auto mb-3" />
              <h2 className="text-base font-bold text-[#0F294A]">Antrean Murajaah Bersih</h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto">
                Tidak ada hafalan santri pada kategori ini yang perlu segera diulang. Hafalan berstatus Lancar &lt; {settings.ambangSedangHari} hari berada pada zona Aman.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm divide-y divide-slate-100 overflow-hidden">
              {visibleQueue.map((item) => {
                const isHigh = item.prioritas === 'Tinggi';
                return (
                  <div
                    key={item.key}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold ${
                            isHigh ? 'text-rose-700' : 'text-amber-700'
                          }`}
                        >
                          {isHigh ? (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>Prioritas {item.prioritas}</span>
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs text-slate-500 font-medium">
                          {item.santri.kelas || 'Tanpa kelas'}
                        </span>
                      </div>

                      <p className="text-base font-bold text-[#0F294A] truncate">
                        {item.santri.nama_santri}
                      </p>

                      <p className="text-sm text-slate-700">
                        QS. {item.surat.nama_surat}{' '}
                        <span className="font-mono tabular-nums font-semibold">
                          ({item.latestSetoran.ayat_awal}–{item.latestSetoran.ayat_akhir})
                        </span>
                      </p>

                      <p className="text-xs text-slate-500 tabular-nums">
                        {item.alasan} · Terakhir {formatTanggalIndo(item.latestSetoran.tanggal)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onStartMurajaah({
                          id_santri: item.santri.id_santri,
                          jenis: 'Murajaah',
                          no_surat: item.surat.no_surat,
                          ayat_awal: item.latestSetoran.ayat_awal,
                          ayat_akhir: item.latestSetoran.ayat_akhir,
                        })
                      }
                      className={`min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                        isHigh
                          ? 'bg-rose-600 hover:bg-rose-700 text-white'
                          : 'bg-[#0F294A] hover:bg-[#193d6c] text-white'
                      }`}
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Setor Murajaah</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODE B: RAPOR & LAPORAN CAPAIAN */}
      {mode === 'rapor' && (
        <div className="space-y-5">
          {/* Filters */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="filter-santri" className="block text-xs font-bold text-[#0F294A] mb-1.5">
                Filter Santri
              </label>
              <select
                id="filter-santri"
                value={selectedSantriId}
                onChange={(e) => setSelectedSantriId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F3F6FA] text-sm font-semibold text-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#059669]"
              >
                <option value="ALL">Semua Santri ({santriList.length})</option>
                {santriList.map((s) => (
                  <option key={s.id_santri} value={s.id_santri}>
                    {s.nama_santri} {s.status_aktif === 0 ? '(Nonaktif)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-bold text-[#0F294A] mb-1.5">Periode Laporan</span>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F3F6FA] rounded-xl border border-slate-200/70">
                {(['mingguan', 'bulanan', 'semua'] as PeriodeFilter[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriode(p)}
                    className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-bold capitalize transition-all whitespace-nowrap ${
                      periode === p
                        ? 'bg-white text-[#0F294A] shadow-sm'
                        : 'text-slate-500 hover:text-[#0F294A]'
                    }`}
                  >
                    {p === 'mingguan' ? 'Mingguan' : p === 'bulanan' ? 'Bulanan' : 'Semua'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3 Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Total Setoran</p>
              <p className="text-3xl font-extrabold text-[#0F294A] tabular-nums mt-1">
                {reportStats.total}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {reportStats.ziyadah} Ziyadah · {reportStats.murajaah} Murajaah
              </p>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Persentase Kelancaran</p>
              <p className="text-3xl font-extrabold text-[#059669] tabular-nums mt-1">
                {reportStats.kelancaranPct}%
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Setoran bernilai Lancar pada periode ini
              </p>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Progres Juz 30</p>
              <p className="text-3xl font-extrabold text-[#F59E0B] tabular-nums mt-1">
                {reportStats.progresJuzPct}%
              </p>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-[#059669] rounded-full transition-all"
                  style={{ width: `${reportStats.progresJuzPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Weekly Bar Chart + Export Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[#0F294A]">
                    Grafik Setoran per Minggu
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    4 pekan terakhir · {selectedSantriLabel}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600 shrink-0">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#0F294A]" /> Ziyadah
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#059669]" /> Murajaah
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3 items-end h-44 pt-4 border-b border-slate-100 pb-2">
                {weeklyBuckets.map((bucket) => {
                  const totalHeightPct = Math.round((bucket.total / maxBucketTotal) * 100);
                  const ziyadahRatio =
                    bucket.total > 0 ? Math.round((bucket.ziyadah / bucket.total) * 100) : 0;
                  const murajaahRatio = bucket.total > 0 ? 100 - ziyadahRatio : 0;

                  return (
                    <div key={bucket.label} className="flex flex-col items-center h-full justify-end">
                      <span className="text-xs font-bold font-mono tabular-nums text-[#0F294A] mb-1">
                        {bucket.total}
                      </span>
                      <div
                        className="w-full max-w-[48px] bg-slate-100 rounded-t-xl overflow-hidden flex flex-col justify-end transition-all"
                        style={{ height: `${Math.max(6, totalHeightPct)}%` }}
                      >
                        {bucket.total > 0 && (
                          <>
                            <div
                              className="w-full bg-[#059669]"
                              style={{ height: `${murajaahRatio}%` }}
                              title={`Murajaah: ${bucket.murajaah}`}
                            />
                            <div
                              className="w-full bg-[#0F294A]"
                              style={{ height: `${ziyadahRatio}%` }}
                              title={`Ziyadah: ${bucket.ziyadah}`}
                            />
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-4 gap-3 pt-2">
                {weeklyBuckets.map((bucket) => (
                  <p
                    key={bucket.label}
                    className="text-[11px] font-medium text-slate-500 text-center truncate"
                  >
                    {bucket.label}
                  </p>
                ))}
              </div>
            </section>

            {/* Export Actions */}
            <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-sm flex flex-col justify-between space-y-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#0F294A]">
                  Ekspor &amp; Bagikan Rapor
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cetak rapor resmi sekolah, kirim ringkasan ke wali santri, atau unduh cadangan CSV.
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowPrintModal(true)}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#0F294A] hover:bg-[#193d6c] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <FileText className="w-4 h-4 text-[#F59E0B]" />
                  <span>Ekspor PDF (Cetak Rapor)</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrepareWa}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Bagikan WA Wali Santri</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#F3F6FA] hover:bg-slate-200/80 text-[#0F294A] border border-slate-200 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4 text-[#059669]" />
                  <span>Ekspor CSV (Cadangan)</span>
                </button>
              </div>
            </section>
          </div>

          {/* Riwayat Setoran Santri */}
          <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold text-[#0F294A]">
                Riwayat Setoran ({filteredSetoran.length})
              </h2>
              <span className="text-xs text-slate-500">{periodeLabel}</span>
            </div>

            {filteredSetoran.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Tidak ada riwayat setoran pada filter santri dan periode ini.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredSetoran.map((item) => {
                  const santri = santriMap.get(item.id_santri);
                  const surat = suratMap.get(item.no_surat);
                  const nilaiColor =
                    item.nilai === 'Lancar'
                      ? 'text-[#059669]'
                      : item.nilai === 'Ragu'
                      ? 'text-amber-600'
                      : 'text-rose-600';

                  return (
                    <div
                      key={item.id_setoran}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F294A] truncate">
                          {santri?.nama_santri || item.id_santri}
                        </p>
                        <p className="text-xs text-slate-700 mt-0.5">
                          {item.jenis} · QS. {surat?.nama_surat || `No. ${item.no_surat}`}{' '}
                          <span className="font-mono tabular-nums font-semibold">
                            ({item.ayat_awal}–{item.ayat_akhir})
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          {formatTanggalIndo(item.tanggal)}
                          {item.catatan ? ` · ${item.catatan}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`text-xs font-bold ${nilaiColor}`}>{item.nilai}</span>

                        {confirmDeleteId === item.id_setoran ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteSetoran(item.id_setoran);
                                setConfirmDeleteId(null);
                              }}
                              className="min-h-[36px] px-2.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[36px] px-2 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            aria-label="Hapus catatan setoran"
                            onClick={() => setConfirmDeleteId(item.id_setoran)}
                            className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* PRINT / PDF PREVIEW MODAL */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl overflow-hidden print-container my-auto">
            <div className="no-print px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-[#F3F6FA]">
              <h3 className="text-sm font-bold text-[#0F294A]">Pratinjau Rapor Cetak / PDF</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSafePrint}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportPrintableRapor()}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#193d6c] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4 text-[#F59E0B]" />
                  <span>Simpan / Bagikan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintModal(false)}
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-white border border-slate-200 text-slate-600 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6 text-[#0F294A] max-h-[80vh] overflow-y-auto">
              {/* Kop Surat Sekolah Dinamis */}
              <div className="border-b-2 border-[#0F294A] pb-4 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold text-[#059669]">LAPORAN CAPAIAN TAHFIZ AL-QUR&apos;AN</p>
                  <h2 className="text-xl font-extrabold mt-0.5">
                    {settings.namaSekolah.trim() || 'SD Islam Terpadu'}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    {settings.namaHalaqah.trim() || 'Halaqah Tahfiz'} · Pengampu:{' '}
                    {settings.namaGuru.trim() || 'Guru Tahfiz'}
                  </p>
                </div>
                <div className="text-right text-xs text-slate-500 tabular-nums">
                  <p>Tanggal Cetak: {formatTanggalIndo(getTodayIsoDate())}</p>
                  <p>Periode: {periodeLabel}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#F3F6FA]">
                  <p className="text-slate-500">Santri</p>
                  <p className="font-bold text-sm mt-0.5">{selectedSantriLabel}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#F3F6FA]">
                  <p className="text-slate-500">Total Setoran</p>
                  <p className="font-bold text-sm tabular-nums mt-0.5">{reportStats.total} kali</p>
                </div>
                <div className="p-3 rounded-xl bg-[#F3F6FA]">
                  <p className="text-slate-500">Kelancaran</p>
                  <p className="font-bold text-sm tabular-nums mt-0.5">{reportStats.kelancaranPct}%</p>
                </div>
                <div className="p-3 rounded-xl bg-[#F3F6FA]">
                  <p className="text-slate-500">Progres Juz 30</p>
                  <p className="font-bold text-sm tabular-nums mt-0.5">{reportStats.progresJuzPct}%</p>
                </div>
              </div>

              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-600">
                    <th className="py-2 pr-2">Tanggal</th>
                    <th className="py-2 pr-2">Santri</th>
                    <th className="py-2 pr-2">Jenis</th>
                    <th className="py-2 pr-2">Surat &amp; Ayat</th>
                    <th className="py-2 pr-2">Nilai</th>
                    <th className="py-2">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredSetoran.map((item) => (
                    <tr key={item.id_setoran}>
                      <td className="py-2 pr-2 font-mono tabular-nums whitespace-nowrap">
                        {item.tanggal}
                      </td>
                      <td className="py-2 pr-2 font-semibold">
                        {santriMap.get(item.id_santri)?.nama_santri || item.id_santri}
                      </td>
                      <td className="py-2 pr-2">{item.jenis}</td>
                      <td className="py-2 pr-2">
                        {suratMap.get(item.no_surat)?.nama_surat || item.no_surat} ({item.ayat_awal}–
                        {item.ayat_akhir})
                      </td>
                      <td className="py-2 pr-2 font-bold">{item.nilai}</td>
                      <td className="py-2 text-slate-600">{item.catatan || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pt-6 flex justify-end">
                <div className="text-center text-xs">
                  <p className="text-slate-500">Guru Pengampu Tahfiz,</p>
                  <p className="font-bold mt-12 border-t border-slate-300 pt-1 px-6">
                    {settings.namaGuru.trim() || 'Ust. / Usth. Pengampu'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WHATSAPP SHARE MODAL */}
      {waPreviewText !== null && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F294A]">Bagikan ke WhatsApp Wali Santri</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {copiedToast
                    ? 'Pesan sudah disalin ke clipboard.'
                    : 'Salin pesan atau buka langsung di WhatsApp.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWaPreviewText(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <textarea
              readOnly
              rows={9}
              value={waPreviewText}
              className="w-full p-3.5 rounded-2xl bg-[#F3F6FA] border border-slate-200 text-xs font-mono text-[#0F294A] focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(waPreviewText);
                    setCopiedToast(true);
                    window.setTimeout(() => setCopiedToast(false), 2500);
                  } catch {
                    // ignore
                  }
                }}
                className="min-h-[48px] px-4 py-2.5 rounded-2xl border border-slate-200 bg-[#F3F6FA] hover:bg-slate-200 text-[#0F294A] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2"
              >
                {copiedToast ? <Check className="w-4 h-4 text-[#059669]" /> : <Copy className="w-4 h-4" />}
                <span>{copiedToast ? 'Tersalin' : 'Salin Pesan'}</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const res = await shareTextNativeOrWeb({
                    title: `Laporan Setoran Tahfiz - ${selectedSantriLabel}`,
                    text: waPreviewText,
                    dialogTitle: 'Bagikan Laporan ke WhatsApp / Wali Santri',
                  });
                  showToast(res.message);
                }}
                className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2"
              >
                <Share2 className="w-4 h-4" />
                <span>Bagikan ke WA</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
