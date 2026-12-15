const STORAGE_KEY = "pokemon_rpg_fichas_v1";

export function listarFichas() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function salvarFichaNoStorage(ficha) {
  const fichas = listarFichas();
  const index = fichas.findIndex((f) => f.id === ficha.id);

  if (index >= 0) {
    fichas[index] = ficha;
  } else {
    fichas.push(ficha);
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(fichas));
  return fichas;
}

export function excluirFichaDoStorage(id) {
  const fichas = listarFichas().filter((f) => f.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(fichas));
  return fichas;
}