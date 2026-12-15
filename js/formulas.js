// Tabela oficial dos 18 tipos para exibir os ícones reais dos jogos
export const TIPOS_POKEMON = {
  normal: { id: 1, nome: "Normal", cor: "#9fa19f" },
  fire: { id: 10, nome: "Fogo", cor: "#e62829" },
  water: { id: 11, nome: "Água", cor: "#2980ef" },
  grass: { id: 12, nome: "Planta", cor: "#3fa129" },
  electric: { id: 13, nome: "Elétrico", cor: "#fac000" },
  ice: { id: 15, nome: "Gelo", cor: "#3dcef3" },
  fighting: { id: 2, nome: "Lutador", cor: "#ff8000" },
  poison: { id: 4, nome: "Venenoso", cor: "#9141cb" },
  ground: { id: 5, nome: "Terrestre", cor: "#915121" },
  flying: { id: 3, nome: "Voador", cor: "#81b9ef" },
  psychic: { id: 14, nome: "Psíquico", cor: "#ef4179" },
  bug: { id: 7, nome: "Inseto", cor: "#91a119" },
  rock: { id: 6, nome: "Pedra", cor: "#afa981" },
  ghost: { id: 8, nome: "Fantasma", cor: "#704170" },
  dragon: { id: 16, nome: "Dragão", cor: "#5060e1" },
  dark: { id: 17, nome: "Sombrio", cor: "#624d4e" },
  steel: { id: 9, nome: "Aço", cor: "#60a1b8" },
  fairy: { id: 18, nome: "Fada", cor: "#ef70ef" }
};

export function obterUrlIconeTipo(tipoKey) {
  const tipo = TIPOS_POKEMON[tipoKey] || TIPOS_POKEMON.normal;
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/types/generation-viii/sword-shield/${tipo.id}.png`;
}

// Matriz oficial de efetividade ofensiva (Atacante -> Defensor)
const EFETIVIDADE_ATAQUE = {
  normal: { rock: 0.5, steel: 0.5, ghost: 0 },
  fire: { grass: 2, ice: 2, bug: 2, steel: 2, fire: 0.5, water: 0.5, rock: 0.5, dragon: 0.5 },
  water: { fire: 2, ground: 2, rock: 2, water: 0.5, grass: 0.5, dragon: 0.5 },
  grass: { water: 2, ground: 2, rock: 2, fire: 0.5, grass: 0.5, poison: 0.5, flying: 0.5, bug: 0.5, dragon: 0.5, steel: 0.5 },
  electric: { water: 2, flying: 2, grass: 0.5, electric: 0.5, dragon: 0.5, ground: 0 },
  ice: { grass: 2, ground: 2, flying: 2, dragon: 2, fire: 0.5, water: 0.5, ice: 0.5, steel: 0.5 },
  fighting: { normal: 2, ice: 2, rock: 2, dark: 2, steel: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, fairy: 0.5, ghost: 0 },
  poison: { grass: 2, fairy: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0 },
  ground: { fire: 2, electric: 2, poison: 2, rock: 2, steel: 2, grass: 0.5, bug: 0.5, flying: 0 },
  flying: { grass: 2, fighting: 2, bug: 2, electric: 0.5, rock: 0.5, steel: 0.5 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5, steel: 0.5, dark: 0 },
  bug: { grass: 2, psychic: 2, dark: 2, fire: 0.5, fighting: 0.5, poison: 0.5, flying: 0.5, ghost: 0.5, steel: 0.5, fairy: 0.5 },
  rock: { fire: 2, ice: 2, flying: 2, bug: 2, fighting: 0.5, ground: 0.5, steel: 0.5 },
  ghost: { psychic: 2, ghost: 2, dark: 0.5, normal: 0 },
  dragon: { dragon: 2, steel: 0.5, fairy: 0 },
  dark: { psychic: 2, ghost: 2, fighting: 0.5, dark: 0.5, fairy: 0.5 },
  steel: { ice: 2, rock: 2, fairy: 2, fire: 0.5, water: 0.5, electric: 0.5, steel: 0.5 },
  fairy: { fighting: 2, dragon: 2, dark: 2, fire: 0.5, poison: 0.5, steel: 0.5 }
};

// Multiplica a efetividade contra 1 ou 2 tipos defensivos para gerar Fraquezas, Resistências e Imunidades
export function calcularMatchupsDefensivos(tiposDefensivos = []) {
  const tiposUnicos = [...new Set(tiposDefensivos.filter((t) => TIPOS_POKEMON[t]))];
  const listaTipos = tiposUnicos.length > 0 ? tiposUnicos : ["normal"];

  const fraquezas = [];
  const resistencias = [];
  const imunidades = [];

  Object.keys(TIPOS_POKEMON).forEach((tipoAtacante) => {
    let multiplicador = 1;
    listaTipos.forEach((tipoDefensor) => {
      const fator = EFETIVIDADE_ATAQUE[tipoAtacante]?.[tipoDefensor];
      if (fator !== undefined) multiplicador *= fator;
    });

    if (multiplicador === 0) {
      imunidades.push({ tipo: tipoAtacante, mult: 0 });
    } else if (multiplicador > 1) {
      fraquezas.push({ tipo: tipoAtacante, mult: multiplicador });
    } else if (multiplicador < 1) {
      resistencias.push({ tipo: tipoAtacante, mult: multiplicador });
    }
  });

  // Ordena para exibir fraquezas 4× antes de 2× e resistências 0.25× antes de 0.5×
  fraquezas.sort((a, b) => b.mult - a.mult);
  resistencias.sort((a, b) => a.mult - b.mult);

  return { fraquezas, resistencias, imunidades };
}

// Curvas de XP do sistema: multiplicador define a meta para subir de nível (Nível × Mult)
export const CURVAS_XP = {
  rapido: { label: "Rápido (Nível × 8)", multiplicador: 8 },
  neutro: { label: "Neutro (Nível × 10)", multiplicador: 10 },
  lento: { label: "Lento (Nível × 12)", multiplicador: 12 }
};

// Converte as 6 taxas de crescimento da PokéAPI nas 3 curvas do RPG
export function mapearGrowthRateParaCurva(growthRateApi) {
  const taxa = String(growthRateApi || "").toLowerCase();
  if (taxa === "fast" || taxa === "erratic") return "rapido";
  if (taxa === "slow" || taxa === "fluctuating") return "lento";
  return "neutro"; // "medium" e "medium-slow" caem aqui
}

// Natures oficiais: aumentam um atributo em 20% (×1.2) e reduzem outro em 20% (×0.8)
export const NATURES = {
  hardy: { label: "Hardy (Neutra)", up: null, down: null },
  lonely: { label: "Lonely (+Atk / -Def)", up: "atk", down: "def" },
  brave: { label: "Brave (+Atk / -Spd)", up: "atk", down: "spd" },
  adamant: { label: "Adamant (+Atk / -SpAtk)", up: "atk", down: "spAtk" },
  naughty: { label: "Naughty (+Atk / -SpDef)", up: "atk", down: "spDef" },
  bold: { label: "Bold (+Def / -Atk)", up: "def", down: "atk" },
  docile: { label: "Docile (Neutra)", up: null, down: null },
  relaxed: { label: "Relaxed (+Def / -Spd)", up: "def", down: "spd" },
  impish: { label: "Impish (+Def / -SpAtk)", up: "def", down: "spAtk" },
  lax: { label: "Lax (+Def / -SpDef)", up: "def", down: "spDef" },
  timid: { label: "Timid (+Spd / -Atk)", up: "spd", down: "atk" },
  hasty: { label: "Hasty (+Spd / -Def)", up: "spd", down: "def" },
  serious: { label: "Serious (Neutra)", up: null, down: null },
  jolly: { label: "Jolly (+Spd / -SpAtk)", up: "spd", down: "spAtk" },
  naive: { label: "Naive (+Spd / -SpDef)", up: "spd", down: "spDef" },
  modest: { label: "Modest (+SpAtk / -Atk)", up: "spAtk", down: "atk" },
  mild: { label: "Mild (+SpAtk / -Def)", up: "spAtk", down: "def" },
  quiet: { label: "Quiet (+SpAtk / -Spd)", up: "spAtk", down: "spd" },
  bashful: { label: "Bashful (Neutra)", up: null, down: null },
  rash: { label: "Rash (+SpAtk / -SpDef)", up: "spAtk", down: "spDef" },
  calm: { label: "Calm (+SpDef / -Atk)", up: "spDef", down: "atk" },
  gentle: { label: "Gentle (+SpDef / -Def)", up: "spDef", down: "def" },
  sassy: { label: "Sassy (+SpDef / -Spd)", up: "spDef", down: "spd" },
  careful: { label: "Careful (+SpDef / -SpAtk)", up: "spDef", down: "spAtk" },
  quirky: { label: "Quirky (Neutra)", up: null, down: null }
};

export function obterMultiplicadorNature(natureKey, statKey) {
  const nature = NATURES[natureKey];
  if (!nature) return 1.0;
  if (nature.up === statKey) return 1.2;
  if (nature.down === statKey) return 0.8;
  return 1.0;
}

// Garante que o nível fique sempre dentro da faixa permitida (1 a 100)
export function limitarNivel(nivel) {
  const n = parseInt(nivel, 10);
  if (isNaN(n) || n < 1) return 1;
  if (n > 100) return 100;
  return n;
}

// HP Máximo = INT((Base/100) * Nível) + Nível + 10 (Natures não alteram HP)
export function calcularHP(baseHP, nivel) {
  const base = Number(baseHP) || 0;
  const lvl = limitarNivel(nivel);
  return Math.floor((base / 100) * lvl) + lvl + 10;
}

// Demais Atributos = INT((INT((Base/100) * Nível) + 5) * MultiplicadorNature)
export function calcularAtributo(baseStat, nivel, multiplicador = 1.0) {
  const base = Number(baseStat) || 0;
  const lvl = limitarNivel(nivel);
  const valorBase = Math.floor((base / 100) * lvl) + 5;
  return Math.floor(valorBase * multiplicador);
}

// PP Máximo = 20 + Nível
export function calcularPPMaximo(nivel) {
  return 20 + limitarNivel(nivel);
}

// Meta de XP para subir de nível = Nível × Multiplicador da Curva (8, 10 ou 12)
export function calcularXPMaximo(nivel, curvaKey = "neutro") {
  const curva = CURVAS_XP[curvaKey] || CURVAS_XP.neutro;
  return limitarNivel(nivel) * curva.multiplicador;
}

// Interpreta expressões de dados como "1d4", "2d6+3" ou "10d20" usando Regex
export function rolarDado(notacao) {
  const limpo = String(notacao).replace(/\s+/g, "").toLowerCase();
  const match = limpo.match(/^(\d+)d(\d+)([+-]\d+)?$/);
  if (!match) return null;

  const quantidade = Math.min(Math.max(parseInt(match[1], 10), 1), 100);
  const faces = Math.min(Math.max(parseInt(match[2], 10), 2), 1000);
  const modificador = match[3] ? parseInt(match[3], 10) : 0;

  let soma = 0;
  const rolagens = [];
  for (let i = 0; i < quantidade; i++) {
    const valor = Math.floor(Math.random() * faces) + 1;
    rolagens.push(valor);
    soma += valor;
  }

  const total = soma + modificador;
  const modTexto = modificador > 0 ? `+${modificador}` : modificador < 0 ? `${modificador}` : "";

  return {
    total,
    rolagens,
    modificador,
    texto: `${quantidade}d${faces}${modTexto}`
  };
}
