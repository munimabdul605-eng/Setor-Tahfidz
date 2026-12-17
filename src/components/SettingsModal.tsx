import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Save,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { AppSettings, ReferensiSurat, Santri, Setoran } from '../types';
import { parseCsvText, SAMPLE_SANTRI_CSV_TEMPLATE } from '../utils/csv';
import { exportTextFileNativeOrWeb } from '../utils/nativeExport';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (updated: AppSettings) => void;
  santriList: Santri[];
  onUpsertSantriList: (incoming: Santri[]) => void;
  onToggleSantriStatus: (idSantri: string) => void;
  onAddManualSantri: (santri: Omit<Santri, 'id_santri'>) => void;
  onMergeReferensiSurat: (incoming: ReferensiSurat[]) => void;
  onMergeSetoran: (incoming: Setoran[]) => void;
  onClearAllData: () => void;
  onLoadSampleData: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
  santriList,
  onUpsertSantriList,
  onToggleSantriStatus,
  onAddManualSantri,
  onMergeReferensiSurat,
  onMergeSetoran,
  onClearAllData,
  onLoadSampleData,
}) => {
  const [activeTab, setActiveTab] = useState<'profil' | 'santri'>('profil');

  // Profile form state
  const [namaSekolah, setNamaSekolah] = useState(settings.namaSekolah);
  const [namaGuru, setNamaGuru] = useState(settings.namaGuru);
  const [namaHalaqah, setNamaHalaqah] = useState(settings.namaHalaqah);
  const [ambangTinggi, setAmbangTinggi] = useState(settings.ambangTinggiHari);
  const [ambangSedang, setAmbangSedang] = useState(settings.ambangSedangHari);
  const [profileSavedMsg, setProfileSavedMsg] = useState('');

  // Santri & CSV import state
  const [csvText, setCsvText] = useState('');
  const [csvFeedback, setCsvFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [newNama, setNewNama] = useState('');
  const [newKelas, setNewKelas] = useState('');
  const [newHalaqah, setNewHalaqah] = useState(settings.namaHalaqah);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen) return null;

  const handleSaveProfil = (e: React.FormEvent) => {
    e.preventDefault();
    const safeTinggi = Math.max(2, Number(ambangTinggi) || 14);
    const safeSedang = Math.max(1, Math.min(safeTinggi - 1, Number(ambangSedang) || 7));
    onSaveSettings({
      namaSekolah: namaSekolah.trim(),
      namaGuru: namaGuru.trim(),
      namaHalaqah: namaHalaqah.trim(),
      ambangTinggiHari: safeTinggi,
      ambangSedangHari: safeSedang,
      hasCompletedOnboarding: true,
    });
    setAmbangTinggi(safeTinggi);
    setAmbangSedang(safeSedang);
    setProfileSavedMsg('Profil halaqah & aturan murajaah berhasil disimpan.');
    window.setTimeout(() => setProfileSavedMsg(''), 3000);
  };

  const processCsvString = (raw: string) => {
    const parsed = parseCsvText(raw);
    if (parsed.rowCount === 0) {
      setCsvFeedback({
        type: 'err',
        text: 'Format CSV tidak dikenali. Pastikan baris pertama berisi header seperti: id_santri,nama_santri,kelas,halaqah,status_aktif',
      });
      return;
    }

    const messages: string[] = [];
    if (parsed.santri.length > 0) {
      onUpsertSantriList(parsed.santri);
      messages.push(`${parsed.santri.length} data santri diperbarui/ditambahkan`);
    }
    if (parsed.referensiSurat.length > 0) {
      onMergeReferensiSurat(parsed.referensiSurat);
      messages.push(`${parsed.referensiSurat.length} referensi surat diperbarui`);
    }
    if (parsed.setoran.length > 0) {
      onMergeSetoran(parsed.setoran);
      messages.push(`${parsed.setoran.length} riwayat setoran digabungkan`);
    }

    setCsvFeedback({
      type: 'ok',
      text: `Berhasil impor: ${messages.join(', ')}. Riwayat setoran lama tetap terjaga.`,
    });
    setCsvText('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      processCsvString(content);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadTemplate = async () => {
    const res = await exportTextFileNativeOrWeb({
      content: '\uFEFF' + SAMPLE_SANTRI_CSV_TEMPLATE,
      fileName: 'template_santri_setortahfiz.csv',
      mimeType: 'text/csv;charset=utf-8;',
      shareTitle: 'Template CSV Santri SetorTahfiz',
      dialogTitle: 'Simpan / Bagikan Template CSV Santri',
    });
    setCsvFeedback({
      type: res.ok ? 'ok' : 'err',
      text: res.message,
    });
  };

  const handleAddSantri = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNama.trim()) return;
    onAddManualSantri({
      nama_santri: newNama.trim(),
      kelas: newKelas.trim(),
      halaqah: newHalaqah.trim(),
      status_aktif: 1,
    });
    setNewNama('');
    setNewKelas('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-[#F3F6FA]">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#0F294A]">
              Pengaturan &amp; Profil Halaqah
            </h2>
            <p className="text-xs text-slate-500">
              Identitas sekolah, ambang murajaah, dan impor CSV santri
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup pengaturan"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-[#0F294A] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-100 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('profil')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
              activeTab === 'profil'
                ? 'bg-[#0F294A] text-white'
                : 'bg-[#F3F6FA] text-slate-600 hover:text-[#0F294A]'
            }`}
          >
            Profil &amp; Ambang Murajaah
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('santri')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
              activeTab === 'santri'
                ? 'bg-[#059669] text-white'
                : 'bg-[#F3F6FA] text-slate-600 hover:text-[#0F294A]'
            }`}
          >
            Santri &amp; Impor CSV ({santriList.length})
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {activeTab === 'profil' && (
            <form onSubmit={handleSaveProfil} className="space-y-4">
              {profileSavedMsg && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                  <span>{profileSavedMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#0F294A] mb-1.5">
                  Nama Sekolah
                </label>
                <input
                  type="text"
                  value={namaSekolah}
                  onChange={(e) => setNamaSekolah(e.target.value)}
                  placeholder="SD Islam Terpadu"
                  className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F3F6FA] text-sm text-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#059669] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F294A] mb-1.5">
                  Nama Guru Tahfiz
                </label>
                <input
                  type="text"
                  value={namaGuru}
                  onChange={(e) => setNamaGuru(e.target.value)}
                  placeholder="Ust. / Usth. ..."
                  className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F3F6FA] text-sm text-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#059669] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F294A] mb-1.5">
                  Nama Halaqah &amp; Kelas
                </label>
                <input
                  type="text"
                  value={namaHalaqah}
                  onChange={(e) => setNamaHalaqah(e.target.value)}
                  placeholder="Halaqah Tahfiz • Kelas ..."
                  className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F3F6FA] text-sm text-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#059669] focus:bg-white"
                />
              </div>

              <div className="pt-2 border-t border-slate-100">
                <h3 className="text-xs font-bold text-[#0F294A] mb-3">
                  Ambang Batas Prioritas Murajaah (Hari)
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">
                      Prioritas Tinggi (≥ hari)
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={90}
                      value={ambangTinggi}
                      onChange={(e) => setAmbangTinggi(Number(e.target.value))}
                      className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F3F6FA] text-sm font-mono font-bold tabular-nums text-[#0F294A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-600 mb-1">
                      Prioritas Sedang (≥ hari)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={ambangSedang}
                      onChange={(e) => setAmbangSedang(Number(e.target.value))}
                      className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F3F6FA] text-sm font-mono font-bold tabular-nums text-[#0F294A]"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Hafalan bernilai Ulang langsung masuk Prioritas Tinggi; Ragu langsung masuk Prioritas Sedang.
                </p>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Pengaturan</span>
              </button>

              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <h3 className="text-xs font-bold text-[#0F294A]">
                  Unduh &amp; Pasang Aplikasi
                </h3>
                <p className="text-xs text-slate-500">
                  Pasang ke layar utama Android/iOS atau unduh file SetorTahfiz-Offline.html.
                </p>
                <div className="flex justify-start">
                  <PWAInstallButton variant="light" />
                </div>
              </div>
            </form>
          )}

          {activeTab === 'santri' && (
            <div className="space-y-6">
              {/* Impor CSV Santri */}
              <div className="p-4 rounded-2xl bg-[#F3F6FA] border border-slate-200/80 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F294A] flex items-center gap-1.5">
                      <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
                      <span>Impor CSV Santri</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Unggah file .csv atau tempel teks CSV. Riwayat setoran yang sudah ada tidak akan terhapus.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0F294A] inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 text-[#059669]" />
                    <span>Template</span>
                  </button>
                </div>

                {csvFeedback && (
                  <div
                    className={`p-3 rounded-xl text-xs font-medium ${
                      csvFeedback.type === 'ok'
                        ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border border-rose-200'
                    }`}
                  >
                    {csvFeedback.text}
                  </div>
                )}

                <label className="min-h-[46px] px-4 py-2.5 rounded-xl bg-white border border-dashed border-slate-300 hover:border-[#059669] cursor-pointer flex items-center justify-center gap-2 text-xs font-bold text-[#0F294A] transition-colors">
                  <Upload className="w-4 h-4 text-[#059669]" />
                  <span>Pilih File CSV dari Perangkat</span>
                  <input
                    type="file"
                    accept=".csv,.txt,text/csv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <div className="space-y-2">
                  <textarea
                    rows={3}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    placeholder={`Atau tempel teks CSV di sini:\nid_santri,nama_santri,kelas,halaqah,status_aktif\nS006,Zayd Al-Harits,Kelas 4A,Halaqah 1,1`}
                    className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-mono text-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#059669]"
                  />
                  <button
                    type="button"
                    disabled={!csvText.trim()}
                    onClick={() => processCsvString(csvText)}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#0F294A] disabled:opacity-40 text-white text-xs font-bold"
                  >
                    Proses Teks CSV
                  </button>
                </div>
              </div>

              {/* Tambah Santri Manual */}
              <form onSubmit={handleAddSantri} className="space-y-2.5">
                <h3 className="text-xs font-bold text-[#0F294A]">Tambah Santri Manual</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={newNama}
                    onChange={(e) => setNewNama(e.target.value)}
                    placeholder="Nama Santri"
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-[#F3F6FA] text-xs text-[#0F294A]"
                  />
                  <input
                    type="text"
                    value={newKelas}
                    onChange={(e) => setNewKelas(e.target.value)}
                    placeholder="Kelas (mis. 4A)"
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-[#F3F6FA] text-xs text-[#0F294A]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newHalaqah}
                      onChange={(e) => setNewHalaqah(e.target.value)}
                      placeholder="Halaqah"
                      className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-[#F3F6FA] text-xs text-[#0F294A]"
                    />
                    <button
                      type="submit"
                      aria-label="Tambah santri"
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-[#059669] text-white flex items-center justify-center shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </form>

              {/* Daftar Santri */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-[#0F294A]">
                  Daftar Santri ({santriList.length})
                </h3>
                {santriList.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">Belum ada santri terdaftar.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                    {santriList.map((s) => (
                      <div
                        key={s.id_santri}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white"
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-xs sm:text-sm font-bold truncate ${
                              s.status_aktif === 1 ? 'text-[#0F294A]' : 'text-slate-400 line-through'
                            }`}
                          >
                            {s.nama_santri}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {s.id_santri} · {s.kelas || '-'} · {s.halaqah || '-'}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleSantriStatus(s.id_santri)}
                          className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 ${
                            s.status_aktif === 1
                              ? 'bg-emerald-50 text-[#059669] hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {s.status_aktif === 1 ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Aktif</span>
                            </>
                          ) : (
                            <>
                              <UserX className="w-3.5 h-3.5" />
                              <span>Nonaktif</span>
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Data Management / Clear */}
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onLoadSampleData}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0F294A]"
                >
                  Muat Data Contoh
                </button>

                {confirmReset ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-rose-700 font-semibold">Yakin hapus semua?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClearAllData();
                        setConfirmReset(false);
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
                    >
                      Ya, Kosongkan
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="min-h-[40px] px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Kosongkan Semua Data</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
