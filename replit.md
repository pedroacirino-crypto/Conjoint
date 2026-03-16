# Workspace

## Overview

pnpm workspace monorepo usando TypeScript. Aplicação de experimento de conjoint analysis para produtos financeiros (maquininhas de pagamento).

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Frontend**: React + Vite + Tailwind CSS + Shadcn/UI
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server
│   └── conjoint/           # React + Vite frontend (experimento conjoint)
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Aplicação Conjoint

### Páginas
- `/` — Tela de boas-vindas com botão para iniciar a pesquisa
- `/survey` — Pesquisa: dois cards lado a lado (Oferta A / Oferta B) com atributos do produto
- `/analysis` — Resultados da regressão logística com coeficientes e importância relativa

### Atributos dos Produtos
- `priceRate`: taxa de processamento [1.5, 1.9, 2.3, 2.7]
- `settlementSpeed`: velocidade de liquidação ["D0", "D1"]
- `posDevice`: maquininha ["included", "not_included"]
- `monthlyFee`: taxa mensal [0, 10, 20]

### API Routes
- `GET /api/conjoint/offers` — gera par aleatório de ofertas
- `POST /api/conjoint/choices` — registra a escolha do usuário
- `GET /api/conjoint/analysis` — executa regressão logística e retorna coeficientes

### Database Schema
- Tabela `choices` com: id, timestamp, atributos de A e B, e escolha do usuário

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references
