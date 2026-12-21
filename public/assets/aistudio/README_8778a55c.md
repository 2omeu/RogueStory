# Rogue Story

Protótipo de roguelike deckbuilder tático: exploração do mapa, caverna em nós e combate por turnos em grade 6x6 com dois baralhos (movimento/defesa e ataque). Versão **v31**.

## Como rodar

Abra `index.html` direto no navegador (ou use Live Server / GitHub Pages). Os scripts usam o namespace global `window.RG` (sem ES Modules), então funciona também via `file://`.

Atalhos de teste pela URL: `?debug=1` (barra de debug), `?scene=battle&foes=3&cards=all`, `?scene=cave&fire=2&earth=2`, `?hp=10`.

## Estrutura

```text
├── index.html
├── css/
│   ├── base.css            # estilos globais, mapa e caverna
│   └── battle.css          # estilos do combate (isolados em #battleOverlay)
└── js/
    ├── data/
    │   ├── cards.js        # cartas, receitas, status, obstáculos e constantes (energia, vida)
    │   └── enemies.js      # inimigos por bioma, cartas deles, sprites e minDepth
    ├── world.js            # overworld em Canvas
    ├── cave.js             # caverna em nós, essências e criação de cartas
    ├── battle/             # motor de combate (RG.battle), um arquivo por responsabilidade
    │   ├── core.js         # estado compartilhado (G), helpers de grade, baralhos, status, makeFoe
    │   ├── vfx.js          # efeitos visuais (projéteis, lob, arco do pulo, rastros)
    │   ├── terrain.js      # caminhos, linha de visão, fogo/fumaça, empurrões, áreas de ataque
    │   ├── player.js       # turno do jogador: seleção, Energizar, reciclar, mover, atacar
    │   ├── reaction.js     # reação do jogador: esquivas encadeadas, defesas, resolução dos golpes
    │   ├── enemy.js        # IA dos inimigos e a resposta deles aos seus ataques
    │   ├── ui.js           # renderização do tabuleiro, mão de cartas e avisos
    │   └── index.js        # RG.battle.start(opts)
    └── main.js             # estado da run e transição mapa ↔ caverna ↔ combate
```

Os arquivos de `js/battle/` compartilham a tabela `RG.battle` (chamadas entre módulos são `B.nome(...)`) e o estado único `G`, que `start()` limpa e repovoa em vez de reatribuir. A ordem dos `<script>` em `index.html` importa: `core.js` primeiro, `index.js` por último.

## Regras do combate

- **Turnos alternados com reação.** Você age; depois os inimigos movem e anunciam ataques; você reage antes de eles caírem.
- **Velocidade.** Toda ação tem velocidade. Para esquivar, a velocidade do seu movimento precisa ser **maior ou igual** à do ataque (empate favorece quem reage).
- **Esquivas empilhadas.** Na reação você pode encadear vários movimentos e defesas. Eles acontecem em ordem: só contam os movimentos rápidos o bastante; o primeiro lento interrompe a cadeia e o golpe te pega onde você estava antes dele. Escudos (D-x) somam sempre.
- **Energia.** Compartilhada pelos dois baralhos: começa em 6, máximo 12, +3 por turno. Inimigos começam com 2, máximo 4, +1 por turno.
- **Energizar (⚡).** Custa +1 energia na carta. Ataque: +1 de dano. Movimento no seu turno: +1 de distância (inclui Andar, que passa a custar 1). Movimento em reação: +1 de velocidade.
- **Reciclar (♻).** Uma vez por rodada, no seu turno **ou** na reação: a carta sai da batalha e rende +1 de energia.
- **Andar** é uma ação fixa e grátis (1 casa, 8 direções) por turno. Os demais movimentos vêm do baralho.
- **Pulo e Jato** fazem o boneco saltar em arco até o destino.

## A run

- Vida e baralho inicial: `PLAYER_MAX_HP` e `DEFAULT_DECK` em `cards.js`.
- Cartas novas vêm de combinar essências na caverna e **substituem** uma carta do mesmo baralho.
- **Morrer encerra a run**: cartas conquistadas, essências e vida voltam ao início (`newRun()` em `main.js`). Sair vivo pela saída da caverna mantém cartas e essências e restaura a vida.
- A meta-progressão permanente ainda não existe; o ponto de entrada é `newRun()`. As cartas iniciais podem passar a ser pegas nas cidades.
- Inimigos têm `minDepth` em `enemies.js`: o Colosso de Magma e o Evocador (armadura 1 zera os golpes de dano 1 do baralho inicial) só aparecem a partir da profundidade 3.

## v31: o que mudou

- **Corrigido:** "Resolver ataques" zerava a velocidade da esquiva já feita, então quem empilhava movimentos sempre escapava. Agora a velocidade de cada movimento da cadeia vale contra cada ataque (`posAtImpact` em `reaction.js`).
- **Novo:** Energizar, reciclar na reação, arco do pulo, perda de tudo na morte.
- **Balanceamento:** regeneração de energia dos inimigos de 2 para 1; blindados fora do começo.
- **Corrigido:** o Morteiro (`bombardeiro`) não era tratado como atirador pela IA (a checagem procurava a chave `bomba`).
- **Limpeza:** `battle.js` (1600 linhas) dividido em módulos; criação de inimigos unificada em `makeFoe()`; removidos `REDRAW`, `lastMoveSpeed` e `validReactionMv`; constantes de energia em `cards.js`.
