// Painel de gestão (apenas administradores).
(async function () {
  const { esc, fmtData, marcaHTML, toast, progressoObra } = UI;
  UI.aplicarMarca();
  const root = document.getElementById('app');
  let api;
  try { api = await criarAPI(); }
  catch (e) { root.innerHTML = `<main class="login-wrap"><div class="card login"><h1>Sem ligação</h1><p class="muted">${esc(e.message)}</p></div></main>`; return; }

  const hojeISO = () => new Date().toISOString().slice(0, 10);
  const OP = (o) => Object.entries(o);
  const ESQ = {
    obras: [
      { k: 'nome', l: 'Nome da obra' }, { k: 'morada', l: 'Morada' },
      { k: 'descricao', l: 'Descrição', t: 'textarea', largo: 1, rows: 2 },
      { k: 'data_inicio', l: 'Data de início', t: 'date' }, { k: 'data_fim_prevista', l: 'Conclusão prevista', t: 'date' },
      { k: 'estado', l: 'Estado da obra', t: 'select', op: OP(UI.ESTADO_OBRA) },
      { k: 'estado_prazo', l: 'Situação do prazo', t: 'select', op: OP({ no_prazo: 'Dentro do prazo', atencao: 'Em atenção', atrasado: 'Com atraso' }) },
      { k: 'nota_prazo', l: 'Explicação para o cliente (mostrada se em atenção / atraso)', t: 'textarea', largo: 1, rows: 2 },
      { k: 'proximos_passos', l: 'Próximos passos (um por linha)', t: 'textarea', largo: 1, rows: 4 },
      { k: 'valor_contrato', l: 'Valor do contrato (€)', t: 'number', step: '0.01' },
      { k: 'gestor_nome', l: 'Gestor de obra' }, { k: 'gestor_telefone', l: 'Telefone do gestor', t: 'tel' }, { k: 'gestor_email', l: 'Email do gestor', t: 'email' },
    ],
    fases: [
      { k: 'nome', l: 'Fase' }, { k: 'ordem', l: 'Ordem', t: 'number' },
      { k: 'peso', l: 'Peso no progresso', t: 'number', step: '0.5' },
      { k: 'estado', l: 'Estado', t: 'select', op: OP(UI.ESTADO_FASE) },
      { k: 'progresso', l: 'Progresso', t: 'range' },
      { k: 'data_inicio', l: 'Início', t: 'date' }, { k: 'data_fim', l: 'Fim', t: 'date' },
    ],
    atualizacoes: [
      { k: 'data', l: 'Data', t: 'date' }, { k: 'titulo', l: 'Título' },
      { k: 'texto', l: 'Texto para o cliente', t: 'textarea', largo: 1, rows: 3 },
      { k: 'fotos', l: 'Fotografias', t: 'fotos' },
    ],
    decisoes: [
      { k: 'titulo', l: 'O que o cliente tem de decidir' }, { k: 'prazo', l: 'Prazo', t: 'date' },
      { k: 'estado', l: 'Estado', t: 'select', op: OP({ pendente: 'Pendente (cliente responde)', respondida: 'Respondida', fechada: 'Fechada' }) },
      { k: 'descricao', l: 'Explicação / opções', t: 'textarea', largo: 1, rows: 2 },
      { k: 'resposta', l: 'Resposta do cliente', t: 'textarea', largo: 1, rows: 2, ro: 1 },
    ],
    pagamentos: [
      { k: 'descricao', l: 'Descrição' }, { k: 'valor', l: 'Valor (€)', t: 'number', step: '0.01' },
      { k: 'data_prevista', l: 'Data', t: 'date' }, { k: 'estado', l: 'Estado', t: 'select', op: OP(UI.ESTADO_PAG) },
    ],
    documentos: [
      { k: 'nome', l: 'Nome' },
      { k: 'categoria', l: 'Categoria', t: 'select', op: ['Contrato', 'Projeto', 'Licenças', 'Faturas', 'Garantias', 'Outros'].map((x) => [x, x]) },
      { k: 'caminho', l: 'Ficheiro', t: 'ficheiro' },
    ],
    perguntas: [
      { k: 'pergunta', l: 'Pergunta do cliente', t: 'textarea', largo: 1, rows: 2, ro: 1 },
      { k: 'resposta', l: 'A sua resposta (o cliente vê-a no dashboard)', t: 'textarea', largo: 1, rows: 2 },
    ],
  };
  const ABAS = [
    ['geral', 'Geral'], ['fases', 'Fases'], ['atualizacoes', 'Diário'], ['decisoes', 'Decisões'],
    ['pagamentos', 'Pagamentos'], ['documentos', 'Documentos'], ['perguntas', 'Perguntas'], ['acessos', 'Acesso de clientes'],
  ];
  const NOVO = {
    fases: (d) => ({ nome: 'Nova fase', ordem: d.fases.length + 1, peso: 1, progresso: 0, estado: 'por_iniciar' }),
    atualizacoes: () => ({ data: hojeISO(), titulo: 'Nova atualização', texto: '', fotos: [] }),
    decisoes: () => ({ titulo: 'Nova decisão', estado: 'pendente' }),
    pagamentos: () => ({ descricao: 'Novo pagamento', valor: 0, estado: 'previsto' }),
    documentos: () => ({ nome: 'Novo documento', categoria: 'Outros' }),
  };
  const ORDENAR = {
    fases: (a, b) => a.ordem - b.ordem,
    atualizacoes: (a, b) => (b.data || '').localeCompare(a.data || '') || b.criado_em.localeCompare(a.criado_em),
    decisoes: (a, b) => (a.estado === 'pendente' ? -1 : 0) - (b.estado === 'pendente' ? -1 : 0) || (b.criado_em || '').localeCompare(a.criado_em || ''),
    pagamentos: (a, b) => (a.data_prevista || '').localeCompare(b.data_prevista || ''),
    documentos: (a, b) => a.categoria.localeCompare(b.categoria),
    perguntas: (a, b) => (a.resposta ? 1 : 0) - (b.resposta ? 1 : 0) || b.criado_em.localeCompare(a.criado_em),
  };

  const st = { u: null, obras: [], obraId: null, aba: 'geral', dados: null };

  async function iniciar() {
    if (api.precisaDefinirPassword()) return UI.ecraDefinirPassword(root, api, iniciar);
    try { st.u = await api.utilizador(); } catch (e) { st.u = null; }
    if (!st.u) return UI.ecraLogin(root, api, { titulo: 'Gestão de obras', subtitulo: 'Área reservada à empresa.', aoEntrar: iniciar });
    if (st.u.papel !== 'admin') {
      root.innerHTML = `<main class="login-wrap"><div class="card login"><h1>Sem acesso</h1>
        <p class="muted">Esta área é reservada à empresa.</p><a class="btn primario" href="index.html">Ver a minha obra</a>
        <button class="link" data-sair>Sair</button></div></main>`;
      root.querySelector('[data-sair]').onclick = async () => { await api.logout(); iniciar(); };
      return;
    }
    await carregarObras(sessionStorage.getItem('admin_obra'));
  }

  async function carregarObras(selecionar) {
    st.obras = await api.listarObras();
    const id = st.obras.some((o) => o.id === selecionar) ? selecionar : st.obras[0]?.id || null;
    await abrir(id);
  }

  async function abrir(id, aba) {
    st.obraId = id;
    if (aba) st.aba = aba;
    if (id) sessionStorage.setItem('admin_obra', id);
    st.dados = id ? await api.obraCompleta(id) : null;
    render();
  }

  async function refrescar() {
    st.obras = await api.listarObras();
    st.dados = st.obraId ? await api.obraCompleta(st.obraId) : null;
    render();
  }

  // ------------------------------------------------------------------
  function campoHTML(c, v) {
    const lab = `<span>${esc(c.l)}</span>`;
    const cls = c.largo ? ' class="largo"' : '';
    const ro = c.ro ? ' readonly' : '';
    switch (c.t) {
      case 'textarea': return `<label${cls}>${lab}<textarea name="${c.k}" rows="${c.rows || 3}"${ro}>${esc(v)}</textarea></label>`;
      case 'select': return `<label${cls}>${lab}<select name="${c.k}">${c.op.map(([val, txt]) => `<option value="${esc(val)}"${v === val ? ' selected' : ''}>${esc(txt)}</option>`).join('')}</select></label>`;
      case 'range': return `<label${cls}>${lab}<div class="range"><input type="range" name="${c.k}" min="0" max="100" step="5" value="${+v || 0}"><output>${+v || 0}%</output></div></label>`;
      case 'fotos': return `<div class="largo campo-fotos" data-campo="${c.k}" data-valor="${esc(JSON.stringify(v || []))}">${lab}<div class="thumbs"></div>
        <label class="btn">+ Adicionar fotografias<input type="file" accept="image/*" multiple hidden></label></div>`;
      case 'ficheiro': return `<div class="largo campo-ficheiro" data-campo="${c.k}" data-valor="${esc(v || '')}">${lab}<div class="ficheiro-atual muted"></div>
        <label class="btn">Carregar ficheiro<input type="file" hidden></label></div>`;
      default: return `<label${cls}>${lab}<input type="${c.t || 'text'}" name="${c.k}" value="${esc(v)}"${c.step ? ` step="${c.step}"` : ''}${ro}></label>`;
    }
  }

  function registoHTML(tabela, campos, r, extra = '') {
    return `<form class="card registo" data-t="${tabela}" data-id="${esc(r.id)}">
      ${extra}${campos.map((c) => campoHTML(c, r[c.k])).join('')}
      <div class="acoes"><span class="estado-gravar">${r.criado_em ? 'Guardado' : ''}</span>
        ${tabela !== 'obras' ? '<button type="button" class="btn perigo peq" data-apagar>Apagar</button>' : ''}
        <button class="btn primario peq" type="submit">Guardar</button></div>
    </form>`;
  }

  function recolher(form, campos) {
    const o = {};
    campos.forEach((c) => {
      if (c.ro) return;
      if (c.t === 'fotos' || c.t === 'ficheiro') {
        const el = form.querySelector(`[data-campo="${c.k}"]`);
        o[c.k] = c.t === 'fotos' ? JSON.parse(el.dataset.valor || '[]') : el.dataset.valor || null;
        return;
      }
      let v = form.elements[c.k].value;
      if (c.t === 'number' || c.t === 'range') v = v === '' ? null : Number(v);
      else if (v === '') v = null;
      o[c.k] = v;
    });
    return o;
  }

  function sujo(form) { const s = form.querySelector('.estado-gravar'); s.textContent = 'Alterações por guardar'; s.classList.add('sujo'); }

  async function desenharFotos(box) {
    const lista = JSON.parse(box.dataset.valor || '[]');
    const urls = await Promise.all(lista.map((p) => api.urlFicheiro(p)));
    box.querySelector('.thumbs').innerHTML = lista.map((_, i) =>
      `<div class="thumb"><img alt="" src="${esc(urls[i])}"><button type="button" data-i="${i}" aria-label="Remover fotografia">×</button></div>`).join('');
  }
  async function desenharFicheiro(box) {
    const v = box.dataset.valor;
    const alvo = box.querySelector('.ficheiro-atual');
    if (!v) { alvo.textContent = 'Nenhum ficheiro carregado.'; return; }
    alvo.innerHTML = `<a target="_blank" rel="noopener" href="${esc(await api.urlFicheiro(v))}">Abrir ficheiro atual</a>`;
  }

  // ------------------------------------------------------------------
  function render() {
    const d = st.dados;
    const pend = d ? d.perguntas.filter((q) => !q.resposta).length : 0;
    const resp = d ? d.decisoes.filter((x) => x.estado === 'respondida').length : 0;
    root.innerHTML = `
      <header class="topo"><div class="topo-in">${marcaHTML()}
        <div class="topo-dir"><a class="btn subtil peq" href="index.html">Ver como cliente</a>
        <span class="quem">${esc(st.u.nome || st.u.email)}</span><button class="btn subtil peq" data-sair>Sair</button></div></div></header>
      ${api.demo ? '<div class="faixa demo">Modo demonstração · as alterações ficam só neste browser · <button class="link" data-repor>repor dados</button></div>' : ''}
      <div class="admin">
        <aside class="card lista-obras"><h2>Obras</h2>
          ${st.obras.map((o) => `<button class="item ${o.id === st.obraId ? 'ativo' : ''}" data-obra="${esc(o.id)}">${esc(o.nome)}<small>${esc(UI.ESTADO_OBRA[o.estado] || '')}</small></button>`).join('')}
          <button class="btn subtil" data-nova>+ Nova obra</button>
        </aside>
        <section class="painel">
          ${d ? `
            <div class="painel-cab"><div><h1>${esc(d.obra.nome)}</h1>
              <p class="muted">Progresso global: ${progressoObra(d.fases)}% · última atualização ${UI.tempoRelativo(d.obra.atualizado_em)}</p></div>
              <button class="btn subtil peq" data-recarregar>↻ Recarregar</button></div>
            <nav class="abas">${ABAS.map(([k, l]) => `<button data-aba="${k}" class="${st.aba === k ? 'ativo' : ''}">${l}${
              k === 'perguntas' && pend ? `<span class="badge">${pend}</span>` : k === 'decisoes' && resp ? `<span class="badge">${resp}</span>` : ''}</button>`).join('')}</nav>
            <div class="conteudo">${conteudoAba()}</div>`
          : '<div class="card vazio"><h2>Crie a sua primeira obra</h2><p class="muted">Use o botão «Nova obra».</p></div>'}
        </section>
      </div>`;
    ligar();
  }

  function conteudoAba() {
    const d = st.dados, a = st.aba;
    if (a === 'geral') {
      return `<p class="ajuda">Seja transparente na situação do prazo: um aviso antecipado com explicação gera mais confiança do que uma surpresa.</p>
        ${registoHTML('obras', ESQ.obras, d.obra)}
        <div><button class="btn perigo peq" data-apagar-obra>Apagar esta obra</button></div>`;
    }
    if (a === 'acessos') return '<div class="card"><p class="muted">A carregar…</p></div>';
    const ajuda = {
      fases: 'O progresso global é a média das fases, ponderada pelo «peso». Atualize o progresso semanalmente.',
      atualizacoes: 'Publicar 1–2 atualizações por semana com fotografias reduz drasticamente os telefonemas «então, como está a obra?».',
      decisoes: 'Enquanto «Pendente», o cliente vê um destaque no topo do dashboard e pode responder diretamente.',
      pagamentos: 'Mostre todo o plano de pagamentos: o cliente sabe sempre o que vem a seguir.',
      documentos: 'Ficheiros privados: só os utilizadores com acesso a esta obra os conseguem abrir.',
      perguntas: 'Perguntas feitas pelo cliente no dashboard. A resposta aparece-lhe de imediato.',
    }[a];
    const linhas = [...d[a]].sort(ORDENAR[a] || (() => 0));
    return `<p class="ajuda">${ajuda}</p>
      ${NOVO[a] ? `<div><button class="btn primario" data-adicionar>+ Adicionar</button></div>` : ''}
      ${linhas.length ? linhas.map((r) => registoHTML(a, ESQ[a], r,
        a === 'decisoes' && r.respondido_em ? `<p class="largo muted">Respondida ${UI.tempoRelativo(r.respondido_em)}</p>` :
        a === 'perguntas' ? `<p class="largo muted">Recebida ${UI.tempoRelativo(r.criado_em)}</p>` : '')).join('')
        : '<div class="card"><p class="muted">Sem registos.</p></div>'}`;
  }

  async function desenharAcessos() {
    const alvo = root.querySelector('.conteudo');
    const [perfis, acessos] = await Promise.all([api.listarPerfis(), api.acessos(st.obraId)]);
    const tem = new Set(acessos.map((x) => x.utilizador_id));
    const clientes = perfis.filter((p) => p.papel === 'cliente');
    alvo.innerHTML = `<div class="card"><h2>Quem pode ver esta obra</h2>
      <p class="ajuda" style="margin-bottom:14px">Cada cliente só vê as obras assinaladas aqui. Pode dar acesso a mais do que uma pessoa (ex.: um casal).</p>
      <div class="acessos-lista">${clientes.map((p) => `<label><input type="checkbox" data-uid="${esc(p.id)}" ${tem.has(p.id) ? 'checked' : ''}>
        <span><strong>${esc(p.nome || p.email)}</strong><small>${esc(p.email)}</small></span></label>`).join('') || '<p class="muted">Ainda não há clientes.</p>'}</div>
      <p class="ajuda" style="margin-top:16px">${api.demo
        ? 'No modo real, novos clientes são convidados em Supabase → Authentication → Users → «Invite user». Recebem um email para definir a palavra-passe e aparecem aqui automaticamente.'
        : 'Para criar um novo cliente: Supabase → Authentication → Users → «Invite user» com o email do cliente. Ele recebe um email para definir a palavra-passe e aparece aqui (recarregue a página).'}</p></div>`;
    alvo.querySelectorAll('[data-uid]').forEach((cb) => cb.addEventListener('change', async () => {
      try { await api.definirAcesso(st.obraId, cb.dataset.uid, cb.checked); toast(cb.checked ? 'Acesso concedido.' : 'Acesso removido.'); }
      catch (e) { cb.checked = !cb.checked; toast(e.message, 'bad'); }
    }));
  }

  function ligar() {
    root.querySelector('[data-sair]').onclick = async () => { await api.logout(); sessionStorage.removeItem('admin_obra'); iniciar(); };
    root.querySelector('[data-repor]')?.addEventListener('click', () => { if (confirm('Repor os dados de demonstração?')) { api.reporDemo(); location.reload(); } });
    root.querySelectorAll('[data-obra]').forEach((b) => (b.onclick = () => abrir(b.dataset.obra)));
    root.querySelector('[data-nova]').onclick = async () => {
      try {
        const o = await api.inserir('obras', { nome: 'Nova obra', estado: 'planeamento', estado_prazo: 'no_prazo', data_inicio: hojeISO() });
        st.obras = await api.listarObras(); await abrir(o.id, 'geral'); toast('Obra criada. Preencha os dados e dê acesso ao cliente.');
      } catch (e) { toast(e.message, 'bad'); }
    };
    if (!st.dados) return;
    root.querySelector('[data-recarregar]').onclick = refrescar;
    root.querySelectorAll('[data-aba]').forEach((b) => (b.onclick = () => { st.aba = b.dataset.aba; render(); }));
    root.querySelector('[data-apagar-obra]')?.addEventListener('click', async () => {
      if (!confirm(`Apagar definitivamente «${st.dados.obra.nome}» e todos os seus dados? Esta ação não pode ser anulada.`)) return;
      try { await api.apagar('obras', st.obraId); sessionStorage.removeItem('admin_obra'); await carregarObras(null); toast('Obra apagada.'); }
      catch (e) { toast(e.message, 'bad'); }
    });
    root.querySelector('[data-adicionar]')?.addEventListener('click', async () => {
      try { await api.inserir(st.aba, { obra_id: st.obraId, ...NOVO[st.aba](st.dados) }); await refrescar(); toast('Adicionado — edite e guarde.'); }
      catch (e) { toast(e.message, 'bad'); }
    });
    if (st.aba === 'acessos') desenharAcessos().catch((e) => toast(e.message, 'bad'));

    root.querySelectorAll('form.registo').forEach((form) => {
      const t = form.dataset.t, id = form.dataset.id, campos = ESQ[t];
      form.addEventListener('input', (e) => {
        if (e.target.type === 'range') e.target.nextElementSibling.textContent = e.target.value + '%';
        sujo(form);
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const patch = recolher(form, campos);
        if (t === 'perguntas') patch.respondido_em = patch.resposta ? new Date().toISOString() : null;
        if (t === 'fases' && patch.progresso === 100 && patch.estado !== 'concluida') patch.estado = 'concluida';
        try { await api.atualizar(t, id, patch); toast('Guardado — o cliente já vê a alteração.'); await refrescar(); }
        catch (err) { toast(err.message, 'bad'); }
      });
      form.querySelector('[data-apagar]')?.addEventListener('click', async () => {
        if (!confirm('Apagar este registo? Esta ação não pode ser anulada.')) return;
        try { await api.apagar(t, id); await refrescar(); toast('Apagado.'); } catch (err) { toast(err.message, 'bad'); }
      });
      form.querySelectorAll('.campo-fotos').forEach((box) => {
        desenharFotos(box);
        box.querySelector('.thumbs').addEventListener('click', (e) => {
          const i = e.target.dataset.i; if (i == null) return;
          const l = JSON.parse(box.dataset.valor); l.splice(+i, 1); box.dataset.valor = JSON.stringify(l); desenharFotos(box); sujo(form);
        });
        box.querySelector('input[type=file]').addEventListener('change', async (e) => {
          const l = JSON.parse(box.dataset.valor || '[]');
          for (const f of e.target.files) {
            try { l.push(await api.carregarFicheiro(st.obraId, f)); } catch (err) { toast(err.message, 'bad'); }
          }
          box.dataset.valor = JSON.stringify(l); e.target.value = ''; desenharFotos(box); sujo(form);
        });
      });
      form.querySelectorAll('.campo-ficheiro').forEach((box) => {
        desenharFicheiro(box);
        box.querySelector('input[type=file]').addEventListener('change', async (e) => {
          const f = e.target.files[0]; if (!f) return;
          try {
            box.dataset.valor = await api.carregarFicheiro(st.obraId, f);
            const nome = form.elements.nome; if (nome && /^Novo documento$/.test(nome.value)) nome.value = f.name.replace(/\.[^.]+$/, '');
            desenharFicheiro(box); sujo(form);
          } catch (err) { toast(err.message, 'bad'); }
        });
      });
    });
  }

  iniciar();
})();
