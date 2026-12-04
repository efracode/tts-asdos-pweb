// Logika halaman kasir: katalog bergambar, keranjang, pembayaran, riwayat, dan struk.

const NAMA_KASIR = document.body.dataset.namaKasir || 'Kasir';

let listMenu = [];
let listKategori = [];
let listRiwayatKasir = [];
let keranjang = [];
let filterKategoriDipilih = null;
let statusKatalog = 'loading';
let pesanErrorKatalog = '';
let konfirmasiLogoutSelesai = null;

const KATEGORI_AKSEN = [
    { tileBg: 'bg-orange-50', tileText: 'text-orange-800', stripe: 'border-t-orange-700', tagBg: 'bg-orange-100 text-orange-900' },
    { tileBg: 'bg-slate-100', tileText: 'text-slate-800', stripe: 'border-t-slate-800', tagBg: 'bg-slate-200 text-slate-800' },
    { tileBg: 'bg-amber-50', tileText: 'text-amber-900', stripe: 'border-t-amber-700', tagBg: 'bg-amber-100 text-amber-900' },
    { tileBg: 'bg-emerald-50', tileText: 'text-emerald-800', stripe: 'border-t-emerald-700', tagBg: 'bg-emerald-100 text-emerald-900' }
];

const gayaKategori = idKat => {
    const idx = listKategori.findIndex(k => k.id == idKat);
    return KATEGORI_AKSEN[idx >= 0 ? idx % KATEGORI_AKSEN.length : 0];
};
const totalBelanja = () => keranjang.reduce((sum, k) => sum + (k.harga * k.qty), 0);
const totalItemQty = () => keranjang.reduce((sum, k) => sum + k.qty, 0);

// === KATALOG MENU & KATEGORI ===
async function ambilData() {
    statusKatalog = 'loading';
    pesanErrorKatalog = '';
    renderMenu();

    try {
        const [resKat, resMenu] = await Promise.all([
            fetch(API + 'kategori&action=list'),
            fetch(API + 'menu&action=list')
        ]);
        const [kat, menu] = await Promise.all([resKat.json(), resMenu.json()]);
        if (!resKat.ok || !resMenu.ok || !kat.success || !menu.success) {
            throw new Error(menu.message || kat.message || 'Gagal memuat katalog menu.');
        }
        listKategori = kat.data || [];
        listMenu = menu.data || [];
        statusKatalog = 'ready';
        renderFilterKategori();
        renderMenu();
    } catch (err) {
        statusKatalog = 'error';
        pesanErrorKatalog = err.message || 'Gagal terhubung ke server saat memuat menu.';
        renderMenu();
        tampilkanToast(pesanErrorKatalog, 'error');
    }
}

function renderFilterKategori() {
    const hitung = {};
    listMenu.forEach(m => { hitung[m.id_kategori] = (hitung[m.id_kategori] || 0) + 1; });

    const tombol = [
        { id: '', nama_kategori: 'Semua Menu', jumlah: listMenu.length },
        ...listKategori.map(k => ({ ...k, jumlah: hitung[k.id] || 0 }))
    ];

    el('filterKategori').innerHTML = tombol.map(k => {
        const aktif = (filterKategoriDipilih === null && k.id === '')
            || (filterKategoriDipilih !== null && String(filterKategoriDipilih) === String(k.id));
        return `
        <button type="button" data-kat-id="${escapeHTML(k.id)}" aria-pressed="${aktif}"
            class="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 ${aktif
                ? 'bg-orange-700 text-white'
                : 'bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-300'}">
            <span>${escapeHTML(k.nama_kategori)}</span>
            <span class="tabular-nums px-1.5 py-0.5 rounded text-[11px] ${aktif ? 'bg-orange-800 text-white' : 'bg-white text-slate-700 border border-slate-300'}">${k.jumlah}</span>
        </button>`;
    }).join('');
}

function pilihKategori(id) {
    filterKategoriDipilih = id === '' ? null : Number(id);
    renderFilterKategori();
    renderMenu();
}

function resetFilterMenu() {
    filterKategoriDipilih = null;
    el('cariMenu').value = '';
    el('btnClearSearch').classList.add('hidden');
    renderFilterKategori();
    renderMenu();
}

function renderMenu() {
    const grid = el('gridMenu');

    if (statusKatalog === 'loading') {
        grid.innerHTML = `
            <div class="col-span-full py-16 text-center bg-white rounded-xl border border-slate-200 p-6">
                <span class="app-icon text-3xl text-orange-700 is-spinning block mx-auto mb-3" data-icon="spinner" aria-hidden="true"></span>
                <p class="text-sm font-bold text-slate-900">Memuat daftar menu...</p>
                <p class="text-xs text-slate-600 mt-1">Mengambil data produk dan ketersediaan stok terbaru.</p>
            </div>`;
        return;
    }

    if (statusKatalog === 'error') {
        grid.innerHTML = `
            <div class="col-span-full py-12 text-center bg-rose-50 rounded-xl border border-rose-300 p-6">
                <span class="app-icon text-3xl text-rose-700 block mx-auto mb-2" data-icon="error-circle" aria-hidden="true"></span>
                <p class="text-sm font-extrabold text-rose-900">Gagal Memuat Menu</p>
                <p class="text-xs text-rose-800 mt-1 mb-4">${escapeHTML(pesanErrorKatalog)}</p>
                <button type="button" data-action="reload-menu" class="min-h-[44px] px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold">Muat Ulang Menu</button>
            </div>`;
        return;
    }

    const q = el('cariMenu').value.toLowerCase().trim();
    const data = listMenu.filter(m =>
        (filterKategoriDipilih === null || m.id_kategori == filterKategoriDipilih) &&
        (q === '' || m.nama_menu.toLowerCase().includes(q) || (m.nama_kategori || '').toLowerCase().includes(q))
    );

    if (!data.length) {
        const kosong = listMenu.length === 0;
        grid.innerHTML = `
            <div class="col-span-full py-14 text-center bg-white rounded-xl border border-slate-200 p-6">
                <span class="app-icon text-4xl text-slate-500 block mx-auto mb-2" data-icon="utensils" aria-hidden="true"></span>
                <p class="text-sm font-extrabold text-slate-900">${kosong ? 'Belum ada menu tersedia' : 'Menu tidak ditemukan'}</p>
                <p class="text-xs text-slate-600 mt-1 mb-4">
                    ${kosong ? 'Minta Admin menambahkan menu terlebih dahulu di halaman Backoffice.' : 'Tidak ada menu yang sesuai dengan kata kunci atau kategori yang dipilih.'}
                </p>
                ${kosong ? '' : '<button type="button" data-action="reset-filter" class="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-black text-white text-xs font-bold">Tampilkan Semua Menu</button>'}
            </div>`;
        return;
    }

    grid.innerHTML = data.map(m => {
        const habis = Number(m.stok) <= 0;
        const tipis = !habis && Number(m.stok) <= 5;
        const qtyDipilih = keranjang.find(k => k.id == m.id)?.qty || 0;
        const aksen = gayaKategori(m.id_kategori);
        const stokClass = habis ? 'bg-rose-700 text-white' : (tipis ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-slate-900 text-white');
        const stokTeks = habis ? 'Habis' : (tipis ? `Sisa ${m.stok}` : `Stok ${m.stok}`);

        return `
        <button type="button" data-menu-id="${m.id}" ${habis ? 'disabled' : ''}
            class="bg-white rounded-xl text-left border ${qtyDipilih ? 'border-orange-700 ring-1 ring-orange-700' : 'border-slate-200'} border-t-4 ${aksen.stripe} hover:border-orange-700 active:bg-slate-50 transition-colors flex flex-col justify-between group disabled:opacity-55 relative overflow-hidden">
            <div class="relative w-full aspect-[16/10] bg-slate-100 border-b border-slate-200 overflow-hidden">
                ${m.gambar ? `
                    <img src="${escapeHTML(m.gambar)}" alt="${escapeHTML(m.nama_menu)}" width="320" height="200" loading="lazy" class="w-full h-full object-cover">
                    <div class="hidden w-full h-full ${aksen.tileBg} flex items-center justify-center">
                        <span class="text-2xl font-extrabold tracking-tight ${aksen.tileText}">${escapeHTML(inisialMenu(m.nama_menu))}</span>
                    </div>
                ` : `
                    <div class="w-full h-full ${aksen.tileBg} flex items-center justify-center px-2">
                        <span class="text-2xl font-extrabold tracking-tight ${aksen.tileText}">${escapeHTML(inisialMenu(m.nama_menu))}</span>
                    </div>
                `}
                <span class="absolute top-2 left-2 px-2 py-0.5 rounded text-[11px] font-bold tabular-nums ${stokClass}">${stokTeks}</span>
                ${qtyDipilih ? `<span class="absolute top-2 right-2 px-2 py-0.5 rounded bg-orange-700 text-white text-xs font-extrabold tabular-nums">${qtyDipilih}x</span>` : ''}
            </div>
            <div class="p-3 flex-1 flex flex-col justify-between w-full">
                <div>
                    <span class="inline-block px-2 py-0.5 rounded text-[11px] font-bold ${aksen.tagBg} mb-1.5">${escapeHTML(m.nama_kategori || 'Menu')}</span>
                    <p class="font-bold text-sm text-slate-900 group-hover:text-orange-700 leading-snug line-clamp-2">${escapeHTML(m.nama_menu)}</p>
                </div>
                <div class="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-slate-100">
                    <span class="text-sm font-extrabold text-orange-700 tabular-nums">${rupiah(m.harga)}</span>
                    <span class="w-8 h-8 rounded-lg bg-slate-100 text-slate-800 group-hover:bg-orange-700 group-hover:text-white flex items-center justify-center text-xs transition-colors shrink-0" aria-hidden="true">
                        <span class="app-icon" data-icon="plus"></span>
                    </span>
                </div>
            </div>
        </button>`;
    }).join('');
}

// === KERANJANG & DRAWER MOBILE ===
function tambahKeranjang(id) {
    const menu = listMenu.find(m => m.id == id);
    if (!menu) return;
    const item = keranjang.find(k => k.id == id);
    if ((item?.qty || 0) >= Number(menu.stok)) {
        tampilkanToast(`Stok untuk "${menu.nama_menu}" tidak mencukupi (sisa ${menu.stok}).`, 'error');
        return;
    }
    if (item) item.qty++;
    else keranjang.push({ id: menu.id, nama: menu.nama_menu, harga: Number(menu.harga), stok: Number(menu.stok), gambar: menu.gambar || null, qty: 1 });
    renderKeranjang();
    renderMenu();
}

function ubahQty(id, delta) {
    const item = keranjang.find(k => k.id == id);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) keranjang = keranjang.filter(k => k.id != id);
    else if (item.qty > item.stok) {
        item.qty = item.stok;
        tampilkanToast('Jumlah pesanan melebihi stok yang tersedia.', 'error');
    }
    renderKeranjang();
    renderMenu();
}

function renderKeranjang() {
    const kosong = !keranjang.length;
    el('tombolBayar').disabled = kosong;
    el('btnResetKeranjang').disabled = kosong;

    el('isiKeranjang').innerHTML = kosong
        ? `<div class="py-12 text-center text-slate-600">
                <span class="app-icon text-3xl mb-2 opacity-60 block" data-icon="basket" aria-hidden="true"></span>
                <p class="text-sm font-bold text-slate-800">Keranjang masih kosong</p>
                <p class="text-xs text-slate-600 mt-1">Ketuk kartu menu untuk menambahkan pesanan.</p>
           </div>`
        : keranjang.map(k => `
            <div class="flex items-center justify-between gap-2.5 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                <div class="w-10 h-10 rounded-md overflow-hidden border border-slate-200 bg-white shrink-0 flex items-center justify-center">
                    ${k.gambar
                        ? `<img src="${escapeHTML(k.gambar)}" alt="" width="40" height="40" class="w-10 h-10 object-cover"><span class="hidden text-xs font-extrabold text-slate-700">${escapeHTML(inisialMenu(k.nama))}</span>`
                        : `<span class="text-xs font-extrabold text-slate-700">${escapeHTML(inisialMenu(k.nama))}</span>`}
                </div>
                <div class="min-w-0 flex-1">
                    <p class="text-xs font-extrabold text-slate-900 truncate">${escapeHTML(k.nama)}</p>
                    <p class="text-xs text-slate-600 tabular-nums">${rupiah(k.harga)} &times; ${k.qty} = <span class="font-bold text-slate-900">${rupiah(k.harga * k.qty)}</span></p>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" data-cart-action="dec" data-id="${k.id}" aria-label="Kurangi jumlah ${escapeHTML(k.nama)}" class="w-11 h-11 rounded-md bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 flex items-center justify-center text-sm font-bold">-</button>
                    <span class="text-xs font-extrabold w-6 text-center text-slate-900 tabular-nums">${k.qty}</span>
                    <button type="button" data-cart-action="inc" data-id="${k.id}" aria-label="Tambah jumlah ${escapeHTML(k.nama)}" class="w-11 h-11 rounded-md bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 flex items-center justify-center text-sm font-bold">+</button>
                    <button type="button" data-cart-action="del" data-id="${k.id}" aria-label="Hapus ${escapeHTML(k.nama)} dari pesanan" class="w-11 h-11 rounded-md text-rose-700 hover:bg-rose-50 flex items-center justify-center text-xs"><span class="app-icon" data-icon="trash" aria-hidden="true"></span></button>
                </div>
            </div>`).join('');

    const jml = totalItemQty();
    const ttl = totalBelanja();
    el('totalItemCount').innerText = jml + ' item';
    el('totalBelanja').innerText = rupiah(ttl);
    el('mobileCartCount').innerText = jml + ' item dipilih';
    el('mobileCartTotal').innerText = rupiah(ttl);
}

function bukaKeranjangMobile() {
    el('panelKeranjang').classList.add('flex');
    bukaAnimasiEl(el('mobileCartBackdrop'));
    bukaAnimasiEl(el('panelKeranjang'));
    pasangFocusTrap(el('panelKeranjang'), tutupKeranjangMobile);
}

function tutupKeranjangMobile() {
    tutupAnimasiEl(el('mobileCartBackdrop'));
    tutupAnimasiEl(el('panelKeranjang'), () => el('panelKeranjang').classList.remove('flex'));
    lepasFocusTrap();
}

// === PEMBAYARAN, STRUK & RIWAYAT ===
function bukaBayar() {
    if (!keranjang.length) return;
    if (window.innerWidth < 1024) {
        el('mobileCartBackdrop').classList.remove('is-open');
        el('mobileCartBackdrop').classList.add('hidden');
        el('panelKeranjang').classList.remove('is-open', 'flex');
        el('panelKeranjang').classList.add('hidden');
    }
    el('inputBayar').value = '';
    el('infoTotal').innerText = rupiah(totalBelanja());
    hitungKembalian();
    bukaAnimasiEl(el('modalBayar'));
    pasangFocusTrap(el('modalBayar'), tutupBayar, el('inputBayar'));
}

function tutupBayar() {
    tutupAnimasiEl(el('modalBayar'));
    lepasFocusTrap();
}

function hitungKembalian() {
    const bayar = Number(el('inputBayar').value) || 0;
    const selisih = bayar - totalBelanja();
    const info = el('infoKembalian');
    const status = el('statusKembalianTeks');

    if (bayar <= 0) {
        info.innerText = 'Rp 0';
        info.className = 'text-lg font-extrabold text-slate-900 tabular-nums';
        status.innerText = 'Masukkan uang pembayaran';
        status.className = 'text-xs text-slate-600';
    } else if (selisih < 0) {
        info.innerText = 'Kurang ' + rupiah(Math.abs(selisih));
        info.className = 'text-lg font-extrabold text-rose-700 tabular-nums';
        status.innerText = 'Uang bayar belum mencukupi';
        status.className = 'text-xs text-rose-700 font-bold';
    } else {
        info.innerText = selisih === 0 ? 'Uang Pas' : rupiah(selisih);
        info.className = 'text-lg font-extrabold text-emerald-700 tabular-nums';
        status.innerText = selisih === 0 ? 'Tidak ada kembalian' : 'Kembalian yang harus diberikan';
        status.className = 'text-xs text-emerald-700 font-bold';
    }
}

async function prosesBayar() {
    const bayar = Number(el('inputBayar').value) || 0;
    if (bayar < totalBelanja()) {
        tampilkanToast('Uang pembayaran masih kurang dari total belanja!', 'error');
        el('inputBayar').focus();
        return;
    }

    const btn = el('btnProsesBayar');
    const btnTeks = el('btnProsesBayarTeks');
    btn.disabled = true;
    const teksAwal = btnTeks.innerText;
    btnTeks.innerHTML = '<span class="app-icon mr-1.5 is-spinning" data-icon="spinner" aria-hidden="true"></span>Menyimpan...';

    const body = new FormData();
    body.append('bayar', bayar);
    body.append('items', JSON.stringify(keranjang.map(k => ({ id_menu: k.id, harga: k.harga, qty: k.qty }))));

    try {
        const res = await fetch(API + 'transaksi&action=simpan', { method: 'POST', body });
        const hasil = await res.json();
        if (hasil.success) {
            const itemStruk = keranjang.map(k => ({ ...k }));
            tutupBayar();
            tampilkanStruk({
                no_transaksi: hasil.data.no_transaksi,
                total: hasil.data.total,
                bayar,
                kembalian: hasil.data.kembalian,
                waktu: new Date().toLocaleString('id-ID'),
                kasir: NAMA_KASIR
            }, itemStruk);
            tampilkanToast('Transaksi berhasil disimpan!', 'sukses');
            keranjang = [];
            renderKeranjang();
            ambilData();
        } else {
            tampilkanToast(hasil.message || 'Gagal menyimpan transaksi.', 'error');
        }
    } catch {
        tampilkanToast('Terjadi kesalahan jaringan saat checkout.', 'error');
    } finally {
        btn.disabled = false;
        btnTeks.innerText = teksAwal;
    }
}

function tampilkanStruk(head, itemBeli) {
    el('areaStruk').innerHTML = renderStrukHTML(head, itemBeli, 'Terima kasih atas kunjungan Anda!');
    bukaAnimasiEl(el('modalStruk'));
    pasangFocusTrap(el('modalStruk'), tutupStruk);
}

function tutupStruk() {
    tutupAnimasiEl(el('modalStruk'));
    lepasFocusTrap();
}

async function bukaRiwayatKasir() {
    const isi = el('isiRiwayatKasir');
    isi.innerHTML = `<div class="py-10 text-center"><span class="app-icon text-2xl text-orange-700 is-spinning block mx-auto mb-2" data-icon="spinner" aria-hidden="true"></span><p class="text-xs font-bold text-slate-700">Memuat riwayat transaksi...</p></div>`;
    bukaAnimasiEl(el('modalRiwayatKasir'));
    pasangFocusTrap(el('modalRiwayatKasir'), tutupRiwayatKasir);

    try {
        const res = await fetch(API + 'transaksi&action=riwayat&limit=20');
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.message || 'Gagal memuat riwayat.');
        listRiwayatKasir = json.data || [];

        isi.innerHTML = !listRiwayatKasir.length
            ? `<div class="py-10 text-center text-slate-600"><span class="app-icon text-3xl mb-2 block opacity-60" data-icon="receipt" aria-hidden="true"></span><p class="text-sm font-bold text-slate-900">Belum ada transaksi tercatat</p></div>`
            : `<div class="divide-y divide-slate-200">${listRiwayatKasir.map(t => `
                <div class="py-3 flex items-center justify-between gap-3">
                    <div class="min-w-0">
                        <p class="text-xs font-mono font-extrabold text-slate-900">${escapeHTML(t.no_transaksi)}</p>
                        <p class="text-xs text-slate-600">${escapeHTML(t.tanggal)} &bull; ${escapeHTML(t.nama_kasir)}</p>
                    </div>
                    <div class="flex items-center gap-3 shrink-0">
                        <span class="text-sm font-extrabold text-slate-900 tabular-nums">${rupiah(t.total)}</span>
                        <button type="button" data-riwayat-id="${t.id}" class="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-800">Struk</button>
                    </div>
                </div>`).join('')}</div>`;
    } catch (err) {
        isi.innerHTML = `<div class="py-8 text-center bg-rose-50 border border-rose-300 rounded-lg p-4"><p class="text-xs font-bold text-rose-800 mb-3">${escapeHTML(err.message || 'Gagal memuat riwayat transaksi.')}</p><button type="button" data-action="reload-riwayat" class="min-h-[44px] px-4 py-2 rounded-lg bg-rose-700 text-white text-xs font-bold">Coba Lagi</button></div>`;
    }
}

function tutupRiwayatKasir() {
    tutupAnimasiEl(el('modalRiwayatKasir'));
    lepasFocusTrap();
}

async function cetakUlangDariKasir(id) {
    const head = listRiwayatKasir.find(t => t.id == id);
    if (!head) return;
    try {
        const res = await fetch(API + 'transaksi&action=detail&id=' + head.id);
        const json = await res.json();
        if (!res.ok || !json.success) return tampilkanToast(json.message || 'Gagal memuat detail struk.', 'error');
        tutupRiwayatKasir();
        setTimeout(() => tampilkanStruk(
            { no_transaksi: head.no_transaksi, total: head.total, bayar: head.bayar, kembalian: head.kembalian, waktu: head.tanggal, kasir: head.nama_kasir },
            json.data.map(d => ({ nama: d.nama_menu, harga: d.harga, qty: d.qty, subtotal: d.subtotal }))
        ), 230);
    } catch {
        tampilkanToast('Gagal memuat detail struk.', 'error');
    }
}

// === LOGOUT ===
function tutupKonfirmasiLogout(jadiLogout) {
    tutupAnimasiEl(el('modalKonfirmasiLogout'));
    lepasFocusTrap();
    if (konfirmasiLogoutSelesai) {
        konfirmasiLogoutSelesai(jadiLogout);
        konfirmasiLogoutSelesai = null;
    }
}

async function logout() {
    bukaAnimasiEl(el('modalKonfirmasiLogout'));
    pasangFocusTrap(el('modalKonfirmasiLogout'), () => tutupKonfirmasiLogout(false));
    const yakin = await new Promise(resolve => { konfirmasiLogoutSelesai = resolve; });
    if (!yakin) return;
    try {
        const res = await fetch(API + 'auth&action=logout', { method: 'POST' });
        if (!res.ok) throw new Error();
        location.href = 'login.php';
    } catch {
        tampilkanToast('Logout gagal. Silakan coba lagi.', 'error');
    }
}

// === EVENT BINDING ===
function pasangEventKasir() {
    el('btnRiwayatKasir').addEventListener('click', bukaRiwayatKasir);
    el('btnLogoutKasir').addEventListener('click', logout);
    el('btnMuatUlangMenu').addEventListener('click', ambilData);
    el('cariMenu').addEventListener('input', () => {
        el('btnClearSearch').classList.toggle('hidden', el('cariMenu').value.trim() === '');
        renderMenu();
    });
    el('btnClearSearch').addEventListener('click', () => {
        el('cariMenu').value = '';
        el('btnClearSearch').classList.add('hidden');
        el('cariMenu').focus();
        renderMenu();
    });

    el('btnResetKeranjang').addEventListener('click', () => {
        if (!keranjang.length) return;
        keranjang = [];
        renderKeranjang();
        renderMenu();
        tampilkanToast('Keranjang telah dikosongkan.', 'info');
    });
    el('btnTutupKeranjangMobile').addEventListener('click', tutupKeranjangMobile);
    el('mobileCartBackdrop').addEventListener('click', tutupKeranjangMobile);
    el('btnBukaKeranjangMobile').addEventListener('click', bukaKeranjangMobile);
    el('tombolBayar').addEventListener('click', bukaBayar);

    el('btnCloseModalBayar').addEventListener('click', tutupBayar);
    el('btnBatalBayar').addEventListener('click', tutupBayar);
    el('btnProsesBayar').addEventListener('click', prosesBayar);
    el('inputBayar').addEventListener('input', hitungKembalian);
    el('btnNominalPas').addEventListener('click', () => { el('inputBayar').value = totalBelanja(); hitungKembalian(); });
    document.querySelectorAll('.btn-nominal-set').forEach(b => b.addEventListener('click', () => { el('inputBayar').value = Number(b.dataset.nominalSet); hitungKembalian(); }));
    document.querySelectorAll('.btn-nominal-add').forEach(b => b.addEventListener('click', () => { el('inputBayar').value = (Number(el('inputBayar').value) || 0) + Number(b.dataset.nominalAdd); hitungKembalian(); }));

    el('btnCloseRiwayatKasir').addEventListener('click', tutupRiwayatKasir);
    el('btnBatalLogoutKasir').addEventListener('click', () => tutupKonfirmasiLogout(false));
    el('btnYaLogoutKasir').addEventListener('click', () => tutupKonfirmasiLogout(true));
    el('btnTutupStrukKasir').addEventListener('click', tutupStruk);
    el('btnCetakStrukKasir').addEventListener('click', () => window.print());

    el('filterKategori').addEventListener('click', e => {
        const btn = e.target.closest('button[data-kat-id]');
        if (btn) pilihKategori(btn.dataset.katId);
    });

    const grid = el('gridMenu');
    grid.addEventListener('click', e => {
        if (e.target.closest('button[data-action="reload-menu"]')) return ambilData();
        if (e.target.closest('button[data-action="reset-filter"]')) return resetFilterMenu();
        const card = e.target.closest('button[data-menu-id]');
        if (card) tambahKeranjang(Number(card.dataset.menuId));
    });
    pasangFallbackGambar(grid);

    const isiKeranjang = el('isiKeranjang');
    isiKeranjang.addEventListener('click', e => {
        const btn = e.target.closest('button[data-cart-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        if (btn.dataset.cartAction === 'dec') ubahQty(id, -1);
        else if (btn.dataset.cartAction === 'inc') ubahQty(id, 1);
        else if (btn.dataset.cartAction === 'del') { keranjang = keranjang.filter(k => k.id != id); renderKeranjang(); renderMenu(); }
    });
    pasangFallbackGambar(isiKeranjang);

    el('isiRiwayatKasir').addEventListener('click', e => {
        if (e.target.closest('button[data-action="reload-riwayat"]')) return bukaRiwayatKasir();
        const btn = e.target.closest('button[data-riwayat-id]');
        if (btn) cetakUlangDariKasir(Number(btn.dataset.riwayatId));
    });

    pasangKlikBackdrop([
        ['modalBayar', tutupBayar],
        ['modalRiwayatKasir', tutupRiwayatKasir],
        ['modalStruk', tutupStruk],
        ['modalKonfirmasiLogout', () => tutupKonfirmasiLogout(false)]
    ]);

    document.addEventListener('keydown', e => {
        if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
            const terbuka = ['modalBayar', 'modalStruk', 'modalRiwayatKasir', 'modalKonfirmasiLogout'].some(id => !el(id).classList.contains('hidden'));
            if (!terbuka) { e.preventDefault(); el('cariMenu').focus(); }
        }
    });
}

pasangEventKasir();
ambilData();
renderKeranjang();
