import React, { useState } from 'react';
import { ArrowRight, HardDrive, SlidersHorizontal } from 'lucide-react';
import { AppSettings } from '../types';
import { MushafLogo } from './MushafLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface SplashScreenProps {
  settings: AppSettings;
  onEnter: () => void;
  onSaveOnboarding: (updated: Partial<AppSettings>) => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  settings,
  onEnter,
  onSaveOnboarding,
}) => {
  const [showQuickSetup, setShowQuickSetup] = useState(!settings.hasCompletedOnboarding);
  const [namaSekolah, setNamaSekolah] = useState(settings.namaSekolah);
  const [namaGuru, setNamaGuru] = useState(settings.namaGuru);
  const [namaHalaqah, setNamaHalaqah] = useState(settings.namaHalaqah);

  const handleEnterApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (showQuickSetup) {
      onSaveOnboarding({
        namaSekolah: namaSekolah.trim(),
        namaGuru: namaGuru.trim(),
        namaHalaqah: namaHalaqah.trim(),
        hasCompletedOnboarding: true,
      });
    }
    onEnter();
  };

  return (
    <div className="min-h-screen bg-[#0F294A] text-white flex flex-col justify-between px-6 py-8 md:py-12">
      <div className="max-w-lg w-full mx-auto flex-1 flex flex-col justify-center">
        <div className="flex flex-col items-center text-center">
          <div className="mb-6 shadow-2xl shadow-black/30 rounded-[22px]">
            <MushafLogo size={88} />
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white text-balance">
            SetorTahfiz
          </h1>
          <p className="mt-2.5 text-base sm:text-lg text-slate-200 max-w-sm leading-relaxed text-balance">
            Catat setoran sekali tap, murajaah tak terlewat.
          </p>

          <div className="mt-5 inline-flex items-center gap-2 text-xs font-medium text-emerald-300 bg-white/10 px-3.5 py-2 rounded-xl border border-white/15">
            <HardDrive className="w-4 h-4 shrink-0 text-[#F59E0B]" />
            <span>Mode 100% Offline • Data di HP</span>
          </div>
        </div>

        <form onSubmit={handleEnterApp} className="mt-8 bg-white text-[#0F294A] rounded-3xl p-5 sm:p-6 shadow-xl">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-[#0F294A]">
                {showQuickSetup ? 'Profil Sekolah & Halaqah' : 'Siap Mencatat Setoran'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {showQuickSetup
                  ? 'Isi identitas halaqah Anda (dapat diubah kapan saja).'
                  : `${settings.namaGuru || 'Ust. / Usth. Pengampu'} · ${settings.namaSekolah || 'SD Islam Terpadu'}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowQuickSetup((v) => !v)}
              className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#059669] hover:bg-emerald-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{showQuickSetup ? 'Tutup' : 'Ubah Profil'}</span>
            </button>
          </div>

          {showQuickSetup && (
            <div className="space-y-3.5 mb-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Sekolah
                </label>
                <input
                  type="text"
                  value={namaSekolah}
                  onChange={(e) => setNamaSekolah(e.target.value)}
                  placeholder="SD Islam Terpadu"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F3F6FA] text-sm text-[#0F294A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#059669] focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Guru Tahfiz
                </label>
                <input
                  type="text"
                  value={namaGuru}
                  onChange={(e) => setNamaGuru(e.target.value)}
                  placeholder="Ust. / Usth. ..."
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F3F6FA] text-sm text-[#0F294A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#059669] focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Halaqah & Kelas
                </label>
                <input
                  type="text"
                  value={namaHalaqah}
                  onChange={(e) => setNamaHalaqah(e.target.value)}
                  placeholder="Halaqah Tahfiz • Kelas ..."
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F3F6FA] text-sm text-[#0F294A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#059669] focus:bg-white transition-all"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-[#059669] hover:bg-[#047857] active:scale-[0.98] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-all shadow-md shadow-emerald-900/15"
          >
            <span>Masuk ke Aplikasi</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </form>

        <div className="mt-5 flex justify-center">
          <PWAInstallButton variant="dark" />
        </div>
      </div>

      <p className="text-center text-xs text-slate-400 mt-6">
        Asisten Guru Tahfiz · Penyimpanan Lokal Perangkat
      </p>
    </div>
  );
};
