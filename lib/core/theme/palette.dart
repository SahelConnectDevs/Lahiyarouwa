import 'package:flutter/material.dart';

/// Couleurs de l'app selon le thème (clair ou sombre).
///
/// Les écrans ont été dessinés en clair, avec des couleurs écrites en dur.
/// Plutôt que de les réécrire une à une, chaque couleur passe par
/// [Palette.c] (ou [bg] / [fg] quand on sait si c'est un fond ou un texte) :
/// en clair elle est rendue telle quelle ; en sombre, les fonds très clairs
/// deviennent sombres, les encres sombres deviennent claires, et les couleurs
/// d'accent (rose, vert, orange...) ne changent pas. [dark] est réglé par
/// `ThemeProvider`, qui reconstruit ensuite tous les écrans.
class Palette {
  Palette._();

  /// Thème sombre actif.
  static bool dark = false;

  static const _darkBackground = Color(0xFF141215);
  static const _darkSurface = Color(0xFF1E1B1F);

  /// Fond des cartes, en-têtes et champs (blanc en clair).
  static Color get surface => dark ? _darkSurface : Colors.white;

  /// Fond des pages.
  static Color get background =>
      dark ? _darkBackground : const Color(0xFFFFFBFC);

  /// Couleur utilisée comme fond ou comme texte (sens inconnu).
  static Color c(int argb) => adapt(Color(argb));

  /// Couleur de fond : seuls les tons clairs sont assombris.
  static Color bg(int argb) => adapt(Color(argb), ink: false);

  /// Couleur de texte ou d'icône : seuls les tons sombres sont éclaircis.
  static Color fg(int argb) => adapt(Color(argb), light: false);

  /// Version sombre de [color] (inchangée en thème clair).
  ///
  /// [light] : assombrir les tons très clairs (fonds, bordures, teintes).
  /// [ink] : éclaircir les tons sombres et les gris (textes, icônes).
  static Color adapt(Color color, {bool light = true, bool ink = true}) {
    if (!dark) return color;
    return darkVariant(color, light: light, ink: ink);
  }

  /// Calcul de [adapt] en thème sombre (public pour les tests).
  static Color darkVariant(Color color, {bool light = true, bool ink = true}) {
    // Ombres et voiles transparents : gardés.
    if (color.a < 0.5) return color;
    final hsl = HSLColor.fromColor(color);
    final l = hsl.lightness;
    final s = hsl.saturation;
    if (light && l >= 0.85) {
      // Blanc → surface sombre ; teinte pâle → teinte sombre, peu saturée.
      return hsl
          .withLightness(0.10 + (1 - l) * 0.9)
          .withSaturation(s * 0.35)
          .toColor();
    }
    if (ink && l <= 0.30 && (s < 0.5 || l < 0.2)) {
      // Encre (texte quasi noir) → texte clair.
      return hsl
          .withLightness(0.93 - l * 0.6)
          .withSaturation(s * 0.5)
          .toColor();
    }
    if (ink && s < 0.15 && l < 0.6) {
      // Gris moyen (texte secondaire) → un peu plus clair pour rester lisible.
      return hsl.withLightness(l + 0.18).toColor();
    }
    return color;
  }
}

/// Reconstruit tous les widgets sous [context] (après un changement de
/// thème, puisque les couleurs sont lues dans [Palette] au moment du build).
void rebuildAllChildren(BuildContext context) {
  void rebuild(Element element) {
    element.markNeedsBuild();
    element.visitChildren(rebuild);
  }

  (context as Element).visitChildren(rebuild);
}
