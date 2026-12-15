/* Plein écran des modes « En jeu », compatible Safari (iPad) qui utilise encore les noms préfixés webkit. */
type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitFullscreenEnabled?: boolean; webkitExitFullscreen?: () => void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => void };

const doc = () => document as FsDoc;

export const fsElement = () => document.fullscreenElement ?? doc().webkitFullscreenElement ?? null;
export const fsSupported = () => !!(document.fullscreenEnabled || doc().webkitFullscreenEnabled);

export function enterFs(el: HTMLElement | null) {
  if (!el) return;
  try {
    const e = el as FsEl;
    if (e.requestFullscreen) e.requestFullscreen().catch(() => {});
    else e.webkitRequestFullscreen?.();
  } catch {}
}

export function exitFs() {
  if (!fsElement()) return;
  try {
    if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    else doc().webkitExitFullscreen?.();
  } catch {}
}

/** Écoute les entrées et sorties du plein écran ; renvoie la fonction de nettoyage. */
export function onFsChange(fn: () => void) {
  document.addEventListener("fullscreenchange", fn);
  document.addEventListener("webkitfullscreenchange", fn);
  return () => {
    document.removeEventListener("fullscreenchange", fn);
    document.removeEventListener("webkitfullscreenchange", fn);
  };
}

/**
 * Faut-il fermer le mode jeu quand on sort du plein écran ?
 * Oui sur ordinateur (touche Échap). Non sur tablette ou téléphone, où le clavier
 * et le balayage vers le bas font sortir du plein écran sans que l'on veuille quitter,
 * ni quand on est en train de taper du texte.
 */
export function closeOnFsExit() {
  const a = document.activeElement;
  const typing = a instanceof HTMLElement && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.tagName === "SELECT");
  return !typing && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}
