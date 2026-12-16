const STORAGE_KEY = "av_pokemon_rpg_fichas_v1";
export const MAX_FICHAS = 5;

// Retorna a lista de fichas salvas no navegador
export function listarFichas() {
  try {
    const dados = localStorage.getItem(STORAGE_KEY);
    return dados ? JSON.parse(dados) : [];
  } catch {
    return [];
  }
}

// Salva ou atualiza uma ficha respeitando o limite máximo de 5 slots
export function salvarFichaNoStorage(ficha) {
  const fichas = listarFichas();
  const indexExistente = fichas.findIndex((item) => item.id === ficha.id);

  if (indexExistente !== -1) {
    // Atualiza uma ficha que já estava aberta da Box
    fichas[indexExistente] = ficha;
  } else {
    // Impede ultrapassar o limite de 5 fichas salvas
    if (fichas.length >= MAX_FICHAS) {
      return {
        sucesso: false,
        mensagem: `A Box está cheia! O limite máximo é de ${MAX_FICHAS} fichas salvas. Exclua uma ficha antes de salvar outra.`
      };
    }
    fichas.push(ficha);
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(fichas));
  return { sucesso: true, total: fichas.length };
}

// Remove uma ficha específica pelo ID
export function excluirFichaDoStorage(id) {
  const fichas = listarFichas().filter((item) => item.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(fichas));
}
