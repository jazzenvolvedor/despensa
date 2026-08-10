# Despensa — controle de estoque doméstico

PWA mobile-first e offline-first para controlar o estoque de casa: despensa,
geladeira, freezer, banheiro e área de serviço. Prevê quando cada produto vai
acabar a partir do seu próprio histórico de consumo, sugere o que comprar e
mantém tudo no dispositivo — sem backend, sem conta, sem nuvem.

## Stack

React 18 + TypeScript + Vite · Zustand (config persistida via IndexedDB) ·
Dexie.js (IndexedDB) · TailwindCSS (tokens customizados, sem paleta padrão) ·
`vite-plugin-pwa` · Recharts · date-fns (pt-BR) · react-router-dom · Vitest.

## Design

A identidade visual vem do pacote entregue pelo design (`design/`): paleta
rosa kawaii — `#C95F81` (principal), `#FDF6F8` (creme rosado), `#E9A6B8`
(rosa claro) e `#A84665` (rosa profundo) — tipografia **Nunito** (arredondada,
pesos 700/800) com **JetBrains Mono** nos números tabulares, cantos de 20px
nos cartões e sombras tingidas de rosa.

Os cinco ícones de navegação e o ícone do app/favicon são os arquivos do
design (`design/icons/*.svg`), usados sem alteração — os de navegação usam
`currentColor`, então herdam o tema. O mascote gatinho em `src/components/mascote/`
reaproveita a geometria do ícone do app, recolorida para viver sobre o fundo
das telas.

**Tokens `-texto`:** o rosa principal do design é lindo em preenchimento, mas
fica em 3,6:1 sobre o creme — abaixo do mínimo AA (4,5:1) para texto pequeno.
Por isso texto e ícones pequenos usam `--primary-texto` (`#A44463`), derivado
do rosa profundo que o próprio design já usa nos traços do gatinho. Mesma
lógica para `--ok-texto`, `--warn-texto` e `--danger-texto`. Auditado no
navegador: 0 falhas de contraste nos temas claro e escuro.

## Como rodar

```bash
npm install
npm run dev       # servidor de desenvolvimento em http://localhost:5173
```

```bash
npm run build      # build de produção em dist/ (inclui o service worker)
npm run preview    # serve o build de produção em http://localhost:4173
npm run test        # roda a suíte Vitest (motor de métricas)
npm run test -- --coverage
npm run lint
```

O app sempre abre vazio — sem produtos de exemplo, sem dados fictícios. Todo
o estoque é cadastrado por você (botão "+" na tela Estoque, ou "Cadastrar
primeiro produto" nos estados vazios).

## Estrutura

```
src/
├── types/       # Produto, Lote, EventoConsumo, Compra, CicloDeVida...
├── lib/
│   ├── metrics.ts        # motor de métricas — puro, testado (metrics.test.ts)
│   ├── acuracia.ts        # acurácia retrospectiva da previsão (tela Métricas)
│   ├── copy.ts, format.ts # texto e formatação pt-BR
│   └── backup.ts, csv.ts  # exportação/importação
├── db/           # schema Dexie
├── store/        # Zustand: config (persistida), domínio, UI
├── hooks/        # useProdutosComputados — liga store + metrics.ts
├── components/   # UI compartilhada, cartões de produto, régua do mês
├── screens/      # Hoje, Estoque, Produto, Lista de compras, Métricas, Ajustes
└── router/       # rotas (lazy) + layout
```

## Motor de métricas

`src/lib/metrics.ts` não depende de React, Zustand ou Dexie — só recebe os
dados e (opcionalmente) a data de referência, e devolve a previsão. A taxa de
consumo diário tenta, nessa ordem: eventos de uso diretos (últimos 90 dias,
mínimo 14 dias de histórico) → duração de ciclos "abri/acabou" → intervalo
entre recompras → `null` ("aprendendo", nunca inventa um número). Um EWMA
(α = 0,3) suaviza cada estratégia para que uma semana ou ciclo atípico não
domine a estimativa. A cobertura de testes (`npm run test -- --coverage`)
cobre os quatro estados de confiança, a classificação de atenção e os casos
sem dados.

## Decisões registradas

- **`sugestaoDeCompra`**: usa `consumoAlvo = consumoDiario × (leadTimeDias + diasDeSeguranca + horizonteCompra)` —
  não definido explicitamente no spec original; essa fórmula cobre o ponto de
  reposição mais a janela da lista de compras, para o item não voltar a
  aparecer na lista logo em seguida.
- **Persistência**: Dexie é a fonte de verdade para produtos/lotes/eventos/compras/ciclos;
  o `persist` do Zustand (com adapter IndexedDB via `idb-keyval`) cuida só das
  preferências (`leadTimeDias`, categorias, locais, tema).
- **Sem dados de exemplo**: o app não semeia nada — a despensa começa vazia e
  todo produto é cadastrado manualmente, com a unidade e o tamanho de
  embalagem reais do usuário.

## Offline

Depois do primeiro carregamento o app funciona 100% offline: o service worker
(`vite-plugin-pwa`, modo `generateSW`) faz o precache de todo o build,
incluindo as fontes self-hosted. Instalável como PWA no Android (e como app
no desktop) via "Adicionar à tela inicial" / ícone de instalação do navegador.
