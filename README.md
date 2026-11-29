# Portal de Obra — dashboard para clientes

Cada cliente entra com o seu email e palavra-passe e vê **apenas a(s) sua(s) obra(s)**, sempre atualizada(s) em tempo real:
progresso, cronograma, diário com fotografias, decisões que precisa de tomar, pagamentos, documentos e um canal de perguntas.

| Página | Quem usa | Para quê |
|---|---|---|
| `index.html` | Clientes | Ver a obra, responder a decisões, colocar perguntas |
| `admin.html` | A empresa | Criar obras, atualizar fases, publicar fotos, responder, dar acessos |

## Como funciona a segurança (cada cliente só vê a sua)

- O isolamento está **na base de dados** (Supabase, Row Level Security) — ver `supabase/schema.sql`.
  Mesmo que alguém mexa no código do site, a base de dados só devolve as linhas das obras a que esse utilizador tem acesso.
- Quem vê o quê é definido na tabela `obra_acessos` (separador **Acesso de clientes** no painel).
- Só administradores podem alterar dados. Os clientes só podem: responder a decisões da sua obra e enviar perguntas.
- Fotografias e documentos ficam num bucket **privado**; o cliente recebe links temporários (1 hora).
- Não há registo público: só entra quem for convidado por si.

## Pré-visualizar já (modo demonstração)

Com `config.js` vazio, o portal usa dados fictícios. Contas: `ana@demo.pt`, `joao@demo.pt`, `admin@demo.pt` (palavra-passe `demo`).
Para servir localmente no Windows:

```powershell
powershell -ExecutionPolicy Bypass -File servir.ps1
```
e abrir http://localhost:8080

## Pôr em produção (Supabase + GitHub Pages)

1. **Supabase → SQL Editor → New query**: colar todo o `supabase/schema.sql` e clicar **Run**.
2. **Authentication → Sign In / Providers → Email**: desligar **Allow new users to sign up**.
3. **Authentication → URL Configuration**: em *Site URL* colocar o endereço final do portal
   (ex.: `https://<utilizador>.github.io/<repositorio>/`) e adicioná-lo também a *Redirect URLs*.
4. **Authentication → Users → Invite user** com o seu email. Abra o email, defina a palavra-passe.
   Depois, no SQL Editor: `update public.perfis set papel = 'admin' where email = 'o-seu@email.pt';`
5. **Project Settings → API**: copiar *Project URL* e a chave *anon / publishable* para `config.js`
   (nunca a `service_role`). Ajustar também o nome da empresa, logótipo e cor.
6. **GitHub**: enviar estes ficheiros para um repositório → *Settings → Pages* → *Deploy from branch* (`main`, pasta `/`).
7. (Recomendado) Personalizar o email de convite em **Authentication → Emails → Invite user** com a sua marca e uma frase como
   «A sua obra já pode ser acompanhada online».

## Rotina para cada novo cliente

1. Supabase → Authentication → Users → **Invite user** (email do cliente).
2. Painel `admin.html` → **+ Nova obra** → preencher *Geral*, *Fases*, *Pagamentos*, *Documentos*.
3. Separador **Acesso de clientes** → assinalar o cliente.

## Boas práticas para reduzir chamadas e emails

- Publicar 1–2 entradas no **Diário** por semana, sempre com fotografias.
- Atualizar o **progresso das fases** semanalmente (o cliente vê «Atualizado há X» — uma data recente gera confiança).
- Usar **Decisões** em vez de emails para escolhas de materiais: ficam registadas com data.
- Ser transparente na **situação do prazo**: um aviso «Em atenção» com explicação evita a chamada preocupada.
- Responder às **Perguntas** no painel (a resposta aparece de imediato ao cliente).

## Teste de isolamento (fazer uma vez em produção)

Crie dois clientes de teste com obras diferentes. Entre como o cliente A e, na consola do browser (F12), execute:

```js
const a = await criarAPI(); await a.listarObras();          // deve mostrar só a obra do A
await a.obraCompleta('<id-da-obra-do-B>');                  // deve dar erro
```
