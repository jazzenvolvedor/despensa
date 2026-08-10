# Prompt — Sistema de controle de estoque doméstico (PWA)

> Cole o conteúdo abaixo em uma nova sessão do Claude Code, em um diretório vazio.

---

Construa uma aplicação web progressiva (PWA) para controle de estoque doméstico, mobile-first, offline-first, em português do Brasil.

## Stack obrigatória

- React 18 + TypeScript + Vite
- Zustand para estado global (com middleware `persist` apontando para IndexedDB)
- Dexie.js como camada de persistência (IndexedDB)
- TailwindCSS (tokens customizados no `tailwind.config.ts`, sem cores default do Tailwind na UI)
- `vite-plugin-pwa` com service worker, manifest e ícone; instalável no Android
- Recharts para gráficos
- date-fns com locale pt-BR
- Sem backend. Sem autenticação. Todos os dados ficam no dispositivo.
- Exportar/importar backup em JSON e exportar histórico em CSV.

## Domínio e modelo de dados

```ts
type Unidade = 'un' | 'g' | 'kg' | 'ml' | 'L' | 'rolo' | 'pacote';

interface Produto {
  id: string;
  nome: string;
  categoria: string;          // Alimentos, Limpeza, Higiene, Pet, Bebidas, Outros
  local: string;              // Despensa, Geladeira, Freezer, Armário do banheiro, Área de serviço
  unidade: Unidade;
  tamanhoEmbalagem: number;   // ex.: 5 (kg) para um saco de arroz
  quantidadeAtual: number;    // na mesma unidade
  estoqueMinimoManual?: number; // opcional; se ausente, o sistema calcula o ponto de reposição
  perecivel: boolean;
  precoMedio?: number;
  marcaPreferida?: string;
  arquivado: boolean;
}

interface Lote {                // apenas para perecíveis
  id: string; produtoId: string;
  quantidade: number; validade: string; compraId?: string;
}

interface EventoConsumo {
  id: string; produtoId: string; data: string;
  quantidade: number;
  tipo: 'uso' | 'descarte' | 'vencido' | 'ajuste_inventario';
}

interface Compra {
  id: string; produtoId: string; data: string;
  quantidade: number; precoUnitario?: number; mercado?: string;
}

interface CicloDeVida {         // derivado, não editável pelo usuário
  produtoId: string;
  abertoEm: string; esgotadoEm: string; duracaoDias: number;
}
```

## Motor de métricas

Implemente em `src/lib/metrics.ts`, puro, sem dependência de React, com testes unitários em Vitest.

**Taxa de consumo diário (`consumoDiario`)** — use a primeira estratégia com dados suficientes:

1. **Direta:** soma dos `EventoConsumo` do tipo `uso` nos últimos 90 dias ÷ número de dias observados (do primeiro evento até hoje, mínimo 14 dias).
2. **Por ciclo:** mediana da `duracaoDias` dos `CicloDeVida` fechados; `consumoDiario = tamanhoEmbalagem / medianaDuracao`. Use quando o usuário só registra "abri" e "acabou" (shampoo, detergente).
3. **Por recompra:** mediana do intervalo entre `Compra` consecutivas; mesma fórmula do item 2.
4. **Sem dados:** retorne `null`. A UI deve mostrar "aprendendo" em vez de inventar um número.

Aplique média móvel exponencial (α = 0,3) sobre as observações para que mudanças de hábito apareçam sem que um mês atípico domine o cálculo.

**Derivadas:**

```
diasDeCobertura     = quantidadeAtual / consumoDiario
dataPrevistaFim     = hoje + diasDeCobertura
pontoDeReposicao    = consumoDiario * (leadTimeDias + diasDeSeguranca)
sugestaoDeCompra    = max(0, tamanhoEmbalagem * ceil((consumoAlvo - quantidadeAtual) / tamanhoEmbalagem))
custoMensalEstimado = consumoDiario * 30 * (precoMedio / tamanhoEmbalagem)
```

Padrões configuráveis: `leadTimeDias = 3`, `diasDeSeguranca = 5`, `horizonteCompra = 14` dias.

**Confiança da previsão** — exiba sempre junto do número, nunca esconda a incerteza:

| Nível | Critério |
|---|---|
| Alta | ≥ 4 ciclos fechados ou ≥ 60 dias de eventos, desvio-padrão < 25% da média |
| Média | 2–3 ciclos ou 30–59 dias |
| Baixa | 1 ciclo ou < 30 dias |
| Aprendendo | sem dados suficientes; mostrar "registre mais alguns usos" |

## Classificação de atenção

Quatro estados, calculados em tempo real e usados de forma consistente em toda a UI:

| Estado | Regra | Cor |
|---|---|---|
| `esgotado` | `quantidadeAtual == 0` | `--danger` |
| `critico` | `diasDeCobertura <= leadTimeDias` ou lote vence em ≤ 3 dias | `--danger` |
| `atencao` | `quantidadeAtual <= pontoDeReposicao` ou lote vence em ≤ 10 dias | `--warn` |
| `ok` | demais casos | `--ok` |

Regra de ordenação global: `esgotado` → `critico` → `atencao` → `ok`; dentro de cada grupo, menor `diasDeCobertura` primeiro. Produtos em `atencao` ou pior nunca ficam abaixo da dobra na tela inicial.

## Telas

1. **Hoje** (rota inicial) — o que precisa de atenção, agrupado por estado, com ação de um toque para "Registrar uso" e "Comprei". Se nada estiver em alerta, o estado vazio é um convite, não uma tela em branco: sugira o próximo produto que vai acabar e a data.
2. **Estoque** — lista completa com busca, filtro por categoria/local e alternância entre visão lista e visão por local. Ajuste de quantidade por stepper e por entrada direta.
3. **Produto** — detalhe com histórico de consumo, gráfico de duração por ciclo, duração média, custo mensal, previsão de término e confiança. Botão "Abri uma nova embalagem".
4. **Lista de compras** — gerada automaticamente a partir de `estado != ok` e da previsão para os próximos `horizonteCompra` dias. Agrupada por mercado/categoria, com checkboxes; ao finalizar, converte os itens marcados em `Compra` e atualiza o estoque de uma vez.
5. **Métricas** — top produtos por custo mensal, por giro, gasto mensal por categoria, desperdício (soma de `descarte` + `vencido`) e acurácia da previsão (erro médio em dias entre `dataPrevistaFim` e o esgotamento real).
6. **Ajustes** — lead time, dias de segurança, categorias, locais, backup/restauração, tema claro/escuro.

## Direção visual

Paleta rosa, aconchegante, moderna. Nada de gradiente roxo-azul, nada de neon, nada de fundo creme com serifa de alto contraste.

```css
/* claro */
--bg: #FDF6F8;          /* rosé quase branco */
--surface: #FFFFFF;
--surface-alt: #FBEBF0;  /* cartões secundários, cabeçalhos de grupo */
--border: #F0DBE3;
--primary: #C95F81;      /* rosa dessaturado, legível sobre branco */
--primary-soft: #F7DCE5;
--text: #3B2A30;         /* marrom-arroxeado, nunca preto puro */
--text-muted: #8C7079;
--ok: #7FA98D;           /* verde sálvia */
--warn: #D9994E;         /* âmbar amanteigado */
--danger: #BE4E66;       /* vinho, não vermelho puro */
--accent: #B49AC8;       /* lavanda, apenas em data viz secundária */

/* escuro */
--bg: #1E1619; --surface: #2A2025; --surface-alt: #342830;
--border: #40323A; --primary: #E68FAC; --text: #F3E6EA; --text-muted: #A8919A;
```

- **Tipografia:** display em *Bricolage Grotesque* (títulos e números grandes, peso 600–700), corpo em *DM Sans*, e **números tabulares em *JetBrains Mono*** para quantidades, dias restantes e datas. O monoespaçado dá precisão de leitura e cria uma tensão deliberada com a suavidade do resto.
- **Forma:** raio 18px em cartões, 12px em botões, 999px em chips. Sombras tingidas de rosa, nunca cinza: `0 4px 20px rgba(180,110,130,0.10)`.
- **Espaçamento:** escala de 4px; respiro generoso entre grupos, densidade dentro do cartão.
- **Elemento assinatura — "Régua do mês":** faixa horizontal no topo da tela Hoje representando os próximos 30 dias. Cada produto vira um ponto posicionado na `dataPrevistaFim`, com o diâmetro proporcional ao custo de reposição e a opacidade proporcional à confiança da previsão. Pontos aglomerados no início da régua são exatamente a informação que o usuário precisa ver primeiro. Ao tocar num ponto, abre o produto. É o único lugar onde a interface se permite ser ornamental — todo o resto é contido.
- **Movimento:** transição de estado do produto (ok → atenção) anima a barra de cobertura em 400ms com easing suave. Fora isso, apenas micro-interações de toque. Respeite `prefers-reduced-motion`.

## Copy

Voz direta, segunda pessoa, frases curtas, sentence case. Botões nomeiam a ação exata e mantêm o nome no feedback: "Registrar uso" → toast "Uso registrado". Nada de linguagem de sistema exposta ao usuário. Exemplos do tom esperado:

- `critico`: "Acaba em 2 dias"
- `atencao`: "Acaba em 9 dias — hora de comprar"
- `aprendendo`: "Registre mais alguns usos para eu prever a duração"
- Estado vazio da lista de compras: "Nada para comprar agora. O próximo é o arroz, por volta de 24 de março."

## Qualidade e entrega

- Responsivo de 360px a desktop; alvos de toque ≥ 44px; foco de teclado visível; contraste AA em todos os pares texto/fundo.
- Funciona 100% offline após o primeiro carregamento.
- Testes unitários cobrindo todas as ramificações do motor de métricas, incluindo os casos sem dados.
- Seed opcional com ~25 produtos domésticos brasileiros realistas e 90 dias de histórico sintético, para que o app já abra com métricas calculadas.
- `README.md` com instruções de execução e build.

Comece propondo a estrutura de pastas e o `metrics.ts` completo antes de escrever a UI. Não implemente sincronização em nuvem nesta versão.
