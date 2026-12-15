# Av. Pokémon Rpg — Gerador & Gerenciador de Fichas Pokédex

Aplicação web interativa desenvolvida em **JavaScript Modular (ES6+)** para criação, cálculo automatizado de atributos e gerenciamento em tempo real de fichas de RPG de mesa inspiradas na franquia *Pokémon*.

🔗 **Acesse o projeto online:** [https://vinr-cyber.github.io/AV.-POK-MON-RPG/](https://vinr-cyber.github.io/AV.-POK-MON-RPG/)

---

## Funcionalidades Principais

* **Integração em Tempo Real com a PokéAPI:** Autocomplete visual que carrega sprites, tipos elementais, *Status Base* e consulta o endpoint `pokemon-species` para identificar automaticamente a curva de crescimento (`growth_rate`) da espécie.
* **Análise Defensiva de Tipos:** Exibe os ícones oficiais de tipo e calcula automaticamente fraquezas (`2×` e `4×`), resistências (`0.5×` e `0.25×`) e imunidades (`0×`) para combinações simples ou duplas.
* **Cálculo Automatizado de Atributos & Natures:** Aplica as 25 *Natures* oficiais (`×1.2` no atributo favorecido e `×0.8` no reduzido, mantendo o HP fixo) e atualiza instantaneamente **HP Máximo**, **PP Máximo** e **Meta de XP** conforme o nível (1 a 100).
* **Sistema de Experiência (XP) & Auto Level-Up:** Barra de progresso visual com subida automática de nível e transferência de XP excedente.
* **Gestão de Combate (HP, PP & Golpes):** Controle de HP Atual/Máximo, abatimento automático de Pontos de Poder (PP) ao utilizar golpes, ícones oficiais por tipo elemental e rolagem direta de precisão e dano.
* **Motor de Dados & Persistência Local:** Interpretador de expressões via Expressões Regulares (`1d4`, `2d6+3`, `10d20`), histórico de ações com *timestamp* e armazenamento de múltiplas fichas via `localStorage` ("Box").

---

## Arquitetura do Projeto

```text
AV.-POK-MON-RPG/
├── index.html          # Estrutura semântica da interface Pokédex
├── css/
│   └── style.css       # Estilização responsiva (CSS Grid/Flexbox e variáveis CSS)
├── js/
│   ├── formulas.js     # Regras puras do RPG (HP, atributos, matriz de tipos, XP, Natures e dados)
│   ├── pokeapi.js      # Consumo assíncrono da PokéAPI (fetch, async/await e cache local)
│   ├── storage.js      # Camada de persistência CRUD usando localStorage
│   └── main.js         # Controlador da aplicação (eventos DOM, renderização e estado)
└── README.md
