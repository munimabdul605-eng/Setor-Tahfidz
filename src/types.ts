export type JenisSetoran = 'Ziyadah' | 'Murajaah';
export type NilaiSetoran = 'Lancar' | 'Ragu' | 'Ulang';
export type PrioritasMurajaah = 'Tinggi' | 'Sedang' | 'Aman';

export interface Santri {
  id_santri: string;
  nama_santri: string;
  kelas: string;
  halaqah: string;
  status_aktif: 0 | 1;
}

export interface Setoran {
  id_setoran: string;
  id_santri: string;
  tanggal: string; // YYYY-MM-DD
  jenis: JenisSetoran;
  no_surat: number;
  ayat_awal: number;
  ayat_akhir: number;
  nilai: NilaiSetoran;
  catatan: string;
  created_at?: number;
}

export interface ReferensiSurat {
  no_surat: number;
  nama_surat: string;
  jumlah_ayat: number;
  juz: number;
}

export interface AppSettings {
  namaSekolah: string;
  namaGuru: string;
  namaHalaqah: string;
  ambangTinggiHari: number;
  ambangSedangHari: number;
  hasCompletedOnboarding: boolean;
}

export interface MurajaahQueueItem {
  key: string;
  santri: Santri;
  surat: ReferensiSurat;
  latestSetoran: Setoran;
  selisihHari: number;
  prioritas: PrioritasMurajaah;
  alasan: string;
}

export type ActiveTab = 'beranda' | 'catat' | 'murajaah' | 'rapor';
