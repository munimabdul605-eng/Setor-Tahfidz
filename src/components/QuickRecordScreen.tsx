import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Mic,
  MicOff,
  Minus,
  Plus,
  RotateCcw,
  Save,
} from 'lucide-react';
import { JenisSetoran, NilaiSetoran, ReferensiSurat, Santri, Setoran } from '../types';
import { getTodayIsoDate } from '../utils/murajaah';

export interface RecordPreset {
  id_santri?: string;
  jenis?: JenisSetoran;
  no_surat?: number;
  ayat_awal?: number;
  ayat_akhir?: number;
}

interface QuickRecordScreenProps {
  santriList: Santri[];
  referensiSurat: ReferensiSurat[];
  preset: RecordPreset | null;
  onClearPreset: () => void;
  onSaveSetoran: (newRecord: Omit<Setoran, 'id_setoran' | 'created_at'>) => void;
  onOpenSettings: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const QuickRecordScreen: React.FC<QuickRecordScreenProps> = ({
  santriList,
  referensiSurat,
  preset,
  onClearPreset,
  onSaveSetoran,
  onOpenSettings,
}) => {
  const activeSantri = useMemo(
    () => santriList.filter((s) => s.status_aktif === 1),
    [santriList]
  );

  // Tampilkan Juz 30 terlebih dahulu agar cepat dipilih guru SDIT, diikuti surat lainnya
  const sortedSurats = useMemo(() => {
    const juz30 = referensiSurat.filter((s) => s.juz === 30);
    const others = referensiSurat.filter((s) => s.juz !== 30);
    return [...juz30, ...others];
  }, [referensiSurat]);

  const suratMap = useMemo(
    () => new Map(referensiSurat.map((s) => [s.no_surat, s])),
    [referensiSurat]
  );

  const [idSantri, setIdSantri] = useState<string>(activeSantri[0]?.id_santri || '');
  const [tanggal, setTanggal] = useState<string>(getTodayIsoDate());
  const [jenis, setJenis] = useState<JenisSetoran>('Ziyadah');
  const [noSurat, setNoSurat] = useState<number>(78);
  const [ayatAwal, setAyatAwal] = useState<number>(1);
  const [ayatAkhir, setAyatAkhir] = useState<number>(10);
  const [nilai, setNilai] = useState<NilaiSetoran>('Lancar');
  const [catatan, setCatatan] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [savedBanner, setSavedBanner] = useState<string>('');

  // Voice dictation state (Web Speech API id-ID)
  const [isListening, setIsListening] = useState<boolean>(false);
  const [voiceError, setVoiceError] = useState<string>('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as Record<string, unknown>;
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  useEffect(() => {
    if (!idSantri && activeSantri.length > 0) {
      setIdSantri(activeSantri[0].id_santri);
    }
  }, [activeSantri, idSantri]);

  useEffect(() => {
    if (!preset) return;
    if (preset.id_santri) setIdSantri(preset.id_santri);
    if (preset.jenis) setJenis(preset.jenis);
    if (preset.no_surat) {
      setNoSurat(preset.no_surat);
      const sur = suratMap.get(preset.no_surat);
      const maxAyat = sur?.jumlah_ayat || 1;
      const start = Math.max(1, Math.min(preset.ayat_awal ?? 1, maxAyat));
      const end = Math.max(start, Math.min(preset.ayat_akhir ?? maxAyat, maxAyat));
      setAyatAwal(start);
      setAyatAkhir(end);
    }
    onClearPreset();
  }, [preset, suratMap, onClearPreset]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const currentSurat = suratMap.get(noSurat) || sortedSurats[0];
  const maxAyat = currentSurat?.jumlah_ayat || 1;

  const handleSuratChange = (newNo: number) => {
    setNoSurat(newNo);
    const sur = suratMap.get(newNo);
    const max = sur?.jumlah_ayat || 1;
    setAyatAwal(1);
    setAyatAkhir(max <= 15 ? max : 10);
    setErrorMsg('');
  };

  const handleAyatAwalChange = (val: number) => {
    if (isNaN(val)) return;
    const clamped = Math.max(1, Math.min(val, maxAyat));
    setAyatAwal(clamped);
    if (clamped > ayatAkhir) {
      setAyatAkhir(clamped);
    }
    setErrorMsg('');
  };

  const handleAyatAkhirChange = (val: number) => {
    if (isNaN(val)) return;
    const clamped = Math.max(1, Math.min(val, maxAyat));
    setAyatAkhir(clamped);
    setErrorMsg('');
  };

  const toggleVoiceDictation = () => {
    setVoiceError('');
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError('Dikte suara tidak didukung di browser ini. Silakan ketik catatan secara manual.');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'id-ID';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = (event) => {
        const transcriptParts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          transcriptParts.push(event.results[i][0].transcript);
        }
        const spoken = transcriptParts.join(' ').trim();
        if (spoken) {
          setCatatan((prev) => (prev ? `${prev.trim()} ${spoken}` : spoken));
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError('Izin mikrofon atau layanan suara tidak tersedia. Silakan ketik catatan secara manual.');
        } else if (event.error === 'network') {
          setVoiceError('Dikte suara tidak tersedia saat offline di perangkat ini. Silakan ketik catatan secara manual.');
        } else if (event.error === 'audio-capture') {
          setVoiceError('Mikrofon tidak terdeteksi. Silakan ketik catatan secara manual.');
        } else {
          setVoiceError('Suara tidak terdeteksi. Coba ucapkan lebih jelas atau ketik manual.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError('Gagal memulai mikrofon. Silakan ketik catatan secara manual.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!idSantri) {
      setErrorMsg('Pilih santri terlebih dahulu.');
      return;
    }
    if (!currentSurat) {
      setErrorMsg('Pilih surat Al-Qur\'an terlebih dahulu.');
      return;
    }
    if (ayatAwal < 1 || ayatAkhir > maxAyat || ayatAwal > ayatAkhir) {
      setErrorMsg(
        `Rentang ayat tidak valid. QS. ${currentSurat.nama_surat} memiliki ayat 1 sampai ${maxAyat}.`
      );
      return;
    }

    onSaveSetoran({
      id_santri: idSantri,
      tanggal,
      jenis,
      no_surat: currentSurat.no_surat,
      ayat_awal: ayatAwal,
      ayat_akhir: ayatAkhir,
      nilai,
      catatan: catatan.trim(),
    });

    const santriName = activeSantri.find((s) => s.id_santri === idSantri)?.nama_santri || 'Santri';
    setSavedBanner(
      `Tersimpan: ${santriName} · ${jenis} QS. ${currentSurat.nama_surat} (${ayatAwal}–${ayatAkhir}) [${nilai}]`
    );
    setCatatan('');

    // Majukan ke santri aktif berikutnya agar guru bisa mencatat cepat berurutan
    const idx = activeSantri.findIndex((s) => s.id_santri === idSantri);
    if (idx >= 0 && activeSantri.length > 1) {
      const next = activeSantri[(idx + 1) % activeSantri.length];
      setIdSantri(next.id_santri);
    }

    window.setTimeout(() => setSavedBanner(''), 4500);
  };

  if (activeSantri.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center max-w-lg mx-auto">
        <h2 className="text-lg font-bold text-[#0F294A]">Belum Ada Santri Aktif</h2>
        <p className="text-sm text-slate-500 mt-1.5">
          Tambahkan data santri atau impor file CSV melalui menu Pengaturan sebelum mencatat setoran.
        </p>
        <button
          type="button"
          onClick={onOpenSettings}
          className="mt-5 min-h-[48px] px-6 py-2.5 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-bold text-sm transition-colors"
        >
          Kelola Santri &amp; Impor CSV
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-[#0F294A]">Catat Setoran Kilat</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Pilih santri, tentukan ayat, dan tap nilai kelancaran.
        </p>
      </div>

      {savedBanner && (
        <div
          role="status"
          className="mb-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-3 text-sm font-medium"
        >
          <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mb-4 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-3 text-sm font-medium"
        >
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-5"
      >
        {/* 1. Pilih Santri Aktif + Tanggal */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="select-santri" className="block text-xs font-bold text-[#0F294A] mb-1.5">
              Santri Aktif
            </label>
            <select
              id="select-santri"
              value={idSantri}
              onChange={(e) => setIdSantri(e.target.value)}
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F3F6FA] text-sm font-semibold text-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#059669] focus:bg-white transition-all"
            >
              {activeSantri.map((s) => (
                <option key={s.id_santri} value={s.id_santri}>
                  {s.nama_santri} {s.kelas ? `(${s.kelas})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="input-tanggal" className="block text-xs font-bold text-[#0F294A] mb-1.5">
              Tanggal Setor
            </label>
            <input
              id="input-tanggal"
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F3F6FA] text-sm font-mono tabular-nums text-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#059669] focus:bg-white transition-all"
            />
          </div>
        </div>

        {/* 2. Segmented Button Jenis Setoran */}
        <div>
          <span className="block text-xs font-bold text-[#0F294A] mb-1.5">Jenis Setoran</span>
          <div className="grid grid-cols-2 gap-2 p-1.5 bg-[#F3F6FA] rounded-2xl border border-slate-200/70">
            <button
              type="button"
              onClick={() => setJenis('Ziyadah')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                jenis === 'Ziyadah'
                  ? 'bg-[#0F294A] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0F294A]'
              }`}
            >
              Ziyadah (Baru)
            </button>
            <button
              type="button"
              onClick={() => setJenis('Murajaah')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                jenis === 'Murajaah'
                  ? 'bg-[#059669] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0F294A]'
              }`}
            >
              Murajaah
            </button>
          </div>
        </div>

        {/* 3. Pilihan Surat & Rentang Ayat */}
        <div className="space-y-4">
          <div className="flex items-end justify-between gap-2">
            <div className="flex-1">
              <label htmlFor="select-surat" className="block text-xs font-bold text-[#0F294A] mb-1.5">
                Surat Al-Qur&apos;an
              </label>
              <select
                id="select-surat"
                value={noSurat}
                onChange={(e) => handleSuratChange(Number(e.target.value))}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F3F6FA] text-sm font-semibold text-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#059669] focus:bg-white transition-all"
              >
                <optgroup label="Juz 30 (An-Naba' – An-Nas)">
                  {sortedSurats
                    .filter((s) => s.juz === 30)
                    .map((s) => (
                      <option key={s.no_surat} value={s.no_surat}>
                        {s.no_surat}. {s.nama_surat} ({s.jumlah_ayat} ayat)
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Surat Lainnya (Juz 1 – 29)">
                  {sortedSurats
                    .filter((s) => s.juz !== 30)
                    .map((s) => (
                      <option key={s.no_surat} value={s.no_surat}>
                        {s.no_surat}. {s.nama_surat} ({s.jumlah_ayat} ayat · Juz {s.juz})
                      </option>
                    ))}
                </optgroup>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setAyatAwal(1);
                setAyatAkhir(maxAyat);
                setErrorMsg('');
              }}
              className="min-h-[48px] px-3.5 py-2 rounded-2xl border border-slate-200 bg-[#F3F6FA] hover:bg-slate-200/70 text-xs font-bold text-[#0F294A] whitespace-nowrap shrink-0 transition-colors"
            >
              1–{maxAyat} (Penuh)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="ayat-awal" className="block text-xs font-bold text-[#0F294A] mb-1.5">
                Ayat Awal
              </label>
              <div className="flex items-center rounded-2xl border border-slate-200 bg-[#F3F6FA] overflow-hidden">
                <button
                  type="button"
                  aria-label="Kurangi ayat awal"
                  onClick={() => handleAyatAwalChange(ayatAwal - 1)}
                  className="min-h-[48px] min-w-[44px] flex items-center justify-center text-slate-600 hover:bg-slate-200/70 transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  id="ayat-awal"
                  type="number"
                  min={1}
                  max={maxAyat}
                  value={ayatAwal}
                  onChange={(e) => handleAyatAwalChange(parseInt(e.target.value, 10))}
                  className="w-full min-h-[48px] bg-transparent text-center font-mono text-base font-bold tabular-nums text-[#0F294A] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Tambah ayat awal"
                  onClick={() => handleAyatAwalChange(ayatAwal + 1)}
                  className="min-h-[48px] min-w-[44px] flex items-center justify-center text-slate-600 hover:bg-slate-200/70 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="ayat-akhir" className="block text-xs font-bold text-[#0F294A] mb-1.5">
                Ayat Akhir <span className="font-normal text-slate-400">(maks. {maxAyat})</span>
              </label>
              <div className="flex items-center rounded-2xl border border-slate-200 bg-[#F3F6FA] overflow-hidden">
                <button
                  type="button"
                  aria-label="Kurangi ayat akhir"
                  onClick={() => handleAyatAkhirChange(ayatAkhir - 1)}
                  className="min-h-[48px] min-w-[44px] flex items-center justify-center text-slate-600 hover:bg-slate-200/70 transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  id="ayat-akhir"
                  type="number"
                  min={1}
                  max={maxAyat}
                  value={ayatAkhir}
                  onChange={(e) => handleAyatAkhirChange(parseInt(e.target.value, 10))}
                  className="w-full min-h-[48px] bg-transparent text-center font-mono text-base font-bold tabular-nums text-[#0F294A] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Tambah ayat akhir"
                  onClick={() => handleAyatAkhirChange(ayatAkhir + 1)}
                  className="min-h-[48px] min-w-[44px] flex items-center justify-center text-slate-600 hover:bg-slate-200/70 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 4. Chip Penilaian Kelancaran Sekali Tap */}
        <div>
          <span className="block text-xs font-bold text-[#0F294A] mb-2">
            Penilaian Kelancaran (Sekali Tap)
          </span>
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setNilai('Lancar')}
              className={`min-h-[56px] px-3 py-2.5 rounded-2xl border-2 font-bold text-sm flex items-center justify-center gap-1.5 transition-all ${
                nilai === 'Lancar'
                  ? 'bg-[#059669] border-[#059669] text-white shadow-sm'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300'
              }`}
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>Lancar</span>
            </button>

            <button
              type="button"
              onClick={() => setNilai('Ragu')}
              className={`min-h-[56px] px-3 py-2.5 rounded-2xl border-2 font-bold text-sm flex items-center justify-center gap-1.5 transition-all ${
                nilai === 'Ragu'
                  ? 'bg-[#F59E0B] border-[#F59E0B] text-[#0F294A] shadow-sm'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Ragu</span>
            </button>

            <button
              type="button"
              onClick={() => setNilai('Ulang')}
              className={`min-h-[56px] px-3 py-2.5 rounded-2xl border-2 font-bold text-sm flex items-center justify-center gap-1.5 transition-all ${
                nilai === 'Ulang'
                  ? 'bg-rose-600 border-rose-600 text-white shadow-sm'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-rose-300'
              }`}
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Ulang</span>
            </button>
          </div>
        </div>

        {/* 5. Catatan dengan Dikte Suara (Web Speech API id-ID) */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="input-catatan" className="block text-xs font-bold text-[#0F294A]">
              Catatan Guru <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <button
              type="button"
              onClick={toggleVoiceDictation}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                isListening
                  ? 'bg-rose-600 text-white'
                  : speechSupported
                  ? 'bg-[#F3F6FA] hover:bg-slate-200 text-[#0F294A]'
                  : 'bg-slate-100 text-slate-400'
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="w-3.5 h-3.5" />
                  <span>Berhenti Merekam...</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5 text-[#059669]" />
                  <span>Dikte Suara (ID)</span>
                </>
              )}
            </button>
          </div>

          <textarea
            id="input-catatan"
            rows={2}
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Catatan makhraj, panjang pendek, atau pesan untuk murajaah di rumah..."
            className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 bg-[#F3F6FA] text-sm text-[#0F294A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#059669] focus:bg-white transition-all resize-none"
          />

          {voiceError && (
            <p className="text-xs text-rose-600 mt-1.5">{voiceError}</p>
          )}
        </div>

        {/* 6. Tombol SIMPAN SETORAN */}
        <button
          type="submit"
          className="w-full min-h-[54px] px-6 py-3.5 rounded-2xl bg-[#059669] hover:bg-[#047857] active:scale-[0.99] text-white font-extrabold text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 shadow-md shadow-emerald-900/15 transition-all"
        >
          <Save className="w-5 h-5" />
          <span>SIMPAN SETORAN</span>
        </button>
      </form>
    </div>
  );
};
