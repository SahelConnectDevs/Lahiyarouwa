import 'package:flutter/material.dart';
import 'package:loading_animation_widget/loading_animation_widget.dart';

import '../core/theme/palette.dart';

/// Indicateur d'attente de l'app : trois points roses qui rebondissent l'un
/// après l'autre (à la place du `CircularProgressIndicator` de Flutter). En
/// blanc et petit dans les boutons pendant un envoi :
/// `AppLoader(size: 22, color: Colors.white)`.
class AppLoader extends StatelessWidget {
  const AppLoader({super.key, this.size = 48, this.color});

  final double size;

  /// Couleur des points (par défaut le rose de l'app).
  final Color? color;

  @override
  Widget build(BuildContext context) =>
      LoadingAnimationWidget.staggeredDotsWave(
        color: color ?? const Color(0xFFD81B60),
        size: size,
      );
}

/// [AppLoader] centré, pour un écran entier qui attend (session, fiche...).
class AppLoaderPage extends StatelessWidget {
  const AppLoaderPage({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: Palette.background,
    body: const Center(child: AppLoader(size: 56)),
  );
}
