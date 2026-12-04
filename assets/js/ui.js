// Helper bersama untuk halaman kasir dan admin: format, toast, animasi dialog, focus trap, struk, dan form POST.

const API = 'index.php?route=';
const el = id => document.getElementById(id);
const rupiah = n => 'Rp ' + Number(n).toLocaleString('id-ID');

function escapeHTML(teks) {
    return String(teks).replace(/[&<>"']/g, k => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[k]);
}

function inisialMenu(nama) {
    const kata = String(nama || 'M').trim().split(/\s+/);
    return kata.length >= 2
        ? (kata[0][0] + kata[1][0]).toUpperCase()
        : String(nama || 'MN').slice(0, 2).toUpperCase();
}

function formatUkuranFile(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

// Notifikasi toast
function tampilkanToast(pesan, tipe = 'sukses') {
    const container = el('toastContainer');
    if (!container) return;
    const cfg = {
        sukses: { bg: 'bg-emerald-700 text-white border-emerald-800', icon: 'check-circle' },
        error:  { bg: 'bg-rose-700 text-white border-rose-800', icon: 'error-circle' },
        info:   { bg: 'bg-slate-900 text-white border-slate-800', icon: 'info-circle' }
    }[tipe] || { bg: 'bg-slate-900 text-white border-slate-800', icon: 'info-circle' };

    const toast = document.createElement('div');
    toast.className = `pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg ${cfg.bg} border text-xs font-semibold pos-enter min-w-[260px] max-w-sm`;
    toast.innerHTML = `
        <span class="app-icon text-base shrink-0" data-icon="${cfg.icon}" aria-hidden="true"></span>
        <span class="flex-1">${escapeHTML(pesan)}</span>
        <button type="button" data-toast-close aria-label="Tutup notifikasi" class="opacity-85 hover:opacity-100 text-base leading-none px-1">&times;</button>
    `;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.2s ease';
        setTimeout(() => toast.remove(), 220);
    }, 3500);
}

// Animasi buka & tutup modal / sheet / backdrop
const timerTutupEl = new WeakMap();

function bukaAnimasiEl(target) {
    const t = timerTutupEl.get(target);
    if (t) {
        clearTimeout(t);
        timerTutupEl.delete(target);
    }
    target.classList.remove('hidden');
    requestAnimationFrame(() => requestAnimationFrame(() => target.classList.add('is-open')));
}

function tutupAnimasiEl(target, onSelesai = null) {
    const t = timerTutupEl.get(target);
    if (t) clearTimeout(t);
    target.classList.remove('is-open');
    const jeda = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220;
    timerTutupEl.set(target, setTimeout(() => {
        target.classList.add('hidden');
        timerTutupEl.delete(target);
        if (onSelesai) onSelesai();
    }, jeda));
}

// Focus trap aksesibel + tutup via Escape
let releaseFocusTrapAktif = null;
let elemenPemanggilDialog = null;

function pasangFocusTrap(modal, onClose, initialFocusEl = null) {
    if (releaseFocusTrapAktif) releaseFocusTrapAktif();
    elemenPemanggilDialog = document.activeElement;

    const getFocusable = () => [...modal.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )].filter(n => n.offsetParent !== null || modal.contains(n));

    function onKeydown(e) {
        if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
            return;
        }
        if (e.key !== 'Tab') return;
        const list = getFocusable();
        if (!list.length) return;
        if (e.shiftKey && document.activeElement === list[0]) {
            e.preventDefault();
            list[list.length - 1].focus();
        } else if (!e.shiftKey && document.activeElement === list[list.length - 1]) {
            e.preventDefault();
            list[0].focus();
        }
    }

    modal.addEventListener('keydown', onKeydown);
    setTimeout(() => {
        const target = initialFocusEl || getFocusable()[0];
        if (target) target.focus();
    }, 30);

    releaseFocusTrapAktif = () => {
        modal.removeEventListener('keydown', onKeydown);
        if (elemenPemanggilDialog?.focus) elemenPemanggilDialog.focus();
        elemenPemanggilDialog = null;
        releaseFocusTrapAktif = null;
    };
}

function lepasFocusTrap() {
    if (releaseFocusTrapAktif) releaseFocusTrapAktif();
}

// Template HTML struk thermal 80mm (dipakai bersama kasir & admin)
function renderStrukHTML(head, items, catatanBawah = '') {
    const rows = items.map(k => `
        <div class="flex justify-between text-xs py-1 gap-2">
            <span>${escapeHTML(k.nama)} <span class="text-slate-600">x${k.qty}</span></span>
            <span class="font-bold tabular-nums shrink-0">${rupiah(k.subtotal ?? k.harga * k.qty)}</span>
        </div>`).join('');

    return `
        <div class="text-center border-b border-dashed border-slate-300 pb-3 mb-3">
            <div class="w-8 h-8 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center mx-auto mb-1 text-sm font-bold">
                <span class="app-icon" data-icon="utensils" aria-hidden="true"></span>
            </div>
            <p class="font-extrabold text-slate-900 text-sm tracking-tight">KASIR RESTORAN</p>
            <p class="text-xs text-slate-700 font-mono mt-0.5">${escapeHTML(head.no_transaksi)}</p>
            <p class="text-[11px] text-slate-600 mt-0.5">${escapeHTML(head.waktu)} &bull; Kasir: ${escapeHTML(head.kasir)}</p>
        </div>
        <div class="divide-y divide-dashed divide-slate-200">${rows}</div>
        <div class="border-t border-dashed border-slate-300 mt-3 pt-3 text-xs space-y-1.5 font-medium">
            <div class="flex justify-between font-extrabold text-sm text-slate-900"><span>Total Belanja</span><span class="tabular-nums">${rupiah(head.total)}</span></div>
            <div class="flex justify-between text-slate-700"><span>Tunai Diterima</span><span class="tabular-nums">${rupiah(head.bayar)}</span></div>
            <div class="flex justify-between text-emerald-700 font-bold"><span>Kembalian</span><span class="tabular-nums">${rupiah(head.kembalian)}</span></div>
        </div>
        ${catatanBawah ? `<p class="text-center text-[11px] text-slate-600 mt-4 italic">${escapeHTML(catatanBawah)}</p>` : ''}`;
}

// Helper submit form POST dengan state loading, pesan error modal, dan toast
async function kirimAksiForm({ btn, btnTeks, pesanEl, url, body, teksLoading = 'Menyimpan...', onSukses }) {
    pesanEl.classList.add('hidden');
    btn.disabled = true;
    const teksAwal = btnTeks.innerText;
    btnTeks.innerHTML = `<span class="app-icon mr-1 is-spinning" data-icon="spinner" aria-hidden="true"></span>${escapeHTML(teksLoading)}`;

    try {
        const res = await fetch(url, { method: 'POST', body });
        const hasil = await res.json();
        if (hasil.success) {
            onSukses(hasil);
        } else {
            pesanEl.innerText = hasil.message || 'Permintaan gagal diproses.';
            pesanEl.classList.remove('hidden');
            tampilkanToast(pesanEl.innerText, 'error');
        }
    } catch {
        pesanEl.innerText = 'Gagal terhubung ke server.';
        pesanEl.classList.remove('hidden');
        tampilkanToast('Gagal terhubung ke server.', 'error');
    } finally {
        btn.disabled = false;
        btnTeks.innerText = teksAwal;
    }
}

function pasangKlikBackdrop(daftarModal) {
    daftarModal.forEach(([id, fn]) => {
        const modal = el(id);
        modal.addEventListener('click', e => {
            if (e.target === modal) fn();
        });
    });
}

function pasangFallbackGambar(container) {
    container.addEventListener('error', e => {
        if (e.target?.tagName === 'IMG') {
            e.target.classList.add('hidden');
            if (e.target.nextElementSibling) e.target.nextElementSibling.classList.remove('hidden');
        }
    }, true);
}

// Delegasi tombol tutup toast global
el('toastContainer')?.addEventListener('click', e => {
    const closeBtn = e.target.closest('button[data-toast-close]');
    if (closeBtn) closeBtn.parentElement.remove();
});
