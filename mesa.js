// Plenitude à Mesa — segunda frente do app (mesas-postas de evangelização).
// Troca de frente pelo nome no topo, igual trocar de conta no Instagram.
// Módulos: Eventos, Convidados, Palestrantes, Agenda (das duas frentes) e
// Estoque (compartilhado com o Realizações). Sem financeiro nem cobrança.
(function () {
  const sb = () => window.plenitudeSupabase || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const state = { front: localStorage.getItem('plenitude-front') || 'realizacoes', people: [], events: [], currentEvent: null, links: { guests: [], speakers: [] } };

  const fmtDate = (d) => d ? new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' }) : 'Data a definir';
  const fmtTime = (t) => t ? String(t).slice(0, 5) : '';

  function panel(id, title, eyebrow) {
    let el = document.getElementById(id);
    if (el) return el;
    el = document.createElement('section');
    el.className = 'service-panel mesa-panel';
    el.id = id;
    el.hidden = true;
    el.innerHTML = `<div class="service-panel-card">
      <header class="client-panel-header"><div><p class="eyebrow">${eyebrow}</p><h2>${title}</h2></div>
      <button class="icon-button" type="button" data-mesa-close aria-label="Fechar"><i data-lucide="x"></i></button></header>
      <div class="mesa-body"></div></div>`;
    document.body.appendChild(el);
    el.querySelector('[data-mesa-close]').addEventListener('click', () => { el.hidden = true; });
    return el;
  }
  const body = (id) => panel(id).querySelector('.mesa-body');
  let zTop = 40;
  const open = (id) => { const el = panel(id); el.style.zIndex = ++zTop; el.hidden = false; if (window.lucide) window.lucide.createIcons(); };

  async function loadAll() {
    const client = sb(); if (!client) return;
    const [people, events] = await Promise.all([
      client.from('mesa_people').select('*').order('name'),
      client.from('mesa_events').select('*').order('event_date', { ascending: true }),
    ]);
    if (!people.error) state.people = people.data || [];
    if (!events.error) state.events = events.data || [];
  }

  // ---------- Troca de frente ----------
  // A tela inicial é a mesma do Realizações: muda só a cor (variáveis CSS),
  // a descrição de boas-vindas, as ações rápidas e os módulos.
  let mesaHomeEls = null;
  function buildMesaHome() {
    if (mesaHomeEls) return mesaHomeEls;
    const quick = document.createElement('section');
    quick.className = 'quick-actions mesa-quick';
    quick.innerHTML = `
        <button class="quick-action primary" type="button" data-mesa-new-event><span class="quick-icon"><i data-lucide="calendar-plus"></i></span><span>Novo evento</span></button>
        <button class="quick-action" type="button" data-mesa-new-person="guest"><span class="quick-icon"><i data-lucide="user-plus"></i></span><span>Novo convidado</span></button>
        <button class="quick-action" type="button" data-mesa-new-person="speaker"><span class="quick-icon"><i data-lucide="mic"></i></span><span>Novo palestrante</span></button>`;
    const grid = document.createElement('div');
    grid.className = 'module-grid mesa-grid';
    grid.innerHTML = `
        <button class="module-card card-orcamentos" type="button" data-mesa-events><span class="module-icon"><i data-lucide="utensils"></i></span><span class="module-text"><strong>Eventos</strong><small>Temas e noites à mesa</small></span><i class="module-arrow" data-lucide="arrow-up-right"></i></button>
        <button class="module-card card-clientes" type="button" data-mesa-people="guest"><span class="module-icon"><i data-lucide="users-round"></i></span><span class="module-text"><strong>Convidados</strong><small>Quem senta à mesa</small></span><i class="module-arrow" data-lucide="arrow-up-right"></i></button>
        <button class="module-card card-servicos" type="button" data-mesa-people="speaker"><span class="module-icon"><i data-lucide="mic"></i></span><span class="module-text"><strong>Palestrantes</strong><small>Quem ministra</small></span><i class="module-arrow" data-lucide="arrow-up-right"></i></button>
        <button class="module-card card-estoque" type="button" data-mesa-inventory><span class="module-icon"><i data-lucide="boxes"></i></span><span class="module-text"><strong>Estoque</strong><small>Itens e disponibilidade</small></span><i class="module-arrow" data-lucide="arrow-up-right"></i></button>`;
    const origQuick = document.querySelector('.quick-actions');
    const origGrid = document.querySelector('.module-grid');
    origQuick.parentNode.insertBefore(quick, origQuick.nextSibling);
    origGrid.parentNode.insertBefore(grid, origGrid.nextSibling);
    mesaHomeEls = { quick, grid, origQuick, origGrid,
      desc: document.querySelector('.welcome-copy p:last-child')?.textContent,
      todayLabel: document.querySelector('.today-label')?.textContent };
    return mesaHomeEls;
  }

  function applyFront() {
    const els = buildMesaHome();
    const mesa = state.front === 'mesa';
    document.body.dataset.front = state.front;
    const name = document.querySelector('.brand-name');
    if (name) name.innerHTML = mesa ? 'Plenitude <strong>à Mesa</strong>' : 'Plenitude <strong>Realizações</strong>';
    const mark = document.querySelector('.topbar .brand-mark');
    if (mark) { mark.classList.toggle('brand-logo', !mesa); mark.innerHTML = mesa ? 'PM' : '<img src="icons/logo-realizacoes.svg" alt="" />'; }
    const desc = document.querySelector('.welcome-copy p:last-child');
    if (desc) desc.textContent = mesa
      ? 'Mesas-postas preparadas com carinho para evangelizar.'
      : els.desc;
    const banner = document.getElementById('quote-alert-banner');
    if (banner) banner.style.display = mesa ? 'none' : '';
    // Esconde/mostra sem recriar os botões do Realizações: recriar apagaria
    // os cliques que o app.js ligou neles.
    els.quick.hidden = !mesa;
    els.grid.hidden = !mesa;
    els.origQuick.hidden = mesa;
    els.origGrid.hidden = mesa;
    const todayLabel = document.querySelector('.today-label');
    if (todayLabel) todayLabel.textContent = mesa ? 'PRÓXIMO EVENTO À MESA' : els.todayLabel;
    if (mesa) loadAll().then(renderToday);
    if (window.lucide) window.lucide.createIcons();
  }

  function renderToday() {
    if (state.front !== 'mesa') return;
    const el = document.querySelector('.today-row strong');
    if (!el) return;
    const today = new Date().toISOString().slice(0, 10);
    const next = state.events.find((e) => e.status === 'planned' && (!e.event_date || e.event_date >= today));
    el.textContent = next ? `${next.theme} · ${fmtDate(next.event_date)}` : 'Nenhum evento planejado';
  }

  function switchSheet() {
    let el = document.getElementById('front-switch');
    if (!el) {
      el = document.createElement('div');
      el.id = 'front-switch';
      el.className = 'front-switch';
      el.innerHTML = `<div class="front-switch-card" role="dialog" aria-label="Trocar de frente">
        <p class="front-switch-title">Trocar de frente</p>
        <button type="button" data-front="realizacoes"><span class="brand-mark brand-logo"><img src="icons/logo-realizacoes.svg" alt="" /></span><span><strong>Plenitude Realizações</strong><small>Eventos, orçamentos e financeiro</small></span><i data-lucide="check" class="front-check"></i></button>
        <button type="button" data-front="mesa"><span class="brand-mark mesa-mark">PM</span><span><strong>Plenitude à Mesa</strong><small>Mesas-postas de evangelização</small></span><i data-lucide="check" class="front-check"></i></button>
      </div>`;
      document.body.appendChild(el);
      el.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-front]');
        if (btn) {
          state.front = btn.dataset.front;
          localStorage.setItem('plenitude-front', state.front);
          el.hidden = true;
          applyFront();
          window.scrollTo({ top: 0 });
        } else if (e.target === el) el.hidden = true;
      });
    }
    el.querySelectorAll('[data-front]').forEach((b) => b.classList.toggle('active', b.dataset.front === state.front));
    el.hidden = false;
    if (window.lucide) window.lucide.createIcons();
  }

  // ---------- Pessoas (convidados e palestrantes) ----------
  const KIND = { guest: ['Convidados', 'Convidado'], speaker: ['Palestrantes', 'Palestrante'] };

  async function peopleList(kind) {
    await loadAll();
    const [plural] = KIND[kind];
    const el = panel('mesa-people-panel', plural, 'PLENITUDE À MESA');
    el.querySelector('h2').textContent = plural;
    const list = state.people.filter((p) => p.kind === kind);
    body('mesa-people-panel').innerHTML = `
      <button class="login-button mesa-add" type="button" data-add><span>Adicionar ${KIND[kind][1].toLowerCase()}</span><i data-lucide="plus"></i></button>
      <div class="client-list">${list.length ? list.map((p) => `
        <button class="client-row" type="button" data-person="${p.id}">
          <span class="client-initial">${esc(p.name.trim()[0] || '?')}</span>
          <span class="client-details"><strong>${esc(p.name)}</strong><span>${esc(p.whatsapp || p.notes || '')}</span></span>
          <i data-lucide="chevron-right" class="settings-chevron"></i></button>`).join('')
        : `<p class="field-hint">Nenhum ${KIND[kind][1].toLowerCase()} cadastrado ainda.</p>`}</div>`;
    body('mesa-people-panel').querySelector('[data-add]').addEventListener('click', () => personForm(kind));
    body('mesa-people-panel').querySelectorAll('[data-person]').forEach((b) =>
      b.addEventListener('click', () => personForm(kind, state.people.find((p) => p.id === b.dataset.person))));
    open('mesa-people-panel');
  }

  function personForm(kind, person = null) {
    const el = panel('mesa-person-form', KIND[kind][1], 'PLENITUDE À MESA');
    el.querySelector('h2').textContent = person ? `Editar ${KIND[kind][1].toLowerCase()}` : `Novo ${KIND[kind][1].toLowerCase()}`;
    body('mesa-person-form').innerHTML = `<form class="mesa-form">
      <label>Nome<input name="name" required value="${esc(person?.name || '')}" placeholder="Nome completo"></label>
      <label>WhatsApp (opcional)<input name="whatsapp" value="${esc(person?.whatsapp || '')}" placeholder="91 99999 9999"></label>
      <label>Observações<textarea name="notes" rows="3">${esc(person?.notes || '')}</textarea></label>
      <p class="client-form-feedback" role="alert"></p>
      <button class="login-button" type="submit"><span>Salvar</span><i data-lucide="check"></i></button>
      ${person ? '<button class="client-action-button mesa-danger" type="button" data-delete>Excluir cadastro</button>' : ''}
    </form>`;
    const form = body('mesa-person-form').querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const payload = { kind, name: data.name.trim(), whatsapp: data.whatsapp.trim() || null, notes: data.notes.trim() || null };
      const q = person ? sb().from('mesa_people').update(payload).eq('id', person.id) : sb().from('mesa_people').insert(payload);
      const { error } = await q;
      if (error) { form.querySelector('.client-form-feedback').textContent = 'Não consegui salvar. Tente de novo.'; return; }
      el.hidden = true;
      peopleList(kind);
    });
    form.querySelector('[data-delete]')?.addEventListener('click', async () => {
      if (!confirm(`Excluir ${person.name}?`)) return;
      await sb().from('mesa_people').delete().eq('id', person.id);
      el.hidden = true;
      peopleList(kind);
    });
    open('mesa-person-form');
  }

  // ---------- Eventos ----------
  async function eventsList() {
    await loadAll();
    panel('mesa-events-panel', 'Eventos', 'PLENITUDE À MESA');
    body('mesa-events-panel').innerHTML = `
      <button class="login-button mesa-add" type="button" data-add><span>Novo evento</span><i data-lucide="plus"></i></button>
      <div class="client-list">${state.events.length ? state.events.map((e) => `
        <button class="client-row" type="button" data-event="${e.id}">
          <span class="client-initial"><i data-lucide="utensils"></i></span>
          <span class="client-details"><strong>${esc(e.theme)}</strong><span>${esc(fmtDate(e.event_date))}${e.event_time ? ` · ${fmtTime(e.event_time)}` : ''}${e.venue ? ` · ${esc(e.venue)}` : ''}</span></span>
          <i data-lucide="chevron-right" class="settings-chevron"></i></button>`).join('')
        : '<p class="field-hint">Nenhum evento ainda. Toque em Novo evento para preparar a primeira noite.</p>'}</div>`;
    body('mesa-events-panel').querySelector('[data-add]').addEventListener('click', () => eventForm());
    body('mesa-events-panel').querySelectorAll('[data-event]').forEach((b) =>
      b.addEventListener('click', () => eventDetail(b.dataset.event)));
    open('mesa-events-panel');
  }

  function eventForm(event = null) {
    const el = panel('mesa-event-form', 'Evento', 'PLENITUDE À MESA');
    el.querySelector('h2').textContent = event ? 'Editar evento' : 'Novo evento';
    const v = (k) => esc(event?.[k] ?? '');
    body('mesa-event-form').innerHTML = `<form class="mesa-form">
      <label>Tema da noite<input name="theme" required value="${v('theme')}" placeholder="Ex.: Mulheres aos pés da cruz"></label>
      <div class="mesa-grid2">
        <label>Data<input name="event_date" type="date" value="${v('event_date')}"></label>
        <label>Horário<input name="event_time" type="time" value="${fmtTime(event?.event_time)}"></label>
      </div>
      <label>Local<input name="venue" value="${v('venue')}" placeholder="Onde será"></label>
      <div class="mesa-grid2">
        <label>Mesas-postas<input name="tables_count" type="number" min="0" value="${v('tables_count')}"></label>
        <label>Convidados por mesa<input name="guests_per_table" type="number" min="0" value="${v('guests_per_table')}"></label>
      </div>
      <label>Cores do evento<input name="colors" value="${v('colors')}" placeholder="Ex.: azul-marinho, dourado e creme"></label>
      <label>Comidas<textarea name="foods" rows="3" placeholder="O que será servido">${v('foods')}</textarea></label>
      <label>Programação<textarea name="program" rows="4" placeholder="Abertura, louvor, palavra...">${v('program')}</textarea></label>
      <label>Observações<textarea name="notes" rows="2">${v('notes')}</textarea></label>
      <label>Situação<select name="status">
        <option value="planned" ${event?.status === 'planned' ? 'selected' : ''}>Planejado</option>
        <option value="done" ${event?.status === 'done' ? 'selected' : ''}>Realizado</option>
        <option value="cancelled" ${event?.status === 'cancelled' ? 'selected' : ''}>Cancelado</option>
      </select></label>
      <p class="client-form-feedback" role="alert"></p>
      <button class="login-button" type="submit"><span>Salvar evento</span><i data-lucide="check"></i></button>
      ${event ? '<button class="client-action-button mesa-danger" type="button" data-delete>Excluir evento</button>' : ''}
    </form>`;
    const form = body('mesa-event-form').querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form));
      const payload = {
        theme: d.theme.trim(), event_date: d.event_date || null, event_time: d.event_time || null,
        venue: d.venue.trim() || null, colors: d.colors.trim() || null, foods: d.foods.trim() || null,
        program: d.program.trim() || null, notes: d.notes.trim() || null, status: d.status,
        tables_count: d.tables_count ? Number(d.tables_count) : null,
        guests_per_table: d.guests_per_table ? Number(d.guests_per_table) : null,
      };
      const q = event ? sb().from('mesa_events').update(payload).eq('id', event.id)
        : sb().from('mesa_events').insert(payload).select().single();
      const { data, error } = await q;
      if (error) { form.querySelector('.client-form-feedback').textContent = 'Não consegui salvar. Tente de novo.'; return; }
      el.hidden = true;
      await loadAll(); renderToday();
      eventDetail(event ? event.id : data.id);
    });
    form.querySelector('[data-delete]')?.addEventListener('click', async () => {
      if (!confirm('Excluir este evento?')) return;
      await sb().from('mesa_events').delete().eq('id', event.id);
      el.hidden = true;
      document.getElementById('mesa-event-detail').hidden = true;
      eventsList();
    });
    open('mesa-event-form');
  }

  async function eventDetail(id) {
    await loadAll();
    const event = state.events.find((e) => e.id === id);
    if (!event) return;
    state.currentEvent = event;
    const [g, s] = await Promise.all([
      sb().from('mesa_event_guests').select('*').eq('event_id', id),
      sb().from('mesa_event_speakers').select('*').eq('event_id', id),
    ]);
    state.links = { guests: g.data || [], speakers: s.data || [] };
    const person = (pid) => state.people.find((p) => p.id === pid);
    const capacity = event.tables_count && event.guests_per_table ? event.tables_count * event.guests_per_table : null;
    const info = [
      ['Data', `${fmtDate(event.event_date)}${event.event_time ? ` · ${fmtTime(event.event_time)}` : ''}`],
      ['Local', event.venue], ['Cores', event.colors],
      ['Mesas-postas', event.tables_count], ['Convidados por mesa', event.guests_per_table],
      ['Capacidade', capacity ? `${capacity} convidados` : null],
      ['Comidas', event.foods], ['Programação', event.program], ['Observações', event.notes],
    ].filter(([, val]) => val);
    const el = panel('mesa-event-detail', 'Gestão do Evento', 'PLENITUDE À MESA');
    el.querySelector('h2').textContent = 'Gestão do Evento';
    const card = (title, icon, rows) => `<div class="overview-card"><h4><span><i data-lucide="${icon}" style="width:14px;display:inline-block;vertical-align:middle;color:var(--gold);"></i> ${title}</span></h4>${rows}</div>`;
    const row = (k, v) => v ? `<div class="detail-row" style="padding:6px 0;"><span>${k}</span><strong>${esc(v)}</strong></div>` : '';
    body('mesa-event-detail').innerHTML = `
      <div class="event-detail-hero">
        <h3>${esc(event.theme)}</h3>
        <div class="hero-meta-grid">
          <div class="hero-meta-item"><i data-lucide="calendar"></i><span>${esc(fmtDate(event.event_date))}${event.event_time ? ` às <strong>${fmtTime(event.event_time)}</strong>` : ''}</span>
          ${countdown(event.event_date) ? `<span style="background:rgba(255,255,255,.2);padding:2px 6px;border-radius:3px;font-weight:bold;font-size:9px;">${countdown(event.event_date)}</span>` : ''}</div>
          ${event.venue ? `<div class="hero-meta-item"><i data-lucide="map-pin"></i><span>${esc(event.venue)}</span></div>` : ''}
          ${event.colors ? `<div class="hero-meta-item"><i data-lucide="palette"></i><span>${esc(event.colors)}</span></div>` : ''}
        </div>
        <div class="event-hero-actions">
          <div class="status-pill-group">
            <button class="status-btn ${event.status === 'planned' ? 'active' : ''}" type="button" data-mesa-status="planned">Planejado</button>
            <button class="status-btn ${event.status === 'done' ? 'active' : ''}" type="button" data-mesa-status="done">Realizado</button>
            <button class="status-btn ${event.status === 'cancelled' ? 'active' : ''}" type="button" data-mesa-status="cancelled">Cancelado</button>
          </div>
          <div class="hero-action-buttons"><button class="hero-action-btn" type="button" data-edit><i data-lucide="pencil"></i><span>Editar</span></button></div>
        </div>
      </div>
      <div class="event-detail-tabs" role="tablist">
        <button class="event-tab-btn active" type="button" data-mesa-tab="overview"><i data-lucide="info"></i><span>Visão geral</span></button>
        <button class="event-tab-btn" type="button" data-mesa-tab="speakers"><i data-lucide="mic"></i><span>Palestrantes</span></button>
        <button class="event-tab-btn" type="button" data-mesa-tab="guests"><i data-lucide="users"></i><span>Convidados</span></button>
      </div>
      <div class="event-tab-content" data-mesa-tab-content="overview"><div class="overview-grid">
        ${card('A noite', 'utensils', row('Tema', event.theme) + row('Cores', event.colors) + row('Mesas-postas', event.tables_count) + row('Convidados por mesa', event.guests_per_table) + row('Capacidade', capacity ? `${capacity} convidados` : null) + row('Convidados confirmados', state.links.guests.length))}
        ${card('Comidas', 'chef-hat', event.foods ? `<p class="field-hint" style="white-space:pre-line;">${esc(event.foods)}</p>` : '<p class="field-hint">Nada anotado ainda.</p>')}
        ${card('Programação', 'clipboard-check', event.program ? `<p class="field-hint" style="white-space:pre-line;">${esc(event.program)}</p>` : '<p class="field-hint">Nada anotado ainda.</p>')}
        ${event.notes ? card('Observações', 'notebook-pen', `<p class="field-hint" style="white-space:pre-line;">${esc(event.notes)}</p>`) : ''}
      </div></div>
      <div class="event-tab-content" data-mesa-tab-content="speakers" hidden>
        <div class="client-list">${state.links.speakers.map((l) => `
          <div class="client-row"><span class="client-initial">${esc(person(l.person_id)?.name?.[0] || '?')}</span>
          <span class="client-details"><strong>${esc(person(l.person_id)?.name || '')}</strong><span>${esc(l.topic || '')}</span></span>
          <button class="icon-button" type="button" data-unlink-speaker="${l.person_id}" aria-label="Remover"><i data-lucide="x"></i></button></div>`).join('') || '<p class="field-hint">Nenhum palestrante ainda.</p>'}</div>
        <button class="login-button mesa-add" type="button" data-add-speaker><span>Adicionar palestrante</span><i data-lucide="plus"></i></button>
      </div>
      <div class="event-tab-content" data-mesa-tab-content="guests" hidden>
        <p class="field-hint">${state.links.guests.length} convidado(s)${capacity ? ` de ${capacity} lugares` : ''}.</p>
        <div class="client-list">${[...state.links.guests].sort((a, b) => (a.table_number || 99) - (b.table_number || 99)).map((l) => `
          <div class="client-row"><span class="client-initial">${esc(person(l.person_id)?.name?.[0] || '?')}</span>
          <span class="client-details"><strong>${esc(person(l.person_id)?.name || '')}</strong><span>${l.table_number ? `Mesa ${l.table_number}` : 'Sem mesa definida'}</span></span>
          <button class="icon-button" type="button" data-unlink-guest="${l.person_id}" aria-label="Remover"><i data-lucide="x"></i></button></div>`).join('') || '<p class="field-hint">Nenhum convidado ainda.</p>'}</div>
        <button class="login-button mesa-add" type="button" data-add-guest><span>Adicionar convidado</span><i data-lucide="plus"></i></button>
      </div>`;
    const b = body('mesa-event-detail');
    b.querySelector('[data-edit]').addEventListener('click', () => eventForm(event));
    b.querySelectorAll('[data-mesa-tab]').forEach((btn) => btn.addEventListener('click', () => {
      b.querySelectorAll('[data-mesa-tab]').forEach((x) => x.classList.toggle('active', x === btn));
      b.querySelectorAll('[data-mesa-tab-content]').forEach((c) => { c.hidden = c.dataset.mesaTabContent !== btn.dataset.mesaTab; });
    }));
    b.querySelectorAll('[data-mesa-status]').forEach((btn) => btn.addEventListener('click', async () => {
      await sb().from('mesa_events').update({ status: btn.dataset.mesaStatus }).eq('id', id);
      eventDetail(id);
    }));
    b.querySelector('[data-add-speaker]').addEventListener('click', () => linkForm('speaker'));
    b.querySelector('[data-add-guest]').addEventListener('click', () => linkForm('guest'));
    b.querySelectorAll('[data-unlink-guest]').forEach((btn) => btn.addEventListener('click', async () => {
      await sb().from('mesa_event_guests').delete().eq('event_id', id).eq('person_id', btn.dataset.unlinkGuest);
      eventDetail(id);
    }));
    b.querySelectorAll('[data-unlink-speaker]').forEach((btn) => btn.addEventListener('click', async () => {
      await sb().from('mesa_event_speakers').delete().eq('event_id', id).eq('person_id', btn.dataset.unlinkSpeaker);
      eventDetail(id);
    }));
    open('mesa-event-detail');
  }

  function linkForm(kind) {
    const event = state.currentEvent;
    const linked = new Set(state.links[kind === 'guest' ? 'guests' : 'speakers'].map((l) => l.person_id));
    const available = state.people.filter((p) => p.kind === kind && !linked.has(p.id));
    const el = panel('mesa-link-form', KIND[kind][1], 'EVENTO À MESA');
    el.querySelector('h2').textContent = `Adicionar ${KIND[kind][1].toLowerCase()}`;
    body('mesa-link-form').innerHTML = `<form class="mesa-form">
      <label>${KIND[kind][1]}<select name="person_id">${available.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
      ${kind === 'guest'
        ? `<label>Mesa<input name="table_number" type="number" min="1" ${event.tables_count ? `max="${event.tables_count}"` : ''} placeholder="Número da mesa"></label>`
        : '<label>Tema da palavra (opcional)<input name="topic" placeholder="Sobre o que vai ministrar"></label>'}
      <p class="field-hint">${available.length ? '' : `Nenhum ${KIND[kind][1].toLowerCase()} livre no cadastro. Cadastre primeiro no módulo ${KIND[kind][0]}.`}</p>
      <button class="login-button" type="submit" ${available.length ? '' : 'disabled'}><span>Adicionar</span><i data-lucide="check"></i></button>
    </form>`;
    body('mesa-link-form').querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target));
      const table = kind === 'guest' ? 'mesa_event_guests' : 'mesa_event_speakers';
      const payload = kind === 'guest'
        ? { event_id: event.id, person_id: d.person_id, table_number: d.table_number ? Number(d.table_number) : null }
        : { event_id: event.id, person_id: d.person_id, topic: d.topic.trim() || null };
      await sb().from(table).insert(payload);
      el.hidden = true;
      eventDetail(event.id);
    });
    open('mesa-link-form');
  }

  // ---------- Agenda das duas frentes ----------
  // Mesmo layout da agenda do Realizações (busca, status, pílulas e cards com
  // caixa de data); mudam as cores e as características de cada frente.
  const MONTHS = ['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];
  const STATUS = { planned: 'Planejado', in_progress: 'Em andamento', completed: 'Realizado', done: 'Realizado', cancelled: 'Cancelado' };
  function countdown(date) {
    if (!date) return '';
    const days = Math.round((new Date(`${date}T12:00:00`) - new Date(`${new Date().toISOString().slice(0,10)}T12:00:00`)) / 86400000);
    if (days === 0) return 'hoje';
    if (days === 1) return 'amanhã';
    if (days > 1) return `em ${days} dias`;
    if (days === -1) return 'ontem';
    return `há ${-days} dias`;
  }
  function eventCard(i) {
    const d = i.date ? new Date(`${i.date}T12:00:00`) : null;
    return `<article class="event-card" ${i.mesa ? `data-mesa-event="${i.id}" style="cursor:pointer"` : ''}>
      <div class="event-date-box ${i.mesa ? '' : 'front-realizacoes'}"><span class="event-day">${d ? d.getDate() : '--'}</span>
      <span class="event-month">${d ? MONTHS[d.getMonth()] : '---'}</span>
      ${countdown(i.date) ? `<span class="event-countdown">${countdown(i.date)}</span>` : ''}</div>
      <div class="event-card-body">
        <div class="event-card-heading"><h3 class="event-card-title">${esc(i.title)}</h3></div>
        ${i.meta ? `<div class="event-meta-line"><i data-lucide="${i.metaIcon}"></i><span>${esc(i.meta)}</span></div>` : ''}
        ${i.venue ? `<div class="event-meta-line"><i data-lucide="map-pin"></i><span>${esc(i.venue)}</span></div>` : ''}
        ${i.time ? `<div class="event-meta-line"><i data-lucide="clock"></i><span>${fmtTime(i.time)}</span></div>` : ''}
        <div class="event-badges-row">
          <span class="event-status-badge ${i.status === 'done' ? 'completed' : i.status}">${STATUS[i.status] || i.status}</span>
          <span class="mesa-front-tag ${i.mesa ? 'mesa' : ''}">${i.front}</span>
        </div>
      </div></article>`;
  }

  async function agenda() {
    await loadAll();
    const { data: realizacoes } = await sb().from('events')
      .select('id, name, event_date, event_time, venue, status, clients ( name )')
      .order('event_date', { ascending: true });
    const items = [
      ...(realizacoes || []).map((e) => ({
        date: e.event_date, time: e.event_time, title: e.name || 'Evento', venue: e.venue,
        status: e.status, front: 'Realizações', mesa: false,
        meta: e.clients?.name, metaIcon: 'user',
      })),
      ...state.events.map((e) => ({
        date: e.event_date, time: e.event_time, title: e.theme, venue: e.venue,
        status: e.status, front: 'À Mesa', mesa: true, id: e.id,
        meta: [e.tables_count ? `${e.tables_count} mesas-postas` : '', e.guests_per_table ? `${e.guests_per_table} por mesa` : '', e.colors || ''].filter(Boolean).join(' · '),
        metaIcon: 'utensils',
      })),
    ].sort((a, b) => `${a.date || '9999'}${a.time || ''}`.localeCompare(`${b.date || '9999'}${b.time || ''}`));
    panel('mesa-agenda-panel', 'Agenda', 'AS DUAS FRENTES');
    let filter = 'all', status = '', query = '';
    const render = () => {
      const today = new Date().toISOString().slice(0, 10);
      const list = items.filter((i) => {
        if (status && i.status !== status && !(status === 'completed' && i.status === 'done')) return false;
        if (filter === 'upcoming' && (!i.date || i.date < today || ['completed','done','cancelled'].includes(i.status))) return false;
        if (filter === 'today' && i.date !== today) return false;
        if (filter === 'completed' && !['completed','done'].includes(i.status)) return false;
        if (query && !`${i.title} ${i.venue || ''} ${i.meta || ''}`.toLowerCase().includes(query)) return false;
        return true;
      });
      body('mesa-agenda-panel').querySelector('.event-list').innerHTML = list.length
        ? list.map(eventCard).join('')
        : '<div class="empty-clients"><p>Nenhum evento encontrado para os filtros selecionados.</p></div>';
      body('mesa-agenda-panel').querySelectorAll('[data-mesa-event]').forEach((c) =>
        c.addEventListener('click', () => eventDetail(c.dataset.mesaEvent)));
      if (window.lucide) window.lucide.createIcons();
    };
    body('mesa-agenda-panel').innerHTML = `
      <p class="field-hint" style="margin: 0 0 10px;">Compromissos do Realizações e do À Mesa juntos, pra não sobrepor eventos no mesmo horário.</p>
      <div class="client-toolbar">
        <label class="search-field"><i data-lucide="search"></i><input type="search" placeholder="Buscar por tema, evento ou local" data-agenda-search></label>
        <select class="catalog-filter" aria-label="Filtrar por status" data-agenda-status>
          <option value="">Todos os status</option><option value="planned">Planejados</option>
          <option value="completed">Realizados</option><option value="cancelled">Cancelados</option>
        </select>
      </div>
      <div class="event-filter-pills">
        <button class="event-pill active" type="button" data-agenda-filter="all">Todos</button>
        <button class="event-pill" type="button" data-agenda-filter="upcoming">Próximos</button>
        <button class="event-pill" type="button" data-agenda-filter="today">Hoje</button>
        <button class="event-pill" type="button" data-agenda-filter="completed">Realizados</button>
      </div>
      <div class="client-list event-list"></div>`;
    const b = body('mesa-agenda-panel');
    b.querySelector('[data-agenda-search]').addEventListener('input', (e) => { query = e.target.value.toLowerCase().trim(); render(); });
    b.querySelector('[data-agenda-status]').addEventListener('change', (e) => { status = e.target.value; render(); });
    b.querySelectorAll('[data-agenda-filter]').forEach((btn) => btn.addEventListener('click', () => {
      filter = btn.dataset.agendaFilter;
      b.querySelectorAll('[data-agenda-filter]').forEach((x) => x.classList.toggle('active', x === btn));
      render();
    }));
    render();
    open('mesa-agenda-panel');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const brand = document.querySelector('.topbar .brand');
    if (brand) {
      brand.insertAdjacentHTML('beforeend', '<i data-lucide="chevron-down" class="brand-chevron"></i>');
      brand.addEventListener('click', (e) => { e.preventDefault(); switchSheet(); });
    }
    document.addEventListener('click', (e) => {
      if (state.front !== 'mesa') return;
      if (e.target.closest('[data-mesa-new-event]')) eventForm();
      else if (e.target.closest('[data-mesa-events]')) eventsList();
      else if (e.target.closest('[data-mesa-agenda]')) agenda();
      else if (e.target.closest('[data-mesa-inventory]')) window.plenitudeApp?.openInventory?.();
      else if (e.target.closest('[data-mesa-new-person]')) {
        personForm(e.target.closest('[data-mesa-new-person]').dataset.mesaNewPerson);
      } else {
        const p = e.target.closest('[data-mesa-people]');
        if (p) peopleList(p.dataset.mesaPeople);
      }
    });
    // Na frente À Mesa, a Agenda da barra inferior mostra as duas frentes.
    document.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-nav="Agenda"]');
      if (nav && state.front === 'mesa') { e.stopPropagation(); e.preventDefault(); agenda(); }
    }, true);
    applyFront();
    // Ao fechar Configurações e voltar ao início, o destaque da barra
    // inferior volta para Início.
    const settings = document.getElementById('settings-panel');
    if (settings) new MutationObserver(() => {
      if (settings.hidden) {
        document.querySelectorAll('.nav-item').forEach((i) =>
          i.classList.toggle('active', i.dataset.nav === 'Início'));
      }
    }).observe(settings, { attributes: true, attributeFilter: ['hidden'] });
  });

  window.plenitudeMesa = { applyFront, agenda };
})();
