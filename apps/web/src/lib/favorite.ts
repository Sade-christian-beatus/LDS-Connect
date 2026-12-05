// Équipe favorite : gardée dans le navigateur seulement (aucun compte, rien n'est envoyé).
import { useSyncExternalStore } from "react";

const KEY = "lds-equipe-favorite";
const EVENT = "lds-equipe-favorite";

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setFavorite(slug: string | null) {
  try {
    if (slug) localStorage.setItem(KEY, slug);
    else localStorage.removeItem(KEY);
  } catch {
    /* navigation privée : sans effet */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Slug de l'équipe favorite ; `undefined` côté serveur (avant lecture du navigateur). */
export function useFavorite(): string | null | undefined {
  return useSyncExternalStore(subscribe, read, () => undefined);
}
