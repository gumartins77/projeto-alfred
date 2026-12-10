# Relatórios de Manutenção · Mundial (v2)

PWA para criar, consultar e exportar boletins de manutenção de máquinas — pensado para uso em campo, no celular.

**Stack:** Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Auth + Postgres com RLS) · jsPDF/AutoTable · Netlify

## Rodando localmente

```bash
cp .env.local.example .env.local   # preencha URL e anon key do Supabase
npm install
npm run dev        # http://localhost:3000
```

| Script | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` / `npm start` | build e servidor de produção (o service worker só é registrado em produção) |
| `npm run lint` / `npm run typecheck` | ESLint 9 e TypeScript |
| `npm run icons` | regenera os ícones do PWA a partir de `public/logo.png` |

## Banco de dados

Rode as migrations de `migrations/` em ordem no SQL Editor do Supabase. A **004** (v2) é idempotente e adiciona:
índice composto para a listagem, número de relatório único por usuário, limites de tamanho, proteção de `user_id`/`created_at`
contra alteração e políticas RLS otimizadas.

No painel do Supabase, em **Authentication → URL Configuration**, adicione `https://SEU-DOMINIO/redefinir-senha`
às *Redirect URLs* (usado pelo "Esqueci minha senha").

## Estrutura

```
app/
  (app)/             rotas autenticadas (layout único com guarda de login + header)
    dashboard/       lista, indicadores, filtros, PDF mensal
    novo-relatorio/  criação (com rascunho automático no dispositivo)
    relatorio/[id]/  visualização, edição, PDF, impressão e exclusão
  redefinir-senha/   troca de senha via link de e-mail
components/
  ui/                botão, campos, card, toast, diálogo de confirmação
  report/            formulário compartilhado (criar/editar), editores e visualização
  pwa/               service worker, atualização, instalação, status offline
lib/
  reports.ts         acesso a dados (whitelist de campos, numeração, peças)
  pdf.ts             PDF vetorial (carregado sob demanda)
  auth.tsx           contexto de autenticação
public/sw.js         service worker (network-first p/ páginas, cache p/ assets, nunca cacheia o Supabase)
```

## O que mudou na v2

**Segurança**
- Corrigido XSS na geração de PDF (dados do usuário eram injetados via `innerHTML`).
- Gravação com whitelist de campos (antes o objeto inteiro, incluindo `id`/`user_id`, era enviado no update).
- Headers de segurança: CSP, `X-Frame-Options`, HSTS, `Referrer-Policy`, `Permissions-Policy`; `X-Powered-By` removido.
- Next.js 14.2.3 → 16 (a versão antiga tinha CVEs conhecidos, incl. bypass de middleware). `npm audit`: 0 vulnerabilidades.
- Auth com PKCE, recuperação de senha, mensagens que não revelam se um e-mail existe.

**Dados / confiabilidade**
- Ao editar, as peças antigas eram apagadas *antes* de inserir as novas — se a inserção falhasse, eram perdidas. Agora insere primeiro e só depois remove.
- Erros não são mais engolidos silenciosamente; criação é desfeita se as peças falharem.
- Numeração baseada no maior número existente (não na contagem) + retry em conflito; não duplica após exclusões nem em criação simultânea.
- Listagem busca só as colunas necessárias; PDF mensal usa 2 consultas no total.

**Performance**
- jsPDF carregado sob demanda (fora do bundle inicial); html2canvas removido. PDFs ~90% menores, com texto selecionável.
- Busca com `useDeferredValue`, sem acentos; consultas em paralelo.

**UX / PWA**
- Identidade visual Mundial (vermelho #D3001C, Source Sans 3 — equivalente aberto da Myriad Pro).
- Ícones corrigidos (os antigos `icon-192/512.png` estavam vazios), manifest com atalhos, página offline, aviso de "nova versão", instruções de instalação para iPhone, banner offline.
- Indicadores no dashboard, filtros por período/tipo, excluir e imprimir relatório, duplicar itens/peças, máscara de telefone, validação, aviso de alterações não salvas, rascunho automático, toasts no lugar de `alert()`, zoom liberado (acessibilidade).
