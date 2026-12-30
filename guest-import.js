// Importação da lista de convidados com IA (foto, PDF, Word, planilha ou texto).
// O arquivo vai para a Edge Function "import-guests", que chama o Gemini com a
// chave guardada no Supabase e devolve os convidados estruturados. Nada é
// gravado sem a conferência na tela de revisão.
(() => {
  'use strict';

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  let reviewGuests = [];
  let busy = false;

  function supabase() {
    return window.plenitudeSupabase || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('Não foi possível carregar o leitor do arquivo. Confira a internet e tente de novo.'));
      document.head.appendChild(s);
    });
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1]);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  // Foto de celular vem grande; reduz para no máximo 1600px antes de enviar,
  // o que basta para ler nomes e corta o custo/tempo da leitura.
  async function imageToBase64(file) {
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      if (scale === 1 && file.size < 2_500_000) return { mimeType: file.type || 'image/jpeg', dataBase64: await fileToBase64(file) };
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL('image/jpeg', 0.85);
      return { mimeType: 'image/jpeg', dataBase64: url.split(',')[1] };
    } catch {
      return { mimeType: file.type || 'image/jpeg', dataBase64: await fileToBase64(file) };
    }
  }

  async function docxToText(file) {
    if (!window.JSZip) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');
    const zip = await window.JSZip.loadAsync(file);
    const xmlFile = zip.file('word/document.xml');
    if (!xmlFile) throw new Error('Não consegui ler esse Word. Tente salvar como PDF e subir de novo.');
    const xml = await xmlFile.async('string');
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    return [...doc.getElementsByTagName('w:p')].map((p) =>
      [...p.getElementsByTagName('w:t')].map((t) => t.textContent).join('')
    ).filter(Boolean).join('\n');
  }

  async function xlsxToText(file) {
    if (!window.XLSX) await loadScript('https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js');
    const wb = window.XLSX.read(await file.arrayBuffer());
    return wb.SheetNames.map((name) =>
      window.XLSX.utils.sheet_to_csv(wb.Sheets[name])
    ).join('\n');
  }

  async function buildPayload(file, pastedText) {
    if (file) {
      const name = file.name.toLowerCase();
      if (file.type.startsWith('image/')) return { kind: 'file', ...(await imageToBase64(file)) };
      if (file.type === 'application/pdf' || name.endsWith('.pdf')) {
        if (file.size > 10_000_000) throw new Error('PDF muito grande (acima de 10 MB). Tente um arquivo menor.');
        return { kind: 'file', mimeType: 'application/pdf', dataBase64: await fileToBase64(file) };
      }
      if (name.endsWith('.docx')) return { kind: 'text', text: await docxToText(file) };
      if (/\.(xlsx|xls|ods)$/.test(name)) return { kind: 'text', text: await xlsxToText(file) };
      if (/\.(txt|csv)$/.test(name) || file.type.startsWith('text/')) return { kind: 'text', text: await file.text() };
      throw new Error('Formato não aceito. Suba foto, PDF, Word (.docx), planilha (.xlsx) ou texto.');
    }
    if (pastedText.trim()) return { kind: 'text', text: pastedText };
    throw new Error('Escolha um arquivo ou cole o texto da lista.');
  }

  function modal() {
    let el = document.getElementById('guest-import-modal');
    if (el) return el;
    el = document.createElement('section');
    el.id = 'guest-import-modal';
    el.className = 'guest-import-overlay';
    el.hidden = true;
    el.innerHTML = `
      <div class="guest-import-card" role="dialog" aria-modal="true" aria-labelledby="guest-import-title">
        <header class="client-panel-header">
          <div>
            <p class="eyebrow">RECEPÇÃO</p>
            <h2 id="guest-import-title">Importar lista de convidados</h2>
          </div>
          <button class="icon-button" type="button" data-guest-import-close aria-label="Fechar importação"><i data-lucide="x"></i></button>
        </header>
        <div id="guest-import-step-source">
          <p class="field-hint">Suba a foto, o PDF, o Word ou a planilha da lista — ou cole o texto. A IA lê e monta a lista para você conferir antes de salvar.</p>
          <label class="guest-import-file" for="guest-import-file">
            <i data-lucide="upload"></i>
            <span id="guest-import-file-name">Escolher arquivo (foto, PDF, Word ou planilha)</span>
          </label>
          <input id="guest-import-file" type="file" accept="image/*,.pdf,.docx,.xlsx,.xls,.ods,.csv,.txt" hidden />
          <button class="client-action-button guest-import-back" type="button" id="guest-import-copy-prompt">Copiar instrução para a IA do celular</button>
          <label class="guest-import-label" for="guest-import-text">Ou cole o texto da lista</label>
          <textarea id="guest-import-text" rows="5" placeholder="Um convidado por linha, do jeito que recebeu..."></textarea>
          <p class="client-form-feedback" id="guest-import-feedback" role="alert"></p>
          <button class="login-button" type="button" id="guest-import-read"><span>Ler lista</span><i data-lucide="sparkles"></i></button>
        </div>
        <div id="guest-import-step-review" hidden>
          <p class="field-hint" id="guest-import-summary"></p>
          <div class="guest-import-list" id="guest-import-list"></div>
          <p class="client-form-feedback" id="guest-import-review-feedback" role="alert"></p>
          <button class="login-button" type="button" id="guest-import-save"><span>Salvar convidados marcados</span><i data-lucide="check"></i></button>
          <button class="client-action-button guest-import-back" type="button" id="guest-import-back">Voltar e ler outro arquivo</button>
        </div>
      </div>`;
    document.body.appendChild(el);
    if (window.lucide) window.lucide.createIcons();

    el.querySelector('[data-guest-import-close]').addEventListener('click', close);
    el.addEventListener('click', (e) => { if (e.target === el) close(); });
    el.querySelector('#guest-import-file').addEventListener('change', (e) => {
      const f = e.target.files[0];
      el.querySelector('#guest-import-file-name').textContent = f ? f.name : 'Escolher arquivo (foto, PDF, Word ou planilha)';
    });
    el.querySelector('#guest-import-read').addEventListener('click', readList);
    el.querySelector('#guest-import-save').addEventListener('click', saveGuests);
    el.querySelector('#guest-import-back').addEventListener('click', () => showStep('source'));
    el.querySelector('#guest-import-copy-prompt').addEventListener('click', async () => {
      const prompt = 'Leia a lista de convidados desta foto/arquivo e devolva SOMENTE a lista, um convidado por linha, neste formato: Nome; Mesa. Se não tiver mesa, deixe só o nome. Não numere, não explique nada, não invente nomes.';
      try {
        await navigator.clipboard.writeText(prompt);
        feedback('#guest-import-feedback', 'Instrução copiada. Cole na IA junto com a foto ou arquivo, copie a resposta dela e cole aqui embaixo.');
      } catch {
        el.querySelector('#guest-import-text').value = prompt;
        feedback('#guest-import-feedback', 'Não consegui copiar automaticamente; a instrução está na caixa abaixo para você copiar.');
      }
    });
    return el;
  }

  function close() { modal().hidden = true; }
  function showStep(step) {
    const el = modal();
    el.querySelector('#guest-import-step-source').hidden = step !== 'source';
    el.querySelector('#guest-import-step-review').hidden = step !== 'review';
  }
  function feedback(id, msg) { modal().querySelector(id).textContent = msg || ''; }

  function open() {
    const ctx = window.plenitudeCeremonial?.getImportContext?.();
    if (!ctx?.eventId) return;
    reviewGuests = [];
    const el = modal();
    el.querySelector('#guest-import-file').value = '';
    el.querySelector('#guest-import-file-name').textContent = 'Escolher arquivo (foto, PDF, Word ou planilha)';
    el.querySelector('#guest-import-text').value = '';
    feedback('#guest-import-feedback', '');
    showStep('source');
    el.hidden = false;
    if (window.lucide) window.lucide.createIcons();
  }


  // Texto colado é lido no próprio aparelho, sem IA: aceita "Nome; Mesa" e
  // também lista simples, um nome por linha, com a mesa escrita na linha.
  function parsePastedList(text) {
    return text.split(/\r?\n/).map((raw) => {
      let line = raw.replace(/\*\*/g, '').replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim();
      if (!line) return null;
      let name = '', table = '';
      if (/[;|\t]/.test(line)) {
        const parts = line.split(/[;|\t]/).map((x) => x.trim());
        name = parts[0] || '';
        table = (parts[1] || '').replace(/^mesa\s*/i, '');
      } else {
        const mesa = line.match(/\bmesa\s*([\w-]+)/i);
        if (mesa) { table = mesa[1]; line = line.replace(mesa[0], ' '); }
        name = line.replace(/\([^)]*\)/g, ' ').replace(/\s*[-–—]\s*$/, '').replace(/\s+/g, ' ').trim();
      }
      return name ? { name, table } : null;
    }).filter(Boolean);
  }

  async function readList() {
    if (busy) return;
    const el = modal();
    const btn = el.querySelector('#guest-import-read');
    busy = true; btn.disabled = true;
    feedback('#guest-import-feedback', 'Lendo a lista... pode levar alguns segundos.');
    try {
      const file = el.querySelector('#guest-import-file').files[0] || null;
      const pasted = el.querySelector('#guest-import-text').value;
      if (!file && pasted.trim()) {
        const guests = parsePastedList(pasted);
        if (!guests.length) throw new Error('Não encontrei convidados nesse texto. Cole um convidado por linha.');
        finishReview(guests);
        return;
      }
      const payload = await buildPayload(file, pasted);
      const sb = supabase();
      if (!sb) throw new Error('Sem conexão com o banco. Recarregue o app e tente de novo.');
      const { data, error } = await sb.functions.invoke('import-guests', { body: payload });
      if (error) {
        let msg = 'Não consegui ler a lista. Tente de novo.';
        try { const body = await error.context?.json(); if (body?.error) msg = body.error; } catch { /* mantém a mensagem padrão */ }
        throw new Error(msg);
      }
      const guests = Array.isArray(data?.guests) ? data.guests.filter((g) => g && String(g.name || '').trim()) : [];
      if (!guests.length) throw new Error('Não encontrei convidados nesse arquivo. Confira se a lista está legível e tente de novo.');
      finishReview(guests);
    } catch (err) {
      feedback('#guest-import-feedback', err.message || 'Não consegui ler a lista.');
    } finally {
      busy = false; btn.disabled = false;
    }
  }

  function finishReview(guests) {
    const ctx = window.plenitudeCeremonial.getImportContext();
    const existing = new Set(ctx.guests.map((g) => norm(g.name)));
    reviewGuests = guests.map((g) => ({
      name: String(g.name).trim(),
      table: String(g.table || '').trim(),
      duplicate: existing.has(norm(g.name)),
      selected: !existing.has(norm(g.name))
    }));
    renderReview();
    showStep('review');
    feedback('#guest-import-feedback', '');
  }

  function renderReview() {
    const el = modal();
    const dup = reviewGuests.filter((g) => g.duplicate).length;
    el.querySelector('#guest-import-summary').textContent =
      `${reviewGuests.length} convidado(s) lidos. Confira os nomes, corrija o que precisar e desmarque quem não deve entrar.` +
      (dup ? ` ${dup} já estão na lista e vieram desmarcados.` : '');
    el.querySelector('#guest-import-list').innerHTML = reviewGuests.map((g, i) => `
      <div class="guest-import-row ${g.duplicate ? 'is-duplicate' : ''}">
        <label class="guest-import-check">
          <input type="checkbox" data-import-selected="${i}" ${g.selected ? 'checked' : ''} />
        </label>
        <div class="guest-import-fields">
          <input type="text" data-import-name="${i}" value="${esc(g.name)}" aria-label="Nome do convidado" />
          <input type="text" data-import-table="${i}" value="${esc(g.table)}" placeholder="Mesa (se houver)" aria-label="Mesa" />
          ${g.duplicate ? '<span class="guest-import-dup">Já está na lista</span>' : ''}
        </div>
      </div>`).join('');
  }

  async function saveGuests() {
    if (busy) return;
    const el = modal();
    const btn = el.querySelector('#guest-import-save');
    const ctx = window.plenitudeCeremonial.getImportContext();
    const rows = reviewGuests.map((g, i) => ({
      selected: el.querySelector(`[data-import-selected="${i}"]`).checked,
      name: el.querySelector(`[data-import-name="${i}"]`).value.trim(),
      table: el.querySelector(`[data-import-table="${i}"]`).value.trim()
    })).filter((g) => g.selected && g.name);
    if (!rows.length) { feedback('#guest-import-review-feedback', 'Marque pelo menos um convidado para salvar.'); return; }

    const payload = rows.map((g) => {
      const tableKey = norm(g.table).replace(/^mesa\s*/, '');
      const table = ctx.tables.find((t) => norm(t.table_number).replace(/^mesa\s*/, '') === tableKey && tableKey);
      const notes = !table && g.table ? `Mesa ${g.table.replace(/^mesa\s*/i, '')}` : null;
      return {
        event_id: ctx.eventId,
        name: g.name,
        whatsapp: null,
        table_id: table ? table.id : null,
        status: 'confirmed',
        arrived_at: null,
        notes
      };
    });

    busy = true; btn.disabled = true;
    feedback('#guest-import-review-feedback', 'Salvando...');
    try {
      const { error } = await supabase().from('guests').insert(payload);
      if (error) throw error;
      close();
      await window.plenitudeCeremonial.reloadCeremonial();
    } catch (err) {
      feedback('#guest-import-review-feedback', 'Erro ao salvar: ' + (err.message || 'tente de novo.'));
    } finally {
      busy = false; btn.disabled = false;
    }
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-open-guest-import]')) { e.preventDefault(); open(); }
  });
})();
