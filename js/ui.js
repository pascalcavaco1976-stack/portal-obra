// Utilitários partilhados (formatação, marca, login, avisos).
window.UI = (function () {
  const CFG = window.OBRA_CONFIG || {};
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const paraData = (d) => { if (!d) return null; if (d instanceof Date) return d; return /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T00:00:00') : new Date(d); };
  const fmtData = (d) => { const x = paraData(d); return x ? `${x.getDate()} ${MESES[x.getMonth()]} ${x.getFullYear()}` : '—'; };
  const fmtCurta = (d) => { const x = paraData(d); return x ? `${x.getDate()} ${MESES[x.getMonth()]}` : '—'; };
  const fmtMes = (d) => MESES[d.getMonth()];
  const fmtEuro = (v) => (v == null || v === '' ? '—' : new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v));
  const hoje0 = () => { const h = new Date(); h.setHours(0, 0, 0, 0); return h; };
  const diasAte = (d) => { const x = paraData(d); return x ? Math.round((x - hoje0()) / 86400000) : null; };
  function tempoRelativo(d) {
    const x = paraData(d); if (!x) return '—';
    const s = (Date.now() - x) / 1000;
    if (s < 60) return 'agora mesmo';
    const m = s / 60; if (m < 60) return `há ${Math.floor(m)} min`;
    const h = m / 60; if (h < 24) return `há ${Math.floor(h)} h`;
    const dd = Math.floor(h / 24); if (dd < 30) return `há ${dd} dia${dd > 1 ? 's' : ''}`;
    return fmtData(x);
  }
  function progressoObra(fases) {
    const tot = fases.reduce((s, f) => s + (+f.peso || 0), 0);
    if (!tot) return 0;
    return Math.round(fases.reduce((s, f) => s + (+f.peso || 0) * (+f.progresso || 0), 0) / tot);
  }
  const ESTADO_PRAZO = {
    no_prazo: ['Dentro do prazo', 'ok'],
    atencao: ['Em atenção', 'warn'],
    atrasado: ['Com atraso', 'bad'],
  };
  const ESTADO_OBRA = { planeamento: 'Em planeamento', em_curso: 'Em curso', pausada: 'Pausada', concluida: 'Concluída' };
  const ESTADO_FASE = { por_iniciar: 'Por iniciar', em_curso: 'Em curso', concluida: 'Concluída' };
  const ESTADO_PAG = { previsto: 'Previsto', faturado: 'Faturado', pago: 'Pago' };

  function aplicarMarca() {
    if (CFG.COR_PRINCIPAL) document.documentElement.style.setProperty('--accent', CFG.COR_PRINCIPAL);
  }
  const marcaHTML = () => (CFG.EMPRESA_LOGO
    ? `<img class="logo" src="${esc(CFG.EMPRESA_LOGO)}" alt="${esc(CFG.EMPRESA_NOME)}">`
    : `<span class="logo-txt"><span class="logo-mark" aria-hidden="true"></span>${esc(CFG.EMPRESA_NOME || 'Portal de Obra')}</span>`);

  function toast(msg, tipo = 'ok') {
    let box = document.querySelector('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = `toast ${tipo}`; t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.classList.add('sai'), 3200);
    setTimeout(() => t.remove(), 3700);
  }

  const DEMO_CONTAS = [
    ['ana@demo.pt', 'Ana — cliente da obra de Cascais'],
    ['joao@demo.pt', 'João — cliente da obra de Lisboa'],
    ['admin@demo.pt', 'Administrador (a sua empresa)'],
  ];

  function ecraLogin(root, api, { titulo, subtitulo, aoEntrar }) {
    root.innerHTML = `
      <main class="login-wrap">
        <form class="card login" novalidate>
          <div class="marca">${marcaHTML()}</div>
          <h1>${esc(titulo)}</h1>
          <p class="muted">${esc(subtitulo)}</p>
          <label>Email<input type="email" name="email" required autocomplete="username"></label>
          <label>Palavra-passe<input type="password" name="password" required autocomplete="current-password"></label>
          <p class="erro" hidden></p>
          <button class="btn primario largo" type="submit">Entrar</button>
          <button type="button" class="link" data-recuperar>Esqueci-me da palavra-passe</button>
          ${api.demo ? `
            <div class="demo-box">
              <strong>Modo demonstração</strong>
              <p>Entre com uma destas contas para ver o isolamento entre clientes. Abra cada uma num separador diferente.</p>
              ${DEMO_CONTAS.map(([e, l]) => `<button type="button" class="btn subtil largo" data-demo="${e}">${esc(l)}</button>`).join('')}
            </div>` : ''}
        </form>
      </main>`;
    const form = root.querySelector('form');
    const erro = form.querySelector('.erro');
    const mostrarErro = (m) => { erro.textContent = m; erro.hidden = !m; };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      mostrarErro('');
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true; btn.textContent = 'A entrar…';
      try { const u = await api.login(form.email.value, form.password.value); await aoEntrar(u); }
      catch (err) { mostrarErro(err.message); btn.disabled = false; btn.textContent = 'Entrar'; }
    });
    form.querySelector('[data-recuperar]').addEventListener('click', async () => {
      if (!form.email.value) return mostrarErro('Escreva o seu email primeiro.');
      try { await api.recuperarPassword(form.email.value); toast('Enviámos um email para definir nova palavra-passe.'); }
      catch (err) { mostrarErro(err.message); }
    });
    form.querySelectorAll('[data-demo]').forEach((b) => b.addEventListener('click', () => {
      form.email.value = b.dataset.demo; form.password.value = 'demo'; form.requestSubmit();
    }));
  }

  function ecraDefinirPassword(root, api, aoTerminar) {
    root.innerHTML = `
      <main class="login-wrap">
        <form class="card login">
          <div class="marca">${marcaHTML()}</div>
          <h1>Defina a sua palavra-passe</h1>
          <p class="muted">Vai usá-la sempre que quiser consultar a sua obra.</p>
          <label>Nova palavra-passe<input type="password" name="p1" minlength="8" required autocomplete="new-password"></label>
          <label>Repetir<input type="password" name="p2" minlength="8" required autocomplete="new-password"></label>
          <p class="erro" hidden></p>
          <button class="btn primario largo" type="submit">Guardar e entrar</button>
        </form>
      </main>`;
    const form = root.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const erro = form.querySelector('.erro');
      if (form.p1.value.length < 8) { erro.textContent = 'Use pelo menos 8 caracteres.'; erro.hidden = false; return; }
      if (form.p1.value !== form.p2.value) { erro.textContent = 'As palavras-passe não coincidem.'; erro.hidden = false; return; }
      try { await api.definirPassword(form.p1.value); history.replaceState(null, '', location.pathname); aoTerminar(); }
      catch (err) { erro.textContent = err.message; erro.hidden = false; }
    });
  }

  // Resolve <img data-src-path> e <a data-href-path> (links temporários do Storage)
  async function resolverFicheiros(root, api) {
    const els = root.querySelectorAll('[data-src-path],[data-href-path]');
    await Promise.all([...els].map(async (el) => {
      const p = el.dataset.srcPath || el.dataset.hrefPath;
      const url = await api.urlFicheiro(p);
      if (el.dataset.srcPath) el.src = url; else el.href = url;
    }));
  }

  return {
    esc, paraData, fmtData, fmtCurta, fmtMes, fmtEuro, diasAte, tempoRelativo, progressoObra, hoje0,
    ESTADO_PRAZO, ESTADO_OBRA, ESTADO_FASE, ESTADO_PAG,
    aplicarMarca, marcaHTML, toast, ecraLogin, ecraDefinirPassword, resolverFicheiros,
  };
})();
