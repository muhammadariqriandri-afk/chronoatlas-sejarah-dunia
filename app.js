(function () {
  const { SUPABASE_URL, SUPABASE_ANON_KEY, ERAS, REGIONS, EVENTS, CIVILIZATIONS, FIGURES, QUIZ } = window.CHRONO_DATA;
  let sb = null, chartInst = null, mapReady = false;
  const loadLocal = () => { try { return JSON.parse(localStorage.getItem('chronoatlas_bookmarks') || '[]'); } catch (e) { return []; } };
  const state = { tab: 'linimasa', era: 'Semua', region: 'Semua', figEra: 'Semua', q: '', civId: 'civ-majapahit', chartMode: 'duration', bookmarks: loadLocal(), quizIdx: 0, quizScore: 0, quizAns: false, quizDone: false };
  const saveLocal = () => { try { localStorage.setItem('chronoatlas_bookmarks', JSON.stringify(state.bookmarks)); } catch (e) {} updateBmUI(); };
  const toast = (m) => { const t = document.getElementById('toast'); t.textContent = m; t.classList.remove('hidden'); clearTimeout(window.__tt); window.__tt = setTimeout(() => t.classList.add('hidden'), 2200); };
  const setBadge = (ok) => {
    const b = document.getElementById('dbStatusBadge');
    if (!b) return;
    b.textContent = ok ? 'Supabase Aktif' : 'Mode Lokal';
    b.style.backgroundColor = ok ? 'rgba(34,197,94,0.14)' : 'rgba(212,168,83,0.14)';
    b.style.color = ok ? '#22c55e' : '#D4A853';
  };
  async function initSupabase() {
    try {
      if (!window.supabase) { setBadge(false); return; }
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      const { data, error } = await sb.from('chronoatlas_bookmarks').select('item_id,item_type,title,subtitle').order('created_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        setBadge(true);
        state.bookmarks = data.map(r => ({ id: r.item_id, type: r.item_type, title: r.title, subtitle: r.subtitle || '' }));
        saveLocal(); renderTimeline(); renderFigures(); await loadScores();
      } else { setBadge(false); }
    } catch (e) { setBadge(false); }
  }
  async function dbUpsert(item) { if (sb) try { await sb.from('chronoatlas_bookmarks').upsert({ item_id: item.id, item_type: item.type, title: item.title, subtitle: item.subtitle || '' }, { onConflict: 'item_id' }); } catch (e) {} }
  async function dbDelete(id) { if (sb) try { await sb.from('chronoatlas_bookmarks').delete().eq('item_id', id); } catch (e) {} }
  async function dbClear() { if (sb) try { await sb.from('chronoatlas_bookmarks').delete().neq('item_id', ''); } catch (e) {} }
  async function saveScore(name, score, total, pct) {
    if (!sb) return;
    try {
      await sb.from('chronoatlas_quiz_scores').insert({ player_name: (name || 'Penjelajah').trim().slice(0, 40) || 'Penjelajah', score, total_questions: total, percentage: pct });
      toast('Skor tersimpan ke Supabase!'); await loadScores();
    } catch (e) { toast('Gagal menyimpan skor'); }
  }
  async function loadScores() {
    const el = document.getElementById('quizHistoryList');
    if (!el) return;
    if (!sb) { el.innerHTML = '<div class="py-3 text-center">Mode lokal aktif.</div>'; return; }
    try {
      const { data, error } = await sb.from('chronoatlas_quiz_scores').select('player_name,score,total_questions,percentage,created_at').order('created_at', { ascending: false }).limit(8);
      if (error) throw error;
      if (!data || !data.length) { el.innerHTML = '<div class="py-4 text-center">Belum ada riwayat skor. Jadilah yang pertama!</div>'; return; }
      el.innerHTML = data.map((r, i) => '<div class="flex items-center justify-between px-3 py-2.5 rounded-xl border" style="border-color:var(--border-subtle)"><div class="flex items-center gap-2.5"><span class="w-6 h-6 rounded-full theme-accent-bg flex items-center justify-center font-bold text-[11px]">' + (i + 1) + '</span><div><div class="font-semibold" style="color:var(--text-primary)">' + r.player_name + '</div><div class="text-[10px] theme-muted">' + new Date(r.created_at).toLocaleString('id-ID') + '</div></div></div><div class="font-bold theme-accent">' + r.score + '/' + r.total_questions + ' (' + r.percentage + '%)</div></div>').join('');
    } catch (e) { el.innerHTML = '<div class="py-3 text-center">Gagal memuat riwayat skor.</div>'; }
  }
  const isSaved = (id) => state.bookmarks.some(x => x.id === id);
  function toggleBm(item) {
    if (isSaved(item.id)) { state.bookmarks = state.bookmarks.filter(x => x.id !== item.id); dbDelete(item.id); toast('Dihapus dari arsip'); }
    else { state.bookmarks.unshift(item); dbUpsert(item); toast('Disimpan ke arsip!'); }
    saveLocal(); renderTimeline(); renderFigures();
  }
  function switchTab(t) {
    state.tab = t;
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
    document.getElementById('tab-' + t).classList.remove('hidden');
    document.querySelectorAll('.nav-btn').forEach(b => { const a = b.dataset.tab === t; b.classList.toggle('active-nav', a); b.classList.toggle('theme-muted', !a); });
    document.querySelectorAll('.mobile-nav-btn').forEach(b => { const a = b.dataset.tab === t; b.classList.toggle('active-pill', a); b.classList.toggle('theme-card', !a); });
    document.getElementById('mobileNav').classList.add('hidden');
    if (t === 'peta' && !mapReady) initMap();
    if (t === 'statistik') setTimeout(renderChart, 50);
    if (t === 'kuis') renderQuiz();
    if (window.lucide) lucide.createIcons();
  }
  function renderFilters() {
    const eG = document.getElementById('eraFilterGroup');
    eG.innerHTML = ERAS.map(e => '<button data-e="' + e + '" class="px-3 py-1.5 rounded-full text-xs font-medium border whitespace-nowrap ' + (state.era === e ? 'active-pill' : 'theme-card theme-muted hover:border-gold') + '">' + e + '</button>').join('');
    eG.querySelectorAll('button').forEach(b => b.onclick = () => { state.era = b.dataset.e; renderFilters(); renderTimeline(); });
    const rG = document.getElementById('regionFilterGroup');
    rG.innerHTML = REGIONS.map(r => '<button data-r="' + r + '" class="px-3 py-1.5 rounded-full text-xs font-medium border whitespace-nowrap ' + (state.region === r ? 'active-pill' : 'theme-card theme-muted hover:border-gold') + '">' + r + '</button>').join('');
    rG.querySelectorAll('button').forEach(b => b.onclick = () => { state.region = b.dataset.r; renderFilters(); renderTimeline(); });
    const fG = document.getElementById('figureEraFilter');
    fG.innerHTML = ERAS.map(e => '<button data-f="' + e + '" class="px-2.5 py-1 rounded-full text-xs font-medium border ' + (state.figEra === e ? 'active-pill' : 'theme-card theme-muted hover:border-gold') + '">' + e + '</button>').join('');
    fG.querySelectorAll('button').forEach(b => b.onclick = () => { state.figEra = b.dataset.f; renderFilters(); renderFigures(); });
  }
  function renderTimeline() {
    const g = document.getElementById('timelineGrid');
    const list = EVENTS.filter(ev => (state.era === 'Semua' || ev.era === state.era) && (state.region === 'Semua' || ev.region === state.region) && (!state.q || ev.title.toLowerCase().includes(state.q) || ev.summary.toLowerCase().includes(state.q) || ev.year.toLowerCase().includes(state.q)));
    document.getElementById('timelineResultCount').textContent = 'Menampilkan ' + list.length + ' peristiwa';
    g.innerHTML = list.map(ev => '<article class="theme-card rounded-2xl p-5 flex flex-col justify-between hover:border-gold cursor-pointer ev-c" data-id="' + ev.id + '"><div><div class="flex justify-between mb-3"><span class="px-2.5 py-1 rounded-lg text-xs font-bold theme-accent-bg">' + ev.year + '</span><button class="bm-b p-1.5 rounded-lg border" style="border-color:var(--border-subtle)" data-id="' + ev.id + '"><i data-lucide="bookmark" class="w-4 h-4 ' + (isSaved(ev.id) ? 'fill-current theme-accent' : 'theme-muted') + '"></i></button></div><h3 class="font-serif text-lg font-bold mb-2">' + ev.title + '</h3><p class="text-sm theme-muted line-clamp-3">' + ev.summary + '</p></div><div class="mt-4 pt-3 border-t flex justify-between text-[11px]" style="border-color:var(--border-subtle)"><span class="theme-muted">' + ev.era + ' • ' + ev.region + '</span><span class="font-semibold theme-accent">Baca →</span></div></article>').join('');
    g.querySelectorAll('.ev-c').forEach(c => c.onclick = (e) => { if (e.target.closest('.bm-b')) return; openModal(EVENTS.find(x => x.id === c.dataset.id)); });
    g.querySelectorAll('.bm-b').forEach(b => b.onclick = (e) => { e.stopPropagation(); const ev = EVENTS.find(x => x.id === b.dataset.id); toggleBm({ id: ev.id, type: 'Peristiwa', title: ev.title, subtitle: ev.year }); });
    if (window.lucide) lucide.createIcons();
  }
  function openModal(ev) {
    const m = document.getElementById('detailModal');
    document.getElementById('modalContent').innerHTML = '<div class="flex flex-wrap gap-2 mb-3"><span class="px-3 py-1 rounded-full text-xs font-bold theme-accent-bg">' + ev.year + '</span><span class="px-3 py-1 rounded-full text-xs border theme-muted" style="border-color:var(--border-subtle)">' + ev.era + ' • ' + ev.region + '</span></div><h2 class="font-serif text-2xl sm:text-3xl font-bold pr-8">' + ev.title + '</h2><p class="mt-4 text-sm sm:text-base leading-relaxed">' + ev.details + '</p><div class="mt-5 grid sm:grid-cols-2 gap-3"><div class="p-4 rounded-xl theme-accent-bg"><div class="text-xs font-bold uppercase mb-1">Dampak Global</div><p class="text-xs">' + ev.impact + '</p></div><div class="p-4 rounded-xl border" style="border-color:var(--border-subtle)"><div class="text-xs font-bold uppercase theme-accent mb-1">Fakta Menarik</div><p class="text-xs theme-muted">' + ev.fact + '</p></div></div><div class="mt-5 flex justify-end gap-2"><button id="mBm" class="px-4 py-2 rounded-xl text-xs font-semibold border" style="border-color:var(--border-subtle)">' + (isSaved(ev.id) ? 'Tersimpan' : 'Simpan Peristiwa') + '</button><button id="mMap" class="px-4 py-2 rounded-xl text-xs font-semibold active-pill">Lihat di Peta</button></div>';
    m.classList.remove('hidden'); m.classList.add('flex');
    document.getElementById('mBm').onclick = () => { toggleBm({ id: ev.id, type: 'Peristiwa', title: ev.title, subtitle: ev.year }); openModal(ev); };
    document.getElementById('mMap').onclick = () => { m.classList.add('hidden'); m.classList.remove('flex'); state.civId = ev.civId; switchTab('peta'); renderCiv(); };
    if (window.lucide) lucide.createIcons();
  }
  function renderFigures() {
    const g = document.getElementById('figuresGrid');
    const list = FIGURES.filter(f => (state.figEra === 'Semua' || f.era === state.figEra) && (!state.q || f.name.toLowerCase().includes(state.q) || f.role.toLowerCase().includes(state.q)));
    g.innerHTML = list.map(f => '<article class="theme-card rounded-2xl p-5"><div class="flex justify-between mb-3"><div class="w-11 h-11 rounded-xl theme-accent-bg flex items-center justify-center font-serif font-bold text-lg">' + f.name[0] + '</div><button class="fb-b p-1.5 rounded-lg border" style="border-color:var(--border-subtle)" data-id="' + f.id + '"><i data-lucide="bookmark" class="w-3.5 h-3.5 ' + (isSaved(f.id) ? 'fill-current theme-accent' : 'theme-muted') + '"></i></button></div><h3 class="font-serif text-lg font-bold">' + f.name + '</h3><p class="text-xs font-medium theme-accent">' + f.role + '</p><p class="text-[11px] theme-muted">' + f.years + ' • ' + f.region + '</p><p class="text-sm theme-muted mt-2 line-clamp-2">' + f.legacy + '</p></article>').join('');
    g.querySelectorAll('.fb-b').forEach(b => b.onclick = () => { const f = FIGURES.find(x => x.id === b.dataset.id); toggleBm({ id: f.id, type: 'Tokoh', title: f.name, subtitle: f.years }); });
    if (window.lucide) lucide.createIcons();
  }
  function renderCiv() {
    const c = CIVILIZATIONS.find(x => x.id === state.civId) || CIVILIZATIONS[0];
    document.getElementById('civDetailCard').innerHTML = '<div><span class="px-2.5 py-1 rounded-full text-[11px] font-bold theme-accent-bg">' + c.region + '</span><h3 class="font-serif text-2xl font-bold mt-3">' + c.name + '</h3><p class="text-xs font-semibold theme-accent mt-1">' + c.period + '</p><p class="text-sm theme-muted mt-4 leading-relaxed">' + c.desc + '</p><div class="mt-5 p-4 rounded-xl theme-accent-bg"><div class="text-xs font-bold uppercase mb-1">Warisan Utama</div><p class="text-xs">' + c.legacy + '</p></div></div><button id="jEv" class="mt-6 w-full py-2.5 rounded-xl text-xs font-semibold active-pill">Buka Detail di Linimasa</button>';
    document.getElementById('jEv').onclick = () => openModal(EVENTS.find(e => e.id === c.eventId));
    const ch = document.getElementById('mapQuickChips');
    ch.innerHTML = CIVILIZATIONS.map(x => '<button data-c="' + x.id + '" class="px-2.5 py-1 rounded-lg text-[11px] font-medium border ' + (x.id === state.civId ? 'active-pill' : 'theme-card theme-muted') + '">' + x.name + '</button>').join('');
    ch.querySelectorAll('button').forEach(b => b.onclick = () => { state.civId = b.dataset.c; renderCiv(); });
  }
  async function initMap() {
    renderCiv();
    const box = document.getElementById('mapContainer');
    const ld = document.getElementById('mapLoading');
    try {
      const world = await (await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')).json();
      const countries = topojson.feature(world, world.objects.countries);
      ld.remove();
      const svg = d3.select(box).append('svg').attr('viewBox', '0 0 920 460').attr('class', 'w-full h-full');
      const proj = d3.geoNaturalEarth1().fitExtent([[12, 12], [908, 448]], countries);
      svg.append('g').selectAll('path').data(countries.features).join('path').attr('d', d3.geoPath().projection(proj)).attr('fill', '#25303F').attr('stroke', '#D4A853').attr('stroke-opacity', 0.25).attr('stroke-width', 0.6);
      const m = svg.append('g').selectAll('g').data(CIVILIZATIONS).join('g').attr('transform', d => { const p = proj(d.coords); return 'translate(' + p[0] + ',' + p[1] + ')'; }).style('cursor', 'pointer').on('click', (_, d) => { state.civId = d.id; renderCiv(); });
      m.append('circle').attr('r', 10).attr('fill', '#D4A853').attr('opacity', 0.35).attr('class', 'map-pulse');
      m.append('circle').attr('r', 5.5).attr('fill', '#D4A853').attr('stroke', '#0D1117').attr('stroke-width', 1.5);
      mapReady = true;
    } catch (e) { ld.textContent = 'Peta tidak dapat dimuat. Gunakan daftar peradaban di bawah.'; }
  }
  function renderChart() {
    const ctx = document.getElementById('civChart');
    if (!ctx || !window.Chart) return;
    if (chartInst) chartInst.destroy();
    const dark = document.documentElement.classList.contains('dark');
    const tc = dark ? '#D1D5DB' : '#374151';
    const gc = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    const isDur = state.chartMode === 'duration';
    document.getElementById('chartTitle').textContent = isDur ? 'Perkiraan Durasi Peradaban (Tahun)' : 'Rentang Tahun Peradaban';
    chartInst = new Chart(ctx, { type: 'bar', data: { labels: CIVILIZATIONS.map(c => c.name), datasets: [{ data: isDur ? CIVILIZATIONS.map(c => c.duration) : CIVILIZATIONS.map(c => [c.start, c.end]), backgroundColor: 'rgba(212,168,83,0.78)', borderColor: '#D4A853', borderWidth: 1, borderRadius: 6 }] }, options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { ticks: { color: tc }, grid: { color: gc } }, y: { ticks: { color: tc }, grid: { display: false } } } } });
  }
  function renderQuiz() {
    const box = document.getElementById('quizContainer');
    if (state.quizDone) {
      const pct = Math.round((state.quizScore / QUIZ.length) * 100);
      if (pct >= 70 && typeof confetti === 'function') confetti({ particleCount: 80, spread: 70, colors: ['#D4A853', '#F6F1E7'] });
      box.innerHTML = '<div class="text-center py-6"><h3 class="font-serif text-3xl font-bold">' + (pct >= 80 ? 'Ahli Sejarah!' : pct >= 60 ? 'Penjelajah Cerdas!' : 'Terus Belajar!') + '</h3><p class="text-sm theme-muted mt-2">Skor: <span class="font-bold theme-accent">' + state.quizScore + '/' + QUIZ.length + ' (' + pct + '%)</span></p><div class="mt-5 max-w-sm mx-auto flex gap-2"><input id="pName" type="text" placeholder="Namamu untuk leaderboard" class="flex-1 px-3 py-2 rounded-xl border text-xs bg-transparent" style="border-color:var(--border-subtle)" /><button id="sScore" class="px-4 py-2 rounded-xl text-xs font-semibold border border-gold theme-accent">Simpan Skor</button></div><button id="rQuiz" class="mt-6 px-6 py-2.5 rounded-xl font-semibold text-sm active-pill">Ulangi Kuis</button></div>';
      document.getElementById('sScore').onclick = async (e) => { e.target.disabled = true; e.target.textContent = 'Menyimpan...'; await saveScore(document.getElementById('pName').value, state.quizScore, QUIZ.length, pct); e.target.textContent = 'Tersimpan'; };
      document.getElementById('rQuiz').onclick = () => { state.quizIdx = 0; state.quizScore = 0; state.quizAns = false; state.quizDone = false; renderQuiz(); };
      return;
    }
    const q = QUIZ[state.quizIdx];
    box.innerHTML = '<div class="flex justify-between text-xs theme-muted mb-2"><span>Pertanyaan ' + (state.quizIdx + 1) + '/' + QUIZ.length + '</span><span class="px-2 py-0.5 rounded-full theme-accent-bg font-semibold">' + q.difficulty + ' • Skor: ' + state.quizScore + '</span></div><div class="w-full h-2 rounded-full bg-black/20 overflow-hidden mb-6"><div class="h-full bg-gold" style="width:' + ((state.quizIdx / QUIZ.length) * 100) + '%"></div></div><h3 class="font-serif text-xl sm:text-2xl font-bold mb-6">' + q.q + '</h3><div class="space-y-2.5">' + q.options.map((o, i) => '<button data-i="' + i + '" class="q-opt w-full text-left px-4 py-3.5 rounded-xl border text-sm font-medium hover:border-gold" style="border-color:var(--border-subtle)">' + String.fromCharCode(65 + i) + '. ' + o + '</button>').join('') + '</div><div id="qFb" class="hidden mt-5 p-4 rounded-xl border text-sm"></div><div class="mt-5 flex justify-end"><button id="qNext" class="hidden px-5 py-2.5 rounded-xl text-xs font-semibold active-pill">Lanjut →</button></div>';
    box.querySelectorAll('.q-opt').forEach(b => b.onclick = () => {
      if (state.quizAns) return;
      state.quizAns = true;
      const ok = Number(b.dataset.i) === q.answer;
      if (ok) state.quizScore++;
      box.querySelectorAll('.q-opt').forEach((x, i) => { x.disabled = true; if (i === q.answer) x.style.borderColor = '#22c55e'; else if (i === Number(b.dataset.i) && !ok) x.style.borderColor = '#ef4444'; });
      const fb = document.getElementById('qFb'); fb.classList.remove('hidden'); fb.innerHTML = '<b>' + (ok ? 'Benar!' : 'Kurang tepat.') + '</b> <span class="text-xs theme-muted">' + q.explain + '</span>';
      document.getElementById('qNext').classList.remove('hidden');
    });
    document.getElementById('qNext').onclick = () => { state.quizAns = false; if (state.quizIdx + 1 >= QUIZ.length) state.quizDone = true; else state.quizIdx++; renderQuiz(); };
  }
  function updateBmUI() {
    document.getElementById('bookmarkCount').textContent = state.bookmarks.length;
    const el = document.getElementById('drawerItems');
    if (!state.bookmarks.length) { el.innerHTML = '<div class="text-center py-12 text-xs theme-muted">Belum ada arsip tersimpan.</div>'; return; }
    el.innerHTML = state.bookmarks.map(b => '<div class="p-3.5 rounded-xl border flex justify-between items-center" style="border-color:var(--border-subtle)"><div><span class="text-[10px] font-bold uppercase theme-accent">' + b.type + '</span><div class="text-sm font-semibold">' + b.title + '</div><div class="text-[11px] theme-muted">' + b.subtitle + '</div></div><button class="rm-bm text-red-400 p-1.5" data-id="' + b.id + '"><i data-lucide="trash-2" class="w-4 h-4"></i></button></div>').join('');
    el.querySelectorAll('.rm-bm').forEach(b => b.onclick = () => { state.bookmarks = state.bookmarks.filter(x => x.id !== b.dataset.id); dbDelete(b.dataset.id); saveLocal(); renderTimeline(); renderFigures(); });
    if (window.lucide) lucide.createIcons();
  }
  document.querySelectorAll('.nav-btn,.mobile-nav-btn').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  document.getElementById('logoBtn').onclick = () => { switchTab('linimasa'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  document.getElementById('mobileMenuBtn').onclick = () => document.getElementById('mobileNav').classList.toggle('hidden');
  document.getElementById('startQuizCta').onclick = () => { switchTab('kuis'); document.getElementById('tab-kuis').scrollIntoView({ behavior: 'smooth' }); };
  document.getElementById('themeToggleBtn').onclick = () => { const d = !document.documentElement.classList.contains('dark'); document.documentElement.classList.toggle('dark', d); document.getElementById('themeIcon').setAttribute('data-lucide', d ? 'sun' : 'moon'); if (window.lucide) lucide.createIcons(); if (chartInst) renderChart(); };
  document.getElementById('globalSearch').addEventListener('input', e => { state.q = e.target.value.trim().toLowerCase(); renderTimeline(); renderFigures(); });
  document.getElementById('closeModalBtn').onclick = () => { const m = document.getElementById('detailModal'); m.classList.add('hidden'); m.classList.remove('flex'); };
  document.getElementById('chartModeDuration').onclick = (e) => { state.chartMode = 'duration'; e.target.className = 'px-3 py-1.5 rounded-md text-xs font-semibold active-pill'; document.getElementById('chartModeSpan').className = 'px-3 py-1.5 rounded-md text-xs font-semibold theme-muted'; renderChart(); };
  document.getElementById('chartModeSpan').onclick = (e) => { state.chartMode = 'span'; e.target.className = 'px-3 py-1.5 rounded-md text-xs font-semibold active-pill'; document.getElementById('chartModeDuration').className = 'px-3 py-1.5 rounded-md text-xs font-semibold theme-muted'; renderChart(); };
  document.getElementById('bookmarkDrawerBtn').onclick = () => { updateBmUI(); const d = document.getElementById('bookmarkDrawer'); d.classList.remove('hidden'); d.classList.add('flex'); };
  ['closeDrawerBtn', 'closeDrawerFooterBtn'].forEach(id => document.getElementById(id).onclick = () => { const d = document.getElementById('bookmarkDrawer'); d.classList.add('hidden'); d.classList.remove('flex'); });
  document.getElementById('clearBookmarksBtn').onclick = () => { state.bookmarks = []; dbClear(); saveLocal(); renderTimeline(); renderFigures(); toast('Arsip dihapus'); };
  renderFilters(); renderTimeline(); renderFigures(); updateBmUI(); if (window.lucide) lucide.createIcons(); initSupabase();
})();
