import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'dark' | 'light';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'light' }) => {
  const { isInstallable, isInstalled, isIOS, isSingleFileMode, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Jangan tampilkan tombol unduh/pasang jika sudah berjalan sebagai aplikasi terpasang atau file tunggal offline
  if (isInstalled || isSingleFileMode) {
    return null;
  }

  const buttonStyles =
    variant === 'dark'
      ? 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
      : 'bg-[#0F294A] hover:bg-[#193d6c] text-white border border-transparent';

  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {isInstallable ? (
          <button
            type="button"
            onClick={() => void install()}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors ${buttonStyles}`}
          >
            <Smartphone className="w-4 h-4 text-[#F59E0B]" />
            <span>Pasang ke Layar HP</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors ${buttonStyles}`}
          >
            <Smartphone className="w-4 h-4 text-[#F59E0B]" />
            <span>Pasang Aplikasi</span>
          </button>
        )}

        <a
          href="/SetorTahfiz-Offline.html"
          download="SetorTahfiz-Offline.html"
          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors ${
            variant === 'dark'
              ? 'bg-[#059669] hover:bg-[#047857] text-white'
              : 'bg-emerald-50 hover:bg-emerald-100 text-[#059669] border border-emerald-200'
          }`}
        >
          <Download className="w-4 h-4" />
          <span>Unduh Offline (.html)</span>
        </a>
      </div>

      {showGuide && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 text-[#0F294A]">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#0F294A]">
                Pasang SetorTahfiz di Perangkat
              </h3>
              <button
                type="button"
                aria-label="Tutup panduan pasang"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                <p className="font-semibold text-[#0F294A]">Untuk iPhone / iPad (Safari):</p>
                <p>1. Ketuk tombol <strong>Bagikan (Share)</strong> di bilah bawah Safari.</p>
                <p>2. Gulir ke bawah dan pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</p>
                <p>3. Ketuk <strong>Tambah</strong> untuk membuka aplikasi secara penuh &amp; offline.</p>
              </div>
            ) : (
              <div className="space-y-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                <p className="font-semibold text-[#0F294A]">Cara 1 — Pasang sebagai Aplikasi Android (PWA):</p>
                <p>1. Buka halaman aplikasi di browser Chrome Android (bukan pratinjau tersemat).</p>
                <p>2. Ketuk menu titik tiga (⋮) di kanan atas lalu pilih <strong>Tambahkan ke Layar Utama / Instal Aplikasi</strong>.</p>
                <p className="font-semibold text-[#0F294A] pt-2">Cara 2 — Unduh File Tunggal Offline:</p>
                <p>Unduh file <strong>SetorTahfiz-Offline.html</strong> agar bisa dibuka langsung dari File Manager HP kapan saja tanpa internet.</p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <a
                href="/SetorTahfiz-Offline.html"
                download="SetorTahfiz-Offline.html"
                className="flex-1 min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Unduh File Offline (.html)</span>
              </a>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#F3F6FA] hover:bg-slate-200 text-[#0F294A] text-xs sm:text-sm font-bold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
