import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export interface ExportResult {
  ok: boolean;
  message: string;
}

export function isNativeAndroidOrIos(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function triggerBrowserDownload(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Menyimpan & membagikan file teks (CSV / HTML Rapor) dengan aman:
 * - Di APK Android (Capacitor): menulis ke cache lokal lalu membuka dialog Share Android
 *   agar guru bisa menyimpan ke File Manager / Drive atau kirim via WhatsApp.
 * - Di browser biasa / fallback: mengunduh langsung via Blob URL.
 */
export async function exportTextFileNativeOrWeb(params: {
  content: string;
  fileName: string;
  mimeType: string;
  shareTitle: string;
  dialogTitle?: string;
}): Promise<ExportResult> {
  const { content, fileName, mimeType, shareTitle, dialogTitle } = params;

  if (isNativeAndroidOrIos()) {
    try {
      await Filesystem.writeFile({
        path: fileName,
        data: content,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });

      const uriResult = await Filesystem.getUri({
        path: fileName,
        directory: Directory.Cache,
      });

      await Share.share({
        title: shareTitle,
        text: shareTitle,
        url: uriResult.uri,
        dialogTitle: dialogTitle || shareTitle,
      });

      return {
        ok: true,
        message: `File ${fileName} siap disimpan atau dibagikan.`,
      };
    } catch (err) {
      // Jika pengguna membatalkan dialog share, jangan dianggap error fatal
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('cancel') || msg.includes('abort')) {
        return { ok: true, message: 'Berbagi file dibatalkan.' };
      }

      // Fallback kedua: simpan langsung ke Directory.Documents
      try {
        await Filesystem.writeFile({
          path: fileName,
          data: content,
          directory: Directory.Documents,
          encoding: Encoding.UTF8,
        });
        return {
          ok: true,
          message: `File tersimpan di folder Dokumen perangkat: ${fileName}`,
        };
      } catch {
        // Fallback terakhir ke browser download
        try {
          triggerBrowserDownload(content, fileName, mimeType);
          return { ok: true, message: `Mengunduh ${fileName}...` };
        } catch {
          return {
            ok: false,
            message: 'Gagal mengekspor file di perangkat ini.',
          };
        }
      }
    }
  }

  try {
    triggerBrowserDownload(content, fileName, mimeType);
    return { ok: true, message: `File ${fileName} berhasil diunduh.` };
  } catch {
    return { ok: false, message: 'Gagal mengunduh file.' };
  }
}

/**
 * Membagikan teks laporan (misal ke WhatsApp Wali Santri) via Share sheet Android
 * dengan fallback aman ke tautan wa.me atau clipboard.
 */
export async function shareTextNativeOrWeb(params: {
  title: string;
  text: string;
  dialogTitle?: string;
}): Promise<ExportResult> {
  const { title, text, dialogTitle } = params;

  if (isNativeAndroidOrIos()) {
    try {
      await Share.share({
        title,
        text,
        dialogTitle: dialogTitle || title,
      });
      return { ok: true, message: 'Dialog berbagi dibuka.' };
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('cancel') || msg.includes('abort')) {
        return { ok: true, message: 'Berbagi dibatalkan.' };
      }
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text });
      return { ok: true, message: 'Laporan dibagikan.' };
    } catch {
      // Lanjut ke fallback wa.me
    }
  }

  try {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    return { ok: true, message: 'Membuka WhatsApp...' };
  } catch {
    return {
      ok: false,
      message: 'Tidak dapat membuka WhatsApp. Silakan salin pesan secara manual.',
    };
  }
}

export function buildPrintableRaporHtml(params: {
  namaSekolah: string;
  namaHalaqah: string;
  namaGuru: string;
  tanggalCetak: string;
  periodeLabel: string;
  santriLabel: string;
  totalSetoran: number;
  kelancaranPct: number;
  progresJuzPct: number;
  rows: Array<{
    tanggal: string;
    namaSantri: string;
    jenis: string;
    suratAyat: string;
    nilai: string;
    catatan: string;
  }>;
}): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const tableRows = params.rows
    .map(
      (r) => `<tr>
        <td>${esc(r.tanggal)}</td>
        <td><strong>${esc(r.namaSantri)}</strong></td>
        <td>${esc(r.jenis)}</td>
        <td>${esc(r.suratAyat)}</td>
        <td><strong>${esc(r.nilai)}</strong></td>
        <td>${esc(r.catatan || '-')}</td>
      </tr>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Rapor SetorTahfiz - ${esc(params.santriLabel)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0F294A; margin: 24px; line-height: 1.5; }
  .header { border-bottom: 2px solid #0F294A; padding-bottom: 12px; display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
  .eyebrow { color: #059669; font-size: 12px; font-weight: 700; margin: 0; }
  h1 { font-size: 20px; margin: 4px 0; }
  .meta { font-size: 12px; color: #475569; margin: 0; }
  .cards { display: grid; grid-template-columns: repeat(4, minmax(120px, 1fr)); gap: 10px; margin: 18px 0; }
  .card { background: #F3F6FA; border-radius: 10px; padding: 10px 12px; }
  .card-label { font-size: 11px; color: #64748B; margin: 0; }
  .card-value { font-size: 15px; font-weight: 700; margin: 4px 0 0; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 12px; }
  th, td { border-bottom: 1px solid #CBD5E1; padding: 8px 6px; text-align: left; vertical-align: top; }
  th { color: #475569; font-weight: 700; background: #F8FAFC; }
  .sign { margin-top: 36px; display: flex; justify-content: flex-end; }
  .sign-box { text-align: center; font-size: 12px; }
  .sign-name { margin-top: 52px; border-top: 1px solid #94A3B8; padding: 6px 24px 0; font-weight: 700; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <p class="eyebrow">LAPORAN CAPAIAN TAHFIZ AL-QUR'AN</p>
      <h1>${esc(params.namaSekolah)}</h1>
      <p class="meta">${esc(params.namaHalaqah)} · Pengampu: ${esc(params.namaGuru)}</p>
    </div>
    <div style="text-align:right">
      <p class="meta">Tanggal Cetak: ${esc(params.tanggalCetak)}</p>
      <p class="meta">Periode: ${esc(params.periodeLabel)}</p>
    </div>
  </div>
  <div class="cards">
    <div class="card"><p class="card-label">Santri</p><p class="card-value">${esc(params.santriLabel)}</p></div>
    <div class="card"><p class="card-label">Total Setoran</p><p class="card-value">${params.totalSetoran} kali</p></div>
    <div class="card"><p class="card-label">Kelancaran</p><p class="card-value">${params.kelancaranPct}%</p></div>
    <div class="card"><p class="card-label">Progres Juz 30</p><p class="card-value">${params.progresJuzPct}%</p></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Tanggal</th>
        <th>Santri</th>
        <th>Jenis</th>
        <th>Surat &amp; Ayat</th>
        <th>Nilai</th>
        <th>Catatan</th>
      </tr>
    </thead>
    <tbody>
      ${tableRows || '<tr><td colspan="6" style="text-align:center;color:#64748B;">Belum ada data setoran pada periode ini.</td></tr>'}
    </tbody>
  </table>
  <div class="sign">
    <div class="sign-box">
      <p>Guru Pengampu Tahfiz,</p>
      <p class="sign-name">${esc(params.namaGuru)}</p>
    </div>
  </div>
</body>
</html>`;
}
