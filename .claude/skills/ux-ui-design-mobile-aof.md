---
name: ux-ui-design-mobile-aof
domain: metier
level: critique
project: carPool / WaiPark
description: Concevoir les interfaces Flutter de carPool en respectant le design system existant — palette Earth, typographie Bricolage Grotesque + Geist + JetBrains Mono, composants définis dans styles.css/shared.jsx. Adapté aux utilisateurs AOF : appareils mid-range, connexions 3G, usage en extérieur.
---

# UX/UI Design Mobile — carPool AOF

## Le design system existant

Le design system carPool est défini dans les fichiers `styles.css`, `shared.jsx`, `brand.jsx`. Tout nouveau écran **doit** utiliser ces tokens sans dérogation. Ne pas inventer de nouvelles couleurs, polices ou composants sans modifier le design system en conséquence.

---

## Tokens de design — référence complète

### Palette Earth (CSS variables → Flutter)

```css
/* styles.css — source de vérité */
--cp-cocoa:      #241712;   /* Encre principale, textes, fond sidebar */
--cp-cocoa-2:    #3A2620;   /* Hover états sombres */
--cp-cocoa-3:    #5A3C32;   /* Texte secondaire, labels, placeholders */
--cp-cream:      #F4EBDD;   /* Fond des champs, cartes légères */
--cp-cream-2:    #EADFCB;   /* Hover surface, fond chips neutres */
--cp-cream-3:    #DCCDB1;   /* Bordures, séparateurs subtils */
--cp-paper:      #FBF6EC;   /* Fond d'écran principal */
--cp-terra:      #C5532E;   /* Couleur brand principale, CTA primaire */
--cp-terra-deep: #9A3D1F;   /* Hover terra, états pressés */
--cp-ochre:      #D9923A;   /* Secondaire, warning doux */
--cp-mustard:    #E8B43A;   /* Accent, highlights, étoiles, prix */
--cp-sage:       #5F7355;   /* Succès, confiance, validation */
--cp-sage-2:     #3F4F38;   /* Hover sage */
--cp-ink:        #1A1410;   /* Texte très sombre (sur fond clair) */
--cp-line:       rgba(36,23,18,0.10);   /* Bordures subtiles */
--cp-line-2:     rgba(36,23,18,0.18);   /* Bordures medium */
--cp-ok:         #5F7355;   /* = sage */
--cp-warn:       #D9923A;   /* = ochre */
--cp-bad:        #B0411F;   /* Erreur critique */
```

```dart
// lib/core/theme/app_colors.dart — traduction Flutter
class AppColors {
  // Primaires
  static const cocoa      = Color(0xFF241712);
  static const cocoa2     = Color(0xFF3A2620);
  static const cocoa3     = Color(0xFF5A3C32);
  static const cream      = Color(0xFFF4EBDD);
  static const cream2     = Color(0xFFEADFCB);
  static const cream3     = Color(0xFFDCCDB1);
  static const paper      = Color(0xFFFBF6EC);

  // Brand
  static const terra      = Color(0xFFC5532E);
  static const terraDeep  = Color(0xFF9A3D1F);
  static const ochre      = Color(0xFFD9923A);
  static const mustard    = Color(0xFFE8B43A);
  static const sage       = Color(0xFF5F7355);
  static const sage2      = Color(0xFF3F4F38);
  static const ink        = Color(0xFF1A1410);

  // Status
  static const ok         = Color(0xFF5F7355);   // = sage
  static const warn       = Color(0xFFD9923A);   // = ochre
  static const bad        = Color(0xFFB0411F);

  // Bordures sémantiques
  static const line   = Color(0x1A241712);   // 10% cocoa
  static const line2  = Color(0x2E241712);   // 18% cocoa
}
```

### Typographie

Trois polices, trois usages — ne pas les intervertir.

```dart
// lib/core/theme/app_text_styles.dart

// Bricolage Grotesque — titres, hero, chiffres clés
// Geist — corps, boutons, labels UI
// JetBrains Mono — prix, distances, IDs, codes

class AppTextStyles {
  // Display (Bricolage Grotesque)
  static const heroXl  = TextStyle(fontFamily: 'BricolageGrotesque', fontSize: 38, fontWeight: FontWeight.w600, height: 1.05, letterSpacing: -0.02);
  static const heroLg  = TextStyle(fontFamily: 'BricolageGrotesque', fontSize: 26, fontWeight: FontWeight.w600, height: 1.15, letterSpacing: -0.01);
  static const heroMd  = TextStyle(fontFamily: 'BricolageGrotesque', fontSize: 22, fontWeight: FontWeight.w600, height: 1.2);

  // UI corps (Geist)
  static const bodyLg  = TextStyle(fontFamily: 'Geist', fontSize: 15, fontWeight: FontWeight.w400, height: 1.5);
  static const bodyMd  = TextStyle(fontFamily: 'Geist', fontSize: 14, fontWeight: FontWeight.w400, height: 1.5);
  static const bodySm  = TextStyle(fontFamily: 'Geist', fontSize: 13, fontWeight: FontWeight.w400, height: 1.5);
  static const labelMd = TextStyle(fontFamily: 'Geist', fontSize: 12, fontWeight: FontWeight.w600, height: 1.4, letterSpacing: 0.06);
  static const labelSm = TextStyle(fontFamily: 'Geist', fontSize: 11, fontWeight: FontWeight.w500, height: 1.4, letterSpacing: 0.08);
  static const btnLg   = TextStyle(fontFamily: 'Geist', fontSize: 16, fontWeight: FontWeight.w600, letterSpacing: -0.01);
  static const btnMd   = TextStyle(fontFamily: 'Geist', fontSize: 15, fontWeight: FontWeight.w600, letterSpacing: -0.01);

  // Mono (JetBrains Mono)
  static const priceLg = TextStyle(fontFamily: 'JetBrainsMono', fontSize: 16, fontWeight: FontWeight.w600);
  static const priceMd = TextStyle(fontFamily: 'JetBrainsMono', fontSize: 13, fontWeight: FontWeight.w500);
  static const priceSm = TextStyle(fontFamily: 'JetBrainsMono', fontSize: 11, fontWeight: FontWeight.w400);
  static const code    = TextStyle(fontFamily: 'JetBrainsMono', fontSize: 11, letterSpacing: 0.05);
}
```

**Règle** : les prix, distances, IDs de transaction, codes OTP sont **toujours** en JetBrains Mono. Ex : `45 000 FCFA / jour`, `4.8 ★`, `12 km`, `txn_4a92f1`.

---

## Composants — implémentation Flutter fidèle

### Boutons

Trois variants définis dans `styles.css` — `.cp-btn-primary`, `.cp-btn-terra`, `.cp-btn-ghost`.

```dart
// lib/shared/widgets/cp_button.dart

enum CpButtonVariant { primary, terra, ghost }

class CpButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final bool isLoading;
  final CpButtonVariant variant;
  final Widget? icon;

  const CpButton({
    required this.label,
    this.onPressed,
    this.isLoading = false,
    this.variant = CpButtonVariant.primary,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    final colors = switch (variant) {
      CpButtonVariant.primary => (bg: AppColors.cocoa,     fg: AppColors.cream),
      CpButtonVariant.terra   => (bg: AppColors.terra,     fg: Colors.white),
      CpButtonVariant.ghost   => (bg: Colors.transparent,  fg: AppColors.cocoa),
    };

    return SizedBox(
      height: 56,
      child: ElevatedButton(
        onPressed: isLoading ? null : onPressed,
        style: ElevatedButton.styleFrom(
          backgroundColor: colors.bg,
          foregroundColor: colors.fg,
          disabledBackgroundColor: colors.bg.withOpacity(0.5),
          shape: const StadiumBorder(), // border-radius: 999px
          elevation: 0,
          side: variant == CpButtonVariant.ghost
              ? BorderSide(color: AppColors.line2, width: 1.5)
              : BorderSide.none,
        ),
        child: isLoading
            ? SizedBox(width: 22, height: 22, child: CircularProgressIndicator(color: colors.fg, strokeWidth: 2))
            : Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (icon != null) ...[icon!, const SizedBox(width: 8)],
                  Text(label, style: AppTextStyles.btnLg.copyWith(color: colors.fg)),
                ],
              ),
      ),
    );
  }
}
```

### Chips

Quatre variants : neutre, terra, sage, mustard.

```dart
// lib/shared/widgets/cp_chip.dart

enum CpChipVariant { neutral, terra, sage, mustard }

class CpChip extends StatelessWidget {
  final String label;
  final Widget? icon;
  final CpChipVariant variant;

  const CpChip({required this.label, this.icon, this.variant = CpChipVariant.neutral});

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (variant) {
      CpChipVariant.neutral => (AppColors.cream2,                          AppColors.cocoa2),
      CpChipVariant.terra   => (AppColors.terra.withOpacity(0.12),         AppColors.terraDeep),
      CpChipVariant.sage    => (AppColors.sage.withOpacity(0.15),          AppColors.sage2),
      CpChipVariant.mustard => (AppColors.mustard.withOpacity(0.20),       const Color(0xFF7A5A0F)),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[icon!, const SizedBox(width: 6)],
          Text(label, style: AppTextStyles.labelSm.copyWith(color: fg)),
        ],
      ),
    );
  }
}
```

### Cards

```dart
// lib/shared/widgets/cp_card.dart

class CpCard extends StatelessWidget {
  final Widget child;
  final EdgeInsets? padding;
  final double radius;

  const CpCard({required this.child, this.padding, this.radius = 20});

  @override
  Widget build(BuildContext context) => Container(
    padding: padding ?? const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: AppColors.line),
      boxShadow: const [
        BoxShadow(color: Color(0x08241712), blurRadius: 24, offset: Offset(0, 8)),
        BoxShadow(color: Color(0x05241712), blurRadius: 0, offset: Offset(0, 1)),
      ],
    ),
    child: child,
  );
}
```

### Champ texte

```dart
class CpField extends StatelessWidget {
  final String? label;
  final String? hint;
  final TextEditingController? controller;
  final Widget? prefix;
  final Widget? suffix;
  final TextInputType? keyboardType;

  const CpField({this.label, this.hint, this.controller, this.prefix, this.suffix, this.keyboardType});

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      if (label != null) ...[
        Text(label!, style: AppTextStyles.labelMd.copyWith(color: AppColors.cocoa3)),
        const SizedBox(height: 8),
      ],
      TextField(
        controller: controller,
        keyboardType: keyboardType,
        style: AppTextStyles.bodyLg.copyWith(color: AppColors.ink),
        decoration: InputDecoration(
          hintText: hint,
          hintStyle: AppTextStyles.bodyLg.copyWith(color: AppColors.cocoa3),
          filled: true,
          fillColor: AppColors.cream,
          prefixIcon: prefix,
          suffixIcon: suffix,
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: BorderSide.none,
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: const BorderSide(color: AppColors.cocoa, width: 1.5),
          ),
          contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        ),
      ),
    ],
  );
}
```

### Patterns géométriques (PatternBar)

Les patterns chevron, tri, dots sont utilisés comme séparateurs de section et "trust ribbons" — référence aux tissus AOF. Utilisés sur les écrans d'onboarding, les cartes de confirmation, les en-têtes de section.

```dart
// lib/shared/widgets/cp_pattern_bar.dart

enum CpPatternKind { chevron, tri, dots }

class CpPatternBar extends StatelessWidget {
  final CpPatternKind kind;
  final Color color;
  final double height;

  const CpPatternBar({this.kind = CpPatternKind.chevron, required this.color, this.height = 16});

  @override
  Widget build(BuildContext context) => CustomPaint(
    size: Size(double.infinity, height),
    painter: _PatternPainter(kind: kind, color: color),
  );
}
```

### Illustrations SVG de véhicules (CarIllustration)

Cinq variants définis dans `shared.jsx` : `sedan`, `hatch`, `suv`, `mini`, `mini_bus`. Ces illustrations sont des profils géométriques stylisés utilisés comme placeholders et dans le sélecteur de type de véhicule. Elles sont remplacées par de vraies photos dans les listings réels.

```dart
// Utilisation : SvgPicture.asset('assets/vehicles/sedan.svg', colorFilter: ColorFilter.mode(AppColors.terra, BlendMode.srcIn))
// Couleur = couleur body, accent = cocoa, vitres = cream
```

---

## Contexte utilisateur AOF — contraintes de conception

- **Appareils** : Android mid-range dominant (Tecno, Infinix, Samsung A-series) — écrans 5-6 pouces, RAM 2-4GB. L'app doit tourner proprement sur un appareil à 2GB RAM.
- **Connectivité** : 3G majoritaire, coupures fréquentes — l'app doit sembler réactive même hors réseau (Hive offline-first, skeleton loaders, retry silencieux).
- **Luminosité** : usage en extérieur fréquent sous soleil intense. La palette Earth (fond `#FBF6EC`, texte `#241712`) offre des contrastes élevés adaptés. Ne jamais utiliser de texte gris clair sur fond clair.
- **Littératie numérique** : hétérogène. Guidage visuel fort obligatoire. Pas de jargon technique visible (OTP → "code secret", KYC → "vérification d'identité").
- **Langue** : français comme langue principale. L'interface est bilingue FR/EN (switch visible sur l'onboarding). Langues locales (wolof, dioula) en feuille de route Phase 3.

---

## Principes de design carPool

### 1. Guidage visuel plutôt que textuel

Les utilisateurs ne lisent pas — ils suivent.

```
✓ Progress bar 3/5 visible sur chaque étape de formulaire
✓ Overlay caméra avec cadre jaune mustard + instruction courte en bas
✓ Illustration véhicule qui change selon l'angle à photographier
✓ État bouton désactivé visuellement distinct (opacité 50%)
✓ Icônes + texte sur les chips — jamais couleur seule
✗ Listes d'instructions textuelles
✗ Modales de confirmation avec beaucoup de texte
✗ Erreurs en rouge seul sans icône ni message clair
```

### 2. Feedback immédiat sur chaque action

Sur réseau lent, l'absence de feedback = l'utilisateur retape.

```dart
onTap: () {
  HapticFeedback.lightImpact();           // retour haptique immédiat
  setState(() => _isLoading = true);       // état visuel immédiat
  service.confirm(id).then((_) {
    showCpSnackbar(context, 'Confirmé !', isSuccess: true);
  }).catchError((_) {
    showCpSnackbar(context, 'Connexion perdue. Réessayez.', isSuccess: false);
  }).whenComplete(() => setState(() => _isLoading = false));
}
```

### 3. Zones tactiles généreuses

```
Minimum absolu : 44 × 44dp
Recommandé carPool : 56dp de hauteur sur tous les CTA principaux
Espacement entre deux éléments cliquables : 8dp minimum

// Jamais ça :
TextButton(child: Text('Retour'), ...)  // zone tactile de 20dp

// Toujours ça :
SizedBox(height: 56, child: CpButton(label: 'Retour', variant: CpButtonVariant.ghost))
```

### 4. Prix toujours en JetBrains Mono

```dart
// Correct
Text('45 000 FCFA / jour', style: AppTextStyles.priceMd.copyWith(color: AppColors.cocoa))

// Incorrect — ne pas utiliser Geist pour les prix
Text('45 000 FCFA / jour', style: AppTextStyles.bodyLg)
```

---

## Patterns d'écrans critiques

### Onboarding — détection Mobile Money

L'onboarding de carPool détecte automatiquement le wallet Mobile Money associé au numéro. Ce feedback de détection est un signal de confiance fort — le montrer clairement.

```
Structure écran onboarding :
┌─────────────────────────────────┐
│  carPool [logo]      FR | EN    │  ← Switch langue en haut droite
│                                 │
│  Bonjour.                       │  ← Bricolage Grotesque 38px
│  Votre numéro,                  │
│  et c'est parti.                │
│                                 │
│  [🇸🇳 +221] [77 412 06 89    ]  │  ← Sélecteur pays + champ Mono
│                                 │
│  ┌─ Wave détecté · W ──────────┐│  ← Badge sage si wallet détecté
│  │ ✓ Wave détecté sur ce nº    ││
│  │   payer & recevoir direct.  ││
│  └─────────────────────────────┘│
│                                 │
│  ─── ou ───                     │
│  [ G  Continuer avec Google   ] │  ← Ghost button
│                                 │
│  [  Recevoir le code  →  ]      │  ← CTA primary 56dp, pleine largeur
└─────────────────────────────────┘
```

**Couleur du badge détection** : fond `rgba(95,115,85, 0.10)`, texte `sage-2`, icône ✓ `sage`. Si aucun wallet détecté → pas de badge, pas d'erreur.

### KYC — overlay caméra document

L'overlay utilise des coins jaunes mustard sur fond sombre — identique à l'implémentation dans `guest1.jsx`.

```
Structure écran KYC caméra :
┌─────────────────────────────────┐
│  [←]  Étape 2/3  [étape mustard]│  ← Header avec chip progress
│                                 │
│  ████████████████████████████   │
│  █  [CameraPreview dark bg]  █   │
│  █                           █   │
│  █   ┌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌┐  █   │  ← Cadre dashed mustard
│  █   ╎                     ╎  █   │    avec coins épais
│  █   ╎  [document zone]    ╎  █   │
│  █   ╎                     ╎  █   │
│  █   └╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌┘  █   │
│  █                           █   │
│  ████████████████████████████   │
│                                 │
│  ALIGNEZ LE RECTO DANS LE CADRE │  ← Mono 11px, capsule sombre
│                                 │
│  [ Prendre la photo ]           │  ← CTA terra 56dp
└─────────────────────────────────┘
```

**Implémentation Flutter CustomPainter** — assombrissement des zones hors cadre + cadre dashed mustard + 4 coins épais aux angles :

```dart
class _DocumentFramePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final frameRect = Rect.fromCenter(
      center: Offset(size.width / 2, size.height * 0.45),
      width: size.width * 0.84,
      height: size.height * 0.50,
    );

    // Assombrissement hors cadre
    canvas.drawPath(
      Path()
        ..addRect(Rect.fromLTWH(0, 0, size.width, size.height))
        ..addRRect(RRect.fromRectAndRadius(frameRect, const Radius.circular(16)))
        ..fillType = PathFillType.evenOdd,
      Paint()..color = Colors.black.withOpacity(0.55),
    );

    // Cadre dashed mustard
    final dashPaint = Paint()
      ..color = AppColors.mustard
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    _drawDashedRect(canvas, frameRect, dashPaint);

    // Coins épais mustard
    final cornerPaint = Paint()
      ..color = AppColors.mustard
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;
    const cornerLen = 22.0;
    final corners = [
      [frameRect.topLeft, Offset(cornerLen, 0), Offset(0, cornerLen)],
      [frameRect.topRight, Offset(-cornerLen, 0), Offset(0, cornerLen)],
      [frameRect.bottomLeft, Offset(cornerLen, 0), Offset(0, -cornerLen)],
      [frameRect.bottomRight, Offset(-cornerLen, 0), Offset(0, -cornerLen)],
    ];
    for (final c in corners) {
      canvas.drawLine(c[0] as Offset, (c[0] as Offset) + (c[1] as Offset), cornerPaint);
      canvas.drawLine(c[0] as Offset, (c[0] as Offset) + (c[2] as Offset), cornerPaint);
    }
  }
  @override
  bool shouldRepaint(_) => false;
}
```

### Check-in / Check-out — overlay "ghost car"

Le check-in utilise un fond sombre (`cp-cocoa`) avec un SVG fantôme du véhicule en dashed mustard à 40% d'opacité — l'utilisateur voit la silhouette du véhicule à aligner dans le cadre. Référence : `guest2.jsx` → `GuestCheckIn`.

```
Structure écran check-in :
┌─────────────────────────────────┐
│  StatusBar dark                 │
│                                 │
│  [fond cocoa #241712]           │
│    [silhouette SVG dashed       │  ← opacity 0.4, stroke mustard
│     de la voiture]              │
│    [crosshair au centre]        │
│                                 │
│  ████ progress pills (6 steps)  │  ← dots : done=mustard, active=white, idle=cocoa3
│                                 │
│  Côté gauche                    │  ← label étape actuel en cream
│  Alignez le côté gauche         │
│  du véhicule                    │
│                                 │
│  [  📷  Prendre la photo  ]     │  ← CTA terra 56dp
└─────────────────────────────────┘
```

**Progression** : 6 dots horizontal — dots complétés en mustard, dot actif en blanc, dots restants en `cocoa` semi-transparent.

### Paiement KKiaPay — machine d'états visuelle

L'écran paiement du fichier `guest2.jsx` montre l'explication de la caution sur fond cocoa avec timeline. Chaque état KKiaPay doit avoir un rendu distinct.

```
État INITIATED :
┌─────────────────────────────────┐
│  [fond cocoa]                   │
│  La caution n'est               │  ← Bricolage 20px cream
│  PAS débitée.  [mustard]        │  ← "pas débitée" en mustard
│  [cercle progress ring mustard] │  ← SVG : 250k caution
│  [timeline : aujourd'hui →      │
│   restitution → libération]     │
│                                 │
│  Mode de paiement               │
│  ○ Wave  · +221 77 412 06 89   │  ← sélectionné (border cocoa)
│  ○ Orange Money                 │
│  ○ Free Money                   │
│  ○ Carte bancaire               │
│                                 │
│  [Espèces à la remise toggle]   │  ← option dégradée
│                                 │
│  [Confirmer · 165 800 F Wave]   │  ← CTA terra + prix en Mono
└─────────────────────────────────┘

État PENDING :
- Fond paper
- Spinner cocoa centré
- "En attente de confirmation Wave…"  (Geist 15px)
- "Ne fermez pas cette page"  (Mono 12px, cocoa3)
- Barre de progression indéterminée terra

État SUCCESS :
- Chip sage "Paiement confirmé ✓"
- PatternBar chevron terra (trust ribbon)
- Détail récapitulatif : montant débité / caution bloquée
- CTA primaire "Voir ma réservation"

État FAILED :
- Chip bad "Échec du paiement"
- Message clair (ex : "Solde insuffisant sur votre compte Wave")
- CTA terra "Réessayer"
- Lien ghost "Choisir un autre moyen"

État TIMEOUT :
- Chip warn "Délai dépassé"
- "Votre compte n'a pas été débité."  (emphasis sage)
- CTA terra "Réessayer"
- CTA ghost "Contacter le support"
```

### Bot support — thread WhatsApp + handoff

L'écran `support.jsx` → `SupportWhatsApp` montre le thread WhatsApp avec fond `#EAE0D2` et header `#075E54`. Le bot utilise les bulles standard ("them"), l'agent humain aussi — la distinction se fait par un badge au-dessus de la première réponse humaine.

```
Bulle bot (niveau 1) :
┌─────────────────────────────────────────────┐
│ [Bulle blanche, coin bas gauche arrondi]    │
│ Bonsoir Bineta 🙂 Je peux vous aider.      │
│ Votre réservation #CP-2847 est en cours.   │
│ 14:03  ✓                                   │
│ [🤖 Réponse automatique]  ← badge mono 9px │
└─────────────────────────────────────────────┘

Message de handoff (message système centré) :
┌─────────────────────────────────────────────┐
│  [capsule cream, centré]                    │
│  Transfert vers un agent · ~4 min           │
└─────────────────────────────────────────────┘

Bulle agent humain :
┌─────────────────────────────────────────────┐
│ [Bulle blanche]                             │
│ Bonjour Bineta, c'est Fatoumata du support.│
│ Je m'occupe de votre demande.              │
│ 14:07  ✓✓                                  │
│ [👤 Fatoumata · Support]  ← badge sage     │
└─────────────────────────────────────────────┘
```

### Suggestion de prix Mistral Nemo (Phase 2)

Sur l'écran listing (étape 4/5 "Prix"), après que le propriétaire a saisi les infos du véhicule, un bloc de suggestion apparaît.

```
Structure bloc suggestion IA :
┌──────────────────────────────────────────────┐
│ [fond mustard 18%, border mustard 35%]       │
│  ⚡ Suggestion carPool                        │  ← bolt icon mustard
│                                              │
│  Basé sur 12 Logan similaires à Dakar        │  ← Mono 11px cocoa3
│                                              │
│  20 000 — 28 000 FCFA / jour                 │  ← JetBrains Mono 20px cocoa
│  ↑ Fourchette recommandée                   │  ← Geist 12px cocoa3
│                                              │
│  [Appliquer 24 000 F]  [Ignorer]             │  ← terra ghost
└──────────────────────────────────────────────┘
```

**Règles UX** : la suggestion n'est jamais imposée. "Ignorer" ne doit pas être visuellement mis en avant. Si la suggestion échoue (Ollama timeout) → le bloc n'apparaît pas du tout (pas d'erreur visible).

### États offline et réseau dégradé

```
Bannière offline (persistante, haut d'écran) :
┌─────────────────────────────────┐
│  [fond ochre 90%]               │
│  ⚠  Hors connexion             │  ← Geist 13px
│  Données affichées depuis le    │
│  cache · il y a 12 min          │  ← Mono 11px
└─────────────────────────────────┘

Skeleton loader (pendant le chargement) :
- Fond cream-2, shimmer animation cream → cream-3 → cream-2
- Mêmes proportions que le contenu réel
- Jamais de spinner seul sans skeleton

Écran retry (perte totale de connexion) :
- Illustration CarIllustration sedan en cocoa3, opacity 0.3
- "Connexion perdue"  Bricolage 22px
- "Vérifiez votre réseau ou réessayez dans quelques instants."  Geist 14px
- CTA terra "Réessayer"
```

---

## Dashboard web — Host

Le fichier `web-dashboard.jsx` définit la sidebar sombre (`cp-cocoa`) avec navigation, les KPI cards (`cp-card`), et le calendrier de réservations. Le code couleur des véhicules dans le calendrier utilise la palette complète :

```
Logan  → sage   (#5F7355)
i10    → ochre  (#D9923A)
RAV4   → terra  (#C5532E)
```

Ce système de couleurs par véhicule doit être cohérent entre le calendrier web, les notifications et les badges in-app.

---

## Règles de contraste pour l'usage en extérieur AOF

| Combinaison | Ratio | Usage |
|---|---|---|
| cocoa `#241712` sur paper `#FBF6EC` | 15.8:1 ✓ | Texte principal |
| cocoa `#241712` sur cream `#F4EBDD` | 13.2:1 ✓ | Texte dans champs |
| cocoa3 `#5A3C32` sur paper | 7.1:1 ✓ | Texte secondaire |
| cream `#F4EBDD` sur cocoa `#241712` | 13.2:1 ✓ | Texte sur fond sombre |
| mustard `#E8B43A` sur cocoa | 5.8:1 ✓ | Accent sur fond sombre |
| terra `#C5532E` sur paper | 3.8:1 ⚠ | CTA uniquement (jamais texte courant) |
| sage `#5F7355` sur paper | 4.5:1 ✓ | Badges succès (AA minimum) |

**Règle** : terra ne s'utilise jamais comme couleur de texte courant. C'est une couleur d'action (boutons, CTA, liens importants).

---

## Tests utilisateurs terrain — protocole

### Recrutement
3 propriétaires + 3 locataires, Dakar ou Abidjan, âge 22-45, smartphone Android mid-range (Tecno, Infinix ou Samsung A-series). Pas d'utilisateurs power-users, pas de développeurs.

### Tâches

| Session | Profil | Tâche |
|---|---|---|
| 1 | Locataire | Créer un compte + soumettre son permis de conduire |
| 2 | Propriétaire | Créer une annonce avec 6 photos guidées |
| 3 | Locataire | Trouver un SUV disponible demain à Dakar et le réserver |
| 4 | Locataire | Effectuer le check-in sur un trip confirmé |
| 5 | Les deux | Utiliser le support WhatsApp pour poser une question |

### Méthode
Think-aloud — l'utilisateur verbalise ce qu'il fait et ce qu'il comprend. Ne jamais aider. Chronométrer chaque étape clé. Photographier les moments de blocage.

### Seuils d'alerte
- Hésitation > 5s sur une étape → simplifier ou ajouter un guidage visuel
- Abandon sur un écran → redesigner entièrement, pas patcher
- Même question posée par 2+ utilisateurs → problème de design, pas problème d'utilisateur
- Utilisateur utilise le mauvais bouton → revoir la hiérarchie visuelle (taille, couleur, position)

---

## Checklist avant livraison d'un écran

```
Tokens :
- [ ] Palette Earth uniquement — aucune couleur hors du design system
- [ ] Prix et distances en JetBrains Mono
- [ ] Titres et heroes en Bricolage Grotesque
- [ ] Corps et labels en Geist

Contraste :
- [ ] Texte principal ≥ 7:1 (extérieur soleil)
- [ ] Texte secondaire ≥ 4.5:1
- [ ] Jamais terra seul comme couleur de texte courant

Taille :
- [ ] Tous les CTA principaux : height 56dp
- [ ] Zones tactiles ≥ 44dp
- [ ] Corps de texte ≥ 14sp (jamais moins)

Feedback :
- [ ] HapticFeedback.lightImpact() sur chaque tap
- [ ] Loading state visible sur les actions réseau
- [ ] Message d'erreur clair et actionnable (pas "Une erreur est survenue")
- [ ] Skeleton loader pendant le chargement (pas spinner seul)

Offline :
- [ ] Écran fonctionne avec données Hive en cas d'absence réseau
- [ ] Bannière offline visible si données > 30 min

Spécifique AOF :
- [ ] Guidage visuel suffisant (pas d'instruction textuelle longue)
- [ ] Terminologie claire (OTP = "code secret", KYC = "vérification")
- [ ] Numéros de téléphone acceptent formats +221, +225, +229, +228
- [ ] Prix affichés en FCFA (jamais en EUR ou symbole $)
```