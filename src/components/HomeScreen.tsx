import React from 'react';
import {
  BarChart3,
  BookOpenCheck,
  ChevronRight,
  Clock,
  Pencil,
  Plus,
  RotateCcw,
  Users,
} from 'lucide-react';
import { AppSettings, MurajaahQueueItem, ReferensiSurat, Santri, Setoran } from '../types';
import { formatTanggalIndo, getTodayIsoDate } from '../utils/murajaah';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { PWAInstallButton } from './PWAInstallButton';

interface HomeScreenProps {
  settings: AppSettings;
  santriList: Santri[];
  setoranList: Setoran[];
  suratMap: Map<number, ReferensiSurat>;
  queueItems: MurajaahQueueItem[];
  onGoToCatat: (preset?: {
    id_santri?: string;
    jenis?: 'Ziyadah' | 'Murajaah';
    no_surat?: number;
    ayat_awal?: number;
    ayat_akhir?: number;
  }) => void;
  onGoToMurajaah: () => void;
  onGoToRapor: () => void;
  onOpenSettings: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  settings,
  santriList,
  setoranList,
  suratMap,
  queueItems,
  onGoToCatat,
  onGoToMurajaah,
  onGoToRapor,
  onOpenSettings,
}) => {
  const todayStr = getTodayIsoDate();
  const activeSantri = santriList.filter((s) => s.status_aktif === 1);
  const santriMap = new Map(santriList.map((s) => [s.id_santri, s]));

  const todaySetoran = setoranList.filter((s) => s.tanggal === todayStr);
  const santriSudahSetorIds = new Set(todaySetoran.map((s) => s.id_santri));
  const santriBelumSetorCount = activeSantri.filter(
    (s) => !santriSudahSetorIds.has(s.id_santri)
  ).length;

  const highPriorityCount = queueItems.filter((q) => q.prioritas === 'Tinggi').length;

  const recentSetoran = [...setoranList]
    .sort((a, b) => {
      if (b.tanggal !== a.tanggal) return b.tanggal.localeCompare(a.tanggal);
      return (b.created_at ?? 0) - (a.created_at ?? 0);
    })
    .slice(0, 8);

  const { isInstalled, isSingleFileMode } = usePWAInstall();
  const displayGuru = settings.namaGuru.trim() || 'Ust. Anggara';
  const displaySekolah = settings.namaSekolah.trim() || 'SD Islam Terpadu';
  const displayHalaqah = settings.namaHalaqah.trim() || 'Halaqah Tahfiz';

  return (
    <div className="space-y-6">
      {/* Dynamic Greeting Hero Card */}
      <section className="bg-[#0F294A] text-white rounded-3xl p-5 sm:p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-emerald-300">
              Assalamu&apos;alaikum,
            </p>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight mt-0.5 truncate">
              {displayGuru}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
              {displaySekolah} · {displayHalaqah}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            title="Ubah Profil Sekolah & Halaqah"
          >
            <Pencil className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Ubah Profil</span>
          </button>
        </div>

        {/* 3 Summary Cards */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 mt-5">
          <div className="bg-white/10 rounded-2xl p-3 sm:p-4 border border-white/10">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] sm:text-xs text-slate-200 font-medium leading-tight">
                Setoran Hari Ini
              </span>
              <BookOpenCheck className="w-4 h-4 text-[#10B981] shrink-0 hidden sm:block" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-1.5">
              {todaySetoran.length}
            </p>
            <p className="text-[11px] text-slate-300 mt-0.5">setoran</p>
          </div>

          <button
            type="button"
            onClick={onGoToMurajaah}
            className="bg-white/10 hover:bg-white/15 text-left rounded-2xl p-3 sm:p-4 border border-white/10 transition-colors"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] sm:text-xs text-slate-200 font-medium leading-tight">
                Antrean Murajaah
              </span>
              <Clock className="w-4 h-4 text-[#F59E0B] shrink-0 hidden sm:block" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-1.5 text-[#F59E0B]">
              {queueItems.length}
            </p>
            <p className="text-[11px] text-slate-300 mt-0.5 truncate">
              {highPriorityCount > 0 ? `${highPriorityCount} prioritas tinggi` : 'terjadwal'}
            </p>
          </button>

          <div className="bg-white/10 rounded-2xl p-3 sm:p-4 border border-white/10">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] sm:text-xs text-slate-200 font-medium leading-tight">
                Belum Setor
              </span>
              <Users className="w-4 h-4 text-slate-300 shrink-0 hidden sm:block" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-1.5">
              {santriBelumSetorCount}
            </p>
            <p className="text-[11px] text-slate-300 mt-0.5 truncate">
              dari {activeSantri.length} santri
            </p>
          </div>
        </div>
      </section>

      {/* Main Layout Split for Desktop, Stacked for Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 3 Large Action Buttons */}
        <section className="lg:col-span-5 space-y-3">
          <h2 className="text-sm font-bold text-[#0F294A] px-1">Aksi Cepat Guru</h2>

          <button
            type="button"
            onClick={() => onGoToCatat()}
            className="w-full min-h-[72px] p-4 sm:p-5 rounded-2xl bg-[#059669] hover:bg-[#047857] active:scale-[0.99] text-white shadow-sm flex items-center justify-between gap-4 transition-all text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <Plus className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-base sm:text-lg font-bold leading-tight">+ Catat Setoran</p>
                <p className="text-xs text-emerald-100 mt-0.5 truncate">
                  Input Ziyadah atau Murajaah sekali tap
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 shrink-0 opacity-80" />
          </button>

          <button
            type="button"
            onClick={onGoToMurajaah}
            className="w-full min-h-[72px] p-4 sm:p-5 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.99] text-[#0F294A] border border-slate-200/80 shadow-sm flex items-center justify-between gap-4 transition-all text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-[#F59E0B] flex items-center justify-center shrink-0">
                <RotateCcw className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-base font-bold leading-tight">Antrean Murajaah</p>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {queueItems.length > 0
                    ? `${queueItems.length} hafalan perlu diulang`
                    : 'Semua hafalan santri terpantau aman'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 shrink-0 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={onGoToRapor}
            className="w-full min-h-[72px] p-4 sm:p-5 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.99] text-[#0F294A] border border-slate-200/80 shadow-sm flex items-center justify-between gap-4 transition-all text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-[#0F294A] flex items-center justify-center shrink-0">
                <BarChart3 className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-base font-bold leading-tight">Rapor &amp; Laporan</p>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  Progres Juz, grafik mingguan, ekspor PDF &amp; WA
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 shrink-0 text-slate-400" />
          </button>
        </section>

        {/* Recent Deposits List */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#0F294A]">Setoran Terakhir</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Riwayat pencatatan terbaru dari perangkat ini
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToRapor}
              className="min-h-[44px] px-3 text-xs font-semibold text-[#059669] hover:underline whitespace-nowrap shrink-0"
            >
              Lihat Semua
            </button>
          </div>

          {recentSetoran.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-semibold text-[#0F294A]">Belum ada catatan setoran</p>
              <p className="text-xs text-slate-500 mt-1">
                Tekan tombol &ldquo;+ Catat Setoran&rdquo; untuk memulai pencatatan pertama.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentSetoran.map((item) => {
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
                    className="px-5 py-3.5 hover:bg-slate-50/70 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0F294A] truncate">
                        {santri?.nama_santri || item.id_santri}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 truncate">
                        {item.jenis} · QS. {surat?.nama_surat || `No. ${item.no_surat}`}{' '}
                        <span className="font-mono tabular-nums">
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
                      <button
                        type="button"
                        onClick={() =>
                          onGoToCatat({
                            id_santri: item.id_santri,
                            jenis: 'Murajaah',
                            no_surat: item.no_surat,
                            ayat_awal: item.ayat_awal,
                            ayat_akhir: item.ayat_akhir,
                          })
                        }
                        title="Catat murajaah untuk bagian ini"
                        className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-[#059669] hover:bg-emerald-50 flex items-center justify-center transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Install / Download Offline Section (hanya tampil di browser web, disembunyikan di APK) */}
      {!isInstalled && !isSingleFileMode && (
        <section className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#0F294A]">Simpan Aplikasi ke Perangkat</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pasang di layar utama HP atau unduh file HTML tunggal untuk dipakai penuh tanpa internet.
            </p>
          </div>
          <PWAInstallButton variant="light" />
        </section>
      )}
    </div>
  );
};
