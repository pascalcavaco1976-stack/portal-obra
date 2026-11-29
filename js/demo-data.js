// Dados fictícios para o modo demonstração (datas relativas a hoje).
window.gerarDadosDemo = function () {
  const D = (dias) => { const x = new Date(); x.setDate(x.getDate() + dias); return x.toISOString().slice(0, 10); };
  const T = (horas) => new Date(Date.now() - horas * 3600e3).toISOString();

  const foto = (rotulo, hue) => {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='600' viewBox='0 0 800 600'>
<defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='hsl(${hue},40%,80%)'/><stop offset='1' stop-color='hsl(${hue},28%,52%)'/></linearGradient></defs>
<rect width='800' height='600' fill='url(#g)'/>
<g fill='hsl(${hue},22%,32%)' opacity='.5'><rect x='140' y='270' width='520' height='250'/><polygon points='110,280 400,120 690,280'/></g>
<g fill='hsl(${hue},20%,90%)' opacity='.75'><rect x='210' y='340' width='90' height='80'/><rect x='500' y='340' width='90' height='80'/><rect x='365' y='390' width='70' height='130'/></g>
<rect y='540' width='800' height='60' fill='rgba(0,0,0,.35)'/>
<text x='400' y='580' font-family='Segoe UI,Arial,sans-serif' font-size='24' text-anchor='middle' fill='white'>${rotulo} · imagem ilustrativa</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };
  const doc = (texto) => 'data:text/plain;charset=utf-8,' + encodeURIComponent(texto);

  const ADMIN = 'u-admin', ANA = 'u-ana', JOAO = 'u-joao';
  const A = 'obra-cascais', B = 'obra-lisboa';
  let n = 0; const id = (p) => `${p}-${++n}`;

  return {
    perfis: [
      { id: ADMIN, email: 'admin@demo.pt', nome: 'Gestão (administrador)', papel: 'admin' },
      { id: ANA, email: 'ana@demo.pt', nome: 'Ana Ribeiro', papel: 'cliente' },
      { id: JOAO, email: 'joao@demo.pt', nome: 'João Matos', papel: 'cliente' },
    ],
    obra_acessos: [{ obra_id: A, utilizador_id: ANA }, { obra_id: B, utilizador_id: JOAO }],
    obras: [
      {
        id: A, nome: 'Moradia T3 — Cascais', morada: 'Rua das Acácias 12, 2750-000 Cascais',
        descricao: 'Construção nova de moradia unifamiliar com 2 pisos, garagem e jardim.',
        data_inicio: D(-120), data_fim_prevista: D(150), estado: 'em_curso', estado_prazo: 'no_prazo', nota_prazo: '',
        proximos_passos: 'Conclusão das alvenarias do piso 1\nImpermeabilização e telha da cobertura\nInício das redes de águas e esgotos\nVisita conjunta à obra (agendar)',
        valor_contrato: 285000, gestor_nome: 'Eng.º Miguel Santos', gestor_telefone: '+351 910 000 000', gestor_email: 'obra@exemplo.pt',
        atualizado_em: T(2), criado_em: T(3000),
      },
      {
        id: B, nome: 'Remodelação T2 — Lisboa', morada: 'Av. de Roma 80, 3.º Esq., 1700-000 Lisboa',
        descricao: 'Remodelação integral: cozinha, 2 casas de banho, pavimentos e eletricidade.',
        data_inicio: D(-30), data_fim_prevista: D(45), estado: 'em_curso', estado_prazo: 'atencao',
        nota_prazo: 'O fornecedor adiou a entrega dos móveis de cozinha uma semana. Reorganizámos os trabalhos para minimizar o impacto na data final.',
        proximos_passos: 'Assentamento de azulejo nas casas de banho\nEntrega dos móveis de cozinha (nova data)\nPintura de tetos',
        valor_contrato: 62000, gestor_nome: 'Arq.ª Sofia Lopes', gestor_telefone: '+351 920 000 000', gestor_email: 'obra@exemplo.pt',
        atualizado_em: T(26), criado_em: T(1000),
      },
    ],
    fases: [
      [A, 'Estaleiro e movimento de terras', 1, 1, 100, 'concluida', -120, -106],
      [A, 'Fundações', 2, 2, 100, 'concluida', -106, -76],
      [A, 'Estrutura de betão', 3, 3, 100, 'concluida', -76, -22],
      [A, 'Alvenarias', 4, 2, 70, 'em_curso', -26, 10],
      [A, 'Cobertura', 5, 2, 25, 'em_curso', -5, 20],
      [A, 'Redes técnicas (água, eletricidade, AVAC)', 6, 2, 0, 'por_iniciar', 6, 60],
      [A, 'Acabamentos interiores', 7, 3, 0, 'por_iniciar', 50, 132],
      [A, 'Arranjos exteriores e entrega', 8, 1, 0, 'por_iniciar', 120, 150],
      [B, 'Demolições', 1, 1, 100, 'concluida', -30, -22],
      [B, 'Canalização e eletricidade', 2, 2, 100, 'concluida', -22, -5],
      [B, 'Revestimentos (azulejo e pavimento)', 3, 2, 40, 'em_curso', -6, 14],
      [B, 'Cozinha', 4, 2, 0, 'por_iniciar', 15, 30],
      [B, 'Pinturas e limpeza final', 5, 1, 0, 'por_iniciar', 30, 45],
    ].map(([o, nome, ordem, peso, progresso, estado, i, f]) => ({
      id: id('f'), obra_id: o, nome, ordem, peso, progresso, estado, data_inicio: D(i), data_fim: D(f), criado_em: T(500),
    })),
    atualizacoes: [
      [A, -0, 'Cobertura: início da estrutura do telhado', 'Hoje começámos a montagem da estrutura da cobertura. As alvenarias do piso 1 estão a 70% e a decorrer sem imprevistos.', [foto('Estrutura da cobertura', 28), foto('Alvenarias piso 1', 200)]],
      [A, -6, 'Alvenarias do rés-do-chão concluídas', 'Terminámos as paredes exteriores e interiores do rés-do-chão. Já é possível perceber a divisão da sala e cozinha.', [foto('Rés-do-chão', 35)]],
      [A, -21, 'Betonagem da laje de cobertura', 'Betonagem realizada com sucesso. A estrutura de betão está concluída, dentro do prazo previsto.', [foto('Betonagem da laje', 210), foto('Cofragem', 45), foto('Armaduras', 15)]],
      [A, -60, 'Estrutura do piso 1', 'Pilares e vigas do piso 1 executados.', [foto('Pilares piso 1', 190)]],
      [B, -1, 'Azulejo da casa de banho principal', 'Começámos o assentamento do azulejo que escolheu. A canalização foi testada e não há fugas.', [foto('Casa de banho', 190)]],
      [B, -9, 'Instalação elétrica nova concluída', 'Quadro elétrico novo instalado e certificado.', [foto('Quadro elétrico', 50)]],
    ].map(([o, dias, titulo, texto, fotos]) => ({ id: id('a'), obra_id: o, data: D(dias), titulo, texto, fotos, criado_em: T(-dias * 24) })),
    decisoes: [
      { id: id('d'), obra_id: A, titulo: 'Escolha do pavimento da sala', descricao: 'Temos 3 amostras disponíveis no escritório (carvalho natural, carvalho claro e cerâmico imitação madeira). Precisamos da sua escolha para encomendar a tempo.', prazo: D(7), estado: 'pendente', resposta: null, respondido_em: null, criado_em: T(30) },
      { id: id('d'), obra_id: A, titulo: 'Cor da caixilharia exterior', descricao: 'Antracite (RAL 7016) ou branco?', prazo: D(-10), estado: 'respondida', resposta: 'Antracite, como falámos.', respondido_em: T(300), criado_em: T(500) },
      { id: id('d'), obra_id: B, titulo: 'Puxadores dos móveis de cozinha', descricao: 'Preto mate ou inox escovado?', prazo: D(4), estado: 'pendente', resposta: null, respondido_em: null, criado_em: T(20) },
    ],
    pagamentos: [
      [A, 'Adjudicação (20%)', 57000, -125, 'pago'],
      [A, 'Fundações concluídas (15%)', 42750, -76, 'pago'],
      [A, 'Estrutura concluída (20%)', 57000, -22, 'pago'],
      [A, 'Alvenarias e cobertura (15%)', 42750, 20, 'previsto'],
      [A, 'Redes técnicas (10%)', 28500, 60, 'previsto'],
      [A, 'Acabamentos (15%)', 42750, 132, 'previsto'],
      [A, 'Entrega da obra (5%)', 14250, 150, 'previsto'],
      [B, 'Adjudicação (30%)', 18600, -32, 'pago'],
      [B, 'Infraestruturas concluídas (30%)', 18600, -5, 'faturado'],
      [B, 'Revestimentos e cozinha (30%)', 18600, 30, 'previsto'],
      [B, 'Entrega (10%)', 6200, 45, 'previsto'],
    ].map(([o, descricao, valor, dias, estado]) => ({ id: id('p'), obra_id: o, descricao, valor, data_prevista: D(dias), estado, criado_em: T(900) })),
    documentos: [
      [A, 'Contrato de empreitada', 'Contrato'], [A, 'Projeto de arquitetura', 'Projeto'], [A, 'Alvará de construção', 'Licenças'], [A, 'Fatura n.º 3', 'Faturas'],
      [B, 'Orçamento aprovado', 'Contrato'], [B, 'Planta da cozinha', 'Projeto'],
    ].map(([o, nome, categoria]) => ({ id: id('doc'), obra_id: o, nome, categoria, caminho: doc(`${nome}\n\n(Documento de demonstração)`), criado_em: T(800) })),
    perguntas: [
      { id: id('q'), obra_id: A, autor_id: ANA, pergunta: 'Posso visitar a obra num sábado de manhã?', resposta: 'Claro! Combinamos para o próximo sábado às 10h — o Eng.º Miguel estará no local.', criado_em: T(80), respondido_em: T(75) },
      { id: id('q'), obra_id: B, autor_id: JOAO, pergunta: 'A data de fim mantém-se apesar do atraso da cozinha?', resposta: null, criado_em: T(5), respondido_em: null },
    ],
  };
};
