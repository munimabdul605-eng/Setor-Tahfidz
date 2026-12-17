import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookPlus,
  Home,
  RotateCcw,
  Settings,
} from 'lucide-react';
import { HomeScreen } from './components/HomeScreen';
import { MushafLogo } from './components/MushafLogo';
import { QueueAndReportScreen } from './components/QueueAndReportScreen';
import { QuickRecordScreen, RecordPreset } from './components/QuickRecordScreen';
import { SettingsModal } from './components/SettingsModal';
import { SplashScreen } from './components/SplashScreen';
import { createSampleSeedData, DEFAULT_SETTINGS } from './data/surahData';
import { ActiveTab, AppSettings, ReferensiSurat, Santri, Setoran } from './types';
import { computeMurajaahQueue } from './utils/murajaah';
import {
  initializeDatabase,
  saveAppSettings,
  saveReferensiSuratList,
  saveSantriList,
  saveSetoranList,
} from './utils/storage';

export default function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('beranda');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [santriList, setSantriList] = useState<Santri[]>([]);
  const [setoranList, setSetoranList] = useState<Setoran[]>([]);
  const [referensiSurat, setReferensiSurat] = useState<ReferensiSurat[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [recordPreset, setRecordPreset] = useState<RecordPreset | null>(null);

  useEffect(() => {
    let mounted = true;
    initializeDatabase().then((state) => {
      if (!mounted) return;
      setSantriList(state.santri);
      setSetoranList(state.setoran);
      setReferensiSurat(state.referensiSurat);
      setSettings(state.settings);
      setIsLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const suratMap = useMemo(
    () => new Map(referensiSurat.map((s) => [s.no_surat, s])),
    [referensiSurat]
  );

  const queueItems = useMemo(
    () => computeMurajaahQueue(santriList, setoranList, suratMap, settings),
    [santriList, setoranList, suratMap, settings]
  );

  const handleUpdateSettings = (updated: AppSettings) => {
    setSettings(updated);
    saveAppSettings(updated);
  };

  const handleSaveOnboarding = (partial: Partial<AppSettings>) => {
    const next = { ...settings, ...partial };
    setSettings(next);
    saveAppSettings(next);
  };

  const handleSaveSetoran = (newRecord: Omit<Setoran, 'id_setoran' | 'created_at'>) => {
    const item: Setoran = {
      ...newRecord,
      id_setoran: `SET-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      created_at: Date.now(),
    };
    const next = [item, ...setoranList];
    setSetoranList(next);
    saveSetoranList(next);
  };

  const handleDeleteSetoran = (idSetoran: string) => {
    const next = setoranList.filter((s) => s.id_setoran !== idSetoran);
    setSetoranList(next);
    saveSetoranList(next);
  };

  const handleUpsertSantriList = (incoming: Santri[]) => {
    const map = new Map<string, Santri>();
    santriList.forEach((s) => map.set(s.id_santri, s));
    incoming.forEach((s) => map.set(s.id_santri, s));
    const merged = Array.from(map.values());
    setSantriList(merged);
    saveSantriList(merged);
  };

  const handleToggleSantriStatus = (idSantri: string) => {
    const next = santriList.map((s) =>
      s.id_santri === idSantri
        ? { ...s, status_aktif: (s.status_aktif === 1 ? 0 : 1) as 0 | 1 }
        : s
    );
    setSantriList(next);
    saveSantriList(next);
  };

  const handleAddManualSantri = (santriData: Omit<Santri, 'id_santri'>) => {
    const newId = `S${String(santriList.length + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`;
    const next = [...santriList, { id_santri: newId, ...santriData }];
    setSantriList(next);
    saveSantriList(next);
  };

  const handleMergeReferensiSurat = (incoming: ReferensiSurat[]) => {
    const map = new Map<number, ReferensiSurat>();
    referensiSurat.forEach((s) => map.set(s.no_surat, s));
    incoming.forEach((s) => map.set(s.no_surat, s));
    const merged = Array.from(map.values()).sort((a, b) => a.no_surat - b.no_surat);
    setReferensiSurat(merged);
    saveReferensiSuratList(merged);
  };

  const handleMergeSetoran = (incoming: Setoran[]) => {
    const map = new Map<string, Setoran>();
    setoranList.forEach((s) => map.set(s.id_setoran, s));
    incoming.forEach((s) => map.set(s.id_setoran, s));
    const merged = Array.from(map.values());
    setSetoranList(merged);
    saveSetoranList(merged);
  };

  const handleClearAllData = () => {
    setSantriList([]);
    setSetoranList([]);
    saveSantriList([]);
    saveSetoranList([]);
  };

  const handleLoadSampleData = () => {
    const sample = createSampleSeedData();
    handleUpsertSantriList(sample.santri);
    handleMergeSetoran(sample.setoran);
  };

  const navigateToCatat = (preset?: RecordPreset) => {
    if (preset) setRecordPreset(preset);
    setActiveTab('catat');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0F294A] flex items-center justify-center text-white">
        <div className="flex flex-col items-center gap-3">
          <MushafLogo size={64} />
          <p className="text-sm font-medium text-slate-300">Memuat data lokal...</p>
        </div>
      </div>
    );
  }

  if (showSplash) {
    return (
      <SplashScreen
        settings={settings}
        onEnter={() => setShowSplash(false)}
        onSaveOnboarding={handleSaveOnboarding}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F3F6FA] text-[#0F294A] flex flex-col">
      {/* Top App Bar (Clean 3-Zone Contract) */}
      <header className="no-print sticky top-0 z-30 h-14 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('beranda')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left"
          >
            <MushafLogo size={32} />
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F294A]">
              SetorTahfiz
            </span>
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('beranda')}
              className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                activeTab === 'beranda'
                  ? 'border-[#059669] text-[#0F294A]'
                  : 'border-transparent text-slate-500 hover:text-[#0F294A]'
              }`}
            >
              Beranda
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('catat')}
              className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                activeTab === 'catat'
                  ? 'border-[#059669] text-[#0F294A]'
                  : 'border-transparent text-slate-500 hover:text-[#0F294A]'
              }`}
            >
              Catat Setoran
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('murajaah')}
              className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                activeTab === 'murajaah'
                  ? 'border-[#059669] text-[#0F294A]'
                  : 'border-transparent text-slate-500 hover:text-[#0F294A]'
              }`}
            >
              Antrean ({queueItems.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rapor')}
              className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                activeTab === 'rapor'
                  ? 'border-[#059669] text-[#0F294A]'
                  : 'border-transparent text-slate-500 hover:text-[#0F294A]'
              }`}
            >
              Rapor &amp; Laporan
            </button>
          </nav>

          {/* Zone 3: Single Primary Settings Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F3F6FA] hover:bg-slate-200/70 text-[#0F294A] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Settings className="w-4 h-4 text-[#059669]" />
              <span>Pengaturan</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-10">
        {activeTab === 'beranda' && (
          <HomeScreen
            settings={settings}
            santriList={santriList}
            setoranList={setoranList}
            suratMap={suratMap}
            queueItems={queueItems}
            onGoToCatat={navigateToCatat}
            onGoToMurajaah={() => setActiveTab('murajaah')}
            onGoToRapor={() => setActiveTab('rapor')}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {activeTab === 'catat' && (
          <QuickRecordScreen
            santriList={santriList}
            referensiSurat={referensiSurat}
            preset={recordPreset}
            onClearPreset={() => setRecordPreset(null)}
            onSaveSetoran={handleSaveSetoran}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {(activeTab === 'murajaah' || activeTab === 'rapor') && (
          <QueueAndReportScreen
            mode={activeTab}
            onModeChange={(nextMode) => setActiveTab(nextMode)}
            settings={settings}
            santriList={santriList}
            setoranList={setoranList}
            referensiSurat={referensiSurat}
            suratMap={suratMap}
            queueItems={queueItems}
            onStartMurajaah={(preset) => navigateToCatat(preset)}
            onDeleteSetoran={handleDeleteSetoran}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (Material Design 3 style, compact <=15% viewport) */}
      <nav
        aria-label="Navigasi Utama"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => setActiveTab('beranda')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            activeTab === 'beranda' ? 'text-[#059669]' : 'text-slate-500'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[11px] font-bold tracking-tight">Beranda</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('catat')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            activeTab === 'catat' ? 'text-[#059669]' : 'text-slate-500'
          }`}
        >
          <BookPlus className="w-5 h-5" />
          <span className="text-[11px] font-bold tracking-tight">Catat</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('murajaah')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 relative transition-colors ${
            activeTab === 'murajaah' ? 'text-[#059669]' : 'text-slate-500'
          }`}
        >
          <div className="relative">
            <RotateCcw className="w-5 h-5" />
            {queueItems.length > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#F59E0B] text-[#0F294A] text-[10px] font-extrabold tabular-nums flex items-center justify-center">
                {queueItems.length}
              </span>
            )}
          </div>
          <span className="text-[11px] font-bold tracking-tight">Murajaah</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('rapor')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            activeTab === 'rapor' ? 'text-[#059669]' : 'text-slate-500'
          }`}
        >
          <BarChart3 className="w-5 h-5" />
          <span className="text-[11px] font-bold tracking-tight">Rapor</span>
        </button>
      </nav>

      {/* Settings & CSV Import Modal */}
      {settingsOpen && (
        <SettingsModal
          isOpen={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={settings}
          onSaveSettings={handleUpdateSettings}
          santriList={santriList}
          onUpsertSantriList={handleUpsertSantriList}
          onToggleSantriStatus={handleToggleSantriStatus}
          onAddManualSantri={handleAddManualSantri}
          onMergeReferensiSurat={handleMergeReferensiSurat}
          onMergeSetoran={handleMergeSetoran}
          onClearAllData={handleClearAllData}
          onLoadSampleData={handleLoadSampleData}
        />
      )}
    </div>
  );
}
