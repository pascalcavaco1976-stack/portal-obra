// =====================================================================
//  Camada de dados: a mesma interface para Supabase (produção) e demo.
// =====================================================================
(function () {
  const CFG = window.OBRA_CONFIG || {};
  const MODO_DEMO = !CFG.SUPABASE_URL || !CFG.SUPABASE_ANON_KEY;
  const FILHAS = ['fases', 'atualizacoes', 'decisoes', 'pagamentos', 'documentos', 'perguntas'];
  const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';

  // Captado antes de o Supabase limpar o URL (links de convite / recuperação)
  const HASH_INICIAL = location.hash || '';

  function carregarScript(src) {
    return new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = () => falha(new Error('Sem ligação ao servidor.'));
      document.head.appendChild(s);
    });
  }

  // -------------------------------------------------------------------
  //  PRODUÇÃO — Supabase. O filtro por cliente é feito pela RLS na BD.
  // -------------------------------------------------------------------
  function criarSupabaseAPI() {
    const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
    const chk = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
    const urlCache = new Map();
    let precisaPassword = /type=(invite|recovery)/.test(HASH_INICIAL);
    sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') precisaPassword = true; });

    async function perfil() {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return null;
      const { data } = await sb.from('perfis').select('*').eq('id', session.user.id).single();
      return data || null;
    }

    return {
      demo: false,
      async login(email, password) {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw new Error('Email ou palavra-passe incorretos.');
        return perfil();
      },
      async logout() { await sb.auth.signOut(); },
      utilizador: perfil,
      async recuperarPassword(email) {
        chk(await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.href.split('#')[0] }));
      },
      precisaDefinirPassword: () => precisaPassword,
      async definirPassword(p) { chk(await sb.auth.updateUser({ password: p })); precisaPassword = false; },

      async listarObras() {
        return chk(await sb.from('obras').select('*').order('criado_em', { ascending: false }));
      },
      async obraCompleta(id) {
        const [obra, ...filhas] = await Promise.all([
          sb.from('obras').select('*').eq('id', id).single(),
          ...FILHAS.map((t) => sb.from(t).select('*').eq('obra_id', id)),
        ]);
        const r = { obra: chk(obra) };
        FILHAS.forEach((t, i) => (r[t] = chk(filhas[i])));
        return r;
      },
      async inserir(t, row) { return chk(await sb.from(t).insert(row).select().single()); },
      async atualizar(t, id, patch) { return chk(await sb.from(t).update(patch).eq('id', id).select().single()); },
      async apagar(t, id) { chk(await sb.from(t).delete().eq('id', id)); },

      async carregarFicheiro(obraId, file) {
        const ext = ((file.name || '').split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
        const caminho = `${obraId}/${crypto.randomUUID()}.${ext}`;
        chk(await sb.storage.from('obras').upload(caminho, file, { contentType: file.type }));
        return caminho;
      },
      async urlFicheiro(caminho) {
        if (!caminho) return '';
        if (/^(https?:|data:)/.test(caminho)) return caminho;
        const c = urlCache.get(caminho);
        if (c && c.expira > Date.now()) return c.url;
        const { data, error } = await sb.storage.from('obras').createSignedUrl(caminho, 3600);
        if (error) return '';
        urlCache.set(caminho, { url: data.signedUrl, expira: Date.now() + 50 * 60 * 1000 });
        return data.signedUrl;
      },

      async responderDecisao(id, resposta) { chk(await sb.rpc('responder_decisao', { p_id: id, p_resposta: resposta })); },
      async enviarPergunta(obraId, pergunta) {
        const u = await perfil();
        chk(await sb.from('perguntas').insert({ obra_id: obraId, autor_id: u.id, pergunta }));
      },

      async listarPerfis() { return chk(await sb.from('perfis').select('*').order('nome')); },
      async acessos(obraId) { return chk(await sb.from('obra_acessos').select('*').eq('obra_id', obraId)); },
      async definirAcesso(obraId, uid, ligar) {
        if (ligar) chk(await sb.from('obra_acessos').insert({ obra_id: obraId, utilizador_id: uid }));
        else chk(await sb.from('obra_acessos').delete().eq('obra_id', obraId).eq('utilizador_id', uid));
      },

      subscrever(obraId, cb) {
        const ch = sb.channel('obra-' + obraId);
        ch.on('postgres_changes', { event: '*', schema: 'public', table: 'obras', filter: `id=eq.${obraId}` }, cb);
        FILHAS.forEach((t) =>
          ch.on('postgres_changes', { event: '*', schema: 'public', table: t, filter: `obra_id=eq.${obraId}` }, cb));
        ch.subscribe();
        return () => sb.removeChannel(ch);
      },
    };
  }

  // -------------------------------------------------------------------
  //  DEMONSTRAÇÃO — dados no localStorage, sessão por separador.
  //  Simula as mesmas regras de acesso da RLS (só para pré-visualizar;
  //  a segurança real está na base de dados).
  // -------------------------------------------------------------------
  function criarDemoAPI() {
    const KEY = 'portal_obra_demo_v1';
    const SKEY = 'portal_obra_demo_sessao';
    const ouvintes = new Set();
    const blobs = new Map();
    const agora = () => new Date().toISOString();
    const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
    const clone = (x) => JSON.parse(JSON.stringify(x));

    function carregar() {
      let d = null;
      try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
      if (!d) { d = window.gerarDadosDemo(); localStorage.setItem(KEY, JSON.stringify(d)); }
      return d;
    }
    function guardar(d) {
      try { localStorage.setItem(KEY, JSON.stringify(d)); }
      catch (e) { throw new Error('Limite de armazenamento do modo demonstração atingido (use fotos mais pequenas).'); }
      ouvintes.forEach((f) => f());
    }
    window.addEventListener('storage', (e) => { if (e.key === KEY) ouvintes.forEach((f) => f()); });

    const eu = () => { const id = sessionStorage.getItem(SKEY); return id ? carregar().perfis.find((p) => p.id === id) || null : null; };
    const temAcesso = (d, obraId) => {
      const u = eu(); if (!u) return false;
      return u.papel === 'admin' || d.obra_acessos.some((a) => a.obra_id === obraId && a.utilizador_id === u.id);
    };
    const exigeAdmin = () => { const u = eu(); if (!u || u.papel !== 'admin') throw new Error('Sem permissão.'); };
    const tocar = (d, obraId) => { const o = d.obras.find((o) => o.id === obraId); if (o) o.atualizado_em = agora(); };

    function lerDataURL(file) {
      return new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = falha; r.readAsDataURL(file); });
    }
    async function reduzirImagem(file) {
      const url = await lerDataURL(file);
      const img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = url; });
      const escala = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * escala); c.height = Math.round(img.height * escala);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.72);
    }

    return {
      demo: true,
      async login(email, password) {
        const d = carregar();
        const p = d.perfis.find((p) => p.email.toLowerCase() === email.trim().toLowerCase());
        if (!p || password !== 'demo') throw new Error('Email ou palavra-passe incorretos.');
        sessionStorage.setItem(SKEY, p.id);
        return clone(p);
      },
      async logout() { sessionStorage.removeItem(SKEY); },
      async utilizador() { const u = eu(); return u ? clone(u) : null; },
      async recuperarPassword() { throw new Error('Não disponível no modo demonstração.'); },
      precisaDefinirPassword: () => false,
      async definirPassword() {},

      async listarObras() {
        const d = carregar();
        return clone(d.obras.filter((o) => temAcesso(d, o.id)).sort((a, b) => b.criado_em.localeCompare(a.criado_em)));
      },
      async obraCompleta(id) {
        const d = carregar();
        if (!temAcesso(d, id)) throw new Error('Obra não encontrada.');
        const r = { obra: d.obras.find((o) => o.id === id) };
        FILHAS.forEach((t) => (r[t] = d[t].filter((x) => x.obra_id === id)));
        return clone(r);
      },
      async inserir(t, row) {
        exigeAdmin();
        const d = carregar();
        const novo = { id: uid(), criado_em: agora(), ...row };
        if (t === 'obras') novo.atualizado_em = novo.criado_em;
        d[t].push(novo);
        if (row.obra_id && t !== 'perguntas') tocar(d, row.obra_id);
        guardar(d);
        return clone(novo);
      },
      async atualizar(t, id, patch) {
        exigeAdmin();
        const d = carregar();
        const x = d[t].find((x) => x.id === id);
        if (!x) throw new Error('Registo não encontrado.');
        Object.assign(x, patch);
        if (t !== 'perguntas') tocar(d, t === 'obras' ? id : x.obra_id);
        guardar(d);
        return clone(x);
      },
      async apagar(t, id) {
        exigeAdmin();
        const d = carregar();
        const x = d[t].find((x) => x.id === id);
        d[t] = d[t].filter((r) => r.id !== id);
        if (t === 'obras') FILHAS.concat('obra_acessos').forEach((tt) => (d[tt] = d[tt].filter((r) => r.obra_id !== id)));
        else if (x && t !== 'perguntas') tocar(d, x.obra_id);
        guardar(d);
      },
      async carregarFicheiro(obraId, file) {
        exigeAdmin();
        return file.type && file.type.startsWith('image/') ? reduzirImagem(file) : lerDataURL(file);
      },
      async urlFicheiro(c) {
        if (!c) return '';
        // Os browsers bloqueiam abrir "data:" diretamente; converte documentos em blob:
        if (c.startsWith('data:') && !c.startsWith('data:image')) {
          if (!blobs.has(c)) blobs.set(c, URL.createObjectURL(await (await fetch(c)).blob()));
          return blobs.get(c);
        }
        return c;
      },

      async responderDecisao(id, resposta) {
        const d = carregar();
        const x = d.decisoes.find((x) => x.id === id);
        if (!x || !temAcesso(d, x.obra_id)) throw new Error('Sem permissão.');
        if (x.estado !== 'pendente') throw new Error('Esta decisão já foi respondida.');
        Object.assign(x, { resposta: resposta.slice(0, 4000), estado: 'respondida', respondido_em: agora() });
        guardar(d);
      },
      async enviarPergunta(obraId, pergunta) {
        const d = carregar();
        if (!temAcesso(d, obraId)) throw new Error('Sem permissão.');
        d.perguntas.push({ id: uid(), obra_id: obraId, autor_id: eu().id, pergunta, resposta: null, criado_em: agora(), respondido_em: null });
        guardar(d);
      },

      async listarPerfis() { exigeAdmin(); return clone(carregar().perfis); },
      async acessos(obraId) { exigeAdmin(); return clone(carregar().obra_acessos.filter((a) => a.obra_id === obraId)); },
      async definirAcesso(obraId, uidU, ligar) {
        exigeAdmin();
        const d = carregar();
        d.obra_acessos = d.obra_acessos.filter((a) => !(a.obra_id === obraId && a.utilizador_id === uidU));
        if (ligar) d.obra_acessos.push({ obra_id: obraId, utilizador_id: uidU });
        guardar(d);
      },

      subscrever(obraId, cb) { ouvintes.add(cb); return () => ouvintes.delete(cb); },
      reporDemo() { localStorage.removeItem(KEY); },
    };
  }

  window.criarAPI = async function () {
    if (MODO_DEMO) return criarDemoAPI();
    if (!window.supabase) await carregarScript(SUPABASE_CDN);
    return criarSupabaseAPI();
  };
})();
