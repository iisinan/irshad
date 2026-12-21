import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../providers/app_state_provider.dart';
import '../services/apple_iap_service.dart';

/// iOS-only App Store subscription paywall mirroring Irshad's exact web plans:
/// Rawdha (Pro): ₦6,500/qtr · ₦25,000/yr
/// Noor   (Max): ₦8,500/qtr · ₦33,000/yr
class AppleSubscriptionSheet extends StatefulWidget {
  final String? contextMessage;
  final String? requiredTier;

  const AppleSubscriptionSheet({
    super.key,
    this.contextMessage,
    this.requiredTier,
  });

  static Future<void> show(
    BuildContext context, {
    String? contextMessage,
    String? requiredTier,
  }) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => AppleSubscriptionSheet(
        contextMessage: contextMessage,
        requiredTier: requiredTier,
      ),
    );
  }

  @override
  State<AppleSubscriptionSheet> createState() => _AppleSubscriptionSheetState();
}

class _AppleSubscriptionSheetState extends State<AppleSubscriptionSheet> {
  static const String _privacyUrl = 'https://iirshad.com/privacy';
  static const String _eulaUrl =
      'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

  String _billingCycle = 'quarterly';
  bool _loadingProducts = true;
  bool _busy = false;
  String? _statusMessage;
  bool _statusIsError = false;

  @override
  void initState() {
    super.initState();
    _loadStoreProducts();
  }

  Future<void> _loadStoreProducts() async {
    await AppleIapService.instance.loadProducts();
    if (mounted) {
      setState(() => _loadingProducts = false);
    }
  }

  ApplePlanSpec _specFor(String slug) {
    return AppleIapService.plans.firstWhere(
      (p) => p.slug == slug && p.cycle == _billingCycle,
    );
  }

  Future<void> _handlePurchase(ApplePlanSpec spec) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _statusMessage = null;
      _statusIsError = false;
    });

    final outcome = await AppleIapService.instance.purchase(spec.productId);
    if (!mounted) return;

    if (outcome.success) {
      try {
        await context.read<AppStateProvider>().loadProfile();
      } catch (_) {}
      if (!mounted) return;
      Navigator.pop(context);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('${outcome.planName ?? spec.name} plan activated!'),
          backgroundColor: const Color(0xFF006B46),
        ),
      );
      return;
    }

    setState(() {
      _busy = false;
      if (!outcome.cancelled && outcome.errorMessage != null) {
        _statusMessage = outcome.errorMessage;
        _statusIsError = true;
      }
    });
  }

  Future<void> _handleRestore() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _statusMessage = null;
      _statusIsError = false;
    });

    final outcome = await AppleIapService.instance.restorePurchases();
    if (!mounted) return;

    if (outcome.success) {
      try {
        await context.read<AppStateProvider>().loadProfile();
      } catch (_) {}
      if (!mounted) return;
      setState(() {
        _busy = false;
        _statusMessage = 'Restored ${outcome.planName ?? 'your'} subscription.';
        _statusIsError = false;
      });
    } else {
      setState(() {
        _busy = false;
        _statusMessage = outcome.errorMessage ?? 'No active subscription found.';
        _statusIsError = true;
      });
    }
  }

  Future<void> _openUrl(String url) async {
    final uri = Uri.parse(url);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  @override
  Widget build(BuildContext context) {
    final rawdha = _specFor('pro');
    final noor = _specFor('max');
    final isYearly = _billingCycle == 'yearly';
    final bottomInset = MediaQuery.of(context).padding.bottom;

    return Container(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.of(context).size.height * 0.9,
      ),
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(height: 12),
          Container(
            width: 40,
            height: 4,
            decoration: BoxDecoration(
              color: Colors.grey[300],
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          Flexible(
            child: SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(20, 16, 20, 20 + bottomInset),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          'Irshad Membership',
                          style: GoogleFonts.inter(
                            fontSize: 22,
                            fontWeight: FontWeight.w900,
                            color: const Color(0xFF0A192F),
                            letterSpacing: -0.5,
                          ),
                        ),
                      ),
                      IconButton(
                        onPressed: _busy ? null : () => Navigator.pop(context),
                        icon: const Icon(Icons.close_rounded, color: Color(0xFF0A192F)),
                      ),
                    ],
                  ),
                  if (widget.contextMessage != null &&
                      widget.contextMessage!.trim().isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Text(
                      widget.contextMessage!,
                      style: GoogleFonts.inter(
                        fontSize: 13,
                        color: Colors.grey[700],
                        height: 1.4,
                      ),
                    ),
                  ],
                  const SizedBox(height: 16),

                  // Billing cycle toggle (Quarterly / Yearly — exact match to web)
                  Container(
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF1F5F9),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: _CycleTab(
                            label: 'Quarterly',
                            selected: !isYearly,
                            onTap: () => setState(() => _billingCycle = 'quarterly'),
                          ),
                        ),
                        Expanded(
                          child: _CycleTab(
                            label: 'Yearly • Save',
                            selected: isYearly,
                            onTap: () => setState(() => _billingCycle = 'yearly'),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),

                  if (_statusMessage != null) ...[
                    Container(
                      padding: const EdgeInsets.all(12),
                      margin: const EdgeInsets.only(bottom: 12),
                      decoration: BoxDecoration(
                        color: _statusIsError
                            ? const Color(0xFFFEF2F2)
                            : const Color(0xFFECFDF5),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: _statusIsError
                              ? const Color(0xFFFECACA)
                              : const Color(0xFFA7F3D0),
                        ),
                      ),
                      child: Text(
                        _statusMessage!,
                        style: GoogleFonts.inter(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: _statusIsError
                              ? const Color(0xFFB91C1C)
                              : const Color(0xFF047857),
                        ),
                      ),
                    ),
                  ],

                  // Rawdha (Pro)
                  _PlanCard(
                    badge: 'PRO',
                    title: 'Rawdha',
                    subtitle: 'For active halal investors',
                    price: AppleIapService.instance.displayPriceFor(rawdha),
                    regularPrice: rawdha.regularPrice,
                    periodLabel: rawdha.periodLabel,
                    accent: const Color(0xFF006B46),
                    highlighted: widget.requiredTier == 'pro',
                    busy: _busy,
                    loadingPrice: _loadingProducts,
                    features: const [
                      '30 stock screens / quarter',
                      'Up to 7 portfolio holdings',
                      'Up to 2 watchlist alerts',
                      '3 curated + 3 custom baskets',
                      '6 dividend purifications / quarter',
                      'Automated Zakat calculator',
                      'Broker statements & history',
                    ],
                    onTap: () => _handlePurchase(rawdha),
                  ),
                  const SizedBox(height: 14),

                  // Noor (Max)
                  _PlanCard(
                    badge: 'MAX • MOST COMPLETE',
                    title: 'Noor',
                    subtitle: 'Unlimited Shariah portfolio intelligence',
                    price: AppleIapService.instance.displayPriceFor(noor),
                    regularPrice: noor.regularPrice,
                    periodLabel: noor.periodLabel,
                    accent: const Color(0xFFB8860B),
                    highlighted: widget.requiredTier != 'pro',
                    busy: _busy,
                    loadingPrice: _loadingProducts,
                    features: const [
                      'Unlimited stock screens & holdings',
                      'Unlimited watchlists & price alerts',
                      'Full + unlimited custom baskets',
                      'Unlimited dividend purifications',
                      'Unlimited automated Zakat calculator',
                      'Dividend alerts & 90-day drift tracking',
                      'Monthly Spotlight insights',
                    ],
                    onTap: () => _handlePurchase(noor),
                  ),

                  const SizedBox(height: 16),
                  Center(
                    child: TextButton(
                      onPressed: _busy ? null : _handleRestore,
                      child: Text(
                        'Restore Purchases',
                        style: GoogleFonts.inter(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w700,
                          color: const Color(0xFF0A192F),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Payment is charged to your Apple ID account upon confirmation. '
                    'Subscriptions automatically renew unless canceled at least 24 hours '
                    'before the end of the current billing period. Manage or cancel anytime '
                    'in your Apple Account Settings.',
                    textAlign: TextAlign.center,
                    style: GoogleFonts.inter(
                      fontSize: 11,
                      color: Colors.grey[600],
                      height: 1.4,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      GestureDetector(
                        onTap: () => _openUrl(_privacyUrl),
                        child: Text(
                          'Privacy Policy',
                          style: GoogleFonts.inter(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: const Color(0xFF006B46),
                            decoration: TextDecoration.underline,
                          ),
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 10),
                        child: Text('•', style: TextStyle(color: Colors.grey[500])),
                      ),
                      GestureDetector(
                        onTap: () => _openUrl(_eulaUrl),
                        child: Text(
                          'Terms of Use (EULA)',
                          style: GoogleFonts.inter(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: const Color(0xFF006B46),
                            decoration: TextDecoration.underline,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _CycleTab extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _CycleTab({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: selected ? Colors.white : Colors.transparent,
          borderRadius: BorderRadius.circular(10),
          boxShadow: selected
              ? [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.06),
                    blurRadius: 6,
                    offset: const Offset(0, 2),
                  )
                ]
              : null,
        ),
        child: Text(
          label,
          textAlign: TextAlign.center,
          style: GoogleFonts.inter(
            fontSize: 13,
            fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
            color: selected ? const Color(0xFF0A192F) : Colors.grey[600],
          ),
        ),
      ),
    );
  }
}

class _PlanCard extends StatelessWidget {
  final String badge;
  final String title;
  final String subtitle;
  final String price;
  final String regularPrice;
  final String periodLabel;
  final Color accent;
  final bool highlighted;
  final bool busy;
  final bool loadingPrice;
  final List<String> features;
  final VoidCallback onTap;

  const _PlanCard({
    required this.badge,
    required this.title,
    required this.subtitle,
    required this.price,
    required this.regularPrice,
    required this.periodLabel,
    required this.accent,
    required this.highlighted,
    required this.busy,
    required this.loadingPrice,
    required this.features,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: highlighted ? accent : const Color(0xFFE2E8F0),
          width: highlighted ? 1.8 : 1,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: highlighted ? 0.06 : 0.02),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: accent.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  badge,
                  style: GoogleFonts.inter(
                    fontSize: 10,
                    fontWeight: FontWeight.w800,
                    color: accent,
                    letterSpacing: 0.5,
                  ),
                ),
              ),
              const Spacer(),
              Text(
                regularPrice,
                style: GoogleFonts.inter(
                  fontSize: 12,
                  color: Colors.grey[500],
                  decoration: TextDecoration.lineThrough,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: GoogleFonts.inter(
                        fontSize: 20,
                        fontWeight: FontWeight.w900,
                        color: const Color(0xFF0A192F),
                      ),
                    ),
                    Text(
                      subtitle,
                      style: GoogleFonts.inter(
                        fontSize: 12,
                        color: Colors.grey[600],
                      ),
                    ),
                  ],
                ),
              ),
              if (loadingPrice)
                const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              else ...[
                Text(
                  price,
                  style: GoogleFonts.inter(
                    fontSize: 20,
                    fontWeight: FontWeight.w900,
                    color: const Color(0xFF0A192F),
                  ),
                ),
                const SizedBox(width: 4),
                Text(
                  periodLabel,
                  style: GoogleFonts.inter(
                    fontSize: 11.5,
                    color: Colors.grey[600],
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: 12),
          ...features.map(
            (f) => Padding(
              padding: const EdgeInsets.only(bottom: 5),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.check_circle_rounded, size: 15, color: accent),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      f,
                      style: GoogleFonts.inter(
                        fontSize: 12.5,
                        color: const Color(0xFF334155),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            height: 46,
            child: ElevatedButton(
              onPressed: busy ? null : onTap,
              style: ElevatedButton.styleFrom(
                backgroundColor: accent,
                foregroundColor: Colors.white,
                elevation: 0,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child: busy
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.2,
                        color: Colors.white,
                      ),
                    )
                  : Text(
                      'Subscribe to $title',
                      style: GoogleFonts.inter(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
            ),
          ),
        ],
      ),
    );
  }
}
