let cachePokemons = null;
let cacheGolpes = null;

// Baixa e guarda em cache a lista básica de Pokémon para o autocomplete instantâneo
export async function obterIndicePokemons() {
  if (cachePokemons) return cachePokemons;

  const salvo = localStorage.getItem("pokeapi_index_pokemons_v1");
  if (salvo) {
    cachePokemons = JSON.parse(salvo);
    return cachePokemons;
  }

  const res = await fetch("https://pokeapi.co/api/v2/pokemon?limit=1350");
  const data = await res.json();

  cachePokemons = data.results.map((item) => {
    const partes = item.url.split("/").filter(Boolean);
    const id = partes[partes.length - 1];
    return {
      id,
      nome: item.name,
      sprite: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`
    };
  });

  try {
    localStorage.setItem("pokeapi_index_pokemons_v1", JSON.stringify(cachePokemons));
  } catch {
    // Ignora caso o navegador limite espaço de armazenamento
  }
  return cachePokemons;
}

// Baixa e guarda em cache a lista básica de golpes para o autocomplete
export async function obterIndiceGolpes() {
  if (cacheGolpes) return cacheGolpes;

  const salvo = localStorage.getItem("pokeapi_index_moves_v1");
  if (salvo) {
    cacheGolpes = JSON.parse(salvo);
    return cacheGolpes;
  }

  const res = await fetch("https://pokeapi.co/api/v2/move?limit=1000");
  const data = await res.json();

  cacheGolpes = data.results.map((item) => ({
    slug: item.name,
    nomeExibicao: item.name.replace(/-/g, " ").toUpperCase()
  }));

  try {
    localStorage.setItem("pokeapi_index_moves_v1", JSON.stringify(cacheGolpes));
  } catch {
    // Ignora limite de quota
  }
  return cacheGolpes;
}

// Busca Status Base e Tipos em /pokemon, e a curva de XP em /pokemon-species
export async function buscarPokemonNaAPI(termo) {
  let busca = String(termo).trim().toLowerCase();
  if (!busca) {
    throw new Error("Digite as letras iniciais ou número do Pokémon.");
  }

  if (cachePokemons && !cachePokemons.some((p) => p.nome === busca || p.id === busca)) {
    const parcial =
      cachePokemons.find((p) => p.nome.startsWith(busca)) ||
      cachePokemons.find((p) => p.nome.includes(busca));
    if (parcial) busca = parcial.nome;
  }

  const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${busca}`);
  if (!response.ok) {
    throw new Error("Pokémon não encontrado. Tente outras letras.");
  }

  const data = await response.json();
  const stats = {};
  data.stats.forEach((s) => {
    stats[s.stat.name] = s.base_stat;
  });

  // Extrai os tipos oficiais ordenados (slot 1 = primário, slot 2 = secundário)
  const tipos = (data.types || [])
    .sort((a, b) => a.slot - b.slot)
    .map((t) => t.type.name);

  // Segunda chamada usando a URL oficial da espécie para descobrir o growth_rate
  let growthRate = "medium";
  try {
    if (data.species?.url) {
      const speciesRes = await fetch(data.species.url);
      if (speciesRes.ok) {
        const speciesData = await speciesRes.json();
        growthRate = speciesData.growth_rate?.name || "medium";
      }
    }
  } catch {
    // Mantém "medium" como padrão se a consulta da espécie falhar
  }

  return {
    especie: data.name.toUpperCase(),
    sprite: data.sprites.front_default || "",
    tipos: tipos.length > 0 ? tipos : ["normal"],
    growthRate,
    baseStats: {
      hp: stats["hp"] || 0,
      atk: stats["attack"] || 0,
      def: stats["defense"] || 0,
      spAtk: stats["special-attack"] || 0,
      spDef: stats["special-defense"] || 0,
      spd: stats["speed"] || 0
    }
  };
}

// Busca apenas o nome e o tipo elemental do golpe na PokéAPI
export async function buscarGolpeNaAPI(termo) {
  let busca = String(termo).trim().toLowerCase().replace(/\s+/g, "-");
  if (!busca) {
    throw new Error("Digite as letras iniciais do golpe (ex: bubb, tack).");
  }

  if (cacheGolpes && !cacheGolpes.some((g) => g.slug === busca)) {
    const buscaTexto = String(termo).trim().toUpperCase();
    const parcial =
      cacheGolpes.find((g) => g.nomeExibicao.startsWith(buscaTexto)) ||
      cacheGolpes.find((g) => g.nomeExibicao.includes(buscaTexto));
    if (parcial) busca = parcial.slug;
  }

  const response = await fetch(`https://pokeapi.co/api/v2/move/${busca}`);
  if (!response.ok) {
    throw new Error("Golpe não encontrado na PokéAPI.");
  }

  const data = await response.json();
  return {
    nome: data.name.replace(/-/g, " ").toUpperCase(),
    tipo: data.type?.name || "normal"
  };
}
