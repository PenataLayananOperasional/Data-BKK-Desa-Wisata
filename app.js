// DigitalNetCare@copyright

// ===== BLOK: DNC_CONFIG =====
const IS_PREVIEW = false; // Ubah menjadi false SAAT DEPLOY PRODUKSI agar terhubung murni ke Firebase tanpa data dummy

// PASTE FIREBASE CONFIG ANDA DI SINI
const firebaseConfig = {
  apiKey: "AIzaSyB-7HjRFRj9GVSKA-cKFr1IklxWk50lyw4",
  authDomain: "data-bkk-desa-wisata.firebaseapp.com",
  projectId: "data-bkk-desa-wisata",
  storageBucket: "data-bkk-desa-wisata.firebasestorage.app",
  messagingSenderId: "744203695708",
  appId: "1:744203695708:web:c8859882b2fb3eed941899",
};

const COLLECTIONS = {
  DESA: 'desaWisata',
  ALOKASI: 'alokasiTahunan',
  AKTIVITAS: 'aktivitasSarpras',
  PENGGUNA: 'pengguna'
};

const FIREBASE_SDK_BASE = 'https://www.gstatic.com/firebasejs/11.0.2';
const BATAS_AWAL_AKTIVITAS = 0;
const UKURAN_HALAMAN = 15;

// ===== BLOK: DNC_PWA =====
(function inisialisasiPwa() {
  try {
    const startUrl = location.href.split('#')[0];
    const iconPngUrl = new URL('./favicon.png?v=2', startUrl).href;
    const manifest = {
      name: 'Sistem Monitoring dan Evaluasi BKK Sarpras Desa Wisata',
      short_name: 'BKK Desa Wisata',
      description: 'Dashboard evaluasi pelaksanaan BKK Sarpras Desa Wisata 2022-2026',
      start_url: startUrl,
      scope: './',
      display: 'standalone',
      background_color: '#F0FDFA',
      theme_color: '#0D9488',
      icons: [
        { src: iconPngUrl, sizes: '512x512', type: 'image/png', purpose: 'any' }
      ]
    };
    const manifestHref = 'data:application/manifest+json;charset=utf-8,' + encodeURIComponent(JSON.stringify(manifest));
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = manifestHref;
    document.head.appendChild(link);

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      const swCode = [
        "self.addEventListener('install', () => self.skipWaiting());",
        "self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));",
        "self.addEventListener('fetch', () => {});"
      ].join('\n');
      const swBlob = new Blob([swCode], { type: 'text/javascript' });
      const swUrl = URL.createObjectURL(swBlob);
      navigator.serviceWorker.register(swUrl).catch(() => {});
    }
  } catch (_) {}
})();

// ===== BLOK: DNC_CORE =====
const esc = v => String(v === null || v === undefined ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const teks = v => String(v === null || v === undefined ? '' : v).toLowerCase();

const bersihkanSpasi = v => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();

const bulat2 = v => {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
};

const parseAngka = v => {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return Number.isFinite(v) ? bulat2(v) : 0;
  let s = String(v).trim().replace(/[Rp\s]/gi, '');
  if (!s || s === '-') return 0;
  if (s.includes(',') && s.includes('.')) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (s.includes(',')) {
    const bagian = s.split(',');
    if (bagian.length === 2 && bagian[1].length <= 2) {
      s = bagian[0] + '.' + bagian[1];
    } else {
      s = s.replace(/,/g, '');
    }
  }
  const n = Number(s);
  return Number.isFinite(n) ? bulat2(n) : 0;
};

const buatKodeAlokasi = (kalurahan, tahun) => {
  const nama = bersihkanSpasi(kalurahan).toUpperCase().replace(/[^A-Z0-9]+/g, '');
  return `${nama}-${Number(tahun) || ''}`;
};

const buatIdOtomatis = (prefix = 'dnc') => {
  const acak = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${acak}`;
};

async function hashTeks(nilai) {
  const buf = new TextEncoder().encode(String(nilai || ''));
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function keObjekTanggal(nilai) {
  if (!nilai) return null;
  if (nilai instanceof Date) return isNaN(nilai.getTime()) ? null : nilai;
  if (typeof nilai.toDate === 'function') {
    const d = nilai.toDate();
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof nilai === 'object' && typeof nilai.seconds === 'number') {
    return new Date(nilai.seconds * 1000);
  }
  const d = new Date(nilai);
  return isNaN(d.getTime()) ? null : d;
}

function formatTanggal(nilai) {
  const d = keObjekTanggal(nilai);
  if (!d) return '-';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function formatRupiah(nilai) {
  const angka = bulat2(nilai);
  const negatif = angka < 0;
  const abs = Math.abs(angka);
  const adaDesimal = Math.abs(abs - Math.round(abs)) > 0.0001;
  const terformat = abs.toLocaleString('id-ID', {
    minimumFractionDigits: adaDesimal ? 2 : 0,
    maximumFractionDigits: adaDesimal ? 2 : 0
  });
  return `${negatif ? '-' : ''}Rp${terformat}`;
}

function formatPersen(nilai) {
  const n = bulat2(nilai);
  return `${n.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

function formatJutaSingkat(nilai) {
  const n = Number(nilai) || 0;
  if (Math.abs(n) >= 1_000_000_000) {
    return `Rp${(n / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} M`;
  }
  if (Math.abs(n) >= 1_000_000) {
    return `Rp${(n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} Jt`;
  }
  return formatRupiah(n);
}

function debounce(fn, jeda = 250) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), jeda);
  };
}

async function denganLoading(btn, teksProses, kerja) {
  if (!btn) return await kerja();
  const htmlAsli = btn.innerHTML;
  btn.disabled = true;
  btn.textContent = teksProses;
  try {
    return await kerja();
  } catch (e) {
    console.error('[DNC Error]', e);
    tampilkanToast(e?.message || 'Terjadi kesalahan saat memproses permintaan.', 'error');
    return null;
  } finally {
    btn.disabled = false;
    btn.innerHTML = htmlAsli;
  }
}

function togglePassword(idInput, btn) {
  const inp = document.getElementById(idInput);
  if (!inp) return;
  const isPass = inp.type === 'password';
  inp.type = isPass ? 'text' : 'password';
  const iconUse = btn?.querySelector('use');
  if (iconUse) iconUse.setAttribute('href', isPass ? '#icon-eye-off' : '#icon-eye');
  if (btn) btn.setAttribute('aria-label', isPass ? 'Sembunyikan password' : 'Tampilkan password');
}

function tampilkanToast(pesan, tipe = 'info') {
  const wadah = document.getElementById('dnc-toast-container');
  if (!wadah) return;
  const el = document.createElement('div');
  const mapTipe = {
    sukses: 'dnc-toast-sukses',
    error: 'dnc-toast-error',
    peringatan: 'dnc-toast-peringatan',
    info: 'dnc-toast-info'
  };
  el.className = `dnc-toast ${mapTipe[tipe] || 'dnc-toast-info'}`;
  el.textContent = pesan;
  wadah.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3600);
}

let _konfResolve = null;
function bukaKonfirmasi({ judul = 'Konfirmasi Tindakan', pesan = 'Apakah Anda yakin melanjutkan tindakan ini?', teksYa = 'Ya, Lanjutkan', jenis = 'bahaya' } = {}) {
  const modal = document.getElementById('dnc-modal-konfirmasi');
  const elJudul = document.getElementById('dnc-konf-judul');
  const elPesan = document.getElementById('dnc-konf-pesan');
  const btnYa = document.getElementById('btn-konf-ya');
  if (!modal || !btnYa) return Promise.resolve(false);

  elJudul.textContent = judul;
  elPesan.textContent = pesan;
  btnYa.textContent = teksYa;
  btnYa.className = `dnc-tombol ${jenis === 'primer' ? 'dnc-tombol-primer' : 'dnc-tombol-bahaya'}`;
  modal.classList.add('aktif');

  return new Promise(resolve => {
    _konfResolve = resolve;
  });
}

function tutupKonfirmasi(hasil = false) {
  const modal = document.getElementById('dnc-modal-konfirmasi');
  if (modal) modal.classList.remove('aktif');
  if (typeof _konfResolve === 'function') {
    const fn = _konfResolve;
    _konfResolve = null;
    fn(Boolean(hasil));
  }
}

let _chartJsPromise = null;
function muatChartJs() {
  if (window.Chart) return Promise.resolve(window.Chart);
  if (_chartJsPromise) return _chartJsPromise;
  _chartJsPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js';
    s.onload = () => resolve(window.Chart);
    s.onerror = () => {
      _chartJsPromise = null;
      reject(new Error('Gagal memuat pustaka grafik.'));
    };
    document.head.appendChild(s);
  });
  return _chartJsPromise;
}

let _sheetJsPromise = null;
function muatSheetJs() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (_sheetJsPromise) return _sheetJsPromise;
  _sheetJsPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
    s.onload = () => resolve(window.XLSX);
    s.onerror = () => {
      _sheetJsPromise = null;
      reject(new Error('Gagal memuat pustaka Excel (.xlsx). Pastikan koneksi internet aktif.'));
    };
    document.head.appendChild(s);
  });
  return _sheetJsPromise;
}

// Penanda cache state memori (ZERO localStorage/sessionStorage untuk data aplikasi)
const sudahDimuat = {
  'DNC-M1': false,
  'DNC-M2': false,
  'DNC-M4': false,
  'DNC-M5': false
};

const stateMemori = {
  menuAktif: 'DNC-M1',
  tabPeringatan: 'belum_selesai',
  desaList: [],
  alokasiList: [],
  alokasiDimuat: false,
  aktivitasList: [],
  aktivitasLengkapDimuat: false,
  peringatanAktivitasList: [],
  penggunaList: [],
  halaman: { m2: 1, m5: 1 },
  perHalamanM2: 15,
  chartBar: null,
  chartDonut: null
};

const META_MENU = {
  'DNC-M1': {
    judul: 'Dashboard Evaluasi BKK',
    sub: 'Ringkasan kinerja pagu, realisasi, dan evaluasi BKK Sarpras Desa Wisata (2022–2026)'
  },
  'DNC-M2': {
    judul: 'Data Desa Wisata',
    sub: 'Direktori kalurahan penerima BKK Desa Wisata beserta status dan akumulasi anggaran'
  },
  'DNC-M4': {
    judul: 'Aktivitas Kegiatan',
    sub: 'Matriks rekapitulasi kegiatan, pagu, realisasi, dan serapan BKK per kalurahan dan tahun anggaran'
  },
  'DNC-M5': {
    judul: 'Manajemen Pengguna Admin',
    sub: 'Kelola daftar profil Admin yang tertaut ke UID Firebase Authentication'
  }
};

// ===== BLOK: DNC_UI_HELPER =====
let _modalFormConfig = null;

function badgeStatusPenyelesaian(status) {
  const s = bersihkanSpasi(status) || 'Belum Ditentukan';
  if (s === 'Selesai') return `<span class="dnc-badge dnc-badge-sukses">Selesai</span>`;
  if (s === 'Belum selesai') return `<span class="dnc-badge dnc-badge-peringatan">Belum selesai</span>`;
  return `<span class="dnc-badge dnc-badge-netral">Belum Ditentukan</span>`;
}

function badgeStatusTinjauan(status) {
  const s = bersihkanSpasi(status) || 'Lengkap';
  if (s === 'Lengkap') return `<span class="dnc-badge dnc-badge-sukses">Lengkap</span>`;
  if (s === 'Realisasi Belum Tercatat') return `<span class="dnc-badge dnc-badge-bahaya">Realisasi Belum Tercatat</span>`;
  return `<span class="dnc-badge dnc-badge-info">Perlu Verifikasi</span>`;
}

function renderProgressMini(persen) {
  const p = Math.max(0, Math.min(100, bulat2(persen)));
  const kelas = p >= 90 ? '' : p >= 50 ? 'peringatan' : 'bahaya';
  return `
    <div class="dnc-progress-wrap">
      <div class="dnc-teks-kecil dnc-tebal dnc-angka">${esc(formatPersen(persen))}</div>
      <div class="dnc-progress-mini">
        <div class="dnc-progress-mini-isi ${kelas}" style="width:${p}%"></div>
      </div>
    </div>`;
}

function isiOpsiSelect(idEl, opsiList, { placeholder = 'Semua', pertahankanNilai = true } = {}) {
  const el = document.getElementById(idEl);
  if (!el) return;
  const sebelumnya = pertahankanNilai ? el.value : '';
  const html = [`<option value="">${esc(placeholder)}</option>`]
    .concat(opsiList.map(opt => {
      const val = typeof opt === 'object' ? opt.value : opt;
      const lbl = typeof opt === 'object' ? opt.label : opt;
      return `<option value="${esc(val)}">${esc(lbl)}</option>`;
    })).join('');
  el.innerHTML = html;
  if (pertahankanNilai && sebelumnya && opsiList.some(o => String(typeof o === 'object' ? o.value : o) === String(sebelumnya))) {
    el.value = sebelumnya;
  }
}

function bangunHtmlFieldForm(field, idPrefix = 'mf') {
  const fid = `${idPrefix}-${field.name}`;
  const fullClass = field.fullWidth || field.type === 'textarea' ? 'dnc-form-full' : '';
  const reqMark = field.required ? '<span class="dnc-wajib">*</span>' : '';
  const helpHtml = field.help ? `<span class="dnc-input-bantuan">${esc(field.help)}</span>` : '';
  const val = field.value === undefined || field.value === null ? '' : field.value;
  const disabledAttr = field.disabled ? 'disabled' : '';
  const readonlyAttr = field.readonly ? 'readonly' : '';
  const reqAttr = field.required ? 'required' : '';

  if (field.type === 'checkbox') {
    const checked = val === true || val === 'true' ? 'checked' : '';
    return `
      <div class="dnc-grup-input ${fullClass}">
        <label class="dnc-checkbox-baris" for="${esc(fid)}">
          <input type="checkbox" id="${esc(fid)}" name="${esc(field.name)}" ${checked} ${disabledAttr}>
          <span>${esc(field.label)}</span>
        </label>
        ${helpHtml}
      </div>`;
  }

  let inputHtml = '';
  if (field.type === 'select') {
    const opsiHtml = (field.options || []).map(opt => {
      const ov = typeof opt === 'object' ? opt.value : opt;
      const ol = typeof opt === 'object' ? opt.label : opt;
      const sel = String(ov) === String(val) ? 'selected' : '';
      return `<option value="${esc(ov)}" ${sel}>${esc(ol)}</option>`;
    }).join('');
    inputHtml = `<select id="${esc(fid)}" name="${esc(field.name)}" class="dnc-select" ${reqAttr} ${disabledAttr}>${opsiHtml}</select>`;
  } else if (field.type === 'textarea') {
    inputHtml = `<textarea id="${esc(fid)}" name="${esc(field.name)}" class="dnc-textarea" placeholder="${esc(field.placeholder || '')}" ${reqAttr} ${readonlyAttr} ${disabledAttr}>${esc(val)}</textarea>`;
  } else {
    const stepAttr = field.step ? `step="${esc(field.step)}"` : (field.type === 'number' ? 'step="any"' : '');
    const minAttr = field.min !== undefined ? `min="${esc(field.min)}"` : '';
    const maxAttr = field.max !== undefined ? `max="${esc(field.max)}"` : '';
    inputHtml = `<input type="${esc(field.type || 'text')}" id="${esc(fid)}" name="${esc(field.name)}" class="dnc-input" value="${esc(val)}" placeholder="${esc(field.placeholder || '')}" ${stepAttr} ${minAttr} ${maxAttr} ${reqAttr} ${readonlyAttr} ${disabledAttr}>`;
  }

  return `
    <div class="dnc-grup-input ${fullClass}">
      <label for="${esc(fid)}" class="dnc-label">${esc(field.label)}${reqMark}</label>
      ${inputHtml}
      ${helpHtml}
    </div>`;
}

function bacaNilaiForm(container, fields) {
  const data = {};
  for (const field of fields) {
    const el = container.querySelector(`[name="${field.name}"]`);
    if (!el) continue;
    if (field.type === 'checkbox') {
      data[field.name] = el.checked;
    } else if (field.type === 'number') {
      data[field.name] = el.value === '' ? null : bulat2(el.value);
    } else {
      data[field.name] = bersihkanSpasi(el.value);
    }
  }
  return data;
}

function bukaModalFormDnc(konfig) {
  const overlay = document.getElementById('dnc-modal-form');
  const dialog = document.getElementById('dnc-modal-dialog');
  const judul = document.getElementById('dnc-modal-judul');
  const wadahFields = document.getElementById('dnc-modal-fields');
  const btnSimpan = document.getElementById('btn-modal-simpan');
  if (!overlay || !wadahFields) return;

  _modalFormConfig = konfig;
  judul.textContent = konfig.judul || 'Formulir Data';
  btnSimpan.textContent = konfig.teksSimpan || 'Simpan';
  dialog.className = `dnc-modal ${konfig.lebar ? 'dnc-modal-lebar' : ''}`;

  const gridClass = konfig.kolom === 3 ? 'dnc-grid-form-3' : 'dnc-grid-form';
  wadahFields.innerHTML = `<div class="${gridClass}">${(konfig.fields || []).map(f => bangunHtmlFieldForm(f, 'mf')).join('')}</div>`;

  if (typeof konfig.onMount === 'function') {
    konfig.onMount(wadahFields);
  }
  overlay.classList.add('aktif');
  const pertama = wadahFields.querySelector('input:not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled])');
  if (pertama) setTimeout(() => pertama.focus(), 60);
}

function tutupModalFormDnc() {
  const overlay = document.getElementById('dnc-modal-form');
  if (overlay) overlay.classList.remove('aktif');
  _modalFormConfig = null;
}

function bukaModalInfoDnc({ judul = 'Detail Informasi', bodyHtml = '', footerHtml = '' } = {}) {
  const overlay = document.getElementById('dnc-modal-info');
  const elJudul = document.getElementById('dnc-modal-info-judul');
  const elBody = document.getElementById('dnc-modal-info-body');
  const elFooter = document.getElementById('dnc-modal-info-footer');
  if (!overlay) return;
  elJudul.textContent = judul;
  elBody.innerHTML = bodyHtml;
  elFooter.innerHTML = footerHtml || `<button type="button" id="btn-info-tutup-bawah" class="dnc-tombol dnc-tombol-sekunder">Tutup</button>`;
  const btnTutup = elFooter.querySelector('#btn-info-tutup-bawah');
  if (btnTutup) btnTutup.addEventListener('click', tutupModalInfoDnc);
  overlay.classList.add('aktif');
}

function tutupModalInfoDnc() {
  const overlay = document.getElementById('dnc-modal-info');
  if (overlay) overlay.classList.remove('aktif');
}

function renderTabelDnc({ tbodyId, rows, columns, emptyText = 'Belum ada data', page = 1, pageSize = UKURAN_HALAMAN, paginasiId = null, onPageChange = null }) {
  const tbody = document.getElementById(tbodyId);
  if (!tbody) return;

  const total = rows.length;
  const totalHalaman = Math.max(1, Math.ceil(total / pageSize));
  const halAktif = Math.min(Math.max(1, page), totalHalaman);
  const awal = (halAktif - 1) * pageSize;
  const tampil = paginasiId ? rows.slice(awal, awal + pageSize) : rows;

  if (!tampil.length) {
    tbody.innerHTML = `<tr><td colspan="${columns.length}" class="dnc-tabel-kosong">${esc(emptyText)}</td></tr>`;
  } else {
    tbody.innerHTML = tampil.map((row, idx) => {
      const tds = columns.map(col => {
        const cls = col.className ? ` class="${esc(col.className)}"` : '';
        const lbl = col.isAksi ? '' : ` data-label="${esc(col.label)}"`;
        const isi = typeof col.render === 'function' ? col.render(row, awal + idx) : esc(row[col.key] ?? '-');
        return `<td${cls}${lbl}>${isi}</td>`;
      }).join('');
      return `<tr>${tds}</tr>`;
    }).join('');
  }

  if (paginasiId) {
    const elPag = document.getElementById(paginasiId);
    if (!elPag) return;
    if (!total) {
      elPag.innerHTML = `<div class="dnc-paginasi-info">0 data ditampilkan</div><div class="dnc-paginasi-tombol"></div>`;
      return;
    }
    const dari = awal + 1;
    const sampai = Math.min(awal + pageSize, total);
    elPag.innerHTML = `
      <div class="dnc-paginasi-info">Menampilkan <strong class="dnc-angka">${dari}–${sampai}</strong> dari <strong class="dnc-angka">${total}</strong> data (Hal. ${halAktif}/${totalHalaman})</div>
      <div class="dnc-paginasi-tombol">
        <button type="button" class="dnc-tombol dnc-tombol-sekunder dnc-tombol-kecil" data-hal="${halAktif - 1}" ${halAktif <= 1 ? 'disabled' : ''}>Sebelumnya</button>
        <button type="button" class="dnc-tombol dnc-tombol-sekunder dnc-tombol-kecil" data-hal="${halAktif + 1}" ${halAktif >= totalHalaman ? 'disabled' : ''}>Berikutnya</button>
      </div>`;
    if (typeof onPageChange === 'function') {
      elPag.querySelectorAll('button[data-hal]').forEach(btn => {
        btn.addEventListener('click', () => {
          const target = Number(btn.dataset.hal);
          if (target >= 1 && target <= totalHalaman) onPageChange(target);
        });
      });
    }
  }
}

// ===== BLOK: DNC_DATA_LAYER =====
let fbApp = null;
let fbAuth = null;
let fbDb = null;
let fbAuthMod = null;
let fbFsMod = null;
let _fbInitPromise = null;

// Data contoh minimal HANYA diinisialisasi saat IS_PREVIEW === true (maksimal 2 dokumen per koleksi)
let memoriPreview = null;
if (IS_PREVIEW) {
  const waktuKini = new Date('2026-12-01T08:00:00Z');
  memoriPreview = {
    desaWisata: [
      {
        id: 'dw-ngestirejo',
        dibuat: waktuKini,
        diperbarui: waktuKini,
        nomorUrut: 1,
        kalurahan: 'Ngestirejo',
        kapanewon: 'Tanjungsari',
        jenisBkk: 'DESA WISATA',
        statusPenyelesaian: 'Selesai',
        keteranganEvaluasi: 'Perlu evaluasi kegiatan pemanfaatan',
        totalPagu: 1000000000,
        totalRealisasi: 537347298,
        persentaseSerapan: 53.73,
        tahunPertama: 2022,
        tahunTerakhir: 2022,
        jumlahAktivitas: 1
      },
      {
        id: 'dw-karangawen',
        dibuat: waktuKini,
        diperbarui: waktuKini,
        nomorUrut: 26,
        kalurahan: 'Karangawen',
        kapanewon: 'Girisubo',
        jenisBkk: 'DESA WISATA',
        statusPenyelesaian: 'Belum selesai',
        keteranganEvaluasi: 'Perlu adanya penambahan sarpras pendukung pariwisata dan event serta pembuatan paket wisata untuk mengoptimalkan Anjungan Cerdas sebagai hub',
        totalPagu: 277751280,
        totalRealisasi: 266704579.19,
        persentaseSerapan: 96.02,
        tahunPertama: 2025,
        tahunTerakhir: 2025,
        jumlahAktivitas: 1
      }
    ],
    alokasiTahunan: [
      {
        id: 'al-ngestirejo-2022',
        dibuat: waktuKini,
        diperbarui: waktuKini,
        desaWisataId: 'dw-ngestirejo',
        kodeAlokasi: 'NGESTIREJO-2022',
        kalurahan: 'Ngestirejo',
        kapanewon: 'Tanjungsari',
        tahunAnggaran: 2022,
        skemaPagu: 'Per Paket',
        paguPaket: 1000000000,
        totalRealisasiTahap1: 394717860,
        totalRealisasiTahap2: 142629438,
        totalRealisasi: 537347298,
        persentaseSerapan: 53.73
      },
      {
        id: 'al-karangawen-2025',
        dibuat: waktuKini,
        diperbarui: waktuKini,
        desaWisataId: 'dw-karangawen',
        kodeAlokasi: 'KARANGAWEN-2025',
        kalurahan: 'Karangawen',
        kapanewon: 'Girisubo',
        tahunAnggaran: 2025,
        skemaPagu: 'Per Aktivitas',
        paguPaket: 277751280,
        totalRealisasiTahap1: 266704579.19,
        totalRealisasiTahap2: 0,
        totalRealisasi: 266704579.19,
        persentaseSerapan: 96.02
      }
    ],
    aktivitasSarpras: [
      {
        id: 'ak-ngestirejo-1',
        dibuat: waktuKini,
        diperbarui: waktuKini,
        alokasiId: 'al-ngestirejo-2022',
        desaWisataId: 'dw-ngestirejo',
        kalurahan: 'Ngestirejo',
        kapanewon: 'Tanjungsari',
        tahunAnggaran: 2022,
        namaAktivitas: 'Pembangunan kandang dan kelengkapan',
        paguAktivitas: 0,
        realisasiTahap1: 394717860,
        realisasiTahap2: 142629438,
        modeRealisasi: 'Otomatis Tahap 1 + 2',
        totalRealisasi: 537347298,
        catatanLapangan: '',
        statusTinjauan: 'Lengkap'
      },
      {
        id: 'ak-karangawen-1',
        dibuat: waktuKini,
        diperbarui: waktuKini,
        alokasiId: 'al-karangawen-2025',
        desaWisataId: 'dw-karangawen',
        kalurahan: 'Karangawen',
        kapanewon: 'Girisubo',
        tahunAnggaran: 2025,
        namaAktivitas: 'Pendopo Joglo Anjungan Cerdas',
        paguAktivitas: 277751280,
        realisasiTahap1: 266704579.19,
        realisasiTahap2: 0,
        modeRealisasi: 'Otomatis Tahap 1 + 2',
        totalRealisasi: 266704579.19,
        catatanLapangan: 'Persiapan pemanfaatan kawasan Anjungan Cerdas',
        statusTinjauan: 'Lengkap'
      }
    ],
    pengguna: [
      {
        id: 'preview-admin-uid',
        dibuat: waktuKini,
        email: 'admin@bkkdesawisata.local',
        namaLengkap: 'Administrator BKK',
        role: 'Admin',
        aktif: true
      }
    ]
  };
}

async function pastikanFirebase() {
  if (IS_PREVIEW) return null;
  if (_fbInitPromise) return _fbInitPromise;
  _fbInitPromise = (async () => {
    const [appMod, authMod, fsMod] = await Promise.all([
      import(`${FIREBASE_SDK_BASE}/firebase-app.js`),
      import(`${FIREBASE_SDK_BASE}/firebase-auth.js`),
      import(`${FIREBASE_SDK_BASE}/firebase-firestore.js`)
    ]);
    fbAuthMod = authMod;
    fbFsMod = fsMod;
    fbApp = appMod.initializeApp(firebaseConfig);
    fbAuth = authMod.getAuth(fbApp);
    fbDb = fsMod.getFirestore(fbApp);
    return { fbApp, fbAuth, fbDb, fbAuthMod, fbFsMod };
  })();
  return _fbInitPromise;
}

async function dbList(namaKoleksi, { fieldFilter = null, opFilter = '==', valFilter = null, maxLimit = 0, urutField = 'dibuat', urutArah = 'desc' } = {}) {
  if (IS_PREVIEW) {
    let data = (memoriPreview[namaKoleksi] || []).map(item => ({ ...item }));
    if (fieldFilter !== null) {
      data = data.filter(item => item[fieldFilter] === valFilter);
    }
    if (urutField) {
      data.sort((a, b) => {
        const va = keObjekTanggal(a[urutField])?.getTime() ?? a[urutField] ?? '';
        const vb = keObjekTanggal(b[urutField])?.getTime() ?? b[urutField] ?? '';
        if (va === vb) return 0;
        const res = va > vb ? 1 : -1;
        return urutArah === 'desc' ? -res : res;
      });
    }
    if (maxLimit > 0) data = data.slice(0, maxLimit);
    return data;
  }

  const { fbDb: db, fbFsMod: fs } = await pastikanFirebase();
  const ref = fs.collection(db, namaKoleksi);
  const constraints = [];
  if (fieldFilter !== null) {
    constraints.push(fs.where(fieldFilter, opFilter, valFilter));
  } else if (urutField) {
    constraints.push(fs.orderBy(urutField, urutArah));
  }
  if (maxLimit > 0) {
    constraints.push(fs.limit(maxLimit));
  }
  const q = constraints.length ? fs.query(ref, ...constraints) : ref;
  const snap = await fs.getDocs(q);
  const hasil = [];
  snap.forEach(docSnap => hasil.push({ id: docSnap.id, ...docSnap.data() }));
  return hasil;
}

async function dbGetById(namaKoleksi, id) {
  if (!id) return null;
  if (IS_PREVIEW) {
    const found = (memoriPreview[namaKoleksi] || []).find(item => item.id === id);
    return found ? { ...found } : null;
  }
  const { fbDb: db, fbFsMod: fs } = await pastikanFirebase();
  const snap = await fs.getDoc(fs.doc(db, namaKoleksi, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

async function dbCreate(namaKoleksi, payload, idKustom = null) {
  const waktu = new Date();
  if (IS_PREVIEW) {
    const id = idKustom || buatIdOtomatis(namaKoleksi.slice(0, 2));
    const dok = { ...payload, id, dibuat: waktu, diperbarui: waktu };
    memoriPreview[namaKoleksi].unshift(dok);
    return { ...dok };
  }
  const { fbDb: db, fbFsMod: fs } = await pastikanFirebase();
  const ts = fs.serverTimestamp();
  if (idKustom) {
    const ref = fs.doc(db, namaKoleksi, idKustom);
    await fs.setDoc(ref, { ...payload, id: idKustom, dibuat: ts, diperbarui: ts });
    return { ...payload, id: idKustom, dibuat: waktu, diperbarui: waktu };
  }
  const ref = fs.doc(fs.collection(db, namaKoleksi));
  await fs.setDoc(ref, { ...payload, id: ref.id, dibuat: ts, diperbarui: ts });
  return { ...payload, id: ref.id, dibuat: waktu, diperbarui: waktu };
}

async function dbUpdate(namaKoleksi, id, payload) {
  const waktu = new Date();
  if (IS_PREVIEW) {
    const list = memoriPreview[namaKoleksi] || [];
    const idx = list.findIndex(item => item.id === id);
    if (idx < 0) throw new Error('Data tidak ditemukan.');
    list[idx] = { ...list[idx], ...payload, id, diperbarui: waktu };
    return { ...list[idx] };
  }
  const { fbDb: db, fbFsMod: fs } = await pastikanFirebase();
  const ref = fs.doc(db, namaKoleksi, id);
  await fs.updateDoc(ref, { ...payload, diperbarui: fs.serverTimestamp() });
  return { ...payload, id, diperbarui: waktu };
}

async function dbDelete(namaKoleksi, id) {
  if (IS_PREVIEW) {
    const list = memoriPreview[namaKoleksi] || [];
    memoriPreview[namaKoleksi] = list.filter(item => item.id !== id);
    return true;
  }
  const { fbDb: db, fbFsMod: fs } = await pastikanFirebase();
  await fs.deleteDoc(fs.doc(db, namaKoleksi, id));
  return true;
}

// Helper agregasi otomatis: aktivitasSarpras -> alokasiTahunan -> desaWisata
async function sinkronAgregasiAlokasi(alokasiId) {
  if (!alokasiId) return null;
  const alokasi = await dbGetById(COLLECTIONS.ALOKASI, alokasiId);
  if (!alokasi) return null;
  const aktivitasTerkait = await dbList(COLLECTIONS.AKTIVITAS, {
    fieldFilter: 'alokasiId',
    valFilter: alokasiId
  });

  let sumPaguAkt = 0;
  let sumT1 = 0;
  let sumT2 = 0;
  let sumReal = 0;
  for (const akt of aktivitasTerkait) {
    sumPaguAkt = bulat2(sumPaguAkt + (Number(akt.paguAktivitas) || 0));
    sumT1 = bulat2(sumT1 + (Number(akt.realisasiTahap1) || 0));
    sumT2 = bulat2(sumT2 + (Number(akt.realisasiTahap2) || 0));
    sumReal = bulat2(sumReal + (Number(akt.totalRealisasi) || 0));
  }

  const paguPaket = alokasi.skemaPagu === 'Per Aktivitas' ? sumPaguAkt : bulat2(alokasi.paguPaket || 0);
  const persentaseSerapan = paguPaket > 0 ? bulat2((sumReal / paguPaket) * 100) : 0;

  await dbUpdate(COLLECTIONS.ALOKASI, alokasiId, {
    paguPaket,
    totalRealisasiTahap1: sumT1,
    totalRealisasiTahap2: sumT2,
    totalRealisasi: sumReal,
    persentaseSerapan
  });
  await sinkronAgregasiDesa(alokasi.desaWisataId);
  return { paguPaket, sumT1, sumT2, sumReal, persentaseSerapan };
}

async function sinkronAgregasiDesa(desaWisataId) {
  if (!desaWisataId) return null;
  const alokasiTerkait = await dbList(COLLECTIONS.ALOKASI, {
    fieldFilter: 'desaWisataId',
    valFilter: desaWisataId
  });
  const aktivitasTerkait = await dbList(COLLECTIONS.AKTIVITAS, {
    fieldFilter: 'desaWisataId',
    valFilter: desaWisataId
  });

  let totalPagu = 0;
  let totalRealisasi = 0;
  const daftarTahun = [];
  for (const al of alokasiTerkait) {
    totalPagu = bulat2(totalPagu + (Number(al.paguPaket) || 0));
    totalRealisasi = bulat2(totalRealisasi + (Number(al.totalRealisasi) || 0));
    if (Number(al.tahunAnggaran)) daftarTahun.push(Number(al.tahunAnggaran));
  }

  const persentaseSerapan = totalPagu > 0 ? bulat2((totalRealisasi / totalPagu) * 100) : 0;
  const tahunPertama = daftarTahun.length ? Math.min(...daftarTahun) : null;
  const tahunTerakhir = daftarTahun.length ? Math.max(...daftarTahun) : null;

  await dbUpdate(COLLECTIONS.DESA, desaWisataId, {
    totalPagu,
    totalRealisasi,
    persentaseSerapan,
    tahunPertama,
    tahunTerakhir,
    jumlahAktivitas: aktivitasTerkait.length
  });
}

async function sinkronDenormalisasiDesa(desaId, kalurahanBaru, kapanewonBaru) {
  const alokasiTerkait = await dbList(COLLECTIONS.ALOKASI, { fieldFilter: 'desaWisataId', valFilter: desaId });
  for (const al of alokasiTerkait) {
    const kodeBaru = buatKodeAlokasi(kalurahanBaru, al.tahunAnggaran);
    await dbUpdate(COLLECTIONS.ALOKASI, al.id, {
      kalurahan: kalurahanBaru,
      kapanewon: kapanewonBaru,
      kodeAlokasi: kodeBaru
    });
  }
  const aktivitasTerkait = await dbList(COLLECTIONS.AKTIVITAS, { fieldFilter: 'desaWisataId', valFilter: desaId });
  for (const ak of aktivitasTerkait) {
    await dbUpdate(COLLECTIONS.AKTIVITAS, ak.id, {
      kalurahan: kalurahanBaru,
      kapanewon: kapanewonBaru
    });
  }
}

function tandaiSemuaMenuPerluMuat() {
  Object.keys(sudahDimuat).forEach(k => { sudahDimuat[k] = false; });
  stateMemori.alokasiDimuat = false;
}

// ===== BLOK: DNC_AUTH =====
let penggunaAktif = null;
const isAdmin = () => Boolean(penggunaAktif && penggunaAktif.role === 'Admin' && penggunaAktif.aktif !== false);

function renderIndikatorPreview() {
  const slotLogin = document.getElementById('dnc-preview-login-slot');
  const slotTop = document.getElementById('dnc-preview-topbar-slot');
  const slotHp = document.getElementById('dnc-preview-hp-slot');

  if (!IS_PREVIEW) {
    if (slotLogin) slotLogin.innerHTML = '';
    if (slotTop) slotTop.innerHTML = '';
    if (slotHp) slotHp.innerHTML = '';
    return;
  }

  if (slotLogin) {
    slotLogin.innerHTML = `
      <div class="dnc-preview-banner">
        <strong>Mode Preview Aktif:</strong> Data berjalan di memori sementara (belum terhubung ke Firebase). Gunakan email <strong>admin@bkkdesawisata.local</strong> dengan password <strong>BkkPreview#26</strong> untuk mencoba hak akses Admin.
      </div>`;
  }
  if (slotTop) {
    slotTop.innerHTML = `<span class="dnc-preview-chip">Mode Preview</span>`;
  }
  if (slotHp) {
    slotHp.innerHTML = `<span class="dnc-preview-chip">Preview</span>`;
  }
}

function perbaruiTampilanRole() {
  const admin = isAdmin();
  document.querySelectorAll('.dnc-khusus-admin').forEach(el => {
    el.classList.toggle('dnc-disembunyikan', !admin);
  });

  const avatar = document.getElementById('dnc-sidebar-avatar');
  const nama = document.getElementById('dnc-sidebar-nama');
  const peran = document.getElementById('dnc-sidebar-peran');
  const btnSideLogin = document.getElementById('btn-sidebar-login');
  const btnSideKeluar = document.getElementById('btn-sidebar-keluar');
  const btnTopLogin = document.getElementById('btn-topbar-login');
  const modeBadge = document.getElementById('dnc-mode-badge');
  const hpUser = document.getElementById('dnc-hp-user');
  const btnHpLogin = document.getElementById('btn-hp-login');
  const btnHpKeluar = document.getElementById('btn-hp-keluar');

  if (admin) {
    const namaLengkap = penggunaAktif.namaLengkap || penggunaAktif.email || 'Admin';
    if (avatar) avatar.textContent = namaLengkap.charAt(0).toUpperCase();
    if (nama) nama.textContent = namaLengkap;
    if (peran) peran.textContent = 'Admin';
    if (btnSideLogin) btnSideLogin.classList.add('dnc-disembunyikan');
    if (btnSideKeluar) btnSideKeluar.classList.remove('dnc-disembunyikan');
    if (btnTopLogin) btnTopLogin.classList.add('dnc-disembunyikan');
    if (modeBadge) {
      modeBadge.textContent = 'Mode Admin';
      modeBadge.className = 'dnc-badge dnc-badge-sukses';
    }
    if (hpUser) hpUser.textContent = namaLengkap.split(' ')[0];
    if (btnHpLogin) btnHpLogin.classList.add('dnc-disembunyikan');
    if (btnHpKeluar) btnHpKeluar.classList.remove('dnc-disembunyikan');
  } else {
    if (avatar) avatar.textContent = 'P';
    if (nama) nama.textContent = 'Pengunjung Publik';
    if (peran) peran.textContent = 'Akses Baca';
    if (btnSideLogin) btnSideLogin.classList.remove('dnc-disembunyikan');
    if (btnSideKeluar) btnSideKeluar.classList.add('dnc-disembunyikan');
    if (btnTopLogin) btnTopLogin.classList.remove('dnc-disembunyikan');
    if (modeBadge) {
      modeBadge.textContent = 'Akses Publik';
      modeBadge.className = 'dnc-badge dnc-badge-netral';
    }
    if (hpUser) hpUser.textContent = 'Publik';
    if (btnHpLogin) btnHpLogin.classList.remove('dnc-disembunyikan');
    if (btnHpKeluar) btnHpKeluar.classList.add('dnc-disembunyikan');
    if (stateMemori.menuAktif === 'DNC-M5') {
      pindahMenu('DNC-M1');
    }
  }

  renderFormInlineM4();
  if (sudahDimuat['DNC-M2']) renderTabelM2();
  if (sudahDimuat['DNC-M4']) renderTabelM4();
}

function tampilkanHalamanLogin(tampil = true) {
  const loginPage = document.getElementById('dnc-login-page');
  const appShell = document.getElementById('dnc-app-shell');
  const errBox = document.getElementById('dnc-login-error');
  if (errBox) {
    errBox.textContent = '';
    errBox.classList.add('dnc-disembunyikan');
  }
  if (tampil) {
    loginPage?.classList.remove('dnc-disembunyikan');
    appShell?.classList.add('dnc-disembunyikan');
    document.getElementById('login-email')?.focus();
  } else {
    loginPage?.classList.add('dnc-disembunyikan');
    appShell?.classList.remove('dnc-disembunyikan');
  }
}

async function prosesLoginAdmin(e) {
  e.preventDefault();
  const email = bersihkanSpasi(document.getElementById('login-email')?.value);
  const password = String(document.getElementById('login-password')?.value || '');
  const errBox = document.getElementById('dnc-login-error');
  const btn = document.getElementById('btn-login-submit');

  const tampilError = msg => {
    if (errBox) {
      errBox.textContent = msg;
      errBox.classList.remove('dnc-disembunyikan');
    }
  };
  if (errBox) errBox.classList.add('dnc-disembunyikan');

  if (!email || !password) {
    tampilError('Email dan password wajib diisi.');
    return;
  }

  await denganLoading(btn, 'Memverifikasi...', async () => {
    if (IS_PREVIEW) {
      const hashInput = await hashTeks(password);
      const hashPreview = await hashTeks('BkkPreview#26');
      const profil = memoriPreview.pengguna.find(p => teks(p.email) === teks(email));
      if (!profil || hashInput !== hashPreview) {
        tampilError('Email atau password preview tidak sesuai.');
        return;
      }
      if (!profil.aktif) {
        tampilError('Akun Admin ini sedang dinonaktifkan.');
        return;
      }
      penggunaAktif = { ...profil };
      document.getElementById('form-login-admin')?.reset();
      tampilkanHalamanLogin(false);
      perbaruiTampilanRole();
      tampilkanToast('Berhasil masuk sebagai Admin (Mode Preview).', 'sukses');
      return;
    }

    try {
      const { fbAuth: auth, fbAuthMod: authMod } = await pastikanFirebase();
      const cred = await authMod.signInWithEmailAndPassword(auth, email, password);
      const profil = await dbGetById(COLLECTIONS.PENGGUNA, cred.user.uid);
      if (!profil || profil.role !== 'Admin' || profil.aktif !== true) {
        await authMod.signOut(auth);
        tampilError('Akun ini tidak terdaftar sebagai Admin aktif pada koleksi pengguna.');
        return;
      }
      penggunaAktif = { ...profil };
      document.getElementById('form-login-admin')?.reset();
      tampilkanHalamanLogin(false);
      perbaruiTampilanRole();
      tampilkanToast(`Selamat datang, ${penggunaAktif.namaLengkap || 'Admin'}.`, 'sukses');
    } catch (err) {
      const kode = err?.code || '';
      if (kode === 'auth/invalid-credential' || kode === 'auth/wrong-password' || kode === 'auth/user-not-found') {
        tampilError('Email atau password Admin salah.');
      } else if (kode === 'auth/too-many-requests') {
        tampilError('Terlalu banyak percobaan login. Silakan coba beberapa saat lagi.');
      } else if (kode === 'auth/unauthorized-domain') {
        tampilError('Domain GitHub Pages belum ditambahkan ke Authorized Domains Firebase Auth.');
      } else {
        tampilError(err?.message || 'Gagal melakukan autentikasi Firebase.');
      }
    }
  });
}

async function keluarAplikasi() {
  const konf = await bukaKonfirmasi({
    judul: 'Keluar dari Mode Admin',
    pesan: 'Anda akan kembali ke tampilan publik (akses baca). Lanjutkan keluar?',
    teksYa: 'Keluar',
    jenis: 'bahaya'
  });
  if (!konf) return;

  if (!IS_PREVIEW && fbAuth && fbAuthMod) {
    try {
      await fbAuthMod.signOut(fbAuth);
    } catch (_) {}
  }
  penggunaAktif = null;
  stateMemori.penggunaList = [];
  sudahDimuat['DNC-M5'] = false;
  perbaruiTampilanRole();
  tampilkanToast('Anda telah keluar dari mode Admin.', 'info');
}

function inisialisasiPantauAuth() {
  if (IS_PREVIEW) return;
  pastikanFirebase().then(({ fbAuth: auth, fbAuthMod: authMod }) => {
    authMod.onAuthStateChanged(auth, async user => {
      if (!user) {
        penggunaAktif = null;
        perbaruiTampilanRole();
        return;
      }
      try {
        const profil = await dbGetById(COLLECTIONS.PENGGUNA, user.uid);
        if (profil && profil.role === 'Admin' && profil.aktif === true) {
          penggunaAktif = { ...profil };
        } else {
          await authMod.signOut(auth);
          penggunaAktif = null;
        }
      } catch (_) {
        penggunaAktif = null;
      }
      perbaruiTampilanRole();
    });
  }).catch(() => {});
}

// Helper data referensi lintas menu
async function pastikanDataDesaDanAlokasi(paksa = false) {
  if (paksa || !sudahDimuat['DNC-M2']) {
    stateMemori.desaList = await dbList(COLLECTIONS.DESA, { urutField: 'nomorUrut', urutArah: 'asc' });
    stateMemori.desaList.sort((a, b) => (Number(a.nomorUrut) || 9999) - (Number(b.nomorUrut) || 9999) || String(a.kalurahan || '').localeCompare(String(b.kalurahan || '')));
    sudahDimuat['DNC-M2'] = true;
  }
  if (paksa || !stateMemori.alokasiDimuat) {
    stateMemori.alokasiList = await dbList(COLLECTIONS.ALOKASI, { urutField: 'tahunAnggaran', urutArah: 'asc' });
    stateMemori.alokasiList.sort((a, b) => (Number(b.tahunAnggaran) - Number(a.tahunAnggaran)) || String(a.kalurahan || '').localeCompare(String(b.kalurahan || '')));
    stateMemori.alokasiDimuat = true;
  }
  sinkronOpsiFilterGlobal();
}

function ambilDaftarUnik(field, sumber) {
  return [...new Set(sumber.map(x => bersihkanSpasi(x[field])).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id'));
}

function ambilDaftarTahun() {
  const th = [...new Set(stateMemori.alokasiList.map(x => Number(x.tahunAnggaran)).filter(Boolean))].sort((a, b) => b - a);
  return th.length ? th : [2026, 2025, 2024, 2023, 2022];
}

function sinkronOpsiFilterGlobal() {
  const daftarKapanewon = ambilDaftarUnik('kapanewon', stateMemori.desaList);
  const daftarKalurahan = ambilDaftarUnik('kalurahan', stateMemori.desaList);
  const daftarTahun = ambilDaftarTahun();

  isiOpsiSelect('dash-filter-tahun', daftarTahun, { placeholder: 'Semua Tahun' });
  isiOpsiSelect('dash-filter-kapanewon', daftarKapanewon, { placeholder: 'Semua Kapanewon' });

  isiOpsiSelect('m2-filter-kapanewon', daftarKapanewon, { placeholder: 'Semua Kapanewon' });
  isiOpsiSelect('m2-filter-tahun', daftarTahun, { placeholder: 'Semua Tahun' });

  isiOpsiSelect('m4-filter-kalurahan', daftarKalurahan, { placeholder: 'Semua Kalurahan' });
  isiOpsiSelect('m4-filter-kapanewon', daftarKapanewon, { placeholder: 'Semua Kapanewon' });
  isiOpsiSelect('m4-filter-tahun', daftarTahun, { placeholder: 'Semua Tahun' });
}

// ===== BLOK: DNC_M1_DASHBOARD =====
async function muatMenuM1(paksa = false) {
  const wadahKpi = document.getElementById('dnc-dash-kpi');
  if (paksa || !sudahDimuat['DNC-M1']) {
    if (wadahKpi && !stateMemori.desaList.length) {
      wadahKpi.innerHTML = `<div class="dnc-loading-blok dnc-form-full">Memuat ringkasan evaluasi BKK...</div>`;
    }
    try {
      await pastikanDataDesaDanAlokasi(paksa);
      stateMemori.peringatanAktivitasList = await dbList(COLLECTIONS.AKTIVITAS, {
        fieldFilter: 'statusTinjauan',
        valFilter: 'Realisasi Belum Tercatat'
      });
      sudahDimuat['DNC-M1'] = true;
    } catch (e) {
      tampilkanToast(e?.message || 'Gagal memuat data dashboard.', 'error');
      return;
    }
  }
  renderDashboardM1();
}

function ambilDataTerfilterDashboard() {
  const fTahun = document.getElementById('dash-filter-tahun')?.value || '';
  const fKap = document.getElementById('dash-filter-kapanewon')?.value || '';

  const alokasiFilter = stateMemori.alokasiList.filter(a => {
    if (fTahun && String(a.tahunAnggaran) !== String(fTahun)) return false;
    if (fKap && bersihkanSpasi(a.kapanewon) !== fKap) return false;
    return true;
  });

  const desaIdsAktif = new Set(alokasiFilter.map(a => a.desaWisataId));
  const desaFilter = stateMemori.desaList.filter(d => {
    if (fKap && bersihkanSpasi(d.kapanewon) !== fKap) return false;
    if (fTahun && !desaIdsAktif.has(d.id)) return false;
    return true;
  });

  const peringatanAktFilter = stateMemori.peringatanAktivitasList.filter(ak => {
    if (fTahun && String(ak.tahunAnggaran) !== String(fTahun)) return false;
    if (fKap && bersihkanSpasi(ak.kapanewon) !== fKap) return false;
    return true;
  });

  return { fTahun, fKap, alokasiFilter, desaFilter, peringatanAktFilter };
}

function renderDashboardM1() {
  const { alokasiFilter, desaFilter, peringatanAktFilter } = ambilDataTerfilterDashboard();
  const wadahKpi = document.getElementById('dnc-dash-kpi');
  if (!wadahKpi) return;

  const totalDesa = desaFilter.length;
  const totalKapanewon = new Set(desaFilter.map(d => bersihkanSpasi(d.kapanewon)).filter(Boolean)).size;
  const totalPagu = bulat2(alokasiFilter.reduce((s, a) => s + (Number(a.paguPaket) || 0), 0));
  const totalT1 = bulat2(alokasiFilter.reduce((s, a) => s + (Number(a.totalRealisasiTahap1) || 0), 0));
  const totalT2 = bulat2(alokasiFilter.reduce((s, a) => s + (Number(a.totalRealisasiTahap2) || 0), 0));
  const totalReal = bulat2(alokasiFilter.reduce((s, a) => s + (Number(a.totalRealisasi) || 0), 0));
  const serapan = totalPagu > 0 ? bulat2((totalReal / totalPagu) * 100) : 0;
  const sisa = bulat2(Math.max(0, totalPagu - totalReal));

  const jmlSelesai = desaFilter.filter(d => d.statusPenyelesaian === 'Selesai').length;
  const jmlBelum = desaFilter.filter(d => d.statusPenyelesaian === 'Belum selesai').length;
  const jmlBelumDit = desaFilter.filter(d => !d.statusPenyelesaian || d.statusPenyelesaian === 'Belum Ditentukan').length;

  wadahKpi.innerHTML = `
    <div class="dnc-kpi-kartu dnc-kpi-utama dnc-kpi-wide">
      <div class="dnc-kpi-atas">
        <span class="dnc-kpi-label">Serapan Anggaran</span>
        <span class="dnc-kpi-ikon"><svg class="dnc-icon"><use href="#icon-trending"></use></svg></span>
      </div>
      <div class="dnc-kpi-nilai">${esc(formatPersen(serapan))}</div>
      <div class="dnc-kpi-bar"><div class="dnc-kpi-bar-isi" style="width:${Math.min(100, serapan)}%"></div></div>
      <div class="dnc-kpi-sub">Sisa belum terealisasi: ${esc(formatRupiah(sisa))}</div>
    </div>

    <div class="dnc-kpi-kartu">
      <div class="dnc-kpi-atas">
        <span class="dnc-kpi-label">Total Pagu Anggaran</span>
        <span class="dnc-kpi-ikon"><svg class="dnc-icon"><use href="#icon-wallet"></use></svg></span>
      </div>
      <div class="dnc-kpi-nilai dnc-kpi-nilai-kecil">${esc(formatRupiah(totalPagu))}</div>
      <div class="dnc-kpi-sub">${alokasiFilter.length} paket alokasi tahunan</div>
    </div>

    <div class="dnc-kpi-kartu">
      <div class="dnc-kpi-atas">
        <span class="dnc-kpi-label">Total Realisasi</span>
        <span class="dnc-kpi-ikon"><svg class="dnc-icon"><use href="#icon-check"></use></svg></span>
      </div>
      <div class="dnc-kpi-nilai dnc-kpi-nilai-kecil">${esc(formatRupiah(totalReal))}</div>
      <div class="dnc-kpi-sub">T1: ${esc(formatJutaSingkat(totalT1))} · T2: ${esc(formatJutaSingkat(totalT2))}</div>
    </div>

    <div class="dnc-kpi-kartu">
      <div class="dnc-kpi-atas">
        <span class="dnc-kpi-label">Total Desa Wisata</span>
        <span class="dnc-kpi-ikon"><svg class="dnc-icon"><use href="#icon-map-pin"></use></svg></span>
      </div>
      <div class="dnc-kpi-nilai">${totalDesa}</div>
      <div class="dnc-kpi-sub">Kalurahan penerima BKK</div>
    </div>

    <div class="dnc-kpi-kartu">
      <div class="dnc-kpi-atas">
        <span class="dnc-kpi-label">Total Kapanewon</span>
        <span class="dnc-kpi-ikon"><svg class="dnc-icon"><use href="#icon-compass"></use></svg></span>
      </div>
      <div class="dnc-kpi-nilai">${totalKapanewon}</div>
      <div class="dnc-kpi-sub">Wilayah cakupan aktif</div>
    </div>

    <div class="dnc-kpi-kartu dnc-kpi-wide">
      <div class="dnc-kpi-atas">
        <span class="dnc-kpi-label">Status Penyelesaian</span>
        <span class="dnc-kpi-ikon dnc-kpi-ikon-aksen"><svg class="dnc-icon"><use href="#icon-alert"></use></svg></span>
      </div>
      <div class="dnc-kpi-status-chips">
        <span class="dnc-badge dnc-badge-sukses">Selesai: ${jmlSelesai}</span>
        <span class="dnc-badge dnc-badge-peringatan">Belum selesai: ${jmlBelum}</span>
        <span class="dnc-badge dnc-badge-netral">Belum Ditentukan: ${jmlBelumDit}</span>
      </div>
      <div class="dnc-kpi-sub">${peringatanAktFilter.length} aktivitas dengan realisasi belum tercatat</div>
    </div>`;

  renderGrafikDashboard(alokasiFilter, { jmlSelesai, jmlBelum, jmlBelumDit });
  renderTabelPeringatanDashboard(desaFilter, peringatanAktFilter);
}

async function renderGrafikDashboard(alokasiFilter, statusCounts) {
  const legenda = document.getElementById('dnc-legenda-donut');
  if (legenda) {
    legenda.innerHTML = `
      <div class="dnc-legenda-item"><span class="dnc-legenda-kiri"><span class="dnc-titik" style="background:#059669"></span>Selesai</span><strong class="dnc-angka">${statusCounts.jmlSelesai} desa</strong></div>
      <div class="dnc-legenda-item"><span class="dnc-legenda-kiri"><span class="dnc-titik" style="background:#F59E0B"></span>Belum selesai</span><strong class="dnc-angka">${statusCounts.jmlBelum} desa</strong></div>
      <div class="dnc-legenda-item"><span class="dnc-legenda-kiri"><span class="dnc-titik" style="background:#94A3B8"></span>Belum Ditentukan</span><strong class="dnc-angka">${statusCounts.jmlBelumDit} desa</strong></div>`;
  }

  let Chart;
  try {
    Chart = await muatChartJs();
  } catch (e) {
    return;
  }

  // Grafik Batang: Pagu vs Realisasi per Tahun Anggaran
  const rekapTahun = new Map();
  for (const al of alokasiFilter) {
    const th = Number(al.tahunAnggaran);
    if (!th) continue;
    const prev = rekapTahun.get(th) || { pagu: 0, real: 0 };
    prev.pagu = bulat2(prev.pagu + (Number(al.paguPaket) || 0));
    prev.real = bulat2(prev.real + (Number(al.totalRealisasi) || 0));
    rekapTahun.set(th, prev);
  }
  const tahunUrut = [...rekapTahun.keys()].sort((a, b) => a - b);
  const dataPagu = tahunUrut.map(t => rekapTahun.get(t).pagu);
  const dataReal = tahunUrut.map(t => rekapTahun.get(t).real);

  const canvasBar = document.getElementById('chart-pagu-realisasi');
  if (canvasBar) {
    if (stateMemori.chartBar) stateMemori.chartBar.destroy();
    stateMemori.chartBar = new Chart(canvasBar.getContext('2d'), {
      type: 'bar',
      data: {
        labels: tahunUrut.length ? tahunUrut.map(String) : ['Belum ada data'],
        datasets: [
          {
            label: 'Pagu Anggaran',
            data: dataPagu.length ? dataPagu : [0],
            backgroundColor: '#0D9488',
            borderRadius: 6,
            maxBarThickness: 38
          },
          {
            label: 'Total Realisasi',
            data: dataReal.length ? dataReal : [0],
            backgroundColor: '#115E59',
            borderRadius: 6,
            maxBarThickness: 38
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { font: { family: 'Manrope', size: 12 }, boxWidth: 12 } },
          tooltip: {
            callbacks: {
              label: ctx => `${ctx.dataset.label}: ${formatRupiah(ctx.parsed.y)}`
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: { family: 'Manrope', size: 12 } } },
          y: {
            beginAtZero: true,
            grid: { color: '#CCFBF1' },
            ticks: {
              font: { family: 'Manrope', size: 11 },
              callback: val => formatJutaSingkat(val)
            }
          }
        }
      }
    });
  }

  // Grafik Donut: Status Penyelesaian
  const canvasDonut = document.getElementById('chart-status-penyelesaian');
  if (canvasDonut) {
    if (stateMemori.chartDonut) stateMemori.chartDonut.destroy();
    const totalStatus = statusCounts.jmlSelesai + statusCounts.jmlBelum + statusCounts.jmlBelumDit;
    stateMemori.chartDonut = new Chart(canvasDonut.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: ['Selesai', 'Belum selesai', 'Belum Ditentukan'],
        datasets: [{
          data: totalStatus > 0 ? [statusCounts.jmlSelesai, statusCounts.jmlBelum, statusCounts.jmlBelumDit] : [1, 0, 0],
          backgroundColor: totalStatus > 0 ? ['#059669', '#F59E0B', '#94A3B8'] : ['#E2E8F0', '#E2E8F0', '#E2E8F0'],
          borderWidth: 2,
          borderColor: '#FFFFFF'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: totalStatus > 0,
            callbacks: {
              label: ctx => `${ctx.label}: ${ctx.parsed} desa`
            }
          }
        }
      }
    });
  }
}

function renderTabelPeringatanDashboard(desaFilter, peringatanAktFilter) {
  const thead = document.getElementById('thead-dash-peringatan');
  const tab = stateMemori.tabPeringatan;
  if (!thead) return;

  if (tab === 'realisasi_kosong') {
    thead.innerHTML = `
      <tr>
        <th>Kalurahan</th>
        <th>Tahun</th>
        <th>Nama Aktivitas</th>
        <th class="dnc-teks-kanan">Pagu Aktivitas</th>
        <th>Status Tinjauan</th>
        <th class="dnc-teks-kanan">Aksi</th>
      </tr>`;
    renderTabelDnc({
      tbodyId: 'tbody-dash-peringatan',
      rows: peringatanAktFilter,
      emptyText: 'Tidak ada aktivitas dengan realisasi belum tercatat.',
      columns: [
        { label: 'Kalurahan', render: r => `<div class="dnc-tabel-judul-utama">${esc(r.kalurahan)}</div><div class="dnc-tabel-sub">${esc(r.kapanewon)}</div>` },
        { label: 'Tahun', render: r => `<span class="dnc-angka">${esc(r.tahunAnggaran)}</span>` },
        { label: 'Nama Aktivitas', render: r => esc(r.namaAktivitas) },
        { label: 'Pagu Aktivitas', className: 'dnc-teks-kanan dnc-angka', render: r => formatRupiah(r.paguAktivitas || 0) },
        { label: 'Status Tinjauan', render: r => badgeStatusTinjauan(r.statusTinjauan) },
        {
          label: 'Aksi',
          isAksi: true,
          className: 'dnc-sel-aksi',
          render: r => `<div class="dnc-grup-aksi"><button type="button" class="dnc-tombol dnc-tombol-sekunder dnc-tombol-kecil" data-detail-desa="${esc(r.desaWisataId)}">Detail Desa</button></div>`
        }
      ]
    });
  } else {
    let sumber = [];
    let teksKosong = 'Belum ada data';
    if (tab === 'belum_selesai') {
      sumber = desaFilter.filter(d => d.statusPenyelesaian === 'Belum selesai');
      teksKosong = 'Tidak ada desa wisata berstatus Belum selesai.';
    } else if (tab === 'belum_ditentukan') {
      sumber = desaFilter.filter(d => !d.statusPenyelesaian || d.statusPenyelesaian === 'Belum Ditentukan');
      teksKosong = 'Seluruh desa wisata sudah memiliki status penyelesaian.';
    } else {
      sumber = desaFilter.filter(d => bersihkanSpasi(d.keteranganEvaluasi) !== '');
      teksKosong = 'Belum ada catatan evaluasi tindak lanjut.';
    }

    thead.innerHTML = `
      <tr>
        <th>Kalurahan</th>
        <th>Kapanewon</th>
        <th class="dnc-teks-kanan">Total Realisasi</th>
        <th>Serapan</th>
        <th>Status</th>
        <th>Catatan Evaluasi</th>
        <th class="dnc-teks-kanan">Aksi</th>
      </tr>`;
    renderTabelDnc({
      tbodyId: 'tbody-dash-peringatan',
      rows: sumber,
      emptyText: teksKosong,
      columns: [
        { label: 'Kalurahan', render: r => `<div class="dnc-tabel-judul-utama">${esc(r.kalurahan)}</div>` },
        { label: 'Kapanewon', render: r => esc(r.kapanewon) },
        { label: 'Total Realisasi', className: 'dnc-teks-kanan dnc-angka', render: r => formatRupiah(r.totalRealisasi) },
        { label: 'Serapan', render: r => renderProgressMini(r.persentaseSerapan) },
        { label: 'Status', render: r => badgeStatusPenyelesaian(r.statusPenyelesaian) },
        { label: 'Catatan Evaluasi', render: r => `<div class="dnc-teks-kecil">${esc((r.keteranganEvaluasi || '-').slice(0, 120))}${(r.keteranganEvaluasi || '').length > 120 ? '...' : ''}</div>` },
        {
          label: 'Aksi',
          isAksi: true,
          className: 'dnc-sel-aksi',
          render: r => `<div class="dnc-grup-aksi"><button type="button" class="dnc-tombol dnc-tombol-sekunder dnc-tombol-kecil" data-detail-desa="${esc(r.id)}">Detail</button></div>`
        }
      ]
    });
  }

  document.querySelectorAll('#tbody-dash-peringatan button[data-detail-desa]').forEach(btn => {
    btn.addEventListener('click', () => bukaDetailDesaWisata(btn.dataset.detailDesa));
  });
}

// ===== BLOK: DNC_M2_DESA_WISATA =====
async function muatMenuM2(paksa = false) {
  try {
    await pastikanDataDesaDanAlokasi(paksa);
    renderTabelM2();
  } catch (e) {
    tampilkanToast(e?.message || 'Gagal memuat data desa wisata.', 'error');
  }
}

function ambilDesaTerfilterM2() {
  const cari = teks(document.getElementById('m2-cari')?.value);
  const fKap = document.getElementById('m2-filter-kapanewon')?.value || '';
  const fJenis = document.getElementById('m2-filter-jenis')?.value || '';
  const fTahun = document.getElementById('m2-filter-tahun')?.value || '';
  const fStatus = document.getElementById('m2-filter-status')?.value || '';

  let desaDiTahun = null;
  if (fTahun) {
    desaDiTahun = new Set(stateMemori.alokasiList.filter(a => String(a.tahunAnggaran) === String(fTahun)).map(a => a.desaWisataId));
  }

  return stateMemori.desaList.filter(d => {
    if (cari && !`${teks(d.kalurahan)} ${teks(d.kapanewon)} ${teks(d.keteranganEvaluasi)}`.includes(cari)) return false;
    if (fKap && bersihkanSpasi(d.kapanewon) !== fKap) return false;
    if (fJenis && d.jenisBkk !== fJenis) return false;
    if (fStatus && (d.statusPenyelesaian || 'Belum Ditentukan') !== fStatus) return false;
    if (desaDiTahun && !desaDiTahun.has(d.id)) return false;
    return true;
  });
}

function ambilUkuranHalamanM2(totalRows) {
  const raw = document.getElementById('m2-per-halaman')?.value || String(stateMemori.perHalamanM2 || UKURAN_HALAMAN);
  if (raw === 'semua') return Math.max(totalRows, 1);
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : UKURAN_HALAMAN;
}

function renderTabelM2() {
  const admin = isAdmin();
  const rows = ambilDesaTerfilterM2();
  const pageSize = ambilUkuranHalamanM2(rows.length);
  renderTabelDnc({
    tbodyId: 'tbody-m2',
    rows,
    page: stateMemori.halaman.m2,
    pageSize,
    paginasiId: 'paginasi-m2',
    emptyText: 'Belum ada data desa wisata yang sesuai filter.',
    onPageChange: hal => {
      stateMemori.halaman.m2 = hal;
      renderTabelM2();
    },
    columns: [
      { label: 'No', className: 'dnc-angka', render: r => esc(r.nomorUrut ?? '-') },
      { label: 'Kalurahan', render: r => `<div class="dnc-tabel-judul-utama">${esc(r.kalurahan)}</div><div class="dnc-tabel-sub">${Number(r.jumlahAktivitas) || 0} aktivitas</div>` },
      { label: 'Kapanewon', render: r => esc(r.kapanewon) },
      { label: 'Jenis BKK', render: r => `<span class="dnc-badge dnc-badge-primer">${esc(r.jenisBkk || 'DESA WISATA')}</span>` },
      {
        label: 'Tahun',
        className: 'dnc-angka',
        render: r => {
          if (!r.tahunPertama) return '-';
          return r.tahunPertama === r.tahunTerakhir ? String(r.tahunPertama) : `${r.tahunPertama}–${r.tahunTerakhir}`;
        }
      },
      { label: 'Total Pagu', className: 'dnc-teks-kanan dnc-angka', render: r => formatRupiah(r.totalPagu) },
      { label: 'Total Realisasi', className: 'dnc-teks-kanan dnc-angka', render: r => formatRupiah(r.totalRealisasi) },
      { label: 'Serapan', render: r => renderProgressMini(r.persentaseSerapan) },
      { label: 'Status', render: r => badgeStatusPenyelesaian(r.statusPenyelesaian) },
      {
        label: 'Aksi',
        isAksi: true,
        className: 'dnc-sel-aksi',
        render: r => {
          const btnDetail = `<button type="button" class="dnc-tombol dnc-tombol-sekunder dnc-tombol-kecil" data-m2-detail="${esc(r.id)}">Detail</button>`;
          if (!admin) return `<div class="dnc-grup-aksi">${btnDetail}</div>`;
          return `<div class="dnc-grup-aksi">
            ${btnDetail}
            <button type="button" class="dnc-tombol dnc-tombol-sekunder dnc-tombol-kecil" data-m2-edit="${esc(r.id)}">Ubah</button>
            <button type="button" class="dnc-tombol dnc-tombol-bahaya-lunak dnc-tombol-kecil" data-m2-hapus="${esc(r.id)}">Hapus</button>
          </div>`;
        }
      }
    ]
  });

  document.querySelectorAll('#tbody-m2 button[data-m2-detail]').forEach(btn => {
    btn.addEventListener('click', () => bukaDetailDesaWisata(btn.dataset.m2Detail));
  });
  document.querySelectorAll('#tbody-m2 button[data-m2-edit]').forEach(btn => {
    btn.addEventListener('click', () => bukaFormDesaWisata(btn.dataset.m2Edit));
  });
  document.querySelectorAll('#tbody-m2 button[data-m2-hapus]').forEach(btn => {
    btn.addEventListener('click', () => hapusDesaWisata(btn.dataset.m2Hapus));
  });
}

async function bukaDetailDesaWisata(desaId) {
  const desa = stateMemori.desaList.find(d => d.id === desaId) || await dbGetById(COLLECTIONS.DESA, desaId);
  if (!desa) {
    tampilkanToast('Data desa wisata tidak ditemukan.', 'error');
    return;
  }

  bukaModalInfoDnc({
    judul: `Detail Desa Wisata — ${desa.kalurahan}`,
    bodyHtml: `<div class="dnc-loading-blok">Memuat alokasi dan rincian aktivitas sarpras...</div>`
  });

  try {
    const [alokasiTerkait, aktivitasTerkait] = await Promise.all([
      dbList(COLLECTIONS.ALOKASI, { fieldFilter: 'desaWisataId', valFilter: desaId }),
      dbList(COLLECTIONS.AKTIVITAS, { fieldFilter: 'desaWisataId', valFilter: desaId })
    ]);
    alokasiTerkait.sort((a, b) => Number(a.tahunAnggaran) - Number(b.tahunAnggaran));
    aktivitasTerkait.sort((a, b) => Number(a.tahunAnggaran) - Number(b.tahunAnggaran));

    const htmlAlokasi = alokasiTerkait.length
      ? alokasiTerkait.map(a => `
        <tr>
          <td data-label="Tahun" class="dnc-angka">${esc(a.tahunAnggaran)}</td>
          <td data-label="Kode">${esc(a.kodeAlokasi)}</td>
          <td data-label="Skema">${esc(a.skemaPagu)}</td>
          <td data-label="Pagu Paket" class="dnc-teks-kanan dnc-angka">${formatRupiah(a.paguPaket)}</td>
          <td data-label="Realisasi" class="dnc-teks-kanan dnc-angka">${formatRupiah(a.totalRealisasi)}</td>
          <td data-label="Serapan">${renderProgressMini(a.persentaseSerapan)}</td>
        </tr>`).join('')
      : `<tr><td colspan="6" class="dnc-tabel-kosong">Belum ada alokasi tahunan.</td></tr>`;

    const htmlAktivitas = aktivitasTerkait.length
      ? aktivitasTerkait.map(ak => `
        <tr>
          <td data-label="Tahun" class="dnc-angka">${esc(ak.tahunAnggaran)}</td>
          <td data-label="Aktivitas">
            <div class="dnc-tabel-judul-utama">${esc(ak.namaAktivitas)}</div>
            ${ak.catatanLapangan ? `<div class="dnc-tabel-sub">Catatan lapangan: ${esc(ak.catatanLapangan)}</div>` : ''}
          </td>
          <td data-label="Pagu" class="dnc-teks-kanan dnc-angka">${ak.paguAktivitas ? formatRupiah(ak.paguAktivitas) : '-'}</td>
          <td data-label="Realisasi" class="dnc-teks-kanan dnc-angka">${formatRupiah(ak.totalRealisasi)}</td>
          <td data-label="Tinjauan">${badgeStatusTinjauan(ak.statusTinjauan)}</td>
        </tr>`).join('')
      : `<tr><td colspan="5" class="dnc-tabel-kosong">Belum ada rincian aktivitas sarpras.</td></tr>`;

    const bodyHtml = `
      <div class="dnc-detail-grid">
        <div class="dnc-detail-item"><div class="dnc-detail-label">Kalurahan / Kapanewon</div><div class="dnc-detail-nilai">${esc(desa.kalurahan)}, ${esc(desa.kapanewon)}</div></div>
        <div class="dnc-detail-item"><div class="dnc-detail-label">Status Penyelesaian</div><div class="dnc-detail-nilai">${badgeStatusPenyelesaian(desa.statusPenyelesaian)}</div></div>
        <div class="dnc-detail-item"><div class="dnc-detail-label">Serapan Anggaran</div><div class="dnc-detail-nilai">${esc(formatPersen(desa.persentaseSerapan))}</div></div>
        <div class="dnc-detail-item"><div class="dnc-detail-label">Total Pagu</div><div class="dnc-detail-nilai">${esc(formatRupiah(desa.totalPagu))}</div></div>
        <div class="dnc-detail-item"><div class="dnc-detail-label">Total Realisasi</div><div class="dnc-detail-nilai">${esc(formatRupiah(desa.totalRealisasi))}</div></div>
        <div class="dnc-detail-item"><div class="dnc-detail-label">Diperbarui</div><div class="dnc-detail-nilai">${esc(formatTanggal(desa.diperbarui || desa.dibuat))}</div></div>
      </div>

      <div class="dnc-detail-blok">
        <h4>Keterangan Evaluasi</h4>
        <div class="dnc-catatan-box">${esc(desa.keteranganEvaluasi || 'Belum ada catatan evaluasi.')}</div>
      </div>

      <div class="dnc-detail-blok">
        <h4>Alokasi Pagu per Tahun (${alokasiTerkait.length})</h4>
        <div class="dnc-pembungkus-tabel dnc-kartu">
          <table class="dnc-tabel dnc-tabel-ringkas">
            <thead><tr><th>Tahun</th><th>Kode</th><th>Skema</th><th class="dnc-teks-kanan">Pagu Paket</th><th class="dnc-teks-kanan">Realisasi</th><th>Serapan</th></tr></thead>
            <tbody>${htmlAlokasi}</tbody>
          </table>
        </div>
      </div>

      <div class="dnc-detail-blok">
        <h4>Rincian Aktivitas Sarpras (${aktivitasTerkait.length})</h4>
        <div class="dnc-pembungkus-tabel dnc-kartu">
          <table class="dnc-tabel dnc-tabel-ringkas">
            <thead><tr><th>Tahun</th><th>Aktivitas</th><th class="dnc-teks-kanan">Pagu</th><th class="dnc-teks-kanan">Realisasi</th><th>Tinjauan</th></tr></thead>
            <tbody>${htmlAktivitas}</tbody>
          </table>
        </div>
      </div>`;

    bukaModalInfoDnc({
      judul: `Detail Desa Wisata — ${desa.kalurahan}`,
      bodyHtml
    });
  } catch (e) {
    bukaModalInfoDnc({
      judul: `Detail Desa Wisata — ${desa.kalurahan}`,
      bodyHtml: `<div class="dnc-login-error">${esc(e?.message || 'Gagal memuat detail.')}</div>`
    });
  }
}

function bukaFormDesaWisata(idEdit = null) {
  if (!isAdmin()) return;
  const lama = idEdit ? stateMemori.desaList.find(d => d.id === idEdit) : null;
  bukaModalFormDnc({
    judul: lama ? `Ubah Desa Wisata — ${lama.kalurahan}` : 'Tambah Desa Wisata',
    teksSimpan: lama ? 'Simpan Perubahan' : 'Simpan',
    fields: [
      { name: 'nomorUrut', label: 'Nomor Urut', type: 'number', value: lama?.nomorUrut ?? '', min: 1, step: '1', placeholder: 'Opsional (unik)' },
      { name: 'kalurahan', label: 'Kalurahan', type: 'text', required: true, value: lama?.kalurahan ?? '', placeholder: 'Contoh: Ngestirejo' },
      { name: 'kapanewon', label: 'Kapanewon', type: 'text', required: true, value: lama?.kapanewon ?? '', placeholder: 'Contoh: Tanjungsari' },
      { name: 'jenisBkk', label: 'Jenis BKK', type: 'select', required: true, value: lama?.jenisBkk || 'DESA WISATA', options: ['DESA WISATA'] },
      {
        name: 'statusPenyelesaian',
        label: 'Status Penyelesaian',
        type: 'select',
        required: true,
        value: lama?.statusPenyelesaian || 'Belum Ditentukan',
        options: ['Selesai', 'Belum selesai', 'Belum Ditentukan']
      },
      { name: 'keteranganEvaluasi', label: 'Keterangan Evaluasi', type: 'textarea', value: lama?.keteranganEvaluasi ?? '', placeholder: 'Catatan evaluasi pemanfaatan atau tindak lanjut...' }
    ],
    onSubmit: async val => {
      if (!val.kalurahan || !val.kapanewon) {
        throw new Error('Kalurahan dan Kapanewon wajib diisi.');
      }
      // Validasi [Unik] kalurahan & nomorUrut
      const duplikatNama = stateMemori.desaList.find(d => d.id !== idEdit && teks(d.kalurahan) === teks(val.kalurahan));
      if (duplikatNama) throw new Error(`Kalurahan "${val.kalurahan}" sudah terdaftar.`);
      if (val.nomorUrut !== null) {
        const dupNo = stateMemori.desaList.find(d => d.id !== idEdit && Number(d.nomorUrut) === Number(val.nomorUrut));
        if (dupNo) throw new Error(`Nomor urut ${val.nomorUrut} sudah digunakan oleh ${dupNo.kalurahan}.`);
      }

      const payload = {
        nomorUrut: val.nomorUrut === null ? null : Math.round(val.nomorUrut),
        kalurahan: bersihkanSpasi(val.kalurahan),
        kapanewon: bersihkanSpasi(val.kapanewon),
        jenisBkk: val.jenisBkk || 'DESA WISATA',
        statusPenyelesaian: val.statusPenyelesaian || 'Belum Ditentukan',
        keteranganEvaluasi: bersihkanSpasi(val.keteranganEvaluasi)
      };

      if (lama) {
        const berubahIdentitas = lama.kalurahan !== payload.kalurahan || lama.kapanewon !== payload.kapanewon;
        await dbUpdate(COLLECTIONS.DESA, lama.id, payload);
        if (berubahIdentitas) {
          await sinkronDenormalisasiDesa(lama.id, payload.kalurahan, payload.kapanewon);
        }
        tampilkanToast(`Data desa wisata ${payload.kalurahan} berhasil diperbarui.`, 'sukses');
      } else {
        await dbCreate(COLLECTIONS.DESA, {
          ...payload,
          totalPagu: 0,
          totalRealisasi: 0,
          persentaseSerapan: 0,
          tahunPertama: null,
          tahunTerakhir: null,
          jumlahAktivitas: 0
        });
        tampilkanToast(`Desa wisata ${payload.kalurahan} berhasil ditambahkan.`, 'sukses');
      }

      tandaiSemuaMenuPerluMuat();
      await muatMenuM2(true);
      tutupModalFormDnc();
    }
  });
}

async function hapusDesaWisata(id) {
  if (!isAdmin()) return;
  const target = stateMemori.desaList.find(d => d.id === id);
  if (!target) return;

  // Validasi [Relasi -> desaWisata.id]
  const alokasiTerkait = await dbList(COLLECTIONS.ALOKASI, { fieldFilter: 'desaWisataId', valFilter: id });
  if (alokasiTerkait.length > 0) {
    tampilkanToast(`Tidak dapat menghapus ${target.kalurahan}: masih terdapat ${alokasiTerkait.length} alokasi pagu tahunan terkait.`, 'peringatan');
    return;
  }

  const konf = await bukaKonfirmasi({
    judul: 'Hapus Desa Wisata',
    pesan: `Hapus data desa wisata "${target.kalurahan}" (${target.kapanewon})? Tindakan ini tidak dapat dibatalkan.`,
    teksYa: 'Hapus Data',
    jenis: 'bahaya'
  });
  if (!konf) return;

  await dbDelete(COLLECTIONS.DESA, id);
  tandaiSemuaMenuPerluMuat();
  await muatMenuM2(true);
  tampilkanToast(`Desa wisata ${target.kalurahan} berhasil dihapus.`, 'sukses');
}

// ===== BLOK: DNC_M4_AKTIVITAS_SARPRAS =====
function buatFieldsAktivitas(lama = null) {
  const opsiAlokasi = stateMemori.alokasiList.map(a => ({
    value: a.id,
    label: `${a.kodeAlokasi} — ${a.skemaPagu}`
  }));
  const opsiDesa = stateMemori.desaList.map(d => ({
    value: d.id,
    label: `${d.kalurahan} (${d.kapanewon})`
  }));
  const alAwal = lama?.alokasiId || opsiAlokasi[0]?.value || '';
  const desaAwal = lama?.desaWisataId || stateMemori.alokasiList.find(a => a.id === alAwal)?.desaWisataId || opsiDesa[0]?.value || '';

  return [
    { name: 'alokasiId', label: 'Alokasi Tahunan', type: 'select', required: true, value: alAwal, options: opsiAlokasi },
    { name: 'desaWisataId', label: 'Desa Wisata', type: 'select', required: true, value: desaAwal, options: opsiDesa },
    { name: 'namaAktivitas', label: 'Nama Aktivitas', type: 'text', required: true, value: lama?.namaAktivitas ?? '', placeholder: 'Uraian aktivitas sarpras...', fullWidth: true },
    { name: 'paguAktivitas', label: 'Pagu Aktivitas (Rp)', type: 'number', step: '0.01', min: 0, value: lama?.paguAktivitas ?? 0 },
    { name: 'realisasiTahap1', label: 'Realisasi Tahap 1 (Rp)', type: 'number', step: '0.01', min: 0, value: lama?.realisasiTahap1 ?? 0 },
    { name: 'realisasiTahap2', label: 'Realisasi Tahap 2 (Rp)', type: 'number', step: '0.01', min: 0, value: lama?.realisasiTahap2 ?? 0 },
    { name: 'modeRealisasi', label: 'Mode Realisasi', type: 'select', required: true, value: lama?.modeRealisasi || 'Otomatis Tahap 1 + 2', options: ['Otomatis Tahap 1 + 2', 'Input Total Langsung'] },
    { name: 'totalRealisasi', label: 'Total Realisasi (Rp)', type: 'number', step: '0.01', min: 0, value: lama?.totalRealisasi ?? 0 },
    { name: 'catatanLapangan', label: 'Catatan Lapangan', type: 'text', value: lama?.catatanLapangan ?? '', placeholder: 'Opsional (monev, masterplan, kendala)' },
    {
      name: 'statusTinjauan',
      label: 'Status Tinjauan',
      type: 'select',
      required: true,
      value: lama?.statusTinjauan || 'Lengkap',
      options: ['Lengkap', 'Realisasi Belum Tercatat', 'Perlu Verifikasi']
    }
  ];
}

function pasangLogikaFormAktivitas(container) {
  const selAl = container.querySelector('[name="alokasiId"]');
  const selDesa = container.querySelector('[name="desaWisataId"]');
  const inpT1 = container.querySelector('[name="realisasiTahap1"]');
  const inpT2 = container.querySelector('[name="realisasiTahap2"]');
  const selMode = container.querySelector('[name="modeRealisasi"]');
  const inpTotal = container.querySelector('[name="totalRealisasi"]');
  const selTinjau = container.querySelector('[name="statusTinjauan"]');

  const hitungTotal = () => {
    const mode = selMode?.value;
    if (mode === 'Otomatis Tahap 1 + 2') {
      const t1 = parseAngka(inpT1?.value);
      const t2 = parseAngka(inpT2?.value);
      const tot = bulat2(t1 + t2);
      if (inpTotal) {
        inpTotal.value = tot;
        inpTotal.readOnly = true;
      }
      if (selTinjau && tot === 0 && !container.dataset.isEdit) {
        selTinjau.value = 'Realisasi Belum Tercatat';
      }
    } else if (inpTotal) {
      inpTotal.readOnly = false;
    }
  };

  selAl?.addEventListener('change', () => {
    const al = stateMemori.alokasiList.find(a => a.id === selAl.value);
    if (al && selDesa) selDesa.value = al.desaWisataId;
  });
  selDesa?.addEventListener('change', () => {
    const alCocok = stateMemori.alokasiList.find(a => a.desaWisataId === selDesa.value);
    if (alCocok && selAl) selAl.value = alCocok.id;
  });
  inpT1?.addEventListener('input', hitungTotal);
  inpT2?.addEventListener('input', hitungTotal);
  selMode?.addEventListener('change', hitungTotal);
  hitungTotal();
}

async function simpanAktivitasDariNilai(val, lama = null) {
  const alokasi = stateMemori.alokasiList.find(a => a.id === val.alokasiId);
  if (!alokasi) throw new Error('Alokasi tahunan wajib dipilih.');
  const desa = stateMemori.desaList.find(d => d.id === alokasi.desaWisataId);
  if (!desa) throw new Error('Desa wisata terkait tidak ditemukan.');
  if (!val.namaAktivitas) throw new Error('Nama aktivitas wajib diisi.');

  const t1 = bulat2(val.realisasiTahap1 || 0);
  const t2 = bulat2(val.realisasiTahap2 || 0);
  const totalRealisasi = val.modeRealisasi === 'Otomatis Tahap 1 + 2'
    ? bulat2(t1 + t2)
    : bulat2(val.totalRealisasi || 0);
  const statusTinjauan = totalRealisasi === 0 && val.statusTinjauan === 'Lengkap'
    ? 'Realisasi Belum Tercatat'
    : (val.statusTinjauan || (totalRealisasi > 0 ? 'Lengkap' : 'Realisasi Belum Tercatat'));

  const payload = {
    alokasiId: alokasi.id,
    desaWisataId: desa.id,
    kalurahan: desa.kalurahan,
    kapanewon: desa.kapanewon,
    tahunAnggaran: Number(alokasi.tahunAnggaran),
    namaAktivitas: bersihkanSpasi(val.namaAktivitas),
    paguAktivitas: bulat2(val.paguAktivitas || 0),
    realisasiTahap1: t1,
    realisasiTahap2: t2,
    modeRealisasi: val.modeRealisasi,
    totalRealisasi,
    catatanLapangan: bersihkanSpasi(val.catatanLapangan),
    statusTinjauan
  };

  if (lama) {
    await dbUpdate(COLLECTIONS.AKTIVITAS, lama.id, payload);
    if (lama.alokasiId !== alokasi.id) {
      await sinkronAgregasiAlokasi(lama.alokasiId);
    }
    await sinkronAgregasiAlokasi(alokasi.id);
    tampilkanToast('Aktivitas sarpras berhasil diperbarui.', 'sukses');
  } else {
    await dbCreate(COLLECTIONS.AKTIVITAS, payload);
    await sinkronAgregasiAlokasi(alokasi.id);
    tampilkanToast('Aktivitas sarpras berhasil ditambahkan.', 'sukses');
  }

  tandaiSemuaMenuPerluMuat();
  await muatMenuM4(true, stateMemori.aktivitasLengkapDimuat);
}

function renderFormInlineM4() {
  const wadah = document.getElementById('dnc-m4-form-inline');
  if (!wadah) return;
  if (!isAdmin()) {
    wadah.innerHTML = '';
    return;
  }

  if (!stateMemori.alokasiList.length) {
    wadah.innerHTML = `
      <div class="dnc-kartu-header">
        <div>
          <h3 class="dnc-kartu-judul">Input Cepat Aktivitas Sarpras</h3>
          <p class="dnc-kartu-sub">Tambahkan alokasi pagu tahunan atau impor file Excel evaluasi terlebih dahulu.</p>
        </div>
      </div>`;
    return;
  }

  const fields = buatFieldsAktivitas(null);
  wadah.innerHTML = `
    <div class="dnc-kartu-header">
      <div>
        <h3 class="dnc-kartu-judul">Input Cepat Aktivitas Sarpras</h3>
        <p class="dnc-kartu-sub">Menambah aktivitas akan memperbarui total realisasi dan persentase serapan secara otomatis.</p>
      </div>
    </div>
    <form id="form-m4-inline" class="dnc-kartu-body" novalidate>
      <div class="dnc-grid-form-3">${fields.map(f => bangunHtmlFieldForm(f, 'm4i')).join('')}</div>
      <div class="dnc-form-footer-inline">
        <button type="reset" class="dnc-tombol dnc-tombol-sekunder dnc-tombol-kecil">Bersihkan</button>
        <button type="submit" id="btn-m4i-simpan" class="dnc-tombol dnc-tombol-primer dnc-tombol-kecil">Simpan</button>
      </div>
    </form>`;

  const form = document.getElementById('form-m4-inline');
  if (!form) return;
  pasangLogikaFormAktivitas(form);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = document.getElementById('btn-m4i-simpan');
    await denganLoading(btn, 'Menyimpan...', async () => {
      const val = bacaNilaiForm(form, fields);
      await simpanAktivitasDariNilai(val, null);
      form.reset();
      pasangLogikaFormAktivitas(form);
    });
  });
}

async function muatMenuM4(paksa = false, muatSemua = true) {
  try {
    await pastikanDataDesaDanAlokasi(paksa);
    if (paksa || !sudahDimuat['DNC-M4'] || (muatSemua && !stateMemori.aktivitasLengkapDimuat)) {
      stateMemori.aktivitasList = await dbList(COLLECTIONS.AKTIVITAS, {
        urutField: 'dibuat',
        urutArah: 'desc',
        maxLimit: 0
      });
      stateMemori.aktivitasLengkapDimuat = true;
      sudahDimuat['DNC-M4'] = true;
    }
    renderFormInlineM4();
    renderTabelM4();
  } catch (e) {
    tampilkanToast(e?.message || 'Gagal memuat aktivitas kegiatan.', 'error');
  }
}

function ambilAktivitasTerfilterM4() {
  const cari = teks(document.getElementById('m4-cari')?.value);
  const fKal = document.getElementById('m4-filter-kalurahan')?.value || '';
  const fKap = document.getElementById('m4-filter-kapanewon')?.value || '';
  const fTahun = document.getElementById('m4-filter-tahun')?.value || '';
  const fTinjau = document.getElementById('m4-filter-tinjauan')?.value || '';
  const fCatatan = document.getElementById('m4-filter-catatan')?.value || '';

  return stateMemori.aktivitasList.filter(a => {
    if (cari && !`${teks(a.namaAktivitas)} ${teks(a.catatanLapangan)} ${teks(a.kalurahan)}`.includes(cari)) return false;
    if (fKal && bersihkanSpasi(a.kalurahan) !== fKal) return false;
    if (fKap && bersihkanSpasi(a.kapanewon) !== fKap) return false;
    if (fTahun && String(a.tahunAnggaran) !== String(fTahun)) return false;
    if (fTinjau && a.statusTinjauan !== fTinjau) return false;
    if (fCatatan === 'ada' && !bersihkanSpasi(a.catatanLapangan)) return false;
    if (fCatatan === 'kosong' && bersihkanSpasi(a.catatanLapangan)) return false;
    return true;
  });
}

function hitungPaguBlokTahunM4(items, alokasiById, alokasiByKey) {
  const paketIdsDipakai = new Set();
  let paguPaketSum = 0;
  let paguAktSum = 0;
  let adaPaket = false;
  let adaPerAktivitas = false;

  for (const r of items) {
    const al = alokasiById.get(r.alokasiId) || alokasiByKey.get(`${teks(r.kalurahan)}|${Number(r.tahunAnggaran) || 0}`);
    if (al && al.skemaPagu === 'Per Paket') {
      adaPaket = true;
      if (!paketIdsDipakai.has(al.id)) {
        paketIdsDipakai.add(al.id);
        paguPaketSum = bulat2(paguPaketSum + (Number(al.paguPaket) || 0));
      }
    } else {
      adaPerAktivitas = true;
      paguAktSum = bulat2(paguAktSum + (Number(r.paguAktivitas) || 0));
    }
  }

  return {
    pagu: bulat2(paguPaketSum + paguAktSum),
    isPaket: adaPaket && !adaPerAktivitas
  };
}

function renderTabelM4() {
  const wadah = document.getElementById('m4-matrik-container');
  const tabel = document.getElementById('tabel-m4-matrik');
  const thead = document.getElementById('thead-m4-matrik');
  const tbody = document.getElementById('tbody-m4-matrik');
  const tfoot = document.getElementById('tfoot-m4-matrik');
  const info = document.getElementById('m4-ringkasan-info');
  if (!tbody || !thead) return;

  const admin = isAdmin();
  const rows = ambilAktivitasTerfilterM4();
  const totalCols = admin ? 10 : 9;

  const kelasSerapan = nilai => {
    const n = Number(nilai) || 0;
    if (n >= 80) return 'dnc-matrik-serapan-tinggi';
    if (n >= 50) return 'dnc-matrik-serapan-sedang';
    return 'dnc-matrik-serapan-rendah';
  };

  const thAksi = admin ? '<th class="dnc-matrik-col-aksi dnc-teks-kanan">Aksi</th>' : '';
  thead.innerHTML = `<tr>
    <th class="dnc-matrik-col-no">No</th>
    <th class="dnc-matrik-col-kal">Kalurahan / Kapanewon</th>
    <th class="dnc-matrik-col-tahun">Tahun</th>
    <th class="dnc-matrik-col-akt">Aktivitas Kegiatan</th>
    <th class="dnc-matrik-col-uang dnc-teks-kanan">Pagu</th>
    <th class="dnc-matrik-col-uang dnc-teks-kanan">Tahap 1</th>
    <th class="dnc-matrik-col-uang dnc-teks-kanan">Tahap 2</th>
    <th class="dnc-matrik-col-uang dnc-teks-kanan">Total Realisasi</th>
    <th class="dnc-matrik-col-status">Status Tinjauan</th>
    ${thAksi}
  </tr>`;

  if (!rows.length) {
    if (info) {
      info.innerHTML = 'Menampilkan <strong>0</strong> kalurahan dan <strong>0</strong> aktivitas';
    }
    tbody.innerHTML = `<tr><td colspan="${totalCols}" class="dnc-m4-kosong">Belum ada data aktivitas kegiatan yang sesuai filter.</td></tr>`;
    if (tfoot) tfoot.innerHTML = '';
    return;
  }

  const desaById = new Map();
  const desaByKal = new Map();
  for (const d of stateMemori.desaList) {
    desaById.set(d.id, d);
    desaByKal.set(teks(d.kalurahan), d);
  }

  const alokasiById = new Map();
  const alokasiByKey = new Map();
  for (const al of stateMemori.alokasiList) {
    alokasiById.set(al.id, al);
    alokasiByKey.set(`${teks(al.kalurahan)}|${Number(al.tahunAnggaran) || 0}`, al);
  }

  const grupMap = new Map();
  for (const r of rows) {
    const desa = desaById.get(r.desaWisataId) || desaByKal.get(teks(r.kalurahan));
    const kalurahan = bersihkanSpasi(desa?.kalurahan || r.kalurahan) || 'Tanpa Kalurahan';
    const kapanewon = bersihkanSpasi(desa?.kapanewon || r.kapanewon) || '-';
    const key = String(desa?.id || `${teks(kalurahan)}|${teks(kapanewon)}`);
    if (!grupMap.has(key)) {
      grupMap.set(key, {
        key,
        nomorUrut: Number(desa?.nomorUrut) || 9999,
        kalurahan,
        kapanewon,
        tahunMap: new Map(),
        totalAktivitas: 0,
        totalPagu: 0,
        totalTahap1: 0,
        totalTahap2: 0,
        totalRealisasi: 0,
        jmlBelumTercatat: 0
      });
    }
    const grup = grupMap.get(key);
    const tahun = Number(r.tahunAnggaran) || 0;
    if (!grup.tahunMap.has(tahun)) {
      grup.tahunMap.set(tahun, []);
    }
    grup.tahunMap.get(tahun).push(r);
    grup.totalAktivitas++;
    grup.totalTahap1 = bulat2(grup.totalTahap1 + (Number(r.realisasiTahap1) || 0));
    grup.totalTahap2 = bulat2(grup.totalTahap2 + (Number(r.realisasiTahap2) || 0));
    grup.totalRealisasi = bulat2(grup.totalRealisasi + (Number(r.totalRealisasi) || 0));
    if (r.statusTinjauan === 'Realisasi Belum Tercatat') {
      grup.jmlBelumTercatat++;
    }
  }

  const grupList = [...grupMap.values()].sort(
    (a, b) => (a.nomorUrut - b.nomorUrut) || a.kalurahan.localeCompare(b.kalurahan, 'id')
  );

  let grandPagu = 0;
  let grandT1 = 0;
  let grandT2 = 0;
  let grandReal = 0;
  let grandBelum = 0;

  for (const grup of grupList) {
    const tahunList = [...grup.tahunMap.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([tahun, items]) => {
        const infoPagu = hitungPaguBlokTahunM4(items, alokasiById, alokasiByKey);
        const tahap1 = bulat2(items.reduce((s, x) => s + (Number(x.realisasiTahap1) || 0), 0));
        const tahap2 = bulat2(items.reduce((s, x) => s + (Number(x.realisasiTahap2) || 0), 0));
        const realisasi = bulat2(items.reduce((s, x) => s + (Number(x.totalRealisasi) || 0), 0));
        return {
          tahun,
          items,
          pagu: infoPagu.pagu,
          isPaket: infoPagu.isPaket,
          tahap1,
          tahap2,
          realisasi,
          serapan: infoPagu.pagu > 0 ? bulat2((realisasi / infoPagu.pagu) * 100) : 0
        };
      });
    grup.tahunList = tahunList;
    grup.totalPagu = bulat2(tahunList.reduce((s, th) => s + th.pagu, 0));
    grandPagu = bulat2(grandPagu + grup.totalPagu);
    grandT1 = bulat2(grandT1 + grup.totalTahap1);
    grandT2 = bulat2(grandT2 + grup.totalTahap2);
    grandReal = bulat2(grandReal + grup.totalRealisasi);
    grandBelum += grup.jmlBelumTercatat;
  }

  const grandSerapan = grandPagu > 0 ? bulat2((grandReal / grandPagu) * 100) : 0;

  if (info) {
    const badgeBelum = grandBelum > 0
      ? ` <span class="dnc-badge dnc-badge-bahaya">${grandBelum} belum tercatat</span>`
      : '';
    info.innerHTML = `Menampilkan <strong>${grupList.length}</strong> kalurahan, <strong>${rows.length}</strong> aktivitas &bull; Total Pagu: <strong class="dnc-angka">${esc(formatRupiah(grandPagu))}</strong> &bull; Realisasi: <strong class="dnc-angka">${esc(formatRupiah(grandReal))}</strong> (<strong class="dnc-angka ${kelasSerapan(grandSerapan)}">${esc(formatPersen(grandSerapan))}</strong>)${badgeBelum}`;
  }

  const bodyChunks = [];
  grupList.forEach((grup, idxGrup) => {
    const isGenap = idxGrup % 2 === 1;
    const kelasGenap = isGenap ? ' dnc-matrik-grup-genap' : '';
    const serapanGrup = grup.totalPagu > 0 ? bulat2((grup.totalRealisasi / grup.totalPagu) * 100) : 0;
    let isBarisPertamaKal = true;

    grup.tahunList.forEach(th => {
      let isBarisPertamaTahun = true;

      th.items.forEach(r => {
        const clsBaris = ['dnc-matrik-baris'];
        if (isGenap) clsBaris.push('dnc-matrik-grup-genap');
        if (isBarisPertamaKal) clsBaris.push('dnc-matrik-awal-kal');
        else clsBaris.push('dnc-matrik-baris-lanjut');
        if (isBarisPertamaTahun) clsBaris.push('dnc-matrik-awal-tahun');

        const selNo = isBarisPertamaKal
          ? `<td class="dnc-matrik-col-no dnc-angka" data-label="No">${idxGrup + 1}</td>`
          : `<td class="dnc-matrik-col-no dnc-matrik-sel-sama" data-label="No">${idxGrup + 1}</td>`;

        const selKal = isBarisPertamaKal
          ? `<td class="dnc-matrik-col-kal" data-label="Kalurahan"><div class="dnc-tabel-judul-utama">${esc(grup.kalurahan)}</div><div class="dnc-tabel-sub">${esc(grup.kapanewon)}</div></td>`
          : `<td class="dnc-matrik-col-kal dnc-matrik-sel-sama" data-label="Kalurahan">${esc(grup.kalurahan)}</td>`;

        const tagPaket = th.isPaket ? '<span class="dnc-matrik-paket-tag">Pagu Paket</span>' : '';
        const selTahun = isBarisPertamaTahun
          ? `<td class="dnc-matrik-col-tahun dnc-angka" data-label="Tahun"><div class="dnc-tebal">${esc(th.tahun || '-')}</div>${tagPaket}</td>`
          : `<td class="dnc-matrik-col-tahun dnc-matrik-sel-sama" data-label="Tahun">${esc(th.tahun || '-')}</td>`;

        const subCatatan = r.catatanLapangan ? `<div class="dnc-tabel-sub">${esc(r.catatanLapangan)}</div>` : '';
        const subTotal = r.modeRealisasi === 'Input Total Langsung' ? '<div class="dnc-tabel-sub">Input Total</div>' : '';
        const tdAksi = admin
          ? `<td class="dnc-matrik-col-aksi dnc-sel-aksi" data-label="Aksi"><div class="dnc-grup-aksi">
              <button type="button" class="dnc-tombol dnc-tombol-sekunder dnc-tombol-kecil" data-m4-edit="${esc(r.id)}">Ubah</button>
              <button type="button" class="dnc-tombol dnc-tombol-bahaya-lunak dnc-tombol-kecil" data-m4-hapus="${esc(r.id)}">Hapus</button>
            </div></td>`
          : '';

        bodyChunks.push(`<tr class="${clsBaris.join(' ')}">
          ${selNo}
          ${selKal}
          ${selTahun}
          <td class="dnc-matrik-col-akt" data-label="Aktivitas"><div class="dnc-tabel-judul-utama">${esc(r.namaAktivitas)}</div>${subCatatan}</td>
          <td class="dnc-matrik-col-uang dnc-teks-kanan dnc-angka" data-label="Pagu">${r.paguAktivitas ? formatRupiah(r.paguAktivitas) : '-'}</td>
          <td class="dnc-matrik-col-uang dnc-teks-kanan dnc-angka" data-label="Tahap 1">${formatRupiah(r.realisasiTahap1)}</td>
          <td class="dnc-matrik-col-uang dnc-teks-kanan dnc-angka" data-label="Tahap 2">${formatRupiah(r.realisasiTahap2)}</td>
          <td class="dnc-matrik-col-uang dnc-teks-kanan dnc-angka dnc-tebal" data-label="Total Realisasi">${formatRupiah(r.totalRealisasi)}${subTotal}</td>
          <td class="dnc-matrik-col-status" data-label="Status Tinjauan">${badgeStatusTinjauan(r.statusTinjauan)}</td>
          ${tdAksi}
        </tr>`);

        isBarisPertamaKal = false;
        isBarisPertamaTahun = false;
      });
    });

    const tdSubtotalAksi = admin ? '<td class="dnc-matrik-col-aksi" data-label="Aksi"></td>' : '';
    bodyChunks.push(`<tr class="dnc-matrik-subtotal${kelasGenap}">
      <td colspan="4" class="dnc-matrik-subtotal-judul" data-label="Subtotal">Subtotal ${esc(grup.kalurahan)} (${grup.totalAktivitas} aktivitas)</td>
      <td class="dnc-matrik-col-uang dnc-teks-kanan dnc-angka" data-label="Pagu">${esc(formatRupiah(grup.totalPagu))}</td>
      <td class="dnc-matrik-col-uang dnc-teks-kanan dnc-angka" data-label="Tahap 1">${esc(formatRupiah(grup.totalTahap1))}</td>
      <td class="dnc-matrik-col-uang dnc-teks-kanan dnc-angka" data-label="Tahap 2">${esc(formatRupiah(grup.totalTahap2))}</td>
      <td class="dnc-matrik-col-uang dnc-teks-kanan dnc-angka" data-label="Total Realisasi">${esc(formatRupiah(grup.totalRealisasi))}</td>
      <td class="dnc-matrik-col-status dnc-angka ${kelasSerapan(serapanGrup)}" data-label="Serapan">Serapan ${esc(formatPersen(serapanGrup))}</td>
      ${tdSubtotalAksi}
    </tr>`);
  });

  tbody.innerHTML = bodyChunks.join('');

  if (tfoot) {
    const tdGrandAksi = admin ? '<td class="dnc-matrik-col-aksi" data-label="Aksi"></td>' : '';
    tfoot.innerHTML = `<tr class="dnc-matrik-grandtotal">
      <td colspan="4" class="dnc-matrik-subtotal-judul" data-label="Total Keseluruhan">Total Keseluruhan (${grupList.length} kalurahan &bull; ${rows.length} aktivitas)</td>
      <td class="dnc-matrik-col-uang dnc-teks-kanan dnc-angka" data-label="Total Pagu">${esc(formatRupiah(grandPagu))}</td>
      <td class="dnc-matrik-col-uang dnc-teks-kanan dnc-angka" data-label="Total Tahap 1">${esc(formatRupiah(grandT1))}</td>
      <td class="dnc-matrik-col-uang dnc-teks-kanan dnc-angka" data-label="Total Tahap 2">${esc(formatRupiah(grandT2))}</td>
      <td class="dnc-matrik-col-uang dnc-teks-kanan dnc-angka" data-label="Total Realisasi">${esc(formatRupiah(grandReal))}</td>
      <td class="dnc-matrik-col-status dnc-angka ${kelasSerapan(grandSerapan)}" data-label="Serapan">Serapan ${esc(formatPersen(grandSerapan))}</td>
      ${tdGrandAksi}
    </tr>`;
  }

  const rootBind = wadah || tabel || tbody;
  rootBind.querySelectorAll('button[data-m4-edit]').forEach(btn => {
    btn.addEventListener('click', () => bukaFormAktivitasModal(btn.dataset.m4Edit));
  });
  rootBind.querySelectorAll('button[data-m4-hapus]').forEach(btn => {
    btn.addEventListener('click', () => hapusAktivitas(btn.dataset.m4Hapus));
  });
}

function bukaFormAktivitasModal(idEdit = null) {
  if (!isAdmin()) return;
  if (!stateMemori.alokasiList.length) {
    tampilkanToast('Tambahkan alokasi pagu tahunan terlebih dahulu.', 'peringatan');
    return;
  }
  const lama = idEdit ? stateMemori.aktivitasList.find(a => a.id === idEdit) : null;
  const fields = buatFieldsAktivitas(lama);

  bukaModalFormDnc({
    judul: lama ? 'Ubah Aktivitas Sarpras' : 'Tambah Aktivitas Sarpras',
    teksSimpan: lama ? 'Simpan Perubahan' : 'Simpan',
    lebar: true,
    fields,
    onMount: container => {
      container.dataset.isEdit = lama ? '1' : '';
      pasangLogikaFormAktivitas(container);
    },
    onSubmit: async val => {
      await simpanAktivitasDariNilai(val, lama);
      tutupModalFormDnc();
    }
  });
}

async function hapusAktivitas(id) {
  if (!isAdmin()) return;
  const target = stateMemori.aktivitasList.find(a => a.id === id);
  if (!target) return;

  const konf = await bukaKonfirmasi({
    judul: 'Hapus Aktivitas Sarpras',
    pesan: `Hapus aktivitas "${target.namaAktivitas}" (${target.kalurahan} ${target.tahunAnggaran})? Agregasi pagu dan realisasi akan dihitung ulang otomatis.`,
    teksYa: 'Hapus Aktivitas',
    jenis: 'bahaya'
  });
  if (!konf) return;

  await dbDelete(COLLECTIONS.AKTIVITAS, id);
  await sinkronAgregasiAlokasi(target.alokasiId);
  tandaiSemuaMenuPerluMuat();
  await muatMenuM4(true, stateMemori.aktivitasLengkapDimuat);
  tampilkanToast('Aktivitas sarpras berhasil dihapus.', 'sukses');
}

// ---------- DNC-F12: Impor Excel Evaluasi BKK & Ekspor .xlsx / .csv ----------
function parseSheetEvaluasiBkk(XLSX, workbook) {
  const namaSheetTarget = workbook.SheetNames.find(n => n.includes('2022'))
    || workbook.SheetNames.find(n => {
      const ws = workbook.Sheets[n];
      return ws && ws['!ref'];
    });
  if (!namaSheetTarget) throw new Error('Tidak ditemukan sheet berisi data di file Excel.');
  const ws = workbook.Sheets[namaSheetTarget];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
  const merges = ws['!merges'] || [];

  let hdrRow = -1;
  let colMap = null;
  for (let r = 0; r < Math.min(20, aoa.length); r++) {
    const row = aoa[r] || [];
    const upper = row.map(c => bersihkanSpasi(c).toUpperCase());
    const idxKal = upper.indexOf('KALURAHAN');
    const idxAkt = upper.indexOf('AKTIVITAS');
    if (idxKal >= 0 && idxAkt >= 0) {
      hdrRow = r;
      const idxKet = upper.findIndex(v => v.includes('KETERANGAN'));
      colMap = {
        no: upper.indexOf('NO'),
        yr: upper.findIndex(v => v.includes('TAHUN')),
        jenis: upper.findIndex(v => v.includes('JENIS')),
        kal: idxKal,
        kap: upper.findIndex(v => v.includes('KAPANEWON')),
        akt: idxAkt,
        pagu: upper.findIndex(v => v.includes('PAGU')),
        t1: upper.findIndex(v => v.includes('TAHAP 1')),
        t2: upper.findIndex(v => v.includes('TAHAP 2')),
        real: upper.findIndex(v => v === 'REALISASI'),
        sel: upper.findIndex(v => v === 'SELESAI'),
        bel: upper.findIndex(v => v.includes('BELUM SELESAI')),
        ket: idxKet,
        ext: idxKet >= 0 ? idxKet + 1 : -1
      };
      break;
    }
  }
  if (hdrRow < 0 || !colMap) throw new Error('Header kolom KALURAHAN dan AKTIVITAS tidak ditemukan pada file Excel.');

  // Deteksi merge vertikal pada kolom PAGU ANGGARAN
  const barisDalamMergePagu = new Set();
  for (const m of merges) {
    if (m.s.c === colMap.pagu && m.e.c === colMap.pagu && m.e.r > m.s.r) {
      for (let rr = m.s.r; rr <= m.e.r; rr++) barisDalamMergePagu.add(rr);
    }
  }

  // Salin baris data & perbaiki label tahun yang ditulis pada baris Sub Total (contoh: Ngestirejo 2024)
  const rawRows = [];
  for (let r = hdrRow + 1; r < aoa.length; r++) {
    const src = aoa[r] || [];
    rawRows.push({ r, cells: src.slice() });
  }
  for (let i = 0; i < rawRows.length; i++) {
    const cells = rawRows[i].cells;
    const akt = bersihkanSpasi(cells[colMap.akt]).toLowerCase();
    const yr = colMap.yr >= 0 ? cells[colMap.yr] : null;
    if (akt === 'sub total' && yr !== null && yr !== '') {
      const yrNum = Math.round(parseAngka(yr));
      let j = i - 1;
      while (j >= 0) {
        const prev = rawRows[j].cells;
        const prevAkt = bersihkanSpasi(prev[colMap.akt]).toLowerCase();
        if (prevAkt === 'sub total' || (prev[colMap.yr] !== null && prev[colMap.yr] !== '')) break;
        prev[colMap.yr] = yrNum;
        j--;
      }
    }
  }

  const desaMap = new Map();
  const alokasiMap = new Map();
  const aktivitasHasil = [];
  let subTotalDiabaikan = 0;
  let nomorTerakhir = 0;
  let curKal = '';
  let curKap = '';
  let curJenis = 'DESA WISATA';
  let curYr = 0;

  for (const item of rawRows) {
    const { r, cells } = item;
    const cNo = colMap.no >= 0 ? cells[colMap.no] : null;
    const cYr = colMap.yr >= 0 ? cells[colMap.yr] : null;
    const cJenis = colMap.jenis >= 0 ? cells[colMap.jenis] : null;
    const cKal = cells[colMap.kal];
    const cKap = colMap.kap >= 0 ? cells[colMap.kap] : null;
    const cAkt = cells[colMap.akt];
    const cPagu = colMap.pagu >= 0 ? cells[colMap.pagu] : null;
    const cT1 = colMap.t1 >= 0 ? cells[colMap.t1] : null;
    const cT2 = colMap.t2 >= 0 ? cells[colMap.t2] : null;
    const cReal = colMap.real >= 0 ? cells[colMap.real] : null;
    const cSel = colMap.sel >= 0 ? cells[colMap.sel] : null;
    const cBel = colMap.bel >= 0 ? cells[colMap.bel] : null;
    const cKet = colMap.ket >= 0 ? cells[colMap.ket] : null;
    const cExt = colMap.ext >= 0 ? cells[colMap.ext] : null;

    if (cKal !== null && bersihkanSpasi(cKal) !== '') {
      curKal = bersihkanSpasi(cKal);
      curKap = bersihkanSpasi(cKap);
      curJenis = bersihkanSpasi(cJenis) || 'DESA WISATA';
      const noNum = cNo !== null && cNo !== '' ? Math.round(parseAngka(cNo)) : (nomorTerakhir + 1);
      nomorTerakhir = noNum;

      let status = 'Belum Ditentukan';
      if (bersihkanSpasi(cSel)) status = 'Selesai';
      else if (bersihkanSpasi(cBel)) status = 'Belum selesai';

      desaMap.set(curKal, {
        nomorUrut: noNum,
        kalurahan: curKal,
        kapanewon: curKap,
        jenisBkk: curJenis,
        statusPenyelesaian: status,
        keteranganEvaluasi: bersihkanSpasi(cKet)
      });
    }

    const aktStr = bersihkanSpasi(cAkt);
    if (cYr !== null && cYr !== '' && aktStr.toLowerCase() !== 'sub total') {
      curYr = Math.round(parseAngka(cYr));
    }

    if (!aktStr) continue;
    if (aktStr.toLowerCase() === 'sub total') {
      subTotalDiabaikan++;
      continue;
    }
    if (!curKal || !curYr) continue;

    const kodeAlokasi = buatKodeAlokasi(curKal, curYr);
    if (!alokasiMap.has(kodeAlokasi)) {
      alokasiMap.set(kodeAlokasi, {
        kodeAlokasi,
        kalurahan: curKal,
        kapanewon: curKap,
        tahunAnggaran: curYr,
        hasMergedPagu: false,
        paguValues: [],
        rowCount: 0,
        nonNullPaguCount: 0
      });
    }
    const alInfo = alokasiMap.get(kodeAlokasi);
    alInfo.rowCount++;
    if (barisDalamMergePagu.has(r)) alInfo.hasMergedPagu = true;
    const paguRawAda = cPagu !== null && cPagu !== '' && parseAngka(cPagu) > 0;
    if (paguRawAda) {
      alInfo.nonNullPaguCount++;
      alInfo.paguValues.push(parseAngka(cPagu));
    }

    const t1Ada = cT1 !== null && cT1 !== '';
    const t2Ada = cT2 !== null && cT2 !== '';
    const realAda = cReal !== null && cReal !== '';
    const t1 = t1Ada ? parseAngka(cT1) : 0;
    const t2 = t2Ada ? parseAngka(cT2) : 0;
    const realRaw = realAda ? parseAngka(cReal) : 0;

    let modeRealisasi = 'Otomatis Tahap 1 + 2';
    let totalRealisasi = bulat2(t1 + t2);
    if (realRaw > 0 && t1 === 0 && t2 === 0) {
      modeRealisasi = 'Input Total Langsung';
      totalRealisasi = realRaw;
    } else if (!t1Ada && !t2Ada && realAda) {
      modeRealisasi = 'Input Total Langsung';
      totalRealisasi = realRaw;
    }

    const statusTinjauan = totalRealisasi <= 0 ? 'Realisasi Belum Tercatat' : 'Lengkap';
    aktivitasHasil.push({
      kodeAlokasi,
      kalurahan: curKal,
      kapanewon: curKap,
      tahunAnggaran: curYr,
      namaAktivitas: aktStr,
      paguRaw: paguRawAda ? parseAngka(cPagu) : 0,
      realisasiTahap1: t1,
      realisasiTahap2: t2,
      modeRealisasi,
      totalRealisasi,
      catatanLapangan: bersihkanSpasi(cExt),
      statusTinjauan
    });
  }

  // Finalisasi skemaPagu & paguAktivitas tanpa penghitungan ganda
  const alokasiHasil = [];
  const skemaLookup = new Map();
  for (const al of alokasiMap.values()) {
    const isPaket = al.hasMergedPagu || (al.rowCount > 1 && al.nonNullPaguCount === 1);
    const skemaPagu = isPaket ? 'Per Paket' : 'Per Aktivitas';
    const paguPaket = bulat2(al.paguValues.reduce((s, v) => s + v, 0));
    skemaLookup.set(al.kodeAlokasi, skemaPagu);
    alokasiHasil.push({
      kodeAlokasi: al.kodeAlokasi,
      kalurahan: al.kalurahan,
      kapanewon: al.kapanewon,
      tahunAnggaran: al.tahunAnggaran,
      skemaPagu,
      paguPaket
    });
  }

  const aktivitasFinal = aktivitasHasil.map(ak => ({
    ...ak,
    paguAktivitas: skemaLookup.get(ak.kodeAlokasi) === 'Per Paket' ? 0 : ak.paguRaw
  }));

  const totalPagu = bulat2(alokasiHasil.reduce((s, a) => s + a.paguPaket, 0));
  const totalReal = bulat2(aktivitasFinal.reduce((s, a) => s + a.totalRealisasi, 0));
  const jmlRealisasiKosong = aktivitasFinal.filter(a => a.statusTinjauan === 'Realisasi Belum Tercatat').length;

  return {
    namaSheet: namaSheetTarget,
    desaList: [...desaMap.values()],
    alokasiList: alokasiHasil,
    aktivitasList: aktivitasFinal,
    subTotalDiabaikan,
    totalPagu,
    totalReal,
    jmlRealisasiKosong
  };
}

function bukaModalImporExcel() {
  if (!isAdmin()) return;
  let hasilParsing = null;

  bukaModalInfoDnc({
    judul: 'Impor Data Excel Evaluasi BKK',
    bodyHtml: `
      <div class="dnc-impor-dropzone">
        <svg class="dnc-icon dnc-icon-lg"><use href="#icon-upload"></use></svg>
        <div class="dnc-tebal">Pilih File Excel Format Evaluasi BKK (.xlsx / .xls)</div>
        <p class="dnc-teks-kecil dnc-muted">Otomatis membersihkan baris Sub Total, merapikan spasi kapanewon, membaca catatan lapangan tambahan, dan mencegah penghitungan ganda pagu.</p>
        <input type="file" id="inp-file-impor-excel" accept=".xlsx,.xls" class="dnc-input" style="max-width:340px">
      </div>
      <div id="wadah-pratinjau-impor"></div>`,
    footerHtml: `
      <button type="button" id="btn-info-tutup-bawah" class="dnc-tombol dnc-tombol-sekunder">Batal</button>
      <button type="button" id="btn-impor-proses" class="dnc-tombol dnc-tombol-primer" disabled>Simpan ke Database</button>`
  });

  const inpFile = document.getElementById('inp-file-impor-excel');
  const pratinjau = document.getElementById('wadah-pratinjau-impor');
  const btnProses = document.getElementById('btn-impor-proses');

  inpFile?.addEventListener('change', async () => {
    const file = inpFile.files?.[0];
    if (!file) return;
    pratinjau.innerHTML = `<div class="dnc-loading-blok">Membaca dan memvalidasi isi Excel...</div>`;
    btnProses.disabled = true;
    try {
      const XLSX = await muatSheetJs();
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      hasilParsing = parseSheetEvaluasiBkk(XLSX, wb);

      const sampel = hasilParsing.aktivitasList.slice(0, 8).map(ak => `
        <tr>
          <td data-label="Kalurahan">${esc(ak.kalurahan)}</td>
          <td data-label="Tahun" class="dnc-angka">${esc(ak.tahunAnggaran)}</td>
          <td data-label="Aktivitas">${esc(ak.namaAktivitas)}</td>
          <td data-label="Realisasi" class="dnc-teks-kanan dnc-angka">${formatRupiah(ak.totalRealisasi)}</td>
          <td data-label="Status">${badgeStatusTinjauan(ak.statusTinjauan)}</td>
        </tr>`).join('');

      pratinjau.innerHTML = `
        <div class="dnc-impor-ringkasan">
          <span class="dnc-badge dnc-badge-primer">Sheet: ${esc(hasilParsing.namaSheet)}</span>
          <span class="dnc-badge dnc-badge-sukses">${hasilParsing.desaList.length} Desa Wisata</span>
          <span class="dnc-badge dnc-badge-info">${hasilParsing.alokasiList.length} Alokasi Tahunan</span>
          <span class="dnc-badge dnc-badge-netral">${hasilParsing.aktivitasList.length} Aktivitas</span>
          <span class="dnc-badge dnc-badge-netral">${hasilParsing.subTotalDiabaikan} Sub Total diabaikan</span>
          <span class="dnc-badge dnc-badge-peringatan">${hasilParsing.jmlRealisasiKosong} Realisasi Belum Tercatat</span>
        </div>
        <div class="dnc-detail-grid" style="margin-bottom:12px">
          <div class="dnc-detail-item"><div class="dnc-detail-label">Total Pagu Terbaca</div><div class="dnc-detail-nilai">${esc(formatRupiah(hasilParsing.totalPagu))}</div></div>
          <div class="dnc-detail-item"><div class="dnc-detail-label">Total Realisasi Terbaca</div><div class="dnc-detail-nilai">${esc(formatRupiah(hasilParsing.totalReal))}</div></div>
          <div class="dnc-detail-item"><div class="dnc-detail-label">Catatan Lapangan</div><div class="dnc-detail-nilai">${hasilParsing.aktivitasList.filter(a => a.catatanLapangan).length} baris</div></div>
        </div>
        <div class="dnc-pembungkus-tabel dnc-kartu">
          <table class="dnc-tabel dnc-tabel-ringkas">
            <thead><tr><th>Kalurahan</th><th>Tahun</th><th>Contoh Aktivitas</th><th class="dnc-teks-kanan">Realisasi</th><th>Status</th></tr></thead>
            <tbody>${sampel}</tbody>
          </table>
        </div>`;
      btnProses.disabled = false;
    } catch (err) {
      hasilParsing = null;
      pratinjau.innerHTML = `<div class="dnc-login-error dnc-mt-sm">${esc(err?.message || 'Gagal membaca file Excel.')}</div>`;
    }
  });

  btnProses?.addEventListener('click', () => {
    if (!hasilParsing) return;
    denganLoading(btnProses, 'Mengimpor...', async () => {
      await simpanHasilImporExcel(hasilParsing);
      tutupModalInfoDnc();
      tandaiSemuaMenuPerluMuat();
      await muatMenuM4(true, true);
      tampilkanToast(`Impor selesai: ${hasilParsing.desaList.length} desa, ${hasilParsing.alokasiList.length} alokasi, ${hasilParsing.aktivitasList.length} aktivitas.`, 'sukses');
    });
  });
}

async function simpanHasilImporExcel(parsed) {
  await pastikanDataDesaDanAlokasi(true);

  // Hitung agregat langsung di memori agar penulisan ke Firestore minimal & cepat
  const aktByKode = new Map();
  for (const ak of parsed.aktivitasList) {
    const arr = aktByKode.get(ak.kodeAlokasi) || [];
    arr.push(ak);
    aktByKode.set(ak.kodeAlokasi, arr);
  }

  const desaIdMap = new Map(stateMemori.desaList.map(d => [teks(d.kalurahan), d.id]));
  const alokasiIdMap = new Map(stateMemori.alokasiList.map(a => [a.kodeAlokasi, a.id]));
  const desaAgg = new Map();

  for (const d of parsed.desaList) {
    desaAgg.set(d.kalurahan, { totalPagu: 0, totalRealisasi: 0, years: [], jmlAkt: 0 });
  }
  const alokasiSiap = parsed.alokasiList.map(al => {
    const aks = aktByKode.get(al.kodeAlokasi) || [];
    const sumT1 = bulat2(aks.reduce((s, x) => s + x.realisasiTahap1, 0));
    const sumT2 = bulat2(aks.reduce((s, x) => s + x.realisasiTahap2, 0));
    const sumReal = bulat2(aks.reduce((s, x) => s + x.totalRealisasi, 0));
    const serapan = al.paguPaket > 0 ? bulat2((sumReal / al.paguPaket) * 100) : 0;
    const agg = desaAgg.get(al.kalurahan) || { totalPagu: 0, totalRealisasi: 0, years: [], jmlAkt: 0 };
    agg.totalPagu = bulat2(agg.totalPagu + al.paguPaket);
    agg.totalRealisasi = bulat2(agg.totalRealisasi + sumReal);
    agg.years.push(al.tahunAnggaran);
    agg.jmlAkt += aks.length;
    desaAgg.set(al.kalurahan, agg);
    return { ...al, totalRealisasiTahap1: sumT1, totalRealisasiTahap2: sumT2, totalRealisasi: sumReal, persentaseSerapan: serapan };
  });

  if (IS_PREVIEW) {
    memoriPreview.desaWisata = [];
    memoriPreview.alokasiTahunan = [];
    memoriPreview.aktivitasSarpras = [];
    const idDesaBaru = new Map();
    const idAlokasiBaru = new Map();
    const now = new Date();
    for (const d of parsed.desaList) {
      const agg = desaAgg.get(d.kalurahan);
      const id = buatIdOtomatis('dw');
      idDesaBaru.set(d.kalurahan, id);
      memoriPreview.desaWisata.push({
        ...d,
        id,
        dibuat: now,
        diperbarui: now,
        totalPagu: agg.totalPagu,
        totalRealisasi: agg.totalRealisasi,
        persentaseSerapan: agg.totalPagu > 0 ? bulat2((agg.totalRealisasi / agg.totalPagu) * 100) : 0,
        tahunPertama: agg.years.length ? Math.min(...agg.years) : null,
        tahunTerakhir: agg.years.length ? Math.max(...agg.years) : null,
        jumlahAktivitas: agg.jmlAkt
      });
    }
    for (const al of alokasiSiap) {
      const id = buatIdOtomatis('al');
      idAlokasiBaru.set(al.kodeAlokasi, id);
      memoriPreview.alokasiTahunan.push({
        ...al,
        id,
        desaWisataId: idDesaBaru.get(al.kalurahan),
        dibuat: now,
        diperbarui: now
      });
    }
    for (const ak of parsed.aktivitasList) {
      memoriPreview.aktivitasSarpras.push({
        id: buatIdOtomatis('ak'),
        alokasiId: idAlokasiBaru.get(ak.kodeAlokasi),
        desaWisataId: idDesaBaru.get(ak.kalurahan),
        kalurahan: ak.kalurahan,
        kapanewon: ak.kapanewon,
        tahunAnggaran: ak.tahunAnggaran,
        namaAktivitas: ak.namaAktivitas,
        paguAktivitas: ak.paguAktivitas,
        realisasiTahap1: ak.realisasiTahap1,
        realisasiTahap2: ak.realisasiTahap2,
        modeRealisasi: ak.modeRealisasi,
        totalRealisasi: ak.totalRealisasi,
        catatanLapangan: ak.catatanLapangan,
        statusTinjauan: ak.statusTinjauan,
        dibuat: now,
        diperbarui: now
      });
    }
    return;
  }

  // Tulis ke Firestore menggunakan writeBatch per 380 operasi (aman di bawah batas 500)
  const { fbDb: db, fbFsMod: fs } = await pastikanFirebase();
  const ts = fs.serverTimestamp();
  const operasi = [];

  const finalDesaId = new Map();
  for (const d of parsed.desaList) {
    const agg = desaAgg.get(d.kalurahan);
    const id = desaIdMap.get(teks(d.kalurahan)) || fs.doc(fs.collection(db, COLLECTIONS.DESA)).id;
    finalDesaId.set(d.kalurahan, id);
    operasi.push({
      ref: fs.doc(db, COLLECTIONS.DESA, id),
      data: {
        ...d,
        id,
        totalPagu: agg.totalPagu,
        totalRealisasi: agg.totalRealisasi,
        persentaseSerapan: agg.totalPagu > 0 ? bulat2((agg.totalRealisasi / agg.totalPagu) * 100) : 0,
        tahunPertama: agg.years.length ? Math.min(...agg.years) : null,
        tahunTerakhir: agg.years.length ? Math.max(...agg.years) : null,
        jumlahAktivitas: agg.jmlAkt,
        dibuat: ts,
        diperbarui: ts
      }
    });
  }

  const finalAlokasiId = new Map();
  for (const al of alokasiSiap) {
    const id = alokasiIdMap.get(al.kodeAlokasi) || fs.doc(fs.collection(db, COLLECTIONS.ALOKASI)).id;
    finalAlokasiId.set(al.kodeAlokasi, id);
    operasi.push({
      ref: fs.doc(db, COLLECTIONS.ALOKASI, id),
      data: {
        ...al,
        id,
        desaWisataId: finalDesaId.get(al.kalurahan),
        dibuat: ts,
        diperbarui: ts
      }
    });
  }

  for (const ak of parsed.aktivitasList) {
    const ref = fs.doc(fs.collection(db, COLLECTIONS.AKTIVITAS));
    operasi.push({
      ref,
      data: {
        id: ref.id,
        alokasiId: finalAlokasiId.get(ak.kodeAlokasi),
        desaWisataId: finalDesaId.get(ak.kalurahan),
        kalurahan: ak.kalurahan,
        kapanewon: ak.kapanewon,
        tahunAnggaran: ak.tahunAnggaran,
        namaAktivitas: ak.namaAktivitas,
        paguAktivitas: ak.paguAktivitas,
        realisasiTahap1: ak.realisasiTahap1,
        realisasiTahap2: ak.realisasiTahap2,
        modeRealisasi: ak.modeRealisasi,
        totalRealisasi: ak.totalRealisasi,
        catatanLapangan: ak.catatanLapangan,
        statusTinjauan: ak.statusTinjauan,
        dibuat: ts,
        diperbarui: ts
      }
    });
  }

  for (let i = 0; i < operasi.length; i += 380) {
    const batch = fs.writeBatch(db);
    for (const op of operasi.slice(i, i + 380)) {
      batch.set(op.ref, op.data, { merge: true });
    }
    await batch.commit();
  }
}

function bangunBarisEksporM4() {
  const rows = ambilAktivitasTerfilterM4();
  return rows.map((r, i) => ({
    No: i + 1,
    TahunAnggaran: r.tahunAnggaran,
    Kalurahan: r.kalurahan,
    Kapanewon: r.kapanewon,
    NamaAktivitas: r.namaAktivitas,
    PaguAktivitas: bulat2(r.paguAktivitas || 0),
    RealisasiTahap1: bulat2(r.realisasiTahap1 || 0),
    RealisasiTahap2: bulat2(r.realisasiTahap2 || 0),
    ModeRealisasi: r.modeRealisasi,
    TotalRealisasi: bulat2(r.totalRealisasi || 0),
    StatusTinjauan: r.statusTinjauan,
    CatatanLapangan: r.catatanLapangan || ''
  }));
}

function eksporCsvM4() {
  const data = bangunBarisEksporM4();
  if (!data.length) {
    tampilkanToast('Tidak ada data aktivitas untuk diekspor.', 'peringatan');
    return;
  }
  const headers = Object.keys(data[0]);
  const quote = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '\uFEFF' + [
    headers.map(quote).join(','),
    ...data.map(row => headers.map(h => quote(row[h])).join(','))
  ].join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `laporan_aktivitas_bkk_desa_wisata_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  tampilkanToast(`Berhasil mengekspor ${data.length} baris ke .csv.`, 'sukses');
}

async function eksporXlsxM4(btn) {
  const data = bangunBarisEksporM4();
  if (!data.length) {
    tampilkanToast('Tidak ada data aktivitas untuk diekspor.', 'peringatan');
    return;
  }
  await denganLoading(btn, 'Menyiapkan...', async () => {
    const XLSX = await muatSheetJs();
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Aktivitas BKK');
    XLSX.writeFile(wb, `laporan_aktivitas_bkk_desa_wisata_${new Date().toISOString().slice(0, 10)}.xlsx`);
    tampilkanToast(`Berhasil mengekspor ${data.length} baris ke .xlsx.`, 'sukses');
  });
}

// ===== BLOK: DNC_M5_PENGGUNA =====
async function muatMenuM5(paksa = false) {
  if (!isAdmin()) {
    pindahMenu('DNC-M1');
    return;
  }
  try {
    if (paksa || !sudahDimuat['DNC-M5']) {
      stateMemori.penggunaList = await dbList(COLLECTIONS.PENGGUNA, { urutField: 'dibuat', urutArah: 'desc' });
      sudahDimuat['DNC-M5'] = true;
    }
    renderTabelM5();
  } catch (e) {
    tampilkanToast(e?.message || 'Gagal memuat daftar pengguna Admin.', 'error');
  }
}

function renderTabelM5() {
  const cari = teks(document.getElementById('m5-cari')?.value);
  const fAktif = document.getElementById('m5-filter-aktif')?.value || '';
  const rows = stateMemori.penggunaList.filter(p => {
    if (cari && !`${teks(p.namaLengkap)} ${teks(p.email)} ${teks(p.id)}`.includes(cari)) return false;
    if (fAktif !== '' && String(Boolean(p.aktif)) !== fAktif) return false;
    return true;
  });

  renderTabelDnc({
    tbodyId: 'tbody-m5',
    rows,
    page: stateMemori.halaman.m5,
    paginasiId: 'paginasi-m5',
    emptyText: 'Belum ada profil pengguna Admin.',
    onPageChange: hal => {
      stateMemori.halaman.m5 = hal;
      renderTabelM5();
    },
    columns: [
      { label: 'UID / ID', render: r => `<span class="dnc-teks-kecil dnc-angka">${esc(r.id)}</span>` },
      { label: 'Nama Lengkap', render: r => `<div class="dnc-tabel-judul-utama">${esc(r.namaLengkap)}</div>` },
      { label: 'Email', render: r => esc(r.email) },
      { label: 'Role', render: r => `<span class="dnc-badge dnc-badge-primer">${esc(r.role || 'Admin')}</span>` },
      { label: 'Status', render: r => r.aktif ? `<span class="dnc-badge dnc-badge-sukses">Aktif</span>` : `<span class="dnc-badge dnc-badge-bahaya">Nonaktif</span>` },
      { label: 'Dibuat', className: 'dnc-angka', render: r => formatTanggal(r.dibuat) },
      {
        label: 'Aksi',
        isAksi: true,
        className: 'dnc-sel-aksi',
        render: r => `<div class="dnc-grup-aksi">
          <button type="button" class="dnc-tombol dnc-tombol-sekunder dnc-tombol-kecil" data-m5-edit="${esc(r.id)}">Ubah</button>
          <button type="button" class="dnc-tombol ${r.aktif ? 'dnc-tombol-bahaya-lunak' : 'dnc-tombol-sekunder'} dnc-tombol-kecil" data-m5-toggle="${esc(r.id)}">${r.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
        </div>`
      }
    ]
  });

  document.querySelectorAll('#tbody-m5 button[data-m5-edit]').forEach(btn => {
    btn.addEventListener('click', () => bukaFormPengguna(btn.dataset.m5Edit));
  });
  document.querySelectorAll('#tbody-m5 button[data-m5-toggle]').forEach(btn => {
    btn.addEventListener('click', () => toggleAktifPengguna(btn.dataset.m5Toggle));
  });
}

function bukaFormPengguna(idEdit = null) {
  if (!isAdmin()) return;
  const lama = idEdit ? stateMemori.penggunaList.find(p => p.id === idEdit) : null;
  bukaModalFormDnc({
    judul: lama ? 'Ubah Profil Pengguna Admin' : 'Tambah Profil Pengguna Admin',
    teksSimpan: lama ? 'Simpan Perubahan' : 'Simpan',
    fields: [
      {
        name: 'id',
        label: 'UID Firebase Authentication',
        type: 'text',
        required: true,
        readonly: Boolean(lama),
        value: lama?.id ?? '',
        placeholder: 'Salin UID dari Firebase Authentication > Users',
        fullWidth: true
      },
      { name: 'email', label: 'Email', type: 'email', required: true, value: lama?.email ?? '', placeholder: 'admin@instansi.go.id' },
      { name: 'namaLengkap', label: 'Nama Lengkap', type: 'text', required: true, value: lama?.namaLengkap ?? '', placeholder: 'Nama pengelola' },
      { name: 'role', label: 'Role', type: 'select', required: true, value: lama?.role || 'Admin', options: ['Admin'] },
      { name: 'aktif', label: 'Profil Admin Aktif', type: 'checkbox', value: lama ? Boolean(lama.aktif) : true }
    ],
    onSubmit: async val => {
      if (!val.id || !val.email || !val.namaLengkap) {
        throw new Error('UID, Email, dan Nama Lengkap wajib diisi.');
      }
      const dupEmail = stateMemori.penggunaList.find(p => p.id !== val.id && teks(p.email) === teks(val.email));
      if (dupEmail) throw new Error(`Email ${val.email} sudah terdaftar.`);

      if (lama && penggunaAktif?.id === lama.id && !val.aktif) {
        throw new Error('Tidak dapat menonaktifkan akun Admin yang sedang digunakan.');
      }

      const payload = {
        email: bersihkanSpasi(val.email),
        namaLengkap: bersihkanSpasi(val.namaLengkap),
        role: 'Admin',
        aktif: Boolean(val.aktif)
      };

      if (lama) {
        await dbUpdate(COLLECTIONS.PENGGUNA, lama.id, payload);
        if (penggunaAktif?.id === lama.id) {
          penggunaAktif = { ...penggunaAktif, ...payload };
          perbaruiTampilanRole();
        }
        tampilkanToast('Profil Admin berhasil diperbarui.', 'sukses');
      } else {
        const dupId = stateMemori.penggunaList.find(p => p.id === val.id);
        if (dupId) throw new Error(`UID ${val.id} sudah terdaftar.`);
        await dbCreate(COLLECTIONS.PENGGUNA, payload, bersihkanSpasi(val.id));
        tampilkanToast('Profil Admin baru berhasil ditambahkan.', 'sukses');
      }
      sudahDimuat['DNC-M5'] = false;
      await muatMenuM5(true);
      tutupModalFormDnc();
    }
  });
}

async function toggleAktifPengguna(id) {
  if (!isAdmin()) return;
  const target = stateMemori.penggunaList.find(p => p.id === id);
  if (!target) return;
  if (target.id === penggunaAktif?.id && target.aktif) {
    tampilkanToast('Tidak dapat menonaktifkan akun Admin yang sedang digunakan.', 'peringatan');
    return;
  }
  const statusBaru = !target.aktif;
  const konf = await bukaKonfirmasi({
    judul: statusBaru ? 'Aktifkan Profil Admin' : 'Nonaktifkan Profil Admin',
    pesan: `${statusBaru ? 'Aktifkan kembali' : 'Nonaktifkan'} akses Admin untuk "${target.namaLengkap}" (${target.email})?`,
    teksYa: statusBaru ? 'Aktifkan' : 'Nonaktifkan',
    jenis: statusBaru ? 'primer' : 'bahaya'
  });
  if (!konf) return;

  await dbUpdate(COLLECTIONS.PENGGUNA, target.id, { aktif: statusBaru });
  sudahDimuat['DNC-M5'] = false;
  await muatMenuM5(true);
  tampilkanToast(`Profil ${target.namaLengkap} kini ${statusBaru ? 'aktif' : 'nonaktif'}.`, 'sukses');
}

// ===== BLOK: DNC_BOOT =====
async function pindahMenu(kodeMenu) {
  if (kodeMenu === 'DNC-M5' && !isAdmin()) {
    tampilkanToast('Menu ini hanya dapat diakses setelah login sebagai Admin.', 'peringatan');
    return;
  }
  stateMemori.menuAktif = kodeMenu;

  document.querySelectorAll('.dnc-section').forEach(sec => {
    sec.classList.toggle('aktif', sec.id === `section-${kodeMenu}`);
  });
  document.querySelectorAll('#dnc-nav-desktop .dnc-nav-item, #dnc-tabbar-hp .dnc-tab-item[data-menu]').forEach(btn => {
    btn.classList.toggle('aktif', btn.dataset.menu === kodeMenu);
  });

  const meta = META_MENU[kodeMenu] || META_MENU['DNC-M1'];
  const elJudul = document.getElementById('dnc-topbar-judul');
  const elSub = document.getElementById('dnc-topbar-sub');
  if (elJudul) elJudul.textContent = meta.judul;
  if (elSub) elSub.textContent = meta.sub;

  tutupSheetLainnya();
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (kodeMenu === 'DNC-M1') await muatMenuM1(false);
  else if (kodeMenu === 'DNC-M2') await muatMenuM2(false);
  else if (kodeMenu === 'DNC-M4') await muatMenuM4(false);
  else if (kodeMenu === 'DNC-M5') await muatMenuM5(false);
}

function toggleSidebarDesktop() {
  const shell = document.getElementById('dnc-app-shell');
  if (!shell) return;
  const tersembunyi = shell.classList.toggle('dnc-sidebar-hidden');
  const expanded = tersembunyi ? 'false' : 'true';
  const lbl = tersembunyi ? 'Tampilkan menu samping' : 'Sembunyikan menu samping';
  const btnCollapse = document.getElementById('btn-sidebar-collapse');
  const btnToggle = document.getElementById('btn-toggle-sidebar');
  if (btnCollapse) {
    btnCollapse.setAttribute('aria-expanded', expanded);
    btnCollapse.setAttribute('title', lbl);
    btnCollapse.setAttribute('aria-label', lbl);
  }
  if (btnToggle) {
    btnToggle.setAttribute('aria-expanded', expanded);
    btnToggle.setAttribute('title', lbl);
    btnToggle.setAttribute('aria-label', lbl);
  }
  setTimeout(() => {
    stateMemori.chartBar?.resize();
    stateMemori.chartDonut?.resize();
  }, 260);
}

function bukaSheetLainnya() {
  const sheet = document.getElementById('dnc-sheet-lainnya');
  const list = document.getElementById('dnc-sheet-list');
  if (!sheet || !list) return;

  const item = [];
  if (isAdmin()) {
    item.push(`<button type="button" class="dnc-sheet-item" data-sheet-menu="DNC-M5"><svg class="dnc-icon dnc-icon-sm"><use href="#icon-users"></use></svg><span>Manajemen Pengguna Admin</span></button>`);
    item.push(`<button type="button" class="dnc-sheet-item" data-sheet-aksi="impor"><svg class="dnc-icon dnc-icon-sm"><use href="#icon-upload"></use></svg><span>Impor Excel Evaluasi</span></button>`);
    item.push(`<button type="button" class="dnc-sheet-item bahaya" data-sheet-aksi="keluar"><svg class="dnc-icon dnc-icon-sm"><use href="#icon-logout"></use></svg><span>Keluar Admin</span></button>`);
  } else {
    item.push(`<button type="button" class="dnc-sheet-item" data-sheet-aksi="login"><svg class="dnc-icon dnc-icon-sm"><use href="#icon-lock"></use></svg><span>Login Admin</span></button>`);
  }
  list.innerHTML = item.join('');

  list.querySelectorAll('button[data-sheet-menu]').forEach(btn => {
    btn.addEventListener('click', () => pindahMenu(btn.dataset.sheetMenu));
  });
  list.querySelectorAll('button[data-sheet-aksi]').forEach(btn => {
    btn.addEventListener('click', () => {
      const aksi = btn.dataset.sheetAksi;
      tutupSheetLainnya();
      if (aksi === 'login') tampilkanHalamanLogin(true);
      else if (aksi === 'keluar') keluarAplikasi();
      else if (aksi === 'impor') bukaModalImporExcel();
    });
  });

  sheet.classList.add('aktif');
}

function tutupSheetLainnya() {
  document.getElementById('dnc-sheet-lainnya')?.classList.remove('aktif');
}

function ikatEventUtama() {
  // Login & Akses Role
  document.getElementById('form-login-admin')?.addEventListener('submit', prosesLoginAdmin);
  document.getElementById('btn-toggle-password')?.addEventListener('click', function () {
    togglePassword('login-password', this);
  });
  document.getElementById('btn-kembali-dashboard')?.addEventListener('click', () => tampilkanHalamanLogin(false));

  ['btn-sidebar-login', 'btn-topbar-login', 'btn-hp-login'].forEach(id => {
    document.getElementById(id)?.addEventListener('click', () => tampilkanHalamanLogin(true));
  });
  ['btn-sidebar-keluar', 'btn-hp-keluar'].forEach(id => {
    document.getElementById(id)?.addEventListener('click', keluarAplikasi);
  });

  // Navigasi Desktop & Mobile
  document.getElementById('btn-sidebar-collapse')?.addEventListener('click', toggleSidebarDesktop);
  document.getElementById('btn-toggle-sidebar')?.addEventListener('click', toggleSidebarDesktop);
  document.querySelectorAll('#dnc-nav-desktop .dnc-nav-item, #dnc-tabbar-hp .dnc-tab-item[data-menu]').forEach(btn => {
    btn.addEventListener('click', () => pindahMenu(btn.dataset.menu));
  });
  document.getElementById('btn-hp-lainnya')?.addEventListener('click', bukaSheetLainnya);
  document.getElementById('dnc-sheet-lainnya')?.addEventListener('click', e => {
    if (e.target.id === 'dnc-sheet-lainnya') tutupSheetLainnya();
  });

  // Modal Form Dinamis Universal
  document.getElementById('btn-modal-tutup')?.addEventListener('click', tutupModalFormDnc);
  document.getElementById('btn-modal-batal')?.addEventListener('click', tutupModalFormDnc);
  document.getElementById('dnc-modal-form')?.addEventListener('click', e => {
    if (e.target.id === 'dnc-modal-form') tutupModalFormDnc();
  });
  document.getElementById('dnc-form-dinamis')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!_modalFormConfig || typeof _modalFormConfig.onSubmit !== 'function') return;
    const btn = document.getElementById('btn-modal-simpan');
    const wadah = document.getElementById('dnc-modal-fields');
    await denganLoading(btn, 'Menyimpan...', async () => {
      const val = bacaNilaiForm(wadah, _modalFormConfig.fields || []);
      await _modalFormConfig.onSubmit(val);
    });
  });

  // Modal Info & Konfirmasi
  document.getElementById('btn-info-tutup')?.addEventListener('click', tutupModalInfoDnc);
  document.getElementById('btn-info-tutup-bawah')?.addEventListener('click', tutupModalInfoDnc);
  document.getElementById('dnc-modal-info')?.addEventListener('click', e => {
    if (e.target.id === 'dnc-modal-info') tutupModalInfoDnc();
  });
  document.getElementById('btn-konf-tutup')?.addEventListener('click', () => tutupKonfirmasi(false));
  document.getElementById('btn-konf-batal')?.addEventListener('click', () => tutupKonfirmasi(false));
  document.getElementById('btn-konf-ya')?.addEventListener('click', () => tutupKonfirmasi(true));
  document.getElementById('dnc-modal-konfirmasi')?.addEventListener('click', e => {
    if (e.target.id === 'dnc-modal-konfirmasi') tutupKonfirmasi(false);
  });

  // Event DNC-M1 Dashboard
  document.getElementById('dash-filter-tahun')?.addEventListener('change', renderDashboardM1);
  document.getElementById('dash-filter-kapanewon')?.addEventListener('change', renderDashboardM1);
  document.getElementById('btn-dash-reset')?.addEventListener('click', () => {
    document.getElementById('dash-filter-tahun').value = '';
    document.getElementById('dash-filter-kapanewon').value = '';
    renderDashboardM1();
  });
  document.getElementById('btn-dash-reload')?.addEventListener('click', function () {
    denganLoading(this, 'Memuat...', () => muatMenuM1(true));
  });
  document.querySelectorAll('#dnc-dash-tab-peringatan .dnc-tab-pil').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#dnc-dash-tab-peringatan .dnc-tab-pil').forEach(b => b.classList.remove('aktif'));
      btn.classList.add('aktif');
      stateMemori.tabPeringatan = btn.dataset.tab;
      const { desaFilter, peringatanAktFilter } = ambilDataTerfilterDashboard();
      renderTabelPeringatanDashboard(desaFilter, peringatanAktFilter);
    });
  });

  // Event DNC-M2 Desa Wisata
  document.getElementById('btn-m2-tambah')?.addEventListener('click', () => bukaFormDesaWisata(null));
  document.getElementById('btn-m2-reload')?.addEventListener('click', function () {
    denganLoading(this, 'Memuat...', () => muatMenuM2(true));
  });
  document.getElementById('m2-cari')?.addEventListener('input', debounce(() => { stateMemori.halaman.m2 = 1; renderTabelM2(); }, 250));
  ['m2-filter-kapanewon', 'm2-filter-jenis', 'm2-filter-tahun', 'm2-filter-status'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', () => { stateMemori.halaman.m2 = 1; renderTabelM2(); });
  });
  document.getElementById('m2-per-halaman')?.addEventListener('change', function () {
    stateMemori.perHalamanM2 = this.value === 'semua' ? 'semua' : (Number(this.value) || UKURAN_HALAMAN);
    stateMemori.halaman.m2 = 1;
    renderTabelM2();
  });
  document.getElementById('btn-m2-reset')?.addEventListener('click', () => {
    ['m2-cari', 'm2-filter-kapanewon', 'm2-filter-jenis', 'm2-filter-tahun', 'm2-filter-status'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    const selPer = document.getElementById('m2-per-halaman');
    if (selPer) selPer.value = String(UKURAN_HALAMAN);
    stateMemori.perHalamanM2 = UKURAN_HALAMAN;
    stateMemori.halaman.m2 = 1;
    renderTabelM2();
  });

  // Event DNC-M4 Aktivitas Kegiatan
  document.getElementById('btn-m4-tambah')?.addEventListener('click', () => bukaFormAktivitasModal(null));
  document.getElementById('btn-m4-impor')?.addEventListener('click', bukaModalImporExcel);
  document.getElementById('btn-m4-ekspor-csv')?.addEventListener('click', eksporCsvM4);
  document.getElementById('btn-m4-ekspor-xlsx')?.addEventListener('click', function () { eksporXlsxM4(this); });
  document.getElementById('btn-m4-reload')?.addEventListener('click', function () {
    denganLoading(this, 'Memuat...', () => muatMenuM4(true, true));
  });
  document.getElementById('m4-cari')?.addEventListener('input', debounce(() => { renderTabelM4(); }, 250));
  ['m4-filter-kalurahan', 'm4-filter-kapanewon', 'm4-filter-tahun', 'm4-filter-tinjauan', 'm4-filter-catatan'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', () => { renderTabelM4(); });
  });
  document.getElementById('btn-m4-reset')?.addEventListener('click', () => {
    ['m4-cari', 'm4-filter-kalurahan', 'm4-filter-kapanewon', 'm4-filter-tahun', 'm4-filter-tinjauan', 'm4-filter-catatan'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    renderTabelM4();
  });

  // Event DNC-M5 Manajemen Pengguna Admin
  document.getElementById('btn-m5-tambah')?.addEventListener('click', () => bukaFormPengguna(null));
  document.getElementById('btn-m5-reload')?.addEventListener('click', function () {
    denganLoading(this, 'Memuat...', () => muatMenuM5(true));
  });
  document.getElementById('m5-cari')?.addEventListener('input', debounce(() => { stateMemori.halaman.m5 = 1; renderTabelM5(); }, 250));
  document.getElementById('m5-filter-aktif')?.addEventListener('change', () => { stateMemori.halaman.m5 = 1; renderTabelM5(); });
  document.getElementById('btn-m5-reset')?.addEventListener('click', () => {
    ['m5-cari', 'm5-filter-aktif'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    stateMemori.halaman.m5 = 1;
    renderTabelM5();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  renderIndikatorPreview();
  perbaruiTampilanRole();
  ikatEventUtama();
  inisialisasiPantauAuth();
  pindahMenu('DNC-M1');
});
// ===== AKHIR BLOK: DNC_BOOT =====
