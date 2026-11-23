# ProExpense — Frontend

Interface web (React 19 + Vite + Tailwind 4) para o backend ProExpense (branch `feature/expenses_installments`).

## Rodando

```bash
npm install
npm run dev        # http://localhost:5173
```

Por padrão o frontend consome o backend publicado em `https://proexpense-backend.onrender.com`.

- **Desenvolvimento**: as chamadas a `/api` passam pelo proxy do Vite (o backend não habilita CORS). Para usar o
  backend local, crie um `.env.local` com `VITE_BACKEND_URL=http://localhost:8090`.
- **Build de produção**: as chamadas vão para `/api` na mesma origem. Na Vercel, o rewrite de `vercel.json`
  encaminha `/api/*` ao Render, então não há CORS. Para chamar outro backend diretamente, defina
  `VITE_API_BASE_URL` no build (esse backend precisa liberar CORS para a origem do frontend).
- O plano gratuito do Render hiberna o serviço; a primeira requisição após inatividade pode levar até ~1 minuto.

## Funcionalidades

- **Login e cadastro**: e-mail e senha via `/api/v1/auth/signin` e `/api/v1/auth/signup`. O JWT é enviado como
  `Authorization: Bearer` em todas as chamadas e fica salvo no navegador; quando expira ou é recusado (401, ou 403 sem
  corpo), a sessão é encerrada. Como o login devolve só o token, o usuário é localizado em `/users` pelo e-mail
  (subject do token). As mensagens de erro do backend (em inglês) são traduzidas em `api/messages.ts`.
- **Conta**: após o login, escolha (ou crie) uma conta; a seleção fica salva no navegador.
- **Despesas**: visão mensal com filtros por cartão, categoria e busca; criação, edição e exclusão.
- **Compras parceladas**: no crédito, divide o valor total em 2 a 120 parcelas com vencimento mensal, em dia fixo do mês
  ou em intervalo personalizado (dias/meses/anos). A prévia replica o `InstallmentScheduler` e o rateio do backend
  (centavos restantes vão para a 1ª parcela).
- **Parcelamentos**: agrupa as parcelas de cada compra (o backend não expõe um id de grupo; o agrupamento usa conta,
  dono, nome e número de parcelas), mostra progresso, saldo a vencer e permite excluir a compra inteira.
- **Relatórios**: por conta ou unificado (todas as contas do usuário), por mês, ano, intervalo ou todo o histórico.
  Totais por crédito/débito, parcelas e sem categoria; evolução mensal; quebras por conta, categoria, cartão, quem pagou
  e forma de pagamento (clicar em um item filtra o detalhamento); exportação do detalhamento em CSV. No unificado,
  categorias com o mesmo nome em contas diferentes são somadas.
- **Cartões**, **Categorias** (com o total das despesas sem categoria) e **Membros** da conta.

## Estrutura

```
src/
  api/         cliente HTTP (ProblemDetail → ApiError), tipos e endpoints
  lib/         datas, formatação, lógica de parcelas
  session/     sessão (usuário logado/conta) e dados carregados da conta
  components/  UI base, ícones e toasts
  pages/       login, seleção de conta e layout da conta
  features/    despesas, parcelamentos, relatórios, cartões, categorias, membros
```
