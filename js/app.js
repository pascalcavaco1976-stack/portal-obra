// Dashboard do cliente.
(async function () {
  const { esc, fmtData, fmtCurta, fmtMes, fmtEuro, diasAte, tempoRelativo, progressoObra, paraData,
    ESTADO_PRAZO, ESTADO_OBRA, ESTADO_FASE, ESTADO_PAG, marcaHTML, toast } = UI;
  UI.aplicarMarca();
  const root = document.getElementById('app');
  let api;
  try { api = await criarAPI(); }
  catch (e) { root.innerHTML = `<main class="login-wrap"><div class="card login"><h1>Sem ligação</h1><p class="muted">${esc(e.message)}</p></div></main>`; return; }

  const st = { u: null, obras: [], obraId: null, dados: null, parar: null, relogio: null, pendente: false };

  async function iniciar() {
    if (api.precisaDefinirPassword()) return UI.ecraDefinirPassword(root, api, iniciar);
    try { st.u = await api.utilizador(); } catch (e) { st.u = null; }
    if (!st.u) return UI.ecraLogin(root, api, { titulo: 'Acompanhe a sua obra', subtitulo: 'Entre para ver o estado da obra, fotografias e próximos passos — sempre atualizado.', aoEntrar: iniciar });
    st.obras = await api.listarObras();
    if (!st.obras.length) return semObra();
    const guardada = sessionStorage.getItem('obra_sel');
    await abrirObra(st.obras.some((o) => o.id === guardada) ? guardada : st.obras[0].id);
  }

  function semObra() {
    root.innerHTML = `${topo()}<main class="wrap"><div class="card vazio"><h2>Ainda não há nenhuma obra associada à sua conta</h2>
      <p class="muted">Assim que a sua obra for criada, aparece aqui automaticamente.</p></div></main>`;
    ligarTopo();
  }

  async function abrirObra(id) {
    if (st.parar) st.parar();
    clearInterval(st.relogio);
    st.obraId = id;
    sessionStorage.setItem('obra_sel', id);
    await recarregar(true);
    let t;
    st.parar = api.subscrever(id, () => { clearTimeout(t); t = setTimeout(() => recarregar(), 400); });
    // Reserva: atualiza a cada 60 s e refresca os "há X min"
    st.relogio = setInterval(() => recarregar(), 60000);
  }

  async function recarregar(forcar) {
    const ativo = document.activeElement;
    if (!forcar && ativo && root.contains(ativo) && /TEXTAREA|INPUT/.test(ativo.tagName) && ativo.value) { st.pendente = true; return; }
    try { st.dados = await api.obraCompleta(st.obraId); }
    catch (e) { if (forcar) { sessionStorage.removeItem('obra_sel'); toast(e.message, 'bad'); } return; }
    const y = window.scrollY;
    render();
    if (!forcar) window.scrollTo(0, y);
  }
  root.addEventListener('focusout', () => { if (st.pendente) { st.pendente = false; setTimeout(() => recarregar(), 50); } });

  // ------------------------------------------------------------------
  function topo() {
    const sel = st.obras.length > 1
      ? `<select class="sel-obra" aria-label="Escolher obra">${st.obras.map((o) => `<option value="${esc(o.id)}" ${o.id === st.obraId ? 'selected' : ''}>${esc(o.nome)}</option>`).join('')}</select>` : '';
    return `<header class="topo"><div class="topo-in">
      ${marcaHTML()}
      <div class="topo-dir">${sel}
        ${st.u.papel === 'admin' ? '<a class="btn subtil peq" href="admin.html">Gestão</a>' : ''}
        <span class="quem" title="${esc(st.u.email)}">${esc(st.u.nome || st.u.email)}</span>
        <button class="btn subtil peq" data-sair>Sair</button>
      </div></div></header>
      ${st.u.papel === 'admin' ? '<div class="faixa">Está a ver como administrador — os clientes só veem a(s) obra(s) a que têm acesso.</div>' : ''}
      ${api.demo ? '<div class="faixa demo">Modo demonstração · dados fictícios</div>' : ''}`;
  }
  function ligarTopo() {
    root.querySelector('[data-sair]')?.addEventListener('click', async () => {
      if (st.parar) st.parar(); clearInterval(st.relogio);
      await api.logout(); sessionStorage.removeItem('obra_sel'); iniciar();
    });
    root.querySelector('.sel-obra')?.addEventListener('change', (e) => abrirObra(e.target.value));
  }

  function anel(p) {
    const r = 52, c = 2 * Math.PI * r;
    return `<div class="anel" role="img" aria-label="Progresso global ${p}%">
      <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${r}" class="anel-fundo"/>
      <circle cx="60" cy="60" r="${r}" class="anel-valor" stroke-dasharray="${(c * p) / 100} ${c}"/></svg>
      <div class="anel-txt"><strong>${p}%</strong><span>concluído</span></div></div>`;
  }

  function cronograma(fases, obra) {
    if (!fases.length) return '<p class="muted">O cronograma será publicado em breve.</p>';
    const datas = fases.flatMap((f) => [f.data_inicio, f.data_fim]).concat([obra.data_inicio, obra.data_fim_prevista])
      .filter(Boolean).map(paraData);
    if (datas.length < 2) {
      return `<ul class="fases-lista">${fases.map((f) => `<li><span>${esc(f.nome)}</span><span class="chip ${f.estado}">${ESTADO_FASE[f.estado]}</span></li>`).join('')}</ul>`;
    }
    const ini = new Date(Math.min(...datas)), fim = new Date(Math.max(...datas));
    const span = Math.max(fim - ini, 86400000);
    const pos = (d) => Math.max(0, Math.min(100, ((paraData(d) - ini) / span) * 100));
    const hoje = pos(new Date());
    const mostraHoje = new Date() >= ini && new Date() <= fim;
    const meses = [];
    for (let m = new Date(ini.getFullYear(), ini.getMonth() + 1, 1); m <= fim; m.setMonth(m.getMonth() + 1)) meses.push(new Date(m));
    const passo = meses.length > 10 ? 2 : 1;
    return `<div class="gantt">
      <div class="g-row g-cab"><div></div><div class="g-track">
        ${meses.filter((_, i) => i % passo === 0).map((m) => `<span class="g-mes" style="left:${pos(m)}%">${fmtMes(m)}</span>`).join('')}
        ${mostraHoje ? `<span class="g-hoje-lbl" style="left:${hoje}%">hoje</span>` : ''}
      </div><div></div></div>
      ${fases.map((f) => {
        const l = f.data_inicio ? pos(f.data_inicio) : 0;
        const w = f.data_inicio && f.data_fim ? Math.max(pos(f.data_fim) - l, 1.5) : 0;
        return `<div class="g-row">
          <div class="g-nome"><span>${esc(f.nome)}</span><small>${fmtCurta(f.data_inicio)} – ${fmtCurta(f.data_fim)}</small></div>
          <div class="g-track">${mostraHoje ? `<i class="g-hoje" style="left:${hoje}%"></i>` : ''}
            ${w ? `<div class="g-bar ${f.estado}" style="left:${l}%;width:${w}%"><span style="width:${+f.progresso || 0}%"></span></div>` : ''}
          </div>
          <div class="g-pct">${+f.progresso || 0}%</div></div>`;
      }).join('')}
      <div class="legenda"><span><i class="lg concluida"></i>Concluída</span><span><i class="lg em_curso"></i>Em curso</span><span><i class="lg por_iniciar"></i>Por iniciar</span></div>
    </div>`;
  }

  function render() {
    const d = st.dados, o = d.obra;
    const fases = [...d.fases].sort((a, b) => a.ordem - b.ordem);
    const prog = progressoObra(fases);
    const faseAtual = fases.find((f) => f.estado === 'em_curso') || fases.find((f) => f.estado === 'por_iniciar');
    const dias = diasAte(o.data_fim_prevista);
    const pagos = d.pagamentos.filter((p) => p.estado === 'pago').reduce((s, p) => s + +p.valor, 0);
    const totalPag = d.pagamentos.reduce((s, p) => s + +p.valor, 0) || +o.valor_contrato || 0;
    const pendentes = d.decisoes.filter((x) => x.estado === 'pendente').sort((a, b) => (a.prazo || '9').localeCompare(b.prazo || '9'));
    const outrasDec = d.decisoes.filter((x) => x.estado !== 'pendente').sort((a, b) => (b.respondido_em || '').localeCompare(a.respondido_em || ''));
    const [prazoTxt, prazoCls] = ESTADO_PRAZO[o.estado_prazo] || ESTADO_PRAZO.no_prazo;
    const diario = [...d.atualizacoes].sort((a, b) => (b.data || '').localeCompare(a.data || '') || b.criado_em.localeCompare(a.criado_em));
    const passos = (o.proximos_passos || '').split('\n').map((s) => s.trim()).filter(Boolean);
    const docs = [...d.documentos].sort((a, b) => a.categoria.localeCompare(b.categoria) || a.nome.localeCompare(b.nome));
    const perguntas = [...d.perguntas].sort((a, b) => b.criado_em.localeCompare(a.criado_em));

    root.innerHTML = `${topo()}
    <main class="wrap">
      <section class="card hero">
        <div class="hero-txt">
          <div class="chips"><span class="chip ${prazoCls}">${prazoTxt}</span><span class="chip neutro">${ESTADO_OBRA[o.estado] || ''}</span></div>
          <h1>${esc(o.nome)}</h1>
          ${o.morada ? `<p class="muted">${esc(o.morada)}</p>` : ''}
          ${o.nota_prazo && o.estado_prazo !== 'no_prazo' ? `<p class="nota ${prazoCls}">${esc(o.nota_prazo)}</p>` : ''}
          <dl class="datas">
            <div><dt>Início</dt><dd>${fmtData(o.data_inicio)}</dd></div>
            <div><dt>Conclusão prevista</dt><dd>${fmtData(o.data_fim_prevista)}</dd></div>
          </dl>
          <p class="aovivo"><span class="pulso" aria-hidden="true"></span>Atualizado ${tempoRelativo(o.atualizado_em)}</p>
        </div>
        ${anel(prog)}
      </section>

      <section class="kpis">
        <div class="card kpi"><span>Fase atual</span><strong>${esc(faseAtual ? faseAtual.nome : (fases.length ? 'Obra concluída' : '—'))}</strong>${faseAtual ? `<small>${+faseAtual.progresso || 0}% desta fase</small>` : ''}</div>
        <div class="card kpi"><span>Tempo até à conclusão</span><strong>${dias == null ? '—' : dias > 0 ? `${dias} dias` : dias === 0 ? 'Hoje' : 'Prazo atingido'}</strong><small>${fmtData(o.data_fim_prevista)}</small></div>
        <div class="card kpi"><span>Pagamentos</span><strong>${totalPag ? Math.round((pagos / totalPag) * 100) : 0}% pago</strong><small>${fmtEuro(pagos)} de ${fmtEuro(totalPag)}</small></div>
        <div class="card kpi ${pendentes.length ? 'alerta' : ''}"><span>Decisões pendentes</span><strong>${pendentes.length || 'Nenhuma'}</strong><small>${pendentes.length ? 'precisam da sua resposta' : 'está tudo em dia'}</small></div>
      </section>

      ${pendentes.length ? `
      <section class="card atencao" id="decisoes">
        <h2>Precisamos da sua decisão</h2>
        ${pendentes.map((x) => {
          const dd = diasAte(x.prazo);
          return `<form class="decisao" data-id="${esc(x.id)}">
            <div class="dec-cab"><strong>${esc(x.titulo)}</strong>${x.prazo ? `<span class="chip ${dd != null && dd < 3 ? 'bad' : 'warn'}">até ${fmtCurta(x.prazo)}</span>` : ''}</div>
            ${x.descricao ? `<p>${esc(x.descricao)}</p>` : ''}
            <textarea name="resposta" rows="2" required placeholder="Escreva aqui a sua escolha ou dúvida…"></textarea>
            <button class="btn primario" type="submit">Enviar resposta</button>
          </form>`;
        }).join('')}
      </section>` : ''}

      <div class="grelha">
        <div class="col">
          <section class="card"><h2>Cronograma</h2>${cronograma(fases, o)}</section>
          <section class="card"><h2>Diário de obra</h2>
            ${diario.length ? `<ol class="diario">${diario.map((a) => `
              <li><div class="d-data">${fmtData(a.data)}</div>
                <h3>${esc(a.titulo)}</h3>${a.texto ? `<p class="texto">${esc(a.texto)}</p>` : ''}
                ${a.fotos?.length ? `<div class="fotos">${a.fotos.map((f) => `<button class="foto" data-foto><img alt="Fotografia: ${esc(a.titulo)}" loading="lazy" data-src-path="${esc(f)}"></button>`).join('')}</div>` : ''}
              </li>`).join('')}</ol>` : '<p class="muted">As primeiras atualizações aparecem aqui.</p>'}
          </section>
        </div>
        <div class="col">
          ${passos.length ? `<section class="card"><h2>Próximos passos</h2><ol class="passos">${passos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol></section>` : ''}

          <section class="card"><h2>O seu contacto</h2>
            <p class="gestor"><strong>${esc(o.gestor_nome || '—')}</strong><span class="muted">Gestor de obra</span></p>
            <div class="contactos">
              ${o.gestor_telefone ? `<a class="btn subtil" href="tel:${esc(o.gestor_telefone.replace(/\s/g, ''))}">${esc(o.gestor_telefone)}</a>` : ''}
              ${o.gestor_email ? `<a class="btn subtil" href="mailto:${esc(o.gestor_email)}">${esc(o.gestor_email)}</a>` : ''}
            </div>
            <form class="pergunta-form">
              <label for="nova-pergunta">Tem alguma dúvida? Deixe-a aqui — respondemos nesta página.</label>
              <textarea id="nova-pergunta" name="pergunta" rows="2" required placeholder="A sua pergunta…"></textarea>
              <button class="btn primario" type="submit">Enviar pergunta</button>
            </form>
            ${perguntas.length ? `<ul class="perguntas">${perguntas.map((q) => `
              <li><p class="q">${esc(q.pergunta)}</p>
                ${q.resposta ? `<p class="r">${esc(q.resposta)}</p>` : '<p class="r espera">Aguarda resposta</p>'}
                <small class="muted">${tempoRelativo(q.criado_em)}</small></li>`).join('')}</ul>` : ''}
          </section>

          <section class="card"><h2>Pagamentos</h2>
            ${d.pagamentos.length ? `
            <div class="barra-pag" aria-hidden="true"><span style="width:${totalPag ? (pagos / totalPag) * 100 : 0}%"></span></div>
            <table class="tabela"><tbody>${[...d.pagamentos].sort((a, b) => (a.data_prevista || '').localeCompare(b.data_prevista || '')).map((p) => `
              <tr><td>${esc(p.descricao)}<small>${fmtData(p.data_prevista)}</small></td>
              <td class="num">${fmtEuro(p.valor)}</td><td><span class="chip ${p.estado === 'pago' ? 'ok' : p.estado === 'faturado' ? 'warn' : 'neutro'}">${ESTADO_PAG[p.estado]}</span></td></tr>`).join('')}
            </tbody></table>` : '<p class="muted">Sem pagamentos registados.</p>'}
          </section>

          <section class="card"><h2>Documentos</h2>
            ${docs.length ? `<ul class="docs">${docs.map((x) => `<li><a target="_blank" rel="noopener" data-href-path="${esc(x.caminho || '')}" href="#">
              <span class="doc-ico" aria-hidden="true"></span><span>${esc(x.nome)}<small>${esc(x.categoria)}</small></span></a></li>`).join('')}</ul>` : '<p class="muted">Sem documentos.</p>'}
          </section>

          ${outrasDec.length ? `<section class="card"><h2>Decisões tomadas</h2><ul class="decididas">${outrasDec.map((x) => `
            <li><strong>${esc(x.titulo)}</strong><p>${esc(x.resposta || '—')}</p><small class="muted">${x.respondido_em ? fmtData(x.respondido_em) : ''}</small></li>`).join('')}</ul></section>` : ''}
        </div>
      </div>
    </main>
    <div class="lightbox" hidden><button class="lb-fechar" aria-label="Fechar">×</button><img alt=""></div>`;

    ligarTopo();
    UI.resolverFicheiros(root, api);

    root.querySelectorAll('form.decisao').forEach((f) => f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const txt = f.resposta.value.trim(); if (!txt) return;
      f.querySelector('button').disabled = true;
      try { await api.responderDecisao(f.dataset.id, txt); f.resposta.value = ''; toast('Resposta enviada. Obrigado!'); recarregar(true); }
      catch (err) { toast(err.message, 'bad'); f.querySelector('button').disabled = false; }
    }));
    root.querySelector('.pergunta-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target, txt = f.pergunta.value.trim(); if (!txt) return;
      try { await api.enviarPergunta(st.obraId, txt); f.pergunta.value = ''; toast('Pergunta enviada.'); recarregar(true); }
      catch (err) { toast(err.message, 'bad'); }
    });

    const lb = root.querySelector('.lightbox');
    root.querySelectorAll('[data-foto]').forEach((b) => b.addEventListener('click', () => {
      lb.querySelector('img').src = b.querySelector('img').src;
      lb.querySelector('img').alt = b.querySelector('img').alt;
      lb.hidden = false;
    }));
    lb.addEventListener('click', () => (lb.hidden = true));
    document.onkeydown = (e) => { if (e.key === 'Escape') lb.hidden = true; };
  }

  iniciar();
})();
