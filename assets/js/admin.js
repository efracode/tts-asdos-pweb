// Logika halaman admin: sidebar, ringkasan KPI, CRUD menu bergambar, kategori, riwayat, dan kasir.

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const state = {
    menu: { list: [], status: 'loading', error: '' },
    kategori: { list: [], status: 'loading', error: '' },
    riwayat: { list: [], status: 'loading', error: '' },
    kasir: { list: [], status: 'loading', error: '' }
};

let callbackKonfirmasi = null;
let previewObjectUrl = null;
let sidebarCollapsed = false;

const TAB_META = {
    menu: { title: 'Kelola Menu', subtitle: 'Atur daftar produk, harga, stok porsi, dan foto menu restoran.' },
    kategori: { title: 'Kelola Kategori', subtitle: 'Kelompokkan menu agar kasir lebih cepat menemukan produk.' },
    riwayat: { title: 'Riwayat Penjualan', subtitle: 'Pantau transaksi selesai dan cetak ulang struk pelanggan.' },
    kasir: { title: 'Kelola Akun Kasir', subtitle: 'Atur akses kasir, pantau jumlah transaksi, dan reset password.' }
};

// === SIDEBAR, TAB & KONFIRMASI ===
function toggleSidebarCollapse() {
    const sidebar = el('adminSidebar');
    const header = el('sidebarHeader');
    const userBox = el('sidebarUserBox');
    sidebarCollapsed = !sidebarCollapsed;

    sidebar.classList.toggle('is-collapsed', sidebarCollapsed);
    sidebar.classList.toggle('w-64', !sidebarCollapsed);
    sidebar.classList.toggle('w-20', sidebarCollapsed);
    el('btnCollapseSidebar').setAttribute('aria-expanded', String(!sidebarCollapsed));

    header.classList.toggle('flex-col', sidebarCollapsed);
    header.classList.toggle('justify-between', !sidebarCollapsed);
    header.classList.toggle('justify-center', sidebarCollapsed);
    header.classList.toggle('px-4', !sidebarCollapsed);
    header.classList.toggle('px-2', sidebarCollapsed);
    header.classList.toggle('py-3.5', !sidebarCollapsed);
    header.classList.toggle('py-3', sidebarCollapsed);

    userBox.classList.toggle('justify-center', sidebarCollapsed);
    userBox.classList.toggle('px-2', !sidebarCollapsed);
    userBox.classList.toggle('px-0', sidebarCollapsed);

    sidebar.querySelectorAll('.sidebar-label, .sidebar-group-title').forEach(n => n.classList.toggle('hidden', sidebarCollapsed));
    sidebar.querySelectorAll('.nav-tab-btn').forEach(n => {
        n.classList.toggle('justify-center', sidebarCollapsed);
        n.classList.toggle('px-0', sidebarCollapsed);
        n.classList.toggle('px-3', !sidebarCollapsed);
    });
}

function bukaSidebarMobile() {
    bukaAnimasiEl(el('sidebarBackdrop'));
    el('adminSidebar').classList.remove('-translate-x-full');
    el('btnMobileMenu').setAttribute('aria-expanded', 'true');
    pasangFocusTrap(el('adminSidebar'), tutupSidebarMobile);
}

function tutupSidebarMobile() {
    tutupAnimasiEl(el('sidebarBackdrop'));
    el('adminSidebar').classList.add('-translate-x-full');
    el('btnMobileMenu').setAttribute('aria-expanded', 'false');
    lepasFocusTrap();
}

function bukaTab(nama) {
    ['menu', 'kategori', 'riwayat', 'kasir'].forEach(t => {
        const aktif = t === nama;
        const pad = sidebarCollapsed ? 'justify-center px-0' : 'px-3';
        el('sec-' + t).classList.toggle('hidden', !aktif);
        const tab = el('tab-' + t);
        if (aktif) tab.setAttribute('aria-current', 'page');
        else tab.removeAttribute('aria-current');
        tab.className = `nav-tab-btn w-full min-h-[44px] ${pad} py-2.5 rounded-lg text-sm transition-colors flex items-center gap-3 ${aktif ? 'font-bold bg-orange-700 text-white' : 'font-semibold text-slate-700 hover:bg-slate-100'}`;
    });
    if (nama === 'kasir' && state.kasir.status !== 'ready') muatData('kasir');
    if (TAB_META[nama]) {
        el('judulHalaman').innerText = TAB_META[nama].title;
        el('subjudulHalaman').innerText = TAB_META[nama].subtitle;
    }
    if (window.innerWidth < 1024 && !el('sidebarBackdrop').classList.contains('hidden')) tutupSidebarMobile();
}

function mintaKonfirmasi(judul, pesan, teksAksi = 'Ya, Hapus', aksiPositif = false) {
    el('judulKonfirmasi').innerText = judul;
    el('pesanKonfirmasi').innerText = pesan;
    const btn = el('btnAksiKonfirmasi');
    btn.innerText = teksAksi;
    btn.className = `flex-1 min-h-[44px] rounded-lg text-white py-2.5 text-xs font-bold ${aksiPositif ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-rose-700 hover:bg-rose-800'}`;
    const ikon = el('ikonKonfirmasi');
    ikon.className = `w-12 h-12 rounded-lg flex items-center justify-center text-xl mx-auto mb-3 ${aksiPositif ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`;
    ikon.firstElementChild.dataset.icon = aksiPositif ? 'check-circle' : 'warning';

    bukaAnimasiEl(el('modalKonfirmasi'));
    pasangFocusTrap(el('modalKonfirmasi'), () => tutupKonfirmasi(false));
    return new Promise(resolve => { callbackKonfirmasi = resolve; });
}

function tutupKonfirmasi(hasil) {
    tutupAnimasiEl(el('modalKonfirmasi'));
    lepasFocusTrap();
    if (callbackKonfirmasi) {
        callbackKonfirmasi(hasil);
        callbackKonfirmasi = null;
    }
}

// === MUAT DATA & KPI ===
const ENDPOINT_LIST = {
    menu: 'menu&action=list',
    kategori: 'kategori&action=list',
    riwayat: 'transaksi&action=riwayat',
    kasir: 'user&action=kasir-list'
};

async function muatData(kunci) {
    const s = state[kunci];
    s.status = 'loading';
    s.error = '';
    renderBagian(kunci);
    try {
        const res = await fetch(API + ENDPOINT_LIST[kunci]);
        const r = await res.json();
        if (!res.ok || !r.success) throw new Error(r.message || `Gagal memuat data ${kunci}.`);
        s.list = r.data || [];
        s.status = 'ready';
        renderBagian(kunci);
        if (kunci === 'kategori') renderSelectKategori();
        if (kunci === 'kasir') updateStatsKasir();
        else updateStats();
    } catch (err) {
        s.status = 'error';
        s.error = err.message || `Gagal terhubung ke server saat memuat ${kunci}.`;
        renderBagian(kunci);
        tampilkanToast(s.error, 'error');
    }
}

function renderBagian(kunci) {
    if (kunci === 'menu') renderMenu();
    else if (kunci === 'kategori') renderKategori();
    else if (kunci === 'riwayat') renderRiwayat();
    else if (kunci === 'kasir') renderKasir();
}

function updateStats() {
    el('statMenu').innerText = state.menu.list.length;
    el('statKategori').innerText = state.kategori.list.length;
    const selesai = state.riwayat.list.filter(r => r.status === 'selesai');
    el('statTransaksi').innerText = selesai.length;
    el('statOmset').innerText = rupiah(selesai.reduce((sum, r) => sum + Number(r.total), 0));

    const habis = state.menu.list.filter(m => Number(m.stok) <= 0).length;
    const tipis = state.menu.list.filter(m => Number(m.stok) > 0 && Number(m.stok) <= 5).length;
    const info = el('statStokMenipis');
    if (habis > 0) { info.innerText = `${habis} menu habis`; info.className = 'text-xs font-bold text-rose-700 block'; }
    else if (tipis > 0) { info.innerText = `${tipis} menu stok menipis`; info.className = 'text-xs font-bold text-amber-800 block'; }
    else { info.innerText = 'Semua stok aman'; info.className = 'text-xs font-semibold text-emerald-700 block'; }
}

function updateStatsKasir() {
    const list = state.kasir.list;
    el('statTotalKasir').innerText = list.length;
    el('statKasirAktif').innerText = list.filter(k => k.is_active == 1).length;
    el('statKasirNonaktif').innerText = list.filter(k => k.is_active == 0).length;
    el('statTotalTrxKasir').innerText = list.reduce((s, k) => s + Number(k.total_transaksi || 0), 0);
}

function renderStatusTabel(colspan, status, pesan, kunci) {
    if (status === 'loading') {
        return `<tr><td colspan="${colspan}" class="text-center text-slate-600 py-10"><span class="app-icon text-2xl mb-2 block text-orange-700 is-spinning mx-auto" data-icon="spinner" aria-hidden="true"></span><span class="text-xs font-bold block">${escapeHTML(pesan)}</span></td></tr>`;
    }
    return `<tr><td colspan="${colspan}" class="text-center bg-rose-50 text-rose-800 py-8 px-4"><span class="app-icon text-2xl mb-2 block mx-auto" data-icon="error-circle" aria-hidden="true"></span><p class="text-xs font-bold mb-3">${escapeHTML(pesan)}</p><button type="button" data-retry="${kunci}" class="min-h-[44px] px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold">Muat Ulang</button></td></tr>`;
}

// === RENDER 4 TABEL ===
function renderMenu(data = null) {
    const tbody = el('tabelMenu');
    if (state.menu.status !== 'ready') {
        tbody.innerHTML = renderStatusTabel(5, state.menu.status, state.menu.status === 'loading' ? 'Memuat daftar menu...' : state.menu.error, 'menu');
        return;
    }
    const daftar = data ?? state.menu.list;
    if (!daftar.length) {
        const kosong = !state.menu.list.length;
        tbody.innerHTML = `<tr><td colspan="5" class="text-center text-slate-600 py-10 px-4"><span class="app-icon text-3xl mb-2 block opacity-60 mx-auto" data-icon="box-open" aria-hidden="true"></span><p class="text-sm font-bold text-slate-900">${kosong ? 'Belum ada menu terdaftar' : 'Menu tidak ditemukan'}</p></td></tr>`;
        return;
    }
    tbody.innerHTML = daftar.map(m => {
        const habis = Number(m.stok) <= 0;
        const tipis = !habis && Number(m.stok) <= 5;
        const badge = habis ? 'text-rose-800 bg-rose-50 border border-rose-300' : (tipis ? 'text-amber-900 bg-amber-50 border border-amber-300' : 'text-emerald-800 bg-emerald-50 border border-emerald-200');
        const dot = habis ? 'bg-rose-600' : (tipis ? 'bg-amber-600' : 'bg-emerald-600');
        return `
        <tr class="hover:bg-slate-50 transition-colors">
            <td class="py-3 px-4"><div class="flex items-center gap-3">
                <div class="w-12 h-12 rounded-lg border border-slate-200 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                    ${m.gambar ? `<img src="${escapeHTML(m.gambar)}" alt="${escapeHTML(m.nama_menu)}" width="48" height="48" loading="lazy" class="w-12 h-12 object-cover"><span class="hidden text-xs font-extrabold text-slate-700">${escapeHTML(inisialMenu(m.nama_menu))}</span>`
                               : `<span class="text-xs font-extrabold text-slate-700">${escapeHTML(inisialMenu(m.nama_menu))}</span>`}
                </div>
                <div class="min-w-0">
                    <span class="font-bold text-slate-900 block truncate">${escapeHTML(m.nama_menu)}</span>
                    <span class="text-xs text-slate-600">${m.gambar ? 'Foto terpasang' : 'Tanpa foto'}</span>
                </div>
            </div></td>
            <td class="py-3 px-4"><span class="inline-block px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-200">${escapeHTML(m.nama_kategori || 'Tanpa Kategori')}</span></td>
            <td class="py-3 px-4 font-extrabold text-orange-700 tabular-nums">${rupiah(m.harga)}</td>
            <td class="py-3 px-4"><span class="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-md tabular-nums ${badge}"><span class="w-1.5 h-1.5 rounded-full ${dot}" aria-hidden="true"></span><span>${habis ? 'Habis (0)' : m.stok + ' porsi'}</span></span></td>
            <td class="py-3 px-4 text-center"><div class="inline-flex items-center gap-2">
                <button type="button" data-menu-action="edit" data-id="${m.id}" aria-label="Edit menu ${escapeHTML(m.nama_menu)}" class="w-11 h-11 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 inline-flex items-center justify-center"><span class="app-icon" data-icon="edit" aria-hidden="true"></span></button>
                <button type="button" data-menu-action="delete" data-id="${m.id}" aria-label="Hapus menu ${escapeHTML(m.nama_menu)}" class="w-11 h-11 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 inline-flex items-center justify-center"><span class="app-icon" data-icon="trash" aria-hidden="true"></span></button>
            </div></td>
        </tr>`;
    }).join('');
}

function renderKategori(data = null) {
    const tbody = el('tabelKategori');
    if (state.kategori.status !== 'ready') {
        tbody.innerHTML = renderStatusTabel(3, state.kategori.status, state.kategori.status === 'loading' ? 'Memuat daftar kategori...' : state.kategori.error, 'kategori');
        return;
    }
    const daftar = data ?? state.kategori.list;
    tbody.innerHTML = !daftar.length
        ? `<tr><td colspan="3" class="text-center text-slate-600 py-10"><span class="app-icon text-3xl mb-2 block opacity-60 mx-auto" data-icon="tags" aria-hidden="true"></span><p class="text-sm font-bold text-slate-900">Kategori tidak ditemukan</p></td></tr>`
        : daftar.map(k => `
            <tr class="hover:bg-slate-50 transition-colors">
                <td class="py-3 px-4 text-slate-600 font-mono text-xs tabular-nums">#${k.id}</td>
                <td class="py-3 px-4 font-bold text-slate-900">${escapeHTML(k.nama_kategori)}</td>
                <td class="py-3 px-4 text-center"><div class="inline-flex items-center gap-2">
                    <button type="button" data-kat-action="edit" data-id="${k.id}" aria-label="Edit kategori ${escapeHTML(k.nama_kategori)}" class="w-11 h-11 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 inline-flex items-center justify-center"><span class="app-icon" data-icon="edit" aria-hidden="true"></span></button>
                    <button type="button" data-kat-action="delete" data-id="${k.id}" aria-label="Hapus kategori ${escapeHTML(k.nama_kategori)}" class="w-11 h-11 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 inline-flex items-center justify-center"><span class="app-icon" data-icon="trash" aria-hidden="true"></span></button>
                </div></td>
            </tr>`).join('');
}

function renderSelectKategori() {
    const opts = state.kategori.list.map(k => `<option value="${k.id}">${escapeHTML(k.nama_kategori)}</option>`).join('');
    el('menuKategori').innerHTML = opts;
    el('filterKategoriAdmin').innerHTML = '<option value="">Semua Kategori</option>' + opts;
}

function renderRiwayat(data = null) {
    const tbody = el('tabelRiwayat');
    if (state.riwayat.status !== 'ready') {
        tbody.innerHTML = renderStatusTabel(6, state.riwayat.status, state.riwayat.status === 'loading' ? 'Memuat riwayat penjualan...' : state.riwayat.error, 'riwayat');
        return;
    }
    const daftar = data ?? state.riwayat.list;
    const badge = { selesai: 'bg-emerald-50 text-emerald-800 border border-emerald-300', pending: 'bg-amber-50 text-amber-900 border border-amber-300', batal: 'bg-rose-50 text-rose-800 border border-rose-300' };
    tbody.innerHTML = !daftar.length
        ? `<tr><td colspan="6" class="text-center text-slate-600 py-10"><span class="app-icon text-3xl mb-2 block opacity-60 mx-auto" data-icon="receipt" aria-hidden="true"></span><p class="text-sm font-bold text-slate-900">Belum ada transaksi terekam</p></td></tr>`
        : daftar.map(r => `
            <tr class="hover:bg-slate-50 transition-colors">
                <td class="py-3 px-4 font-mono font-bold text-slate-900">${escapeHTML(r.no_transaksi)}</td>
                <td class="py-3 px-4 text-slate-600 text-xs tabular-nums">${escapeHTML(r.tanggal)}</td>
                <td class="py-3 px-4"><span class="inline-flex items-center gap-1.5 font-semibold text-slate-800"><span class="app-icon text-slate-500" data-icon="user-circle" aria-hidden="true"></span><span>${escapeHTML(r.nama_kasir)}</span></span></td>
                <td class="py-3 px-4 font-extrabold text-slate-900 tabular-nums">${rupiah(r.total)}</td>
                <td class="py-3 px-4"><span class="text-xs font-bold px-2.5 py-1 rounded-md ${badge[r.status] || 'bg-slate-100 text-slate-700'}">${escapeHTML(r.status.toUpperCase())}</span></td>
                <td class="py-3 px-4 text-center"><button type="button" data-struk-id="${r.id}" class="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 hover:text-orange-700 bg-slate-100 hover:bg-orange-50 px-3 py-1.5 rounded-lg border border-slate-300"><span class="app-icon" data-icon="receipt" aria-hidden="true"></span><span>Lihat</span></button></td>
            </tr>`).join('');
}

function renderKasir(data = null) {
    const tbody = el('tabelKasir');
    if (state.kasir.status !== 'ready') {
        tbody.innerHTML = renderStatusTabel(7, state.kasir.status, state.kasir.status === 'loading' ? 'Memuat daftar kasir...' : state.kasir.error, 'kasir');
        return;
    }
    const daftar = data ?? state.kasir.list;
    tbody.innerHTML = !daftar.length
        ? `<tr><td colspan="7" class="text-center text-slate-600 py-10"><span class="app-icon text-3xl mb-2 block opacity-60 mx-auto" data-icon="users" aria-hidden="true"></span><p class="text-sm font-bold text-slate-900">Belum ada akun kasir terdaftar</p></td></tr>`
        : daftar.map(k => {
            const aktif = k.is_active == 1;
            const trx = k.transaksi_terakhir
                ? new Date(k.transaksi_terakhir).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                : '<span class="text-slate-600 italic">Belum ada</span>';
            return `
            <tr class="hover:bg-slate-50 transition-colors ${!aktif ? 'bg-slate-50/70' : ''}">
                <td class="py-3 px-4"><div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-full ${aktif ? 'bg-slate-200 text-slate-700' : 'bg-slate-200 text-slate-500'} flex items-center justify-center shrink-0" aria-hidden="true"><span class="app-icon text-xl" data-icon="user-circle"></span></div>
                    <div>
                        <span class="font-bold text-slate-900 block leading-tight">${escapeHTML(k.nama)}</span>
                        <span class="text-xs text-slate-600">Bergabung ${new Date(k.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    </div>
                </div></td>
                <td class="py-3 px-4"><code class="text-xs font-mono bg-slate-100 text-slate-800 px-2 py-0.5 rounded border border-slate-200">${escapeHTML(k.username)}</code></td>
                <td class="py-3 px-4"><span class="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-md ${aktif ? 'bg-emerald-50 text-emerald-800 border border-emerald-300' : 'bg-rose-50 text-rose-800 border border-rose-300'}"><span class="w-1.5 h-1.5 rounded-full ${aktif ? 'bg-emerald-600' : 'bg-rose-600'}" aria-hidden="true"></span><span>${aktif ? 'Aktif' : 'Nonaktif'}</span></span></td>
                <td class="py-3 px-4 font-bold text-slate-900 tabular-nums">${k.total_transaksi || 0}</td>
                <td class="py-3 px-4 font-extrabold text-orange-700 tabular-nums">${rupiah(k.total_omset || 0)}</td>
                <td class="py-3 px-4 text-xs text-slate-600 tabular-nums">${trx}</td>
                <td class="py-3 px-4 text-center"><div class="inline-flex items-center gap-2">
                    <button type="button" data-user-action="edit" data-id="${k.id}" aria-label="Edit user ${escapeHTML(k.nama)}" class="w-11 h-11 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 inline-flex items-center justify-center"><span class="app-icon text-xs" data-icon="edit" aria-hidden="true"></span></button>
                    <button type="button" data-user-action="toggle" data-id="${k.id}" data-next-status="${aktif ? 0 : 1}" aria-label="${aktif ? 'Nonaktifkan' : 'Aktifkan'} ${escapeHTML(k.nama)}" class="w-11 h-11 rounded-lg border border-slate-200 text-slate-700 hover:bg-amber-50 hover:text-amber-800 inline-flex items-center justify-center"><span class="app-icon text-xs" data-icon="${aktif ? 'user-slash' : 'user-check'}" aria-hidden="true"></span></button>
                    <button type="button" data-user-action="reset" data-id="${k.id}" aria-label="Reset password ${escapeHTML(k.nama)}" class="w-11 h-11 rounded-lg border border-slate-200 text-slate-700 hover:bg-amber-50 hover:text-amber-800 inline-flex items-center justify-center"><span class="app-icon text-xs" data-icon="key" aria-hidden="true"></span></button>
                    <button type="button" data-user-action="delete" data-id="${k.id}" aria-label="Hapus user ${escapeHTML(k.nama)}" class="w-11 h-11 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 inline-flex items-center justify-center"><span class="app-icon text-xs" data-icon="trash" aria-hidden="true"></span></button>
                </div></td>
            </tr>`;
        }).join('');
}

// === UPLOAD & PRATINJAU FOTO MENU ===
function resetPreviewFoto() {
    if (previewObjectUrl) { URL.revokeObjectURL(previewObjectUrl); previewObjectUrl = null; }
    el('previewGambarImg').removeAttribute('src');
    el('previewGambarImg').classList.add('hidden');
    el('previewGambarPlaceholder').classList.remove('hidden');
    el('btnHapusFotoMenu').classList.add('hidden');
    el('namaFileGambar').innerText = '';
    el('menuHapusGambar').value = '0';
}

function tampilkanPreviewUrl(src, label) {
    el('previewGambarImg').src = src;
    el('previewGambarImg').classList.remove('hidden');
    el('previewGambarPlaceholder').classList.add('hidden');
    el('namaFileGambar').innerText = label;
    el('btnHapusFotoMenu').classList.remove('hidden');
}

function previewFotoMenu(input) {
    const pesan = el('pesanMenu');
    pesan.classList.add('hidden');
    const file = input.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        input.value = '';
        pesan.innerText = 'Format gambar tidak didukung. Pilih file JPG, PNG, atau WEBP.';
        pesan.classList.remove('hidden');
        return tampilkanToast('Format file harus JPG, PNG, atau WEBP.', 'error');
    }
    if (file.size > MAX_IMAGE_BYTES) {
        input.value = '';
        pesan.innerText = `Ukuran gambar terlalu besar (${formatUkuranFile(file.size)}). Maksimal 2 MB.`;
        pesan.classList.remove('hidden');
        return tampilkanToast('Ukuran gambar maksimal 2 MB.', 'error');
    }
    if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = URL.createObjectURL(file);
    el('menuHapusGambar').value = '0';
    tampilkanPreviewUrl(previewObjectUrl, `${file.name} (${formatUkuranFile(file.size)})`);
}

// === MODAL CRUD, HAPUS & STRUK ===
function bukaModalMenu(id = null) {
    el('formMenu').reset();
    el('menuId').value = '';
    el('pesanMenu').classList.add('hidden');
    resetPreviewFoto();
    renderSelectKategori();

    if (id !== null) {
        const m = state.menu.list.find(x => x.id == id);
        if (!m) return;
        el('judulModalMenu').innerText = 'Edit Menu: ' + m.nama_menu;
        el('menuId').value = m.id;
        el('menuNama').value = m.nama_menu;
        el('menuKategori').value = m.id_kategori;
        el('menuHarga').value = m.harga;
        el('menuStok').value = m.stok;
        if (m.gambar) tampilkanPreviewUrl(m.gambar, 'Foto terpasang saat ini');
    } else {
        el('judulModalMenu').innerText = 'Tambah Menu Baru';
    }
    bukaAnimasiEl(el('modalMenu'));
    pasangFocusTrap(el('modalMenu'), tutupModalMenu, el('menuNama'));
}

function tutupModalMenu() {
    tutupAnimasiEl(el('modalMenu'), resetPreviewFoto);
    lepasFocusTrap();
}

function bukaModalKategori(id = null) {
    el('kategoriId').value = '';
    el('kategoriNama').value = '';
    el('pesanKategori').classList.add('hidden');
    if (id !== null) {
        const k = state.kategori.list.find(x => x.id == id);
        if (!k) return;
        el('judulModalKategori').innerText = 'Edit Kategori: ' + k.nama_kategori;
        el('kategoriId').value = k.id;
        el('kategoriNama').value = k.nama_kategori;
    } else {
        el('judulModalKategori').innerText = 'Tambah Kategori Baru';
    }
    bukaAnimasiEl(el('modalKategori'));
    pasangFocusTrap(el('modalKategori'), tutupModalKategori, el('kategoriNama'));
}

function tutupModalKategori() {
    tutupAnimasiEl(el('modalKategori'));
    lepasFocusTrap();
}

function bukaModalUser(id = null) {
    el('formUser').reset();
    el('userId').value = '';
    el('pesanUser').classList.add('hidden');
    const isEdit = id !== null;

    if (isEdit) {
        const u = state.kasir.list.find(x => x.id == id);
        if (!u) return;
        el('judulModalUser').innerText = 'Edit User: ' + u.nama;
        el('userId').value = u.id;
        el('userNama').value = u.nama;
        el('userUsername').value = u.username;
        el('userRole').value = u.role;
    } else {
        el('judulModalUser').innerText = 'Tambah Akun Baru';
    }
    el('wrapperPasswordUser').classList.toggle('hidden', isEdit);
    el('userPassword').required = !isEdit;
    el('btnSubmitUserTeks').innerText = isEdit ? 'Simpan Perubahan' : 'Simpan Akun';

    bukaAnimasiEl(el('modalUser'));
    pasangFocusTrap(el('modalUser'), tutupModalUser, el('userNama'));
}

function tutupModalUser() {
    tutupAnimasiEl(el('modalUser'));
    lepasFocusTrap();
}

function bukaResetPassword(id) {
    const k = state.kasir.list.find(x => x.id == id);
    if (!k) return;
    el('formResetPassword').reset();
    el('pesanResetPassword').classList.add('hidden');
    el('resetPasswordUserId').value = id;
    el('resetPasswordNama').innerText = k.nama;
    el('judulResetPassword').innerText = 'Reset Password: ' + k.nama;
    bukaAnimasiEl(el('modalResetPassword'));
    pasangFocusTrap(el('modalResetPassword'), tutupModalResetPassword, el('resetNewPassword'));
}

function tutupModalResetPassword() {
    tutupAnimasiEl(el('modalResetPassword'));
    lepasFocusTrap();
}

async function bukaStruk(id) {
    const head = state.riwayat.list.find(r => r.id == id);
    if (!head) return tampilkanToast('Data transaksi tidak ditemukan.', 'error');
    try {
        const r = await fetch(API + 'transaksi&action=detail&id=' + id).then(res => res.json());
        if (!r.success) return tampilkanToast(r.message, 'error');
        el('areaStruk').innerHTML = renderStrukHTML(
            { no_transaksi: head.no_transaksi, total: head.total, bayar: head.bayar, kembalian: head.kembalian, waktu: head.tanggal, kasir: head.nama_kasir },
            r.data.map(d => ({ nama: d.nama_menu, qty: d.qty, subtotal: d.subtotal }))
        );
        bukaAnimasiEl(el('modalStruk'));
        pasangFocusTrap(el('modalStruk'), tutupStruk);
    } catch {
        tampilkanToast('Gagal memuat detail struk.', 'error');
    }
}

function tutupStruk() {
    tutupAnimasiEl(el('modalStruk'));
    lepasFocusTrap();
}

async function kirimAksiHapus(routeAction, id, judul, pesan, onSukses, teksAksi = 'Ya, Hapus', aksiPositif = false, ekstra = {}) {
    if (!await mintaKonfirmasi(judul, pesan, teksAksi, aksiPositif)) return;
    const body = new FormData();
    body.append('id', id);
    Object.entries(ekstra).forEach(([k, v]) => body.append(k, v));
    try {
        const r = await fetch(API + routeAction, { method: 'POST', body }).then(res => res.json());
        if (r.success) { tampilkanToast(r.message || 'Berhasil diproses!', 'sukses'); onSukses(); }
        else tampilkanToast(r.message, 'error');
    } catch {
        tampilkanToast('Gagal terhubung ke server.', 'error');
    }
}

async function logout() {
    if (!await mintaKonfirmasi('Yakin ingin keluar?', 'Sesi Anda akan diakhiri dan Anda akan kembali ke halaman login.', 'Ya, Keluar')) return;
    try {
        const res = await fetch(API + 'auth&action=logout', { method: 'POST' });
        if (!res.ok) throw new Error();
        location.href = 'login.php';
    } catch {
        tampilkanToast('Logout gagal. Silakan coba lagi.', 'error');
    }
}

// === EVENT BINDING ===
function pasangEventAdmin() {
    el('sidebarBackdrop').addEventListener('click', tutupSidebarMobile);
    el('btnCollapseSidebar').addEventListener('click', toggleSidebarCollapse);
    el('btnTutupSidebarMobile').addEventListener('click', tutupSidebarMobile);
    el('btnMobileMenu').addEventListener('click', bukaSidebarMobile);
    el('btnLogoutAdmin').addEventListener('click', logout);
    document.querySelectorAll('.nav-tab-btn[data-tab]').forEach(b => b.addEventListener('click', () => bukaTab(b.dataset.tab)));

    // Pencarian & filter
    const filterMenu = () => {
        if (state.menu.status !== 'ready') return;
        const q = el('cariMenu').value.toLowerCase().trim();
        const kat = el('filterKategoriAdmin').value;
        renderMenu(state.menu.list.filter(m =>
            (q === '' || m.nama_menu.toLowerCase().includes(q) || (m.nama_kategori || '').toLowerCase().includes(q)) &&
            (kat === '' || String(m.id_kategori) === kat)
        ));
    };
    el('cariMenu').addEventListener('input', filterMenu);
    el('filterKategoriAdmin').addEventListener('change', filterMenu);
    el('cariKategori').addEventListener('input', () => {
        if (state.kategori.status !== 'ready') return;
        const q = el('cariKategori').value.toLowerCase().trim();
        renderKategori(state.kategori.list.filter(k => k.nama_kategori.toLowerCase().includes(q)));
    });
    el('cariRiwayat').addEventListener('input', () => {
        if (state.riwayat.status !== 'ready') return;
        const q = el('cariRiwayat').value.toLowerCase().trim();
        renderRiwayat(state.riwayat.list.filter(r => [r.no_transaksi, r.nama_kasir, r.tanggal, r.status].some(v => String(v).toLowerCase().includes(q))));
    });
    el('cariKasir').addEventListener('input', () => {
        if (state.kasir.status !== 'ready') return;
        const q = el('cariKasir').value.toLowerCase().trim();
        renderKasir(state.kasir.list.filter(k => k.nama.toLowerCase().includes(q) || k.username.toLowerCase().includes(q)));
    });

    // Tombol toolbar & modal
    el('btnTambahMenu').addEventListener('click', () => bukaModalMenu());
    el('btnTambahKategori').addEventListener('click', () => bukaModalKategori());
    el('btnRefreshRiwayat').addEventListener('click', () => muatData('riwayat'));
    el('btnRefreshKasir').addEventListener('click', () => muatData('kasir'));
    el('btnTambahUser').addEventListener('click', () => bukaModalUser());

    el('menuGambar').addEventListener('change', e => previewFotoMenu(e.target));
    el('btnHapusFotoMenu').addEventListener('click', () => {
        el('menuGambar').value = '';
        resetPreviewFoto();
        el('menuHapusGambar').value = '1';
        el('namaFileGambar').innerText = 'Foto akan dihapus saat menu disimpan.';
    });

    el('btnCloseModalMenu').addEventListener('click', tutupModalMenu);
    el('btnBatalModalMenu').addEventListener('click', tutupModalMenu);
    el('btnCloseModalKategori').addEventListener('click', tutupModalKategori);
    el('btnBatalModalKategori').addEventListener('click', tutupModalKategori);
    el('btnTutupStrukAdmin').addEventListener('click', tutupStruk);
    el('btnCetakStrukAdmin').addEventListener('click', () => window.print());
    el('btnBatalKonfirmasi').addEventListener('click', () => tutupKonfirmasi(false));
    el('btnAksiKonfirmasi').addEventListener('click', () => tutupKonfirmasi(true));
    el('btnCloseModalUser').addEventListener('click', tutupModalUser);
    el('btnBatalModalUser').addEventListener('click', tutupModalUser);
    el('btnCloseResetPassword').addEventListener('click', tutupModalResetPassword);
    el('btnBatalResetPassword').addEventListener('click', tutupModalResetPassword);
    el('btnTogglePasswordUser').addEventListener('click', () => {
        const tampil = el('userPassword').type === 'password';
        el('userPassword').type = tampil ? 'text' : 'password';
        el('iconPassword').dataset.icon = tampil ? 'eye-slash' : 'eye';
    });

    // Submit 4 form modal memakai helper kirimAksiForm
    el('formMenu').addEventListener('submit', e => {
        e.preventDefault();
        const aksi = el('menuId').value ? 'update' : 'create';
        kirimAksiForm({
            btn: el('btnSubmitMenu'), btnTeks: el('btnSubmitMenuTeks'), pesanEl: el('pesanMenu'),
            url: API + 'menu&action=' + aksi, body: new FormData(e.target),
            onSukses: r => { tutupModalMenu(); tampilkanToast(r.message || 'Menu berhasil disimpan!', 'sukses'); muatData('menu'); }
        });
    });

    el('formKategori').addEventListener('submit', e => {
        e.preventDefault();
        const id = el('kategoriId').value;
        const body = new FormData();
        body.append('nama_kategori', el('kategoriNama').value.trim());
        if (id) body.append('id', id);
        kirimAksiForm({
            btn: el('btnSubmitKategori'), btnTeks: el('btnSubmitKategoriTeks'), pesanEl: el('pesanKategori'),
            url: API + 'kategori&action=' + (id ? 'update' : 'create'), body,
            onSukses: r => { tutupModalKategori(); tampilkanToast(r.message || 'Kategori berhasil disimpan!', 'sukses'); muatData('kategori'); muatData('menu'); }
        });
    });

    el('formUser').addEventListener('submit', e => {
        e.preventDefault();
        const id = el('userId').value;
        const body = new FormData();
        body.append('nama', el('userNama').value.trim());
        body.append('username', el('userUsername').value.trim());
        body.append('role', el('userRole').value);
        if (id) body.append('id', id);
        else body.append('password', el('userPassword').value);
        kirimAksiForm({
            btn: el('btnSubmitUser'), btnTeks: el('btnSubmitUserTeks'), pesanEl: el('pesanUser'),
            url: API + 'user&action=' + (id ? 'update' : 'create'), body,
            onSukses: r => { tutupModalUser(); tampilkanToast(r.message, 'sukses'); muatData('kasir'); }
        });
    });

    el('formResetPassword').addEventListener('submit', e => {
        e.preventDefault();
        const body = new FormData();
        body.append('id', el('resetPasswordUserId').value);
        body.append('new_password', el('resetNewPassword').value);
        kirimAksiForm({
            btn: el('btnResetPassword'), btnTeks: el('btnResetPasswordTeks'), pesanEl: el('pesanResetPassword'),
            url: API + 'user&action=reset-password', body, teksLoading: 'Mereset...',
            onSukses: r => { tutupModalResetPassword(); tampilkanToast(r.message, 'sukses'); }
        });
    });

    // Delegasi aksi baris tabel & retry error
    const tabelMenu = el('tabelMenu');
    tabelMenu.addEventListener('click', e => {
        if (e.target.closest('button[data-retry]')) return muatData('menu');
        const btn = e.target.closest('button[data-menu-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        const m = state.menu.list.find(x => x.id == id);
        if (btn.dataset.menuAction === 'edit') bukaModalMenu(id);
        else kirimAksiHapus('menu&action=delete', id, 'Hapus Menu?', `Yakin ingin menghapus "${m?.nama_menu || 'menu ini'}"? Tindakan ini tidak dapat dibatalkan.`, () => muatData('menu'));
    });
    pasangFallbackGambar(tabelMenu);

    el('tabelKategori').addEventListener('click', e => {
        if (e.target.closest('button[data-retry]')) return muatData('kategori');
        const btn = e.target.closest('button[data-kat-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        const k = state.kategori.list.find(x => x.id == id);
        if (btn.dataset.katAction === 'edit') bukaModalKategori(id);
        else kirimAksiHapus('kategori&action=delete', id, 'Hapus Kategori?', `Yakin ingin menghapus kategori "${k?.nama_kategori || 'ini'}"? Kategori yang berisi menu tidak bisa dihapus.`, () => { muatData('kategori'); muatData('menu'); });
    });

    el('tabelRiwayat').addEventListener('click', e => {
        if (e.target.closest('button[data-retry]')) return muatData('riwayat');
        const btn = e.target.closest('button[data-struk-id]');
        if (btn) bukaStruk(Number(btn.dataset.strukId));
    });

    el('tabelKasir').addEventListener('click', e => {
        if (e.target.closest('button[data-retry]')) return muatData('kasir');
        const btn = e.target.closest('button[data-user-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        const u = state.kasir.list.find(x => x.id == id);
        const act = btn.dataset.userAction;
        if (act === 'edit') bukaModalUser(id);
        else if (act === 'reset') bukaResetPassword(id);
        else if (act === 'toggle') {
            const next = Number(btn.dataset.nextStatus);
            kirimAksiHapus(
                'user&action=toggle', id,
                next ? 'Aktifkan Kasir?' : 'Nonaktifkan Kasir?',
                next ? `Kasir "${u?.nama || ''}" akan bisa login lagi.` : `Kasir "${u?.nama || ''}" tidak bisa login sampai diaktifkan lagi.`,
                () => muatData('kasir'),
                next ? 'Ya, Aktifkan' : 'Ya, Nonaktifkan',
                next === 1,
                { is_active: next }
            );
        } else if (act === 'delete') {
            kirimAksiHapus('user&action=delete', id, 'Hapus User?', `Yakin ingin menghapus "${u?.nama || 'user ini'}"? User yang memiliki transaksi tidak bisa dihapus.`, () => muatData('kasir'));
        }
    });

    pasangKlikBackdrop([
        ['modalMenu', tutupModalMenu],
        ['modalKategori', tutupModalKategori],
        ['modalStruk', tutupStruk],
        ['modalKonfirmasi', () => tutupKonfirmasi(false)],
        ['modalUser', tutupModalUser],
        ['modalResetPassword', tutupModalResetPassword]
    ]);
}

pasangEventAdmin();
bukaTab('menu');
muatData('menu');
muatData('kategori');
muatData('riwayat');
