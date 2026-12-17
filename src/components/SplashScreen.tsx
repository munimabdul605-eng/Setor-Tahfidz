import React, { useEffect, useState } from 'react';
import { HardDrive } from 'lucide-react';

interface SplashScreenProps {
  onEnter: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onEnter }) => {
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, 1400);

    const doneTimer = window.setTimeout(() => {
      onEnter();
    }, 1800);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onEnter]);

  const handleSkip = () => {
    if (fadingOut) return;
    setFadingOut(true);
    window.setTimeout(() => {
      onEnter();
    }, 300);
  };

  return (
    <div
      onClick={handleSkip}
      role="status"
      aria-label="Memuat SetorTahfiz"
      className={`fixed inset-0 z-50 min-h-screen bg-[#000000] text-white flex flex-col items-center justify-between px-6 py-10 select-none cursor-pointer transition-opacity duration-400 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex-1 flex flex-col items-center justify-center text-center">
        <div className="mb-6">
          <img
            src="./logo-setortahfiz.png"
            alt="Logo SetorTahfiz"
            className="w-32 h-32 sm:w-36 sm:h-36 object-contain mx-auto"
          />
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
          SetorTahfiz
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-slate-300 max-w-xs leading-relaxed">
          Catat setoran sekali tap, murajaah tak terlewat.
        </p>

        <div className="mt-6 inline-flex items-center gap-2 text-xs font-medium text-emerald-300 bg-white/10 px-3.5 py-2 rounded-xl border border-white/15">
          <HardDrive className="w-4 h-4 shrink-0 text-[#F59E0B]" />
          <span>Mode 100% Offline • Data di HP</span>
        </div>
      </div>

      <p className="text-center text-xs text-slate-500">
        Asisten Guru Tahfiz · Penyimpanan Lokal Perangkat
      </p>
    </div>
  );
};
