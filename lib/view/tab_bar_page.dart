import 'package:flutter/material.dart';
import 'package:lahiyarouwa/widgets/tab_bebe_widget.dart';
import 'package:lahiyarouwa/widgets/tab_conseils_widget.dart';
import 'package:lahiyarouwa/widgets/tab_maman_widget.dart';
import 'package:lahiyarouwa/widgets/language_menu_button.dart';
import '../core/theme/palette.dart';

class MatherInfoPage extends StatelessWidget {
  const MatherInfoPage({super.key, this.initialIndex = 0});

  final int initialIndex;

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 3,
      initialIndex: initialIndex,
      child: Scaffold(
        backgroundColor: Palette.bg(0xFFFFF8FA),
        appBar: AppBar(
          backgroundColor: Palette.surface,
          elevation: 0,
          centerTitle: true,
          actions: const [LanguageMenuButton()],
          title: Text(
            'Suivi de grossesse',
            style: TextStyle(
              color: Palette.fg(0xFF252333),
              fontWeight: FontWeight.bold,
            ),
          ),
          bottom: TabBar(
            labelColor: Palette.fg(0xFFD81B60),
            unselectedLabelColor: Palette.fg(0xFF666670),
            indicatorColor: Palette.c(0xFFFF2D6F),
            tabs: [
              Tab(text: 'Bébé'),
              Tab(text: 'Maman'),
              Tab(text: 'Conseils'),
            ],
          ),
        ),
        body: const TabBarView(
          children: [TabBebeWidget(), TabMamanWidget(), TabConseilsWidget()],
        ),
      ),
    );
  }
}
