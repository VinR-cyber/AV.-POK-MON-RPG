const STORAGE_KEY = "av_pokemon_rpg_fichas_v1";
export const MAX_FICHAS = 5;

// Gera um ID único garantido para impedir colisão entre fichas
export function gerarIdFicha() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `ficha_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

// Cria uma cópia profunda dos dados da ficha para evitar referência compartilhada
function clonarFicha(ficha, idForcado = null) {
  return {
    id: String(idForcado || ficha.id || gerarIdFicha()),
    nome: String(ficha.nome ?? ""),
    especie: String(ficha.especie ?? ""),
    tipos: Array.isArray(ficha.tipos) && ficha.tipos.length > 0 ? [...ficha.tipos] : ["normal"],
    habilidade: String(ficha.habilidade ?? ""),
    nature: String(ficha.nature || "hardy"),
    nivel: String(ficha.nivel || "1"),
    curvaXp: String(ficha.curvaXp || "neutro"),
    xpAtual: String(ficha.xpAtual ?? "0"),
    lore: String(ficha.lore ?? ""),
    sprite: String(ficha.sprite ?? ""),
    hpAtual: String(ficha.hpAtual ?? "11"),
    ppAtual: String(ficha.ppAtual ?? "21"),
    baseStats: {
      hp: String(ficha.baseStats?.hp ?? "0"),
      atk: String(ficha.baseStats?.atk ?? "0"),
      def: String(ficha.baseStats?.def ?? "0"),
      spAtk: String(ficha.baseStats?.spAtk ?? "0"),
      spDef: String(ficha.baseStats?.spDef ?? "0"),
      spd: String(ficha.baseStats?.spd ?? "0")
    },
    attrBase: {
      fisico: String(ficha.attrBase?.fisico ?? "1d4"),
      habilidade: String(ficha.attrBase?.habilidade ?? "1d4"),
      resistencia: String(ficha.attrBase?.resistencia ?? "1d4")
    },
    golpes: Array.isArray(ficha.golpes) ? ficha.golpes.map((g) => ({ ...g })) : [],
    pericias: Array.isArray(ficha.pericias) ? ficha.pericias.map((p) => ({ ...p })) : []
  };
}

// Retorna a lista de fichas válidas e garante que nenhum registro tenha ID repetido ou vazio
export function listarFichas() {
  try {
    const bruto = localStorage.getItem(STORAGE_KEY);
    if (!bruto) return [];

    const parsed = JSON.parse(bruto);
    if (!Array.isArray(parsed)) return [];

    const idsUsados = new Set();
    let precisouReparar = false;

    const fichasLimpa = parsed
      .filter((item) => item && typeof item === "object")
      .map((item) => {
        let id = item.id ? String(item.id).trim() : "";
        if (!id || idsUsados.has(id)) {
          id = gerarIdFicha();
          precisouReparar = true;
        }
        idsUsados.add(id);
        return clonarFicha(item, id);
      });

    if (precisouReparar) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fichasLimpa));
    }

    return fichasLimpa;
  } catch {
    return [];
  }
}

// Salva uma nova ficha ou atualiza o slot existente respeitando o limite máximo de 5 slots
export function salvarFichaNoStorage(ficha) {
  const fichas = listarFichas();
  const fichaLimpa = clonarFicha(ficha);
  const indexExistente = fichas.findIndex((item) => String(item.id) === fichaLimpa.id);

  let modo = "nova";

  if (indexExistente !== -1) {
    fichas[indexExistente] = fichaLimpa;
    modo = "atualizada";
  } else {
    if (fichas.length >= MAX_FICHAS) {
      return {
        sucesso: false,
        mensagem: `A Box está cheia! O limite máximo é de ${MAX_FICHAS} fichas salvas. Exclua uma ficha antes de salvar outra.`
      };
    }
    fichas.push(fichaLimpa);
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fichas));
    return {
      sucesso: true,
      modo,
      id: fichaLimpa.id,
      total: fichas.length
    };
  } catch {
    return {
      sucesso: false,
      mensagem: "Não foi possível gravar no armazenamento do navegador (localStorage cheio ou bloqueado)."
    };
  }
}

// Remove uma ficha específica pelo ID
export function excluirFichaDoStorage(id) {
  const alvoId = String(id);
  const fichas = listarFichas().filter((item) => String(item.id) !== alvoId);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fichas));
  } catch {
    // Mantém silencioso caso o navegador bloqueie escrita
  }
}
