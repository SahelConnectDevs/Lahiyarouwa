import 'package:flutter/material.dart';
import 'package:lahiyarouwa/view/sign_in_page.dart';
import 'package:lahiyarouwa/widgets/elevated_button_widget.dart';
import 'package:smooth_page_indicator/smooth_page_indicator.dart';
import '../core/theme/palette.dart';

class WelcomePage extends StatefulWidget {
  const WelcomePage({super.key});

  @override
  State<WelcomePage> createState() => _WelcomePageState();
}

class _WelcomePageState extends State<WelcomePage> {
  final PageController _pageController = PageController();

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  void nextPage() {
    _pageController.nextPage(
      duration: const Duration(milliseconds: 300),
      curve: Curves.ease,
    );
  }

  void previousPage() {
    _pageController.previousPage(
      duration: const Duration(milliseconds: 300),
      curve: Curves.ease,
    );
  }

  // push (et non pushReplacement) : l'accueil reste l'écran racine de
  // _AppRoot, qui vide la pile une fois la connexion réussie.
  void skip() {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (context) => const SignInPage()),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: PageView(
        controller: _pageController,
        physics: const BouncingScrollPhysics(),
        children: [
          // ==========================================================
          // PAGE 1
          // ==========================================================
          Stack(
            children: [
              Container(
                decoration: BoxDecoration(
                  gradient: RadialGradient(
                    center: Alignment.topCenter,
                    radius: 1.2,
                    colors: [
                      Palette.bg(0xFFF7D3E0),
                      Palette.bg(0xFFFEEAEA),
                      Palette.surface,
                    ],
                  ),
                ),
              ),

              SafeArea(
                child: Center(
                  child: Padding(
                    padding: const EdgeInsets.all(30.0),
                    child: // Texte agrandi (réglage du téléphone) : la page défile au lieu de déborder.
                    LayoutBuilder(
                      builder: (context, constraints) => SingleChildScrollView(
                        child: ConstrainedBox(
                          constraints: BoxConstraints(
                            minHeight: constraints.maxHeight,
                          ),
                          child: IntrinsicHeight(
                            child: Column(
                              children: [
                                Align(
                                  alignment: Alignment.centerRight,
                                  child: Padding(
                                    padding: const EdgeInsets.only(
                                      top: 10,
                                      right: 5,
                                    ),
                                    child: TextButton(
                                      onPressed: skip,
                                      child: Text(
                                        'Passer',
                                        style: TextStyle(
                                          color: Palette.fg(0xFFC2185B),
                                          fontSize: 15,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),

                                const SizedBox(height: 18),

                                Image.asset(
                                  'assets/logo_fem.png',
                                  width: 120,
                                  height: 90,
                                ),

                                Text(
                                  'Lahiya Ouwa',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontSize: 21,
                                    fontWeight: FontWeight.w700,
                                    fontFamily: 'Nunito',
                                    color: Palette.fg(0xFFAD1457),
                                  ),
                                ),

                                Text(
                                  'Sante maternelle et infantile',
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w400,
                                    fontFamily: 'Nunito',
                                    color: Palette.fg(0xFF000000),
                                  ),
                                ),

                                const SizedBox(height: 5),

                                Expanded(
                                  child: Image.asset(
                                    'assets/img2.png',
                                    width: double.infinity,
                                    fit: BoxFit.contain,
                                  ),
                                ),

                                const SizedBox(height: 5),

                                Text(
                                  'Nous sommes avec vous à chaque étape.',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.bold,
                                    fontFamily: 'Nunito',
                                    color: Palette.fg(0xFF000000),
                                  ),
                                ),

                                const SizedBox(height: 10),

                                Text(
                                  'Suivi de grossesse, conseil santé,\n'
                                  'nutrition, vaccins et bien plus encore.',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.bold,
                                    fontFamily: 'Nunito',
                                    color: Palette.fg(0xFF666670),
                                  ),
                                ),

                                const SizedBox(height: 30),

                                // ==================================================
                                // SMOOTH PAGE INDICATOR MODERNE
                                // ==================================================
                                // Points décoratifs : annoncés comme texte, pas comme bouton.
                                Semantics(
                                  label: 'Page 1 sur 2',
                                  child: ExcludeSemantics(
                                    child: SmoothPageIndicator(
                                      controller: _pageController,
                                      count: 2,
                                      effect: ExpandingDotsEffect(
                                        dotHeight: 8,
                                        dotWidth: 8,
                                        spacing: 6,
                                        expansionFactor: 3,
                                        activeDotColor: Palette.fg(0xFFD81B60),
                                        dotColor: Colors.grey.shade300,
                                      ),
                                    ),
                                  ),
                                ),

                                const SizedBox(height: 30),

                                ElevatedButtonWidget(
                                  height: 52,
                                  width: double.infinity,
                                  backgroundColor:
                                      WidgetStateProperty.resolveWith<Color>((
                                        states,
                                      ) {
                                        if (states.contains(
                                          WidgetState.hovered,
                                        )) {
                                          return Colors.white;
                                        } else if (states.contains(
                                          WidgetState.pressed,
                                        )) {
                                          return Colors.white;
                                        }

                                        return const Color(0xFFD81B60);
                                      }),
                                  foregroundColor:
                                      WidgetStateProperty.resolveWith<Color>((
                                        states,
                                      ) {
                                        if (states.contains(
                                          WidgetState.hovered,
                                        )) {
                                          return const Color(0xFFD81B60);
                                        } else if (states.contains(
                                          WidgetState.pressed,
                                        )) {
                                          return const Color(0xFFD81B60);
                                        }

                                        return Colors.white;
                                      }),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(16),
                                  ),
                                  side:
                                      WidgetStateProperty.resolveWith<
                                        BorderSide?
                                      >((states) {
                                        if (states.contains(
                                          WidgetState.hovered,
                                        )) {
                                          return const BorderSide(
                                            color: Color(0xFFD81B60),
                                            width: 1,
                                          );
                                        } else if (states.contains(
                                          WidgetState.pressed,
                                        )) {
                                          return const BorderSide(
                                            color: Color(0xFFD81B60),
                                            width: 1,
                                          );
                                        }

                                        return BorderSide(
                                          color: Palette.surface,
                                          width: 1,
                                        );
                                      }),
                                  text: 'Commencer',
                                  icon: const Icon(Icons.waving_hand),
                                  onPressed: nextPage,
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),

          // ==========================================================
          // PAGE 2
          // ==========================================================
          SafeArea(
            child: Center(
              child: Padding(
                padding: const EdgeInsets.all(30.0),
                child: Column(
                  children: [
                    Align(
                      alignment: Alignment.centerRight,
                      child: Padding(
                        padding: const EdgeInsets.only(top: 10, right: 5),
                        child: TextButton(
                          onPressed: skip,
                          child: Text(
                            'Passer',
                            style: TextStyle(
                              color: Palette.fg(0xFFC2185B),
                              fontSize: 15,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ),
                    ),

                    const SizedBox(height: 18),

                    Text(
                      'Bienvenue !',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 21,
                        fontWeight: FontWeight.w700,
                        fontFamily: 'Nunito',
                        color: Palette.fg(0xFFD81B60),
                      ),
                    ),

                    const SizedBox(height: 10),

                    Text(
                      'Nous sommes la pour vous accompagner '
                      'tout au long de votre grossesse.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        fontFamily: 'Nunito',
                        color: Palette.fg(0xFF000000),
                      ),
                    ),

                    const SizedBox(height: 5),

                    Expanded(
                      child: Image.asset(
                        'assets/img_fem2.png',
                        width: double.infinity,
                        fit: BoxFit.contain,
                      ),
                    ),

                    const SizedBox(height: 30),

                    // ==================================================
                    // SMOOTH PAGE INDICATOR MODERNE
                    // ==================================================
                    // Points décoratifs : annoncés comme texte, pas comme bouton.
                    Semantics(
                      label: 'Page 2 sur 2',
                      child: ExcludeSemantics(
                        child: SmoothPageIndicator(
                          controller: _pageController,
                          count: 2,
                          effect: ExpandingDotsEffect(
                            dotHeight: 8,
                            dotWidth: 8,
                            spacing: 6,
                            expansionFactor: 3,
                            activeDotColor: Palette.fg(0xFFD81B60),
                            dotColor: Colors.grey.shade300,
                          ),
                        ),
                      ),
                    ),

                    const SizedBox(height: 30),

                    ElevatedButtonWidget(
                      height: 52,
                      width: double.infinity,
                      backgroundColor: WidgetStateProperty.resolveWith<Color>((
                        states,
                      ) {
                        if (states.contains(WidgetState.hovered)) {
                          return Colors.white;
                        } else if (states.contains(WidgetState.pressed)) {
                          return Colors.white;
                        }

                        return const Color(0xFFD81B60);
                      }),
                      foregroundColor: WidgetStateProperty.resolveWith<Color>((
                        states,
                      ) {
                        if (states.contains(WidgetState.hovered)) {
                          return const Color(0xFFD81B60);
                        } else if (states.contains(WidgetState.pressed)) {
                          return const Color(0xFFD81B60);
                        }

                        return Colors.white;
                      }),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                      side: WidgetStateProperty.resolveWith<BorderSide?>((
                        states,
                      ) {
                        if (states.contains(WidgetState.hovered)) {
                          return const BorderSide(
                            color: Color(0xFFD81B60),
                            width: 1,
                          );
                        } else if (states.contains(WidgetState.pressed)) {
                          return const BorderSide(
                            color: Color(0xFFD81B60),
                            width: 1,
                          );
                        }

                        return BorderSide(color: Palette.surface, width: 1);
                      }),
                      text: 'Suivant',
                      icon: const Icon(Icons.arrow_forward),
                      onPressed: skip,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
