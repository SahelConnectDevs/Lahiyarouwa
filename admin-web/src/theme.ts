/**
 * Thème de l'admin-web : clair, sombre ou celui du système. Le choix est
 * gardé sur cet ordinateur (localStorage, aucune donnée personnelle) et
 * appliqué par l'attribut `data-theme` de <html> (variables CSS de index.css).
 */
export type ThemeChoice = 'light' | 'dark' | 'system';

const KEY = 'theme';

export function readTheme(): ThemeChoice {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return 'system';
  }
}

export function applyTheme(choice: ThemeChoice): void {
  document.documentElement.dataset.theme = choice;
  try {
    if (choice === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    // Stockage indisponible (navigation privée stricte) : le choix vaut pour la session.
  }
}
