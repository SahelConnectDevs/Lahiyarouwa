import 'package:flutter/material.dart';
import 'package:shimmer/shimmer.dart';

import '../core/theme/palette.dart';

/// Effet « shimmer » : un reflet passe sur des formes grises pendant que le
/// contenu se charge, pour montrer la forme de l'écran au lieu d'un écran vide.
/// Les couleurs suivent le thème (clair / sombre).
class Skeleton extends StatelessWidget {
  const Skeleton({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Shimmer.fromColors(
    baseColor: Palette.dark ? const Color(0xFF2A2529) : const Color(0xFFF1E6EA),
    highlightColor: Palette.dark
        ? const Color(0xFF3B3439)
        : const Color(0xFFFFF7F9),
    child: child,
  );
}

/// Forme pleine à placer dans un [Skeleton] (ligne de texte, image...).
class SkeletonBox extends StatelessWidget {
  const SkeletonBox({
    super.key,
    this.width,
    required this.height,
    this.radius = 8,
  });

  final double? width;
  final double height;
  final double radius;

  @override
  Widget build(BuildContext context) => Container(
    width: width,
    height: height,
    decoration: BoxDecoration(
      // Repeint par le Shimmer : seule la forme compte.
      color: Colors.white,
      borderRadius: BorderRadius.circular(radius),
    ),
  );
}

/// Liste de cartes en chargement (pastille + deux lignes), avec en option
/// un grand bandeau en tête, comme les en-têtes colorés des fiches.
class SkeletonList extends StatelessWidget {
  const SkeletonList({
    super.key,
    this.count = 4,
    this.header = false,
    this.padding = EdgeInsets.zero,
  });

  /// Nombre de cartes affichées.
  final int count;

  /// Ajoute un bandeau haut (fiche enfant, carte de résumé...).
  final bool header;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) => Padding(
    padding: padding,
    child: Skeleton(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (header) ...[
            const SkeletonBox(height: 130, radius: 22),
            const SizedBox(height: 18),
          ],
          for (var i = 0; i < count; i++) ...[
            if (i > 0) const SizedBox(height: 12),
            const _SkeletonCard(),
          ],
        ],
      ),
    ),
  );
}

class _SkeletonCard extends StatelessWidget {
  const _SkeletonCard();

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(14),
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(18),
      border: Border.all(color: Colors.white, width: 1.5),
    ),
    child: const Row(
      children: [
        SkeletonBox(width: 44, height: 44, radius: 14),
        SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SkeletonBox(width: 160, height: 14),
              SizedBox(height: 10),
              SkeletonBox(height: 11),
              SizedBox(height: 6),
              SkeletonBox(width: 110, height: 11),
            ],
          ),
        ),
      ],
    ),
  );
}
