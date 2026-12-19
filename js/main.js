import {
  TIPOS_POKEMON,
  obterUrlIconeTipo,
  calcularMatchupsDefensivos,
  CURVAS_XP,
  mapearGrowthRateParaCurva,
  NATURES,
  obterMultiplicadorNature,
  calcularHP,
  calcularAtributo,
  rolarDado,
  limitarNivel,
  calcularPPMaximo,
  calcularXPMaximo
} from "./formulas.js";
import {
  obterIndicePokemons,
  obterIndiceGolpes,
  buscarPokemonNaAPI,
  buscarGolpeNaAPI
} from "./pokeapi.js";
import {
  MAX_FICHAS,
  gerarIdFicha,
  listarFichas,
  salvarFichaNoStorage,
  excluirFichaDoStorage
} from "./storage.js";

// Estado controlado 100% pela PokéAPI (não editável manualmente na interface)
let tiposAtivos = ["normal"];
let curvaXpAtual = "neutro";

// Estado inicial das perícias obrigatórias da ficha
let pericias = [
  { nome: "INFLUÊNCIA", atributo: "HAB", dado: "1d4" },
  { nome: "INTIMIDAR", atributo: "HAB/FÍS", dado: "1d4" },
  { nome: "PERCEPÇÃO", atributo: "HAB", dado: "1d4" },
  { nome: "ESQUIVA", atributo: "FÍS", dado: "1d4" },
  { nome: "TENACIDADE", atributo: "RES", dado: "1d4" }
];

// Estado inicial dos golpes da ficha
let golpes = [
  {
    tipo: "water",
    nome: "BOLHAS",
    categoria: "Especial",
    alcance: "9 metros",
    precisao: "1d12",
    poder: "1d8",
    custo: 2,
    alvo: "Um adversário",
    efeito: "1 em 1d10 de chance de reduzir a Velocidade do adversário em um estágio."
  }
];

let fichaAtualId = null;

// Evita que caracteres especiais nos nomes quebrem o HTML da Box
function escaparHtml(texto) {
  return String(texto ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Verifica a regra exata da habilidade ASH (+5 nos atributos de RPG, exceto HP)
function obterBonusAsh() {
  const habilidade = document.getElementById("char-ability").value.trim();
  return habilidade === "ASH" ? 5 : 0;
}

// Atualiza o indicador na Box mostrando se o próximo save cria nova ficha ou atualiza uma aberta
function atualizarStatusEdicaoBox() {
  const statusEl = document.getElementById("box-editing-status");
  if (!statusEl) return;

  if (!fichaAtualId) {
    statusEl.classList.remove("is-editing");
    statusEl.innerHTML = `<span>Próximo save: <strong>Nova ficha</strong></span>`;
    return;
  }

  const fichaSalva = listarFichas().find((item) => String(item.id) === String(fichaAtualId));
  if (!fichaSalva) {
    fichaAtualId = null;
    statusEl.classList.remove("is-editing");
    statusEl.innerHTML = `<span>Próximo save: <strong>Nova ficha</strong></span>`;
    return;
  }

  const nome = escaparHtml(fichaSalva.nome || "Sem nome");
  const especie = escaparHtml(fichaSalva.especie || "?");
  statusEl.classList.add("is-editing");
  statusEl.innerHTML = `
    <span>Editando: <strong>${nome} (${especie})</strong></span>
    <button type="button" id="btn-unlink-sheet" class="btn-unlink" title="Desvincula deste slot para salvar como uma nova ficha">Nova cópia</button>
  `;

  document.getElementById("btn-unlink-sheet").addEventListener("click", () => {
    fichaAtualId = null;
    atualizarStatusEdicaoBox();
  });
}

// Preenche o seletor de Natures a partir da tabela em formulas.js
function popularSeletorNatures() {
  const select = document.getElementById("char-nature");
  select.innerHTML = "";
  Object.entries(NATURES).forEach(([chave, info]) => {
    const option = document.createElement("option");
    option.value = chave;
    option.textContent = info.label;
    select.appendChild(option);
  });
}

// Preenche o seletor de Tipos apenas para o formulário de criação de golpes
function popularSeletorTiposGolpes() {
  const selectMove = document.getElementById("new-move-type");
  selectMove.innerHTML = "";

  Object.entries(TIPOS_POKEMON).forEach(([chave, info]) => {
    const option = document.createElement("option");
    option.value = chave;
    option.textContent = info.nome;
    selectMove.appendChild(option);
  });

  atualizarPreviewIconeTipo();
}

// Atualiza a imagem de pré-visualização ao lado da combobox de tipo de golpe
function atualizarPreviewIconeTipo() {
  const tipoKey = document.getElementById("new-move-type").value || "normal";
  const preview = document.getElementById("new-move-type-preview");
  preview.src = obterUrlIconeTipo(tipoKey);
  preview.alt = TIPOS_POKEMON[tipoKey]?.nome || "Tipo";
}

// Gera o HTML do ícone oficial do tipo (com fallback colorido caso fique offline)
function criarHtmlBadgeTipo(tipoKey) {
  const info = TIPOS_POKEMON[tipoKey] || TIPOS_POKEMON.normal;
  const url = obterUrlIconeTipo(tipoKey);
  return `<img src="${url}" alt="${info.nome}" class="type-badge-img" onerror="this.outerHTML='<span class=\\'type-fallback-pill\\' style=\\'background:${info.cor}\\'>${info.nome}</span>'" />`;
}

// Atualiza os ícones abaixo do sprite e recalcula Fraquezas, Resistências e Imunidades
function atualizarTiposEMatchups() {
  const badgesContainer = document.getElementById("char-types-badges");
  badgesContainer.innerHTML = tiposAtivos.map((t) => criarHtmlBadgeTipo(t)).join("");

  const { fraquezas, resistencias, imunidades } = calcularMatchupsDefensivos(tiposAtivos);

  const renderizarChips = (lista, classeTag) => {
    if (lista.length === 0) {
      return `<span class="empty-msg">Nenhuma</span>`;
    }
    return lista
      .map((item) => {
        const classeFinal = item.mult === 4 ? "mult-4x" : classeTag;
        return `
          <span class="matchup-chip">
            ${criarHtmlBadgeTipo(item.tipo)}
            <span class="mult-tag ${classeFinal}">${item.mult}×</span>
          </span>
        `;
      })
      .join("");
  };

  document.getElementById("matchup-weaknesses").innerHTML = renderizarChips(fraquezas, "mult-2x");
  document.getElementById("matchup-resistances").innerHTML = renderizarChips(resistencias, "mult-resist");
  document.getElementById("matchup-immunities").innerHTML = renderizarChips(imunidades, "mult-immune");
}

// Atualiza o texto somente leitura da Curva de Evolução definida pela API
function atualizarExibicaoCurvaXP() {
  const display = document.getElementById("char-xp-curve-display");
  display.textContent = CURVAS_XP[curvaXpAtual]?.label || "Neutro (Nível × 10)";
}

// Destaca visualmente modificadores de Nature e o bônus +5 da habilidade ASH
function atualizarVisualNature(statKey, multiplicador, bonusAsh = 0) {
  const box = document.getElementById(`box-${statKey.toLowerCase()}`);
  const modLabel = document.getElementById(`mod-${statKey.toLowerCase()}`);
  if (!box || !modLabel) return;

  box.classList.remove("stat-up", "stat-down", "stat-ash");
  if (bonusAsh > 0) {
    box.classList.add("stat-ash");
  }

  const sufixoAsh = bonusAsh > 0 ? " • +5 ASH" : "";

  if (multiplicador > 1) {
    box.classList.add("stat-up");
    modLabel.textContent = `▲ ×1.2${sufixoAsh}`;
  } else if (multiplicador < 1) {
    box.classList.add("stat-down");
    modLabel.textContent = `▼ ×0.8${sufixoAsh}`;
  } else {
    modLabel.textContent = `×1.0${sufixoAsh}`;
  }
}

// Atualiza a barra visual de XP e a meta do nível atual
function atualizarBarraXP() {
  const nivel = limitarNivel(document.getElementById("char-level").value);
  const xpMax = calcularXPMaximo(nivel, curvaXpAtual);
  const xpAtual = Math.max(Number(document.getElementById("xp-current").value) || 0, 0);

  document.getElementById("xp-max").textContent = xpMax;
  const porcentagem = Math.min((xpAtual / xpMax) * 100, 100);
  document.getElementById("xp-progress-fill").style.width = `${porcentagem}%`;
}

// Soma o XP recebido e executa Auto Level-Up caso atinja a meta do nível
function adicionarXP(quantidade) {
  const ganho = Number(quantidade) || 0;
  if (ganho <= 0) return;

  const levelInput = document.getElementById("char-level");
  const xpInput = document.getElementById("xp-current");
  const nomeChar = document.getElementById("char-name").value || "Pokémon";

  let nivel = limitarNivel(levelInput.value);
  let xpAtual = (Number(xpInput.value) || 0) + ganho;
  let subiuNivel = false;

  while (xpAtual >= calcularXPMaximo(nivel, curvaXpAtual) && nivel < 100) {
    xpAtual -= calcularXPMaximo(nivel, curvaXpAtual);
    nivel += 1;
    subiuNivel = true;
  }

  levelInput.value = nivel;
  xpInput.value = xpAtual;
  atualizarCalculosCombate(true);

  const hora = new Date().toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });

  if (subiuNivel) {
    adicionarItemNoLog(
      `<strong>[${hora}] 🎉 LEVEL UP! ${escaparHtml(nomeChar)}</strong> ganhou +${ganho} XP e alcançou o <strong>Nível ${nivel}</strong>!`
    );
  } else {
    const meta = calcularXPMaximo(nivel, curvaXpAtual);
    adicionarItemNoLog(
      `<strong>[${hora}] ${escaparHtml(nomeChar)}:</strong> ganhou <strong>+${ganho} XP</strong> (${xpAtual}/${meta} XP).`
    );
  }
}

// Recalcula HP Máximo, Atributos de Combate (+5 se habilidade === "ASH"), PP Máximo e Barra de XP
function atualizarCalculosCombate(sincronizarAtuais = true) {
  const nivel = limitarNivel(document.getElementById("char-level").value);
  const natureKey = document.getElementById("char-nature").value;
  const bonusAsh = obterBonusAsh();

  // HP não recebe bônus da habilidade ASH
  const hpMaxEl = document.getElementById("final-hp");
  const hpCurrentEl = document.getElementById("hp-current");
  const hpMaxAnterior = Number(hpMaxEl.textContent) || 11;
  const novoHpMax = calcularHP(document.getElementById("base-hp").textContent, nivel);

  hpMaxEl.textContent = novoHpMax;
  if (
    sincronizarAtuais &&
    (Number(hpCurrentEl.value) === hpMaxAnterior || Number(hpCurrentEl.value) > novoHpMax)
  ) {
    hpCurrentEl.value = novoHpMax;
  }

  // Recalcula os 5 atributos de RPG (soma +5 direto no atributo final quando habilidade === "ASH")
  const mapaAtributos = [
    { key: "atk", baseId: "base-atk", finalId: "final-atk" },
    { key: "def", baseId: "base-def", finalId: "final-def" },
    { key: "spAtk", baseId: "base-spatk", finalId: "final-spatk" },
    { key: "spDef", baseId: "base-spdef", finalId: "final-spdef" },
    { key: "spd", baseId: "base-spd", finalId: "final-spd" }
  ];

  mapaAtributos.forEach(({ key, baseId, finalId }) => {
    const mult = obterMultiplicadorNature(natureKey, key);
    const baseVal = document.getElementById(baseId).textContent;
    const atributoRpg = calcularAtributo(baseVal, nivel, mult) + bonusAsh;
    document.getElementById(finalId).textContent = atributoRpg;
    atualizarVisualNature(key, mult, bonusAsh);
  });

  // Recalcula PP Máximo (20 + Nível)
  const ppMaxEl = document.getElementById("pp-max");
  const ppCurrentEl = document.getElementById("pp-current");
  const ppMaxAnterior = Number(ppMaxEl.textContent) || 21;
  const novoPpMax = calcularPPMaximo(nivel);

  ppMaxEl.textContent = novoPpMax;
  if (
    sincronizarAtuais &&
    (Number(ppCurrentEl.value) === ppMaxAnterior || Number(ppCurrentEl.value) > novoPpMax)
  ) {
    ppCurrentEl.value = novoPpMax;
  }

  atualizarBarraXP();
}

// Insere uma nova entrada no topo do painel lateral de histórico
function adicionarItemNoLog(html) {
  const log = document.getElementById("dice-log");
  const vazio = log.querySelector(".empty-msg");
  if (vazio) vazio.remove();

  const item = document.createElement("li");
  item.innerHTML = html;
  log.prepend(item);
}

// Executa a rolagem de dados e exibe os resultados individuais e o total no histórico
function registrarRolagem(origem, notacao) {
  const resultado = rolarDado(notacao);
  if (!resultado) {
    alert("Formato inválido. Use padrões como 1d8, 1d12, 2d4+6 ou 10d20.");
    return;
  }

  const hora = new Date().toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
  const modTexto =
    resultado.modificador > 0
      ? `+${resultado.modificador}`
      : resultado.modificador < 0
      ? `${resultado.modificador}`
      : "";

  adicionarItemNoLog(
    `<strong>[${hora}] ${escaparHtml(origem)}:</strong> ${resultado.texto} <code>[${resultado.rolagens.join(", ")}]${modTexto}</code> ➔ <strong>${resultado.total}</strong>`
  );
}

// Desconta o custo de PP ao usar um golpe e registra a ação no histórico
function usarGolpe(index) {
  const golpe = golpes[index];
  if (!golpe) return;

  const custo = Number(golpe.custo) || 0;
  const ppInput = document.getElementById("pp-current");
  const ppMax = document.getElementById("pp-max").textContent;
  const ppAtual = Number(ppInput.value) || 0;

  if (ppAtual < custo) {
    alert(`PP insuficiente! ${golpe.nome} custa ${custo} PP, mas você só tem ${ppAtual} PP.`);
    return;
  }

  const restante = ppAtual - custo;
  ppInput.value = restante;

  const hora = new Date().toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
  const nomeChar = document.getElementById("char-name").value || "Pokémon";

  adicionarItemNoLog(
    `<strong>[${hora}] ${escaparHtml(nomeChar)} usou ${escaparHtml(golpe.nome)}:</strong> -${custo} PP ➔ Restam <strong>${restante}/${ppMax} PP</strong>`
  );
}

// Renderiza os cards dos golpes cadastrados na ficha
function renderizarGolpes() {
  const container = document.getElementById("moves-list");
  container.innerHTML = "";

  if (golpes.length === 0) {
    container.innerHTML = `<p class="empty-msg">Nenhum golpe cadastrado. Use a busca acima ou preencha os campos abaixo.</p>`;
    return;
  }

  golpes.forEach((g, index) => {
    const tipoKey = g.tipo || "normal";
    const card = document.createElement("div");
    card.className = "move-card";

    const btnPrecisao = g.precisao
      ? `<button type="button" class="btn-mini-roll" data-roll="${escaparHtml(g.precisao)}" data-label="${escaparHtml(g.nome)} (Precisão)">🎲 Rolar</button>`
      : "";
    const btnPoder = g.poder
      ? `<button type="button" class="btn-mini-roll" data-roll="${escaparHtml(g.poder)}" data-label="${escaparHtml(g.nome)} (Poder)">🎲 Rolar</button>`
      : "";

    card.innerHTML = `
      <div class="move-card-header">
        <div class="move-title-group">
          ${criarHtmlBadgeTipo(tipoKey)}
          <span class="move-card-title">${escaparHtml(g.nome)}</span>
        </div>
        <div class="move-card-actions">
          <button type="button" class="btn-use-move" data-index="${index}">⚡ Usar (${Number(g.custo) || 0} PP)</button>
          <button type="button" class="btn-del" data-index="${index}" title="Remover golpe">✕</button>
        </div>
      </div>
      <div class="move-meta">
        <div><strong>Categoria:</strong> ${escaparHtml(g.categoria || "-")}</div>
        <div><strong>Alcance:</strong> ${escaparHtml(g.alcance || "-")}</div>
      </div>
      <div class="move-subdivider">━━━━━━━━━━━ COMBATE ━━━━━━━━━━━</div>
      <ul class="move-bullets">
        <li>- <strong>Precisão:</strong> ${escaparHtml(g.precisao || "-")} ${btnPrecisao}</li>
        <li>- <strong>Poder:</strong> ${escaparHtml(g.poder || "-")} ${btnPoder}</li>
        <li>- <strong>Custo:</strong> ${Number(g.custo) || 0} PP</li>
        <li>- <strong>Alvo/Área:</strong> ${escaparHtml(g.alvo || "-")}</li>
      </ul>
      <div class="move-subdivider">━━━━━━━━━━━ EFEITO ━━━━━━━━━━━</div>
      <ul class="move-bullets">
        <li>- ${escaparHtml(g.efeito || "Sem efeito adicional.")}</li>
      </ul>
    `;
    container.appendChild(card);
  });

  container.querySelectorAll(".btn-use-move").forEach((btn) => {
    btn.addEventListener("click", (e) => usarGolpe(Number(e.currentTarget.dataset.index)));
  });

  container.querySelectorAll(".btn-mini-roll").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const { roll, label } = e.currentTarget.dataset;
      registrarRolagem(label, roll);
    });
  });

  container.querySelectorAll(".btn-del").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      golpes.splice(Number(e.currentTarget.dataset.index), 1);
      renderizarGolpes();
    });
  });
}

// Renderiza a lista editável de perícias
function renderizarPericias() {
  const container = document.getElementById("skills-list");
  container.innerHTML = "";

  pericias.forEach((pericia, index) => {
    const row = document.createElement("div");
    row.className = "skill-row";
    row.innerHTML = `
      <span class="skill-title">${escaparHtml(pericia.nome)} (${escaparHtml(pericia.atributo)})</span>
      <input type="text" value="${escaparHtml(pericia.dado)}" data-index="${index}" class="skill-dice-input" />
      <button type="button" class="btn-roll" data-index="${index}">🎲 Rolar</button>
      <button type="button" class="btn-del" data-index="${index}" title="Remover perícia">✕</button>
    `;
    container.appendChild(row);
  });

  container.querySelectorAll(".skill-dice-input").forEach((input) => {
    input.addEventListener("input", (e) => {
      pericias[Number(e.target.dataset.index)].dado = e.target.value;
    });
  });

  container.querySelectorAll(".btn-roll").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const p = pericias[Number(e.currentTarget.dataset.index)];
      registrarRolagem(`${p.nome} (${p.atributo})`, p.dado);
    });
  });

  container.querySelectorAll(".btn-del").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      pericias.splice(Number(e.currentTarget.dataset.index), 1);
      renderizarPericias();
    });
  });
}

// Zera todos os campos da ficha para criar um novo personagem do zero
function limparFicha() {
  fichaAtualId = null;
  tiposAtivos = ["normal"];
  curvaXpAtual = "neutro";

  document.getElementById("api-search-input").value = "";
  document.getElementById("api-feedback").textContent = "";
  document.getElementById("char-name").value = "";
  document.getElementById("char-species").value = "";
  document.getElementById("char-ability").value = "";
  document.getElementById("char-nature").value = "hardy";
  document.getElementById("char-level").value = 1;
  document.getElementById("xp-current").value = 0;
  document.getElementById("xp-gain-input").value = "";
  document.getElementById("char-lore").value = "";
  document.getElementById("char-sprite").src =
    "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/poke-ball.png";

  document.getElementById("base-hp").textContent = 0;
  document.getElementById("base-atk").textContent = 0;
  document.getElementById("base-def").textContent = 0;
  document.getElementById("base-spatk").textContent = 0;
  document.getElementById("base-spdef").textContent = 0;
  document.getElementById("base-spd").textContent = 0;

  document.getElementById("attr-fisico").value = "1d4";
  document.getElementById("attr-habilidade").value = "1d4";
  document.getElementById("attr-resistencia").value = "1d4";

  golpes = [];
  pericias = [
    { nome: "INFLUÊNCIA", atributo: "HAB", dado: "1d4" },
    { nome: "INTIMIDAR", atributo: "HAB/FÍS", dado: "1d4" },
    { nome: "PERCEPÇÃO", atributo: "HAB", dado: "1d4" },
    { nome: "ESQUIVA", atributo: "FÍS", dado: "1d4" },
    { nome: "TENACIDADE", atributo: "RES", dado: "1d4" }
  ];

  document.getElementById("add-move-form").reset();
  document.getElementById("move-api-input").value = "";
  document.getElementById("move-api-feedback").textContent = "";
  atualizarPreviewIconeTipo();

  atualizarTiposEMatchups();
  atualizarExibicaoCurvaXP();
  atualizarCalculosCombate(true);
  document.getElementById("hp-current").value = document.getElementById("final-hp").textContent;
  document.getElementById("pp-current").value = document.getElementById("pp-max").textContent;
  renderizarGolpes();
  renderizarPericias();
  atualizarStatusEdicaoBox();
}

// Preenche a ficha com o exemplo padrão (Jose - Zigzagoon)
function carregarExemploJose() {
  fichaAtualId = null;
  tiposAtivos = ["normal"];
  curvaXpAtual = "neutro";

  document.getElementById("api-search-input").value = "";
  document.getElementById("api-feedback").textContent = "";
  document.getElementById("char-name").value = "JOSE";
  document.getElementById("char-species").value = "ZIGZAGOON";
  document.getElementById("char-ability").value = "Comilão";
  document.getElementById("char-nature").value = "hardy";
  document.getElementById("char-level").value = 1;
  document.getElementById("xp-current").value = 0;
  document.getElementById("char-lore").value =
    "Jose é um Zigzagoon das colinas baixas da região de Hoenn, ele viveu lá quase toda a sua vida, com exceção da ultima semana, onde por culpa de um ataque de Poochyenas ele acabou se perdendo de sua matilha e traçou seu caminho para casa, más errou na direção e acabou parando na floresta escura de Hoenn.";
  document.getElementById("char-sprite").src =
    "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/263.png";

  document.getElementById("base-hp").textContent = 38;
  document.getElementById("base-atk").textContent = 30;
  document.getElementById("base-def").textContent = 41;
  document.getElementById("base-spatk").textContent = 30;
  document.getElementById("base-spdef").textContent = 41;
  document.getElementById("base-spd").textContent = 60;

  document.getElementById("attr-fisico").value = "1d4";
  document.getElementById("attr-habilidade").value = "1d4";
  document.getElementById("attr-resistencia").value = "1d4";

  golpes = [
    {
      tipo: "water",
      nome: "BOLHAS",
      categoria: "Especial",
      alcance: "9 metros",
      precisao: "1d12",
      poder: "1d8",
      custo: 2,
      alvo: "Um adversário",
      efeito: "1 em 1d10 de chance de reduzir a Velocidade do adversário em um estágio."
    }
  ];

  pericias = [
    { nome: "INFLUÊNCIA", atributo: "HAB", dado: "1d4" },
    { nome: "INTIMIDAR", atributo: "HAB/FÍS", dado: "1d4" },
    { nome: "PERCEPÇÃO", atributo: "HAB", dado: "1d4" },
    { nome: "ESQUIVA", atributo: "FÍS", dado: "1d4" },
    { nome: "TENACIDADE", atributo: "RES", dado: "1d4" }
  ];

  atualizarTiposEMatchups();
  atualizarExibicaoCurvaXP();
  atualizarCalculosCombate(true);
  document.getElementById("hp-current").value = document.getElementById("final-hp").textContent;
  document.getElementById("pp-current").value = document.getElementById("pp-max").textContent;
  renderizarGolpes();
  renderizarPericias();
  atualizarStatusEdicaoBox();
}

// Importa Status Base, Sprite, Tipos e Curva de XP da PokéAPI (100% travados pela API)
async function executarImportacaoPokemon(termo) {
  const feedback = document.getElementById("api-feedback");
  const dropdown = document.getElementById("pokemon-autocomplete-list");
  dropdown.classList.add("hidden");
  feedback.textContent = "Carregando status, tipos e curva de XP na Pokédex...";

  try {
    const especieAnterior = document.getElementById("char-species").value.trim().toUpperCase();
    const dados = await buscarPokemonNaAPI(termo);
    const novaEspecie = dados.especie.trim().toUpperCase();

    // Impede sobrescrever outra ficha salva quando o usuário importa uma espécie diferente
    let avisoNovaFicha = "";
    if (fichaAtualId !== null && novaEspecie !== especieAnterior) {
      fichaAtualId = null;
      avisoNovaFicha = " (Pronto para salvar como nova ficha na Box.)";
    }

    tiposAtivos = dados.tipos;
    curvaXpAtual = mapearGrowthRateParaCurva(dados.growthRate);

    document.getElementById("api-search-input").value = dados.especie;
    document.getElementById("char-species").value = dados.especie;
    if (dados.sprite) document.getElementById("char-sprite").src = dados.sprite;

    atualizarTiposEMatchups();
    atualizarExibicaoCurvaXP();

    document.getElementById("base-hp").textContent = dados.baseStats.hp;
    document.getElementById("base-atk").textContent = dados.baseStats.atk;
    document.getElementById("base-def").textContent = dados.baseStats.def;
    document.getElementById("base-spatk").textContent = dados.baseStats.spAtk;
    document.getElementById("base-spdef").textContent = dados.baseStats.spDef;
    document.getElementById("base-spd").textContent = dados.baseStats.spd;

    atualizarCalculosCombate(true);
    atualizarStatusEdicaoBox();

    const nomesTipos = tiposAtivos.map((t) => TIPOS_POKEMON[t]?.nome || t).join(" / ");
    const labelCurva = CURVAS_XP[curvaXpAtual]?.label || "Neutro";
    feedback.textContent = `${dados.especie} (${nomesTipos}) carregado! Curva: ${labelCurva}.${avisoNovaFicha}`;
  } catch (erro) {
    feedback.textContent = erro.message;
  }
}

// Importa apenas o nome e o tipo elemental do golpe da PokéAPI
async function executarImportacaoGolpe(termo) {
  const feedback = document.getElementById("move-api-feedback");
  const dropdown = document.getElementById("move-autocomplete-list");
  dropdown.classList.add("hidden");
  feedback.textContent = "Buscando golpe e tipo na PokéAPI...";

  try {
    const dados = await buscarGolpeNaAPI(termo);
    document.getElementById("add-move-form").reset();
    document.getElementById("move-api-input").value = dados.nome;
    document.getElementById("new-move-name").value = dados.nome;

    const tipoSelect = document.getElementById("new-move-type");
    tipoSelect.value = TIPOS_POKEMON[dados.tipo] ? dados.tipo : "normal";
    atualizarPreviewIconeTipo();

    const nomeTipoPt = TIPOS_POKEMON[tipoSelect.value]?.nome || "Normal";
    feedback.textContent = `Golpe "${dados.nome}" (Tipo: ${nomeTipoPt}) importado! Preencha os campos abaixo.`;
    document.getElementById("new-move-category").focus();
  } catch (erro) {
    feedback.textContent = erro.message;
  }
}

// Configura as buscas com sugestões instantâneas conforme o usuário digita
function configurarAutocompletes() {
  obterIndicePokemons().catch(() => {});
  obterIndiceGolpes().catch(() => {});

  const pokeInput = document.getElementById("api-search-input");
  const pokeDropdown = document.getElementById("pokemon-autocomplete-list");

  pokeInput.addEventListener("input", async () => {
    const q = pokeInput.value.trim().toLowerCase();
    if (q.length < 2) {
      pokeDropdown.classList.add("hidden");
      return;
    }

    const lista = await obterIndicePokemons();
    const comecaCom = lista.filter((p) => p.nome.startsWith(q));
    const contem = lista.filter((p) => !p.nome.startsWith(q) && p.nome.includes(q));
    const resultados = [...comecaCom, ...contem].slice(0, 8);

    if (resultados.length === 0) {
      pokeDropdown.classList.add("hidden");
      return;
    }

    pokeDropdown.innerHTML = resultados
      .map(
        (p) => `
        <div class="autocomplete-item" data-nome="${escaparHtml(p.nome)}">
          <img src="${escaparHtml(p.sprite)}" alt="${escaparHtml(p.nome)}" />
          <div>
            <strong>${escaparHtml(p.nome.toUpperCase())}</strong>
            <span class="autocomplete-id">#${p.id}</span>
          </div>
        </div>
      `
      )
      .join("");
    pokeDropdown.classList.remove("hidden");

    pokeDropdown.querySelectorAll(".autocomplete-item").forEach((item) => {
      item.addEventListener("click", () => executarImportacaoPokemon(item.dataset.nome));
    });
  });

  pokeInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      executarImportacaoPokemon(pokeInput.value);
    }
  });

  const moveInput = document.getElementById("move-api-input");
  const moveDropdown = document.getElementById("move-autocomplete-list");

  moveInput.addEventListener("input", async () => {
    const q = moveInput.value.trim().toUpperCase();
    if (q.length < 2) {
      moveDropdown.classList.add("hidden");
      return;
    }

    const lista = await obterIndiceGolpes();
    const comecaCom = lista.filter((g) => g.nomeExibicao.startsWith(q));
    const contem = lista.filter((g) => !g.nomeExibicao.startsWith(q) && g.nomeExibicao.includes(q));
    const resultados = [...comecaCom, ...contem].slice(0, 8);

    if (resultados.length === 0) {
      moveDropdown.classList.add("hidden");
      return;
    }

    moveDropdown.innerHTML = resultados
      .map(
        (g) => `
        <div class="autocomplete-item" data-slug="${escaparHtml(g.slug)}">
          <strong>⚡ ${escaparHtml(g.nomeExibicao)}</strong>
        </div>
      `
      )
      .join("");
    moveDropdown.classList.remove("hidden");

    moveDropdown.querySelectorAll(".autocomplete-item").forEach((item) => {
      item.addEventListener("click", () => executarImportacaoGolpe(item.dataset.slug));
    });
  });

  moveInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      executarImportacaoGolpe(moveInput.value);
    }
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".autocomplete-wrapper")) {
      pokeDropdown.classList.add("hidden");
      moveDropdown.classList.add("hidden");
    }
  });
}

// Formata e copia toda a ficha para a área de transferência
function copiarFichaFormatada() {
  const nome = document.getElementById("char-name").value || "SEM NOME";
  const especie = document.getElementById("char-species").value || "POKÉMON";
  const tiposTexto = tiposAtivos.map((t) => (TIPOS_POKEMON[t]?.nome || t).toUpperCase()).join(" / ");
  const { fraquezas, resistencias, imunidades } = calcularMatchupsDefensivos(tiposAtivos);

  const formatarListaMatchup = (lista) =>
    lista.length > 0
      ? lista.map((m) => `${TIPOS_POKEMON[m.tipo]?.nome || m.tipo} (${m.mult}×)`).join(", ")
      : "Nenhuma";

  const habilidade = document.getElementById("char-ability").value || "-";
  const avisoAsh = obterBonusAsh() > 0 ? " (+5 nos atributos de combate, exceto HP)" : "";
  const natureKey = document.getElementById("char-nature").value;
  const natureLabel = NATURES[natureKey]?.label || "Hardy (Neutra)";
  const nivel = document.getElementById("char-level").value || "1";
  const xpAtual = document.getElementById("xp-current").value || "0";
  const xpMax = document.getElementById("xp-max").textContent || "10";
  const lore = document.getElementById("char-lore").value || "";

  const listaGolpesTexto = golpes
    .map((g) => {
      const nomeTipo = TIPOS_POKEMON[g.tipo || "normal"]?.nome || "Normal";
      return `[${nomeTipo.toUpperCase()}] ${g.nome}
Categoria: ${g.categoria || "-"}
Alcance: ${g.alcance || "-"}
━━━━━━━━━━━ COMBATE ━━━━━━━━━━━
- Precisão: ${g.precisao || "-"}
- Poder: ${g.poder || "-"}
- Custo: ${g.custo} PP
- Alvo/Área: ${g.alvo || "-"}
━━━━━━━━━━━ EFEITO ━━━━━━━━━━━
- ${g.efeito || "Sem efeito adicional."}`;
    })
    .join("\n\n");

  const listaPericiasTexto = pericias
    .map((p) => `- ${p.nome}(${p.atributo}): ${p.dado}`)
    .join("\n");

  const texto = `${nome}
${especie} [${tiposTexto}]
HABILIDADE: ${habilidade}${avisoAsh}
NATURE: ${natureLabel}
NÍVEL: ${nivel} (XP: ${xpAtual}/${xpMax})
FRAQUEZAS: ${formatarListaMatchup(fraquezas)}
RESISTÊNCIAS: ${formatarListaMatchup(resistencias)}
IMUNIDADES: ${formatarListaMatchup(imunidades)}
${lore}
━━━━━━━━━━━ ATRIBUTOS DE COMBATE ━━━━━━━━━━━
- HP: ${document.getElementById("hp-current").value}/${document.getElementById("final-hp").textContent}
- PP: ${document.getElementById("pp-current").value}/${document.getElementById("pp-max").textContent}
- ATAQUE: ${document.getElementById("final-atk").textContent}
- DEFESA: ${document.getElementById("final-def").textContent}
- ATAQUE ESPECIAL: ${document.getElementById("final-spatk").textContent}
- DEFESA ESPECIAL: ${document.getElementById("final-spdef").textContent}
- VELOCIDADE: ${document.getElementById("final-spd").textContent}
━━━━━━━━━━━ GOLPES ━━━━━━━━━━━
${listaGolpesTexto || "- Nenhum"}
━━━━━━━━━━━ ATRIBUTOS BASE ━━━━━━━━━━━
- FÍSICO: ${document.getElementById("attr-fisico").value}
- HABILIDADE: ${document.getElementById("attr-habilidade").value}
- RESISTÊNCIA: ${document.getElementById("attr-resistencia").value}
━━━━━━━━━━━ PERÍCIAS ━━━━━━━━━━━
${listaPericiasTexto}`;

  navigator.clipboard.writeText(texto).then(() => {
    alert("Ficha copiada para a área de transferência!");
  });
}

// Atualiza a lista lateral de fichas salvas no localStorage (Box de até 5 slots)
function renderizarFichasSalvas() {
  const lista = document.getElementById("saved-sheets-list");
  const badge = document.getElementById("box-capacity-badge");
  const fichas = listarFichas();

  if (badge) {
    badge.textContent = `${fichas.length} / ${MAX_FICHAS}`;
    badge.classList.toggle("box-full", fichas.length >= MAX_FICHAS);
  }

  atualizarStatusEdicaoBox();

  if (fichas.length === 0) {
    lista.innerHTML = `<li class="empty-msg">Nenhuma ficha salva ainda.</li>`;
    return;
  }

  lista.innerHTML = "";
  fichas.forEach((f) => {
    const li = document.createElement("li");
    li.className = "saved-item";
    li.innerHTML = `
      <span><strong>${escaparHtml(f.nome || "Sem nome")}</strong> (${escaparHtml(f.especie || "?")} Nv.${escaparHtml(f.nivel)})</span>
      <div>
        <button type="button" class="btn-roll btn-load" data-id="${escaparHtml(f.id)}">Abrir</button>
        <button type="button" class="btn-del btn-remove" data-id="${escaparHtml(f.id)}">✕</button>
      </div>
    `;
    lista.appendChild(li);
  });

  lista.querySelectorAll(".btn-load").forEach((btn) => {
    btn.addEventListener("click", () => {
      const alvo = listarFichas().find((item) => String(item.id) === String(btn.dataset.id));
      if (!alvo) return;

      fichaAtualId = String(alvo.id);
      tiposAtivos = Array.isArray(alvo.tipos) && alvo.tipos.length > 0 ? [...alvo.tipos] : ["normal"];
      curvaXpAtual = CURVAS_XP[alvo.curvaXp] ? alvo.curvaXp : "neutro";

      document.getElementById("char-name").value = alvo.nome;
      document.getElementById("char-species").value = alvo.especie;
      document.getElementById("char-ability").value = alvo.habilidade;
      document.getElementById("char-nature").value = alvo.nature || "hardy";
      document.getElementById("char-level").value = alvo.nivel;
      document.getElementById("xp-current").value = alvo.xpAtual ?? 0;
      document.getElementById("char-lore").value = alvo.lore;
      document.getElementById("char-sprite").src = alvo.sprite;

      document.getElementById("base-hp").textContent = alvo.baseStats.hp;
      document.getElementById("base-atk").textContent = alvo.baseStats.atk;
      document.getElementById("base-def").textContent = alvo.baseStats.def;
      document.getElementById("base-spatk").textContent = alvo.baseStats.spAtk;
      document.getElementById("base-spdef").textContent = alvo.baseStats.spDef;
      document.getElementById("base-spd").textContent = alvo.baseStats.spd;

      document.getElementById("attr-fisico").value = alvo.attrBase.fisico;
      document.getElementById("attr-habilidade").value = alvo.attrBase.habilidade;
      document.getElementById("attr-resistencia").value = alvo.attrBase.resistencia;

      document.getElementById("hp-current").value =
        alvo.hpAtual ?? calcularHP(alvo.baseStats.hp, alvo.nivel);
      document.getElementById("pp-current").value =
        alvo.ppAtual ?? calcularPPMaximo(alvo.nivel);

      golpes = Array.isArray(alvo.golpes) ? alvo.golpes.map((g) => ({ ...g })) : [];
      pericias = Array.isArray(alvo.pericias) ? alvo.pericias.map((p) => ({ ...p })) : [];

      atualizarTiposEMatchups();
      atualizarExibicaoCurvaXP();
      // Passa false para preservar exatamente o HP e o PP salvos (mesmo se estavam gastos)
      atualizarCalculosCombate(false);
      renderizarGolpes();
      renderizarPericias();
      atualizarStatusEdicaoBox();
    });
  });

  lista.querySelectorAll(".btn-remove").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (String(fichaAtualId) === String(btn.dataset.id)) {
        fichaAtualId = null;
      }
      excluirFichaDoStorage(btn.dataset.id);
      renderizarFichasSalvas();
    });
  });
}

// Inicialização de todos os eventos da página
document.addEventListener("DOMContentLoaded", () => {
  popularSeletorNatures();
  popularSeletorTiposGolpes();
  configurarAutocompletes();

  document.getElementById("new-move-type").addEventListener("change", atualizarPreviewIconeTipo);

  ["char-level", "char-nature"].forEach((id) => {
    const evento = id === "char-nature" ? "change" : "input";
    document.getElementById(id).addEventListener(evento, () => atualizarCalculosCombate(true));
  });

  // Atualiza imediatamente o bônus +5 quando a habilidade muda para/de "ASH"
  document.getElementById("char-ability").addEventListener("input", () => {
    atualizarCalculosCombate(false);
  });

  document.getElementById("xp-current").addEventListener("input", atualizarBarraXP);

  // Botão e tecla Enter para somar XP manualmente na ficha
  const xpGainInput = document.getElementById("xp-gain-input");
  const confirmarGanhoXP = () => {
    adicionarXP(xpGainInput.value);
    xpGainInput.value = "";
  };

  document.getElementById("btn-add-xp").addEventListener("click", confirmarGanhoXP);
  xpGainInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      confirmarGanhoXP();
    }
  });

  // Centro Pokémon: restaura HP e PP ao máximo
  document.getElementById("btn-restore-all").addEventListener("click", () => {
    document.getElementById("hp-current").value = document.getElementById("final-hp").textContent;
    document.getElementById("pp-current").value = document.getElementById("pp-max").textContent;
  });

  document.getElementById("btn-move-api-search").addEventListener("click", () => {
    executarImportacaoGolpe(document.getElementById("move-api-input").value);
  });

  document.getElementById("add-move-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const tipo = document.getElementById("new-move-type").value || "normal";
    const nome = document.getElementById("new-move-name").value.trim().toUpperCase();
    const categoria = document.getElementById("new-move-category").value.trim();
    const alcance = document.getElementById("new-move-range").value.trim();
    const precisao = document.getElementById("new-move-accuracy").value.trim();
    const poder = document.getElementById("new-move-power").value.trim();
    const custo = Number(document.getElementById("new-move-cost").value) || 0;
    const alvo = document.getElementById("new-move-target").value.trim();
    const efeito = document.getElementById("new-move-effect").value.trim();

    if (!nome) return;

    golpes.push({ tipo, nome, categoria, alcance, precisao, poder, custo, alvo, efeito });
    renderizarGolpes();
    e.target.reset();
    atualizarPreviewIconeTipo();
    document.getElementById("move-api-feedback").textContent = "";
  });

  document.querySelectorAll(".base-attr-list .btn-roll").forEach((btn) => {
    btn.addEventListener("click", () => {
      const valor = document.getElementById(btn.dataset.target).value;
      registrarRolagem(btn.dataset.source, valor);
    });
  });

  document.getElementById("add-skill-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const nome = document.getElementById("new-skill-name").value.trim().toUpperCase();
    const atributo = document.getElementById("new-skill-attr").value.trim().toUpperCase();
    const dado = document.getElementById("new-skill-dice").value.trim();
    if (!nome || !atributo || !dado) return;

    pericias.push({ nome, atributo, dado });
    renderizarPericias();
    e.target.reset();
    document.getElementById("new-skill-dice").value = "1d4";
  });

  const customDiceInput = document.getElementById("custom-dice-input");
  const rodarDadoAvulso = () => {
    const expressao = customDiceInput.value.trim();
    if (expressao) registrarRolagem("Rolagem Avulsa", expressao);
  };

  document.getElementById("btn-roll-custom").addEventListener("click", rodarDadoAvulso);
  customDiceInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      rodarDadoAvulso();
    }
  });

  document.getElementById("btn-api-search").addEventListener("click", () => {
    executarImportacaoPokemon(document.getElementById("api-search-input").value);
  });

  document.getElementById("btn-save-sheet").addEventListener("click", () => {
    const nome = document.getElementById("char-name").value;
    const ficha = {
      id: fichaAtualId || gerarIdFicha(),
      nome,
      especie: document.getElementById("char-species").value,
      tipos: [...tiposAtivos],
      habilidade: document.getElementById("char-ability").value,
      nature: document.getElementById("char-nature").value,
      nivel: document.getElementById("char-level").value,
      curvaXp: curvaXpAtual,
      xpAtual: document.getElementById("xp-current").value,
      lore: document.getElementById("char-lore").value,
      sprite: document.getElementById("char-sprite").src,
      hpAtual: document.getElementById("hp-current").value,
      ppAtual: document.getElementById("pp-current").value,
      baseStats: {
        hp: document.getElementById("base-hp").textContent,
        atk: document.getElementById("base-atk").textContent,
        def: document.getElementById("base-def").textContent,
        spAtk: document.getElementById("base-spatk").textContent,
        spDef: document.getElementById("base-spdef").textContent,
        spd: document.getElementById("base-spd").textContent
      },
      attrBase: {
        fisico: document.getElementById("attr-fisico").value,
        habilidade: document.getElementById("attr-habilidade").value,
        resistencia: document.getElementById("attr-resistencia").value
      },
      golpes: golpes.map((g) => ({ ...g })),
      pericias: pericias.map((p) => ({ ...p }))
    };

    const resultado = salvarFichaNoStorage(ficha);
    if (!resultado.sucesso) {
      alert(resultado.mensagem);
      return;
    }

    fichaAtualId = resultado.id;
    renderizarFichasSalvas();

    const rotulo = nome.trim() || ficha.especie || "Ficha";
    if (resultado.modo === "atualizada") {
      alert(`Ficha "${rotulo}" atualizada na Box! (${resultado.total}/${MAX_FICHAS})`);
    } else {
      alert(`Nova ficha "${rotulo}" salva na Box! (${resultado.total}/${MAX_FICHAS})`);
    }
  });

  document.getElementById("btn-clear-sheet").addEventListener("click", limparFicha);
  document.getElementById("btn-load-jose").addEventListener("click", carregarExemploJose);
  document.getElementById("btn-copy-text").addEventListener("click", copiarFichaFormatada);
  document.getElementById("btn-clear-log").addEventListener("click", () => {
    document.getElementById("dice-log").innerHTML = `<li class="empty-msg">Histórico limpo.</li>`;
  });

  carregarExemploJose();
  renderizarFichasSalvas();
});
