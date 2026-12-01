import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:provider/provider.dart';
import '../../../../core/widgets/company_avatar.dart';
import '../../../../core/widgets/guest_gate.dart';
import '../../providers/portfolio_provider.dart';
import '../../../stocks/providers/stock_provider.dart';
import '../../../../core/providers/app_state_provider.dart';
import '../../../../core/widgets/upgrade_paywall_bottom_sheet.dart';
import 'package:irshad_mobile/core/theme/app_theme.dart';
import 'package:file_picker/file_picker.dart';

class PortfolioOverviewTab extends StatefulWidget {
  const PortfolioOverviewTab({super.key});

  @override
  State<PortfolioOverviewTab> createState() => _PortfolioOverviewTabState();
}

class _PortfolioOverviewTabState extends State<PortfolioOverviewTab> with AutomaticKeepAliveClientMixin {
  String _selectedFilter = 'All';
  String _chartMode = 'Compliance';
  bool _fabPressed = false;

  @override
  bool get wantKeepAlive => true;

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final provider = context.watch<PortfolioProvider>();

    return Scaffold(
      backgroundColor: context.bg,
      floatingActionButton: provider.isGuest
          ? null
          : Padding(
              padding: const EdgeInsets.only(bottom: 90.0, right: 4.0),
              child: GestureDetector(
                onTap: () {
                  HapticFeedback.lightImpact();
                  _showAddHoldingSheet(context);
                },
                onTapDown: (_) => setState(() => _fabPressed = true),
                onTapUp: (_) => setState(() => _fabPressed = false),
                onTapCancel: () => setState(() => _fabPressed = false),
                child: AnimatedScale(
                  scale: _fabPressed ? 0.88 : 1.0,
                  duration: const Duration(milliseconds: 120),
                  curve: Curves.easeOut,
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 120),
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      boxShadow: _fabPressed
                          ? []
                          : [
                              BoxShadow(
                                color: context.primary.withOpacity(0.18),
                                blurRadius: 14,
                                spreadRadius: 0,
                                offset: const Offset(0, 4),
                              ),
                            ],
                    ),
                    child: Icon(
                      Icons.add_circle_rounded,
                      color: context.primary.withOpacity(0.55),
                      size: 56,
                    ),
                  ),
                ),
              ),
            ),
      body: Builder(
        builder: (context) {
          if (provider.isLoading && provider.summary['total_balance'] == 0) {
            return Center(child: CircularProgressIndicator(color: context.primary));
          }

          if (provider.isGuest) {
            return _buildGuestView(context);
          }

          int halalCount = 0;
          int needsPurif = 0;
          int nonHalalCount = 0;
          int doubtfulCount = 0;
          double totalReturn = 0;

          for (var h in provider.holdings) {
            final symbol = h['symbol'] ?? 'S';
            final statusRaw = h['status']?.toString().toLowerCase() ?? (h['is_halal'] == true ? 'halal' : 'non-halal');
            final finalStatus = ['JAIZBANK', 'TAJBANK', 'LOTUS', 'NREIT'].contains(symbol) ? 'halal' : statusRaw;
            final isHalal = finalStatus == 'halal' || finalStatus == 'compliant' || finalStatus == 'pass' || h['is_halal'] == true;
            
            final purificationDue = num.tryParse(h['purification_due']?.toString() ?? '0')?.toDouble() ?? 0.0;
            final nonCompliantRatio = num.tryParse(h['non_compliant_ratio']?.toString() ?? '0')?.toDouble() ?? 0.0;
            final needsPurification = h['purification_required'] == true || purificationDue > 0 || nonCompliantRatio > 0;
            
            if (isHalal) {
              if (needsPurification) {
                needsPurif++;
              } else {
                halalCount++;
              }
            } else if (finalStatus == 'doubtful') {
              doubtfulCount++;
            } else {
              nonHalalCount++;
            }

            totalReturn += num.tryParse(h['return_percentage']?.toString() ?? '0')?.toDouble() ?? 0.0;
          }

          double avgReturn = provider.holdings.isNotEmpty ? totalReturn / provider.holdings.length : 0.0;

          List<dynamic> filteredHoldings = provider.holdings.where((h) {
            final symbol = h['symbol'] ?? 'S';
            final statusRaw = h['status']?.toString().toLowerCase() ?? (h['is_halal'] == true ? 'halal' : 'non-halal');
            final finalStatus = ['JAIZBANK', 'TAJBANK', 'LOTUS', 'NREIT'].contains(symbol) ? 'halal' : statusRaw;
            final isHalal = finalStatus == 'halal' || finalStatus == 'compliant' || finalStatus == 'pass' || h['is_halal'] == true;
            
            final purificationDue = num.tryParse(h['purification_due']?.toString() ?? '0')?.toDouble() ?? 0.0;
            final nonCompliantRatio = num.tryParse(h['non_compliant_ratio']?.toString() ?? '0')?.toDouble() ?? 0.0;
            final needsPurification = h['purification_required'] == true || purificationDue > 0 || nonCompliantRatio > 0;

            if (_selectedFilter == 'All') return true;
            if (_selectedFilter == 'Compliant') return isHalal && !needsPurification;
            if (_selectedFilter == 'Compliant (Purify)') return isHalal && needsPurification;
            if (_selectedFilter == 'Doubtful') return finalStatus == 'doubtful';
            if (_selectedFilter == 'Non-Compliant') return !isHalal && finalStatus != 'doubtful';
            return true;
          }).toList();

          return RefreshIndicator(
            onRefresh: provider.fetchPortfolio,
            color: context.primary,
            backgroundColor: context.bgAlt,
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              child: Padding(
                padding: const EdgeInsets.only(left: 16.0, right: 16.0, top: 16.0, bottom: 100.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _buildBalanceCard(context, provider, halalCount, needsPurif, nonHalalCount, doubtfulCount, avgReturn),
                    if (provider.holdings.isNotEmpty) ...[
                      const SizedBox(height: 20),
                      _buildBreakdownCard(context, provider),
                    ],
                    const SizedBox(height: 24),
                    _buildFilterTabs(context),
                    const SizedBox(height: 24),
                    if (provider.holdings.isNotEmpty)
                      Text(
                        'Holdings',
                        style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: context.textDark),
                      ),
                    if (provider.holdings.isNotEmpty) const SizedBox(height: 12),
                    if (filteredHoldings.isEmpty && provider.holdings.isEmpty) _buildEmptyState(context),
                    if (filteredHoldings.isEmpty && provider.holdings.isNotEmpty) 
                      Padding(
                        padding: const EdgeInsets.all(32.0),
                        child: Center(child: Text('No holdings match this filter.', style: TextStyle(color: context.textMuted))),
                      ),
                    ...filteredHoldings.asMap().entries.map((entry) => _buildHoldingItem(context, entry.value, entry.key)),
                    const SizedBox(height: 40),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildFilterTabs(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      physics: const BouncingScrollPhysics(),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: context.bgAlt,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                _buildFilterChip('All', Icons.layers),
                _buildFilterChip('Compliant', Icons.verified_user_outlined),
                _buildFilterChip('Compliant (Purify)', Icons.water_drop_outlined),
                _buildFilterChip('Doubtful', Icons.help_outline),
                _buildFilterChip('Non-Compliant', Icons.warning_amber_rounded),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFilterChip(String label, IconData icon) {
    bool isSelected = _selectedFilter == label;
    return GestureDetector(
      onTap: () => setState(() => _selectedFilter = label),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        decoration: BoxDecoration(
          color: isSelected ? context.bg : Colors.transparent,
          borderRadius: BorderRadius.circular(12),
          boxShadow: isSelected ? [BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 4, offset: const Offset(0, 2))] : [],
        ),
        child: Row(
          children: [
            Icon(icon, size: 16, color: isSelected ? context.primary : context.textMuted),
            const SizedBox(width: 8),
            Text(
              label,
              style: TextStyle(
                fontSize: 13,
                fontWeight: isSelected ? FontWeight.w700 : FontWeight.w600,
                color: isSelected ? context.primary : context.textMuted,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildGuestView(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 80, height: 80,
              decoration: BoxDecoration(
                color: context.accentSoft,
                borderRadius: BorderRadius.circular(24),
              ),
              child: Icon(Icons.pie_chart_outline_rounded, size: 40, color: context.primary),
            ),
            const SizedBox(height: 24),
            Text('Track Your Halal Portfolio',
              style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: context.textDark),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            Text(
              'Sign in to track your NGX holdings, monitor Shariah compliance and calculate your Zakat.',
              style: TextStyle(color: context.textMuted, fontSize: 15, height: 1.6),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 32),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () => Navigator.pushNamed(context, '/login'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: context.primary,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(100)),
                  elevation: 0,
                ),
                child: const Text('Sign In', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
              ),
            ),
            const SizedBox(height: 12),
            TextButton(
              onPressed: () => Navigator.pushNamed(context, '/register'),
              child: Text('Create a free account →', style: TextStyle(color: context.primary, fontWeight: FontWeight.w600)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEmptyState(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 60, horizontal: 24),
      alignment: Alignment.center,
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: context.primary.withOpacity(0.08),
              borderRadius: BorderRadius.circular(28),
            ),
            child: Icon(Icons.account_balance_wallet_outlined, size: 48, color: context.primary),
          ),
          const SizedBox(height: 24),
          Text(
            'Your Portfolio is Empty',
            style: TextStyle(color: context.textDark, fontWeight: FontWeight.w900, fontSize: 22, letterSpacing: -0.5),
          ),
          const SizedBox(height: 16),
          Text(
            'Start tracking your investments and ensure they align with Islamic financial principles.',
            textAlign: TextAlign.center,
            style: TextStyle(color: context.textMuted, height: 1.6, fontSize: 15),
          ),
          const SizedBox(height: 32),
          ElevatedButton.icon(
            onPressed: () => _showAddHoldingSheet(context),
            icon: const Icon(Icons.add),
            label: const Text('Add Your First Asset', style: TextStyle(fontWeight: FontWeight.w700)),
            style: ElevatedButton.styleFrom(
              backgroundColor: context.primary,
              foregroundColor: Colors.white,
              elevation: 0,
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBalanceCard(BuildContext context, PortfolioProvider provider, int halalCount, int needsPurif, int nonHalalCount, int doubtfulCount, double avgReturn) {
    bool isUp = avgReturn >= 0;
    return Container(
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: context.bgAlt,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: context.divider.withOpacity(0.5)),
        boxShadow: [
          BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 24, offset: const Offset(0, 8)),
        ],
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [context.bg, context.bgAlt],
        ),
      ),
      child: Stack(
        children: [
          Positioned(
            right: -50,
            top: -50,
            child: Container(
              width: 180,
              height: 180,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  colors: [context.primary.withOpacity(0.08), Colors.transparent],
                ),
              ),
            ),
          ),
          Positioned(
            left: 10,
            bottom: -60,
            child: Container(
              width: 200,
              height: 200,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  colors: [context.primary.withOpacity(0.06), Colors.transparent],
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Total Portfolio Value',
                  style: TextStyle(color: context.textMuted, fontSize: 12, fontWeight: FontWeight.w600, letterSpacing: 0.5),
                ),
                const SizedBox(height: 8),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Expanded(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.centerLeft,
                        child: RichText(
                          maxLines: 1,
                          text: TextSpan(
                            children: [
                              TextSpan(
                                text: '₦',
                                style: TextStyle(
                                  color: context.textDark.withOpacity(0.5),
                                  fontSize: 22,
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 0,
                                ),
                              ),
                              TextSpan(
                                text: NumberFormat('#,##0', 'en_US').format(
                                  (provider.summary['total_balance'] as num).toDouble(),
                                ),
                                style: TextStyle(
                                  color: context.textDark,
                                  fontSize: 42,
                                  fontWeight: FontWeight.w900,
                                  letterSpacing: -2.0,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    if (provider.holdings.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 6),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                          decoration: BoxDecoration(
                            color: (isUp ? context.halal : context.haram).withOpacity(0.12),
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                isUp ? Icons.arrow_upward_rounded : Icons.arrow_downward_rounded,
                                color: isUp ? context.halal : context.haram,
                                size: 12,
                              ),
                              const SizedBox(width: 3),
                              Text(
                                '${isUp ? '+' : ''}${avgReturn.toStringAsFixed(2)}%',
                                style: TextStyle(
                                  color: isUp ? context.halal : context.haram,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
                if ((provider.summary['cash_balance'] as num? ?? 0) > 0)
                  Padding(
                    padding: const EdgeInsets.only(top: 12.0),
                    child: Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: context.primary.withOpacity(0.1),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            'Stocks: ₦${(((provider.summary['total_balance'] as num).toDouble()) - ((provider.summary['cash_balance'] as num).toDouble())).toStringAsFixed(0).replaceAllMapped(RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'), (Match m) => '${m[1]},')}',
                            style: TextStyle(color: context.primary, fontSize: 13, fontWeight: FontWeight.w700),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: Colors.green.withOpacity(0.1),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            'Cash: ₦${((provider.summary['cash_balance'] as num).toDouble()).toStringAsFixed(0).replaceAllMapped(RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'), (Match m) => '${m[1]},')}',
                            style: TextStyle(color: Colors.green[700], fontSize: 13, fontWeight: FontWeight.w700),
                          ),
                        ),
                      ],
                    ),
                  ),
                const SizedBox(height: 20),
                Divider(height: 1, thickness: 0.5, color: context.divider),
                const SizedBox(height: 16),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    _buildStatBadge(context, Icons.verified_user_outlined, 'Shariah Compliant', halalCount, context.halal),
                    if (needsPurif > 0)
                      _buildStatBadge(context, Icons.water_drop_outlined, 'Purify', needsPurif, const Color(0xFFEAB308)),
                    if (nonHalalCount > 0)
                      _buildStatBadge(context, Icons.warning_amber_rounded, 'Shariah Non-Compliant', nonHalalCount, context.haram),
                    if (doubtfulCount > 0)
                      _buildStatBadge(context, Icons.help_outline, 'Doubtful', doubtfulCount, const Color(0xFFF59E0B)),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStatBadge(BuildContext context, IconData icon, String label, int count, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: color.withOpacity(0.08),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withOpacity(0.2)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, color: color, size: 13),
          const SizedBox(width: 5),
          Text(label, style: TextStyle(color: context.textMuted, fontSize: 12, fontWeight: FontWeight.w600)),
          const SizedBox(width: 4),
          Text(count.toString(), style: TextStyle(color: context.textDark, fontSize: 13, fontWeight: FontWeight.w900)),
        ],
      ),
    );
  }

  static const List<Color> _allocationPalette = [
    Color(0xFF0D9488), // Teal
    Color(0xFF06B6D4), // Cyan
    Color(0xFFF59E0B), // Amber
    Color(0xFFF43F5E), // Rose
    Color(0xFF3B82F6), // Blue
    Color(0xFF10B981), // Emerald
    Color(0xFF8B5CF6), // Violet
    Color(0xFFEC4899), // Pink
  ];

  String _formatK(double v) {
    if (v >= 1000000000) return '₦${(v / 1000000000).toStringAsFixed(2)}B';
    if (v >= 1000000) return '₦${(v / 1000000).toStringAsFixed(2)}M';
    if (v >= 1000) return '₦${(v / 1000).toStringAsFixed(1)}K';
    return '₦${NumberFormat('#,##0', 'en_US').format(v)}';
  }

  Widget _buildBreakdownCard(BuildContext context, PortfolioProvider provider) {
    final holdings = provider.holdings;
    final totalBalance = (provider.summary['total_balance'] as num?)?.toDouble() ?? 0.0;

    // Sorted holdings for allocation (largest value first)
    final sortedHoldings = List<dynamic>.from(holdings)
      ..sort((a, b) {
        final valA = num.tryParse(a['total_value']?.toString() ?? '0')?.toDouble() ?? 0.0;
        final valB = num.tryParse(b['total_value']?.toString() ?? '0')?.toDouble() ?? 0.0;
        return valB.compareTo(valA);
      });

    // Compliance breakdown by value & count
    double compliantValue = 0;
    int compliantCount = 0;
    double purifyValue = 0;
    int purifyCount = 0;
    double doubtfulValue = 0;
    int doubtfulCount = 0;
    double nonHalalValue = 0;
    int nonHalalCount = 0;

    for (var h in holdings) {
      final val = num.tryParse(h['total_value']?.toString() ?? '0')?.toDouble() ?? 0.0;
      final symbol = h['symbol'] ?? 'S';
      final statusRaw = h['status']?.toString().toLowerCase() ?? (h['is_halal'] == true ? 'halal' : 'non-halal');
      final finalStatus = ['JAIZBANK', 'TAJBANK', 'LOTUS', 'NREIT'].contains(symbol) ? 'halal' : statusRaw;
      final isHalal = finalStatus == 'halal' || finalStatus == 'compliant';
      final purificationDue = num.tryParse(h['purification_due']?.toString() ?? '0')?.toDouble() ?? 0.0;
      final nonCompliantRatio = num.tryParse(h['non_compliant_ratio']?.toString() ?? '0')?.toDouble() ?? 0.0;
      final needsPurification = h['purification_required'] == true || purificationDue > 0 || nonCompliantRatio > 0;

      if (isHalal && !needsPurification) {
        compliantValue += val;
        compliantCount++;
      } else if (isHalal && needsPurification) {
        purifyValue += val;
        purifyCount++;
      } else if (finalStatus == 'doubtful') {
        doubtfulValue += val;
        doubtfulCount++;
      } else {
        nonHalalValue += val;
        nonHalalCount++;
      }
    }

    final isAllocation = _chartMode == 'Allocation';

    // Build chart sections
    List<PieChartSectionData> sections = [];
    if (isAllocation) {
      final nonZeroHoldings = sortedHoldings.where((h) {
        return (num.tryParse(h['total_value']?.toString() ?? '0')?.toDouble() ?? 0.0) > 0;
      }).toList();

      if (nonZeroHoldings.isNotEmpty) {
        sections = nonZeroHoldings.asMap().entries.map((entry) {
          final val = num.tryParse(entry.value['total_value']?.toString() ?? '0')?.toDouble() ?? 0.0;
          return PieChartSectionData(
            color: _allocationPalette[entry.key % _allocationPalette.length],
            value: val,
            title: '',
            radius: 20,
            showTitle: false,
          );
        }).toList();
      }
    } else {
      final List<Map<String, dynamic>> compTiers = [
        {'val': compliantValue, 'color': context.halal},
        {'val': purifyValue, 'color': const Color(0xFFC69249)},
        {'val': doubtfulValue, 'color': const Color(0xFFD97706)},
        {'val': nonHalalValue, 'color': context.haram},
      ];
      final nonZeroTiers = compTiers.where((t) => (t['val'] as double) > 0).toList();
      if (nonZeroTiers.isNotEmpty) {
        sections = nonZeroTiers.map((t) {
          return PieChartSectionData(
            color: t['color'] as Color,
            value: t['val'] as double,
            title: '',
            radius: 20,
            showTitle: false,
          );
        }).toList();
      }
    }

    if (sections.isEmpty) {
      sections = [
        PieChartSectionData(
          color: context.divider.withOpacity(0.3),
          value: 1,
          title: '',
          radius: 20,
          showTitle: false,
        ),
      ];
    }

    final healthScore = totalBalance > 0
        ? (((compliantValue + purifyValue) / totalBalance) * 100).round()
        : (provider.summary['health_percentage'] as num?)?.toInt() ?? 100;

    return Container(
      width: double.infinity,
      decoration: BoxDecoration(
        color: context.bgAlt,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: context.divider.withOpacity(0.5)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.03),
            blurRadius: 16,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      padding: const EdgeInsets.all(22),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header Row with Title and Pill Toggle
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Container(
                    width: 10,
                    height: 10,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: isAllocation ? context.primary : context.halal,
                      boxShadow: [
                        BoxShadow(
                          color: (isAllocation ? context.primary : context.halal).withOpacity(0.4),
                          blurRadius: 8,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    _chartMode,
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: context.textDark,
                      letterSpacing: -0.3,
                    ),
                  ),
                ],
              ),
              // Segmented Toggle
              Container(
                padding: const EdgeInsets.all(3),
                decoration: BoxDecoration(
                  color: context.bg,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: context.divider.withOpacity(0.6)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    _buildToggleBtn(context, 'Allocation'),
                    _buildToggleBtn(context, 'Compliance'),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),

          // Donut Chart with Center Information
          SizedBox(
            height: 190,
            child: Stack(
              alignment: Alignment.center,
              children: [
                PieChart(
                  PieChartData(
                    sectionsSpace: sections.length > 1 ? 3 : 0,
                    centerSpaceRadius: 58,
                    sections: sections,
                    borderData: FlBorderData(show: false),
                  ),
                ),
                Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      isAllocation ? 'TOTAL' : 'HEALTH SCORE',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        color: context.textMuted,
                        letterSpacing: 1.2,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      isAllocation ? _formatK(totalBalance) : '$healthScore%',
                      style: TextStyle(
                        fontSize: isAllocation ? 20 : 26,
                        fontWeight: FontWeight.w900,
                        color: isAllocation ? context.textDark : context.halal,
                        letterSpacing: -0.5,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      isAllocation
                          ? '${holdings.length} ${holdings.length == 1 ? 'stock' : 'stocks'}'
                          : '${_formatK(compliantValue + purifyValue)} Compliant',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: context.textMuted,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),

          // List Breakdown
          if (isAllocation) ...[
            ...sortedHoldings.asMap().entries.map((entry) {
              final h = entry.value;
              final val = num.tryParse(h['total_value']?.toString() ?? '0')?.toDouble() ?? 0.0;
              final pct = totalBalance > 0 ? (val / totalBalance) * 100 : 0.0;
              final color = _allocationPalette[entry.key % _allocationPalette.length];

              final symbol = h['symbol'] ?? 'S';
              final statusRaw = h['status']?.toString().toLowerCase() ?? (h['is_halal'] == true ? 'halal' : 'non-halal');
              final finalStatus = ['JAIZBANK', 'TAJBANK', 'LOTUS', 'NREIT'].contains(symbol) ? 'halal' : statusRaw;
              final isHalal = finalStatus == 'halal' || finalStatus == 'compliant' || finalStatus == 'pass' || h['is_halal'] == true;
              final purificationDue = num.tryParse(h['purification_due']?.toString() ?? '0')?.toDouble() ?? 0.0;
              final nonCompliantRatio = num.tryParse(h['non_compliant_ratio']?.toString() ?? '0')?.toDouble() ?? 0.0;
              final needsPurification = h['purification_required'] == true || purificationDue > 0 || nonCompliantRatio > 0;

              final statusDotColor = isHalal
                  ? (needsPurification ? const Color(0xFFC69249) : context.halal)
                  : (finalStatus == 'doubtful' ? const Color(0xFFD97706) : context.haram);

              return InkWell(
                onTap: () {
                  HapticFeedback.lightImpact();
                  _showEditHoldingSheet(context, h);
                },
                borderRadius: BorderRadius.circular(10),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6.0, horizontal: 4.0),
                  child: Row(
                    children: [
                      Container(
                        width: 10,
                        height: 10,
                        decoration: BoxDecoration(
                          color: color,
                          borderRadius: BorderRadius.circular(3),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Row(
                          children: [
                            Flexible(
                              child: Text(
                                symbol,
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                  color: context.textDark,
                                ),
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            const SizedBox(width: 5),
                            Container(
                              width: 6,
                              height: 6,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: statusDotColor,
                              ),
                            ),
                            const SizedBox(width: 6),
                            Text(
                              _formatK(val),
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w500,
                                color: context.textMuted,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 10),
                      // Progress bar
                      Container(
                        width: 50,
                        height: 6,
                        decoration: BoxDecoration(
                          color: context.bg,
                          borderRadius: BorderRadius.circular(3),
                        ),
                        alignment: Alignment.centerLeft,
                        child: FractionallySizedBox(
                          widthFactor: (pct / 100).clamp(0.0, 1.0),
                          child: Container(
                            decoration: BoxDecoration(
                              color: color,
                              borderRadius: BorderRadius.circular(3),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      SizedBox(
                        width: 38,
                        child: Text(
                          totalBalance > 0
                              ? (pct > 0 && pct < 1 ? '<1%' : '${pct.toStringAsFixed(0)}%')
                              : '0%',
                          textAlign: TextAlign.right,
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w800,
                            color: context.textMuted,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }),
          ] else ...[
            // Compliance Tiers
            _buildComplianceRow(
              context,
              title: 'Compliant',
              stocksCount: compliantCount,
              value: compliantValue,
              totalBalance: totalBalance,
              color: context.halal,
              filterKey: 'Compliant',
            ),
            _buildComplianceRow(
              context,
              title: 'Purify',
              stocksCount: purifyCount,
              value: purifyValue,
              totalBalance: totalBalance,
              color: const Color(0xFFC69249),
              filterKey: 'Compliant (Purify)',
            ),
            _buildComplianceRow(
              context,
              title: 'Doubtful',
              stocksCount: doubtfulCount,
              value: doubtfulValue,
              totalBalance: totalBalance,
              color: const Color(0xFFD97706),
              filterKey: 'Doubtful',
            ),
            _buildComplianceRow(
              context,
              title: 'Non-Compliant',
              stocksCount: nonHalalCount,
              value: nonHalalValue,
              totalBalance: totalBalance,
              color: context.haram,
              filterKey: 'Non-Compliant',
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildComplianceRow(
    BuildContext context, {
    required String title,
    required int stocksCount,
    required double value,
    required double totalBalance,
    required Color color,
    required String filterKey,
  }) {
    final pct = totalBalance > 0 ? (value / totalBalance) * 100 : 0.0;
    final isSelected = _selectedFilter == filterKey;

    return InkWell(
      onTap: () {
        HapticFeedback.lightImpact();
        setState(() {
          _selectedFilter = isSelected ? 'All' : filterKey;
        });
      },
      borderRadius: BorderRadius.circular(10),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 8),
        margin: const EdgeInsets.symmetric(vertical: 2),
        decoration: BoxDecoration(
          color: isSelected ? color.withOpacity(0.08) : Colors.transparent,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: isSelected ? color.withOpacity(0.5) : Colors.transparent,
          ),
        ),
        child: Row(
          children: [
            Container(
              width: 10,
              height: 10,
              decoration: BoxDecoration(
                color: color,
                borderRadius: BorderRadius.circular(3),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: context.textDark,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '$stocksCount stocks • ${_formatK(value)}',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w500,
                      color: context.textMuted,
                    ),
                  ),
                ],
              ),
            ),
            // Progress Bar
            Container(
              width: 50,
              height: 6,
              decoration: BoxDecoration(
                color: context.bg,
                borderRadius: BorderRadius.circular(3),
              ),
              alignment: Alignment.centerLeft,
              child: FractionallySizedBox(
                widthFactor: (pct / 100).clamp(0.0, 1.0),
                child: Container(
                  decoration: BoxDecoration(
                    color: color,
                    borderRadius: BorderRadius.circular(3),
                  ),
                ),
              ),
            ),
            const SizedBox(width: 10),
            SizedBox(
              width: 38,
              child: Text(
                totalBalance > 0
                    ? (pct > 0 && pct < 1 ? '<1%' : '${pct.toStringAsFixed(0)}%')
                    : '0%',
                textAlign: TextAlign.right,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                  color: stocksCount > 0 ? color : context.textMuted,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildToggleBtn(BuildContext context, String mode) {
    final isSelected = _chartMode == mode;
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: () {
        HapticFeedback.selectionClick();
        setState(() => _chartMode = mode);
      },
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        curve: Curves.easeOutCubic,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
        decoration: BoxDecoration(
          color: isSelected ? context.bgAlt : Colors.transparent,
          borderRadius: BorderRadius.circular(9),
          boxShadow: isSelected
              ? [
                  BoxShadow(
                    color: Colors.black.withOpacity(0.06),
                    blurRadius: 4,
                    offset: const Offset(0, 1),
                  ),
                ]
              : [],
        ),
        child: Text(
          mode,
          style: TextStyle(
            fontSize: 12,
            fontWeight: isSelected ? FontWeight.w800 : FontWeight.w600,
            color: isSelected ? context.textDark : context.textMuted,
          ),
        ),
      ),
    );
  }

  Widget _buildHoldingItem(BuildContext context, dynamic holding, int index) {
    final symbol = holding['symbol'] ?? 'S';
    final statusRaw = holding['status']?.toString().toLowerCase() ?? (holding['is_halal'] == true ? 'halal' : 'non-halal');
    final finalStatus = ['JAIZBANK', 'TAJBANK', 'LOTUS', 'NREIT'].contains(symbol) ? 'halal' : statusRaw;

    final purificationDue = num.tryParse(holding['purification_due']?.toString() ?? '0')?.toDouble() ?? 0.0;
    final nonCompliantRatio = num.tryParse(holding['non_compliant_ratio']?.toString() ?? '0')?.toDouble() ?? 0.0;
    final totalDividends = num.tryParse(holding['total_dividends']?.toString() ?? '0')?.toDouble() ?? 0.0;
    final hasBeenPurified = context.read<PortfolioProvider>().purifications.any((p) => p['symbol'] == symbol);

    Color accentColor;
    String badgeText;

    if (finalStatus == 'halal' || finalStatus == 'compliant') {
      if (purificationDue > 0) {
        accentColor = const Color(0xFFEAB308);
        badgeText = 'Purification Due';
      } else if (nonCompliantRatio > 0 || holding['purification_required'] == true) {
        accentColor = const Color(0xFFEAB308);
        badgeText = 'Watching';
      } else {
        accentColor = context.halal;
        badgeText = 'Compliant';
      }
    } else if (finalStatus == 'non-halal' || finalStatus == 'non_halal' || finalStatus == 'non-compliant' || finalStatus == 'fail') {
      accentColor = context.haram;
      badgeText = 'Non-Compliant';
    } else {
      accentColor = const Color(0xFFF59E0B);
      badgeText = 'Doubtful';
    }

    final double returnPct = num.tryParse(holding['return_percentage']?.toString() ?? '0')?.toDouble() ?? 0.0;
    final double val = num.tryParse(holding['total_value']?.toString() ?? '0')?.toDouble() ?? 0.0;
    final double shares = num.tryParse(holding['shares']?.toString() ?? '0')?.toDouble() ?? 0.0;
    final bool isUp = returnPct >= 0;
    final fmt = NumberFormat('#,##0', 'en_US');

    final appState = Provider.of<AppStateProvider>(context, listen: false);
    final portfolioProvider = context.read<PortfolioProvider>();
    final tier = appState.userProfile?['tier'] as Map<String, dynamic>?;
    final tierSlug = (tier?['slug'] ?? 'free').toString();
    final tierFeatures = tier?['features'] as Map<String, dynamic>? ?? {};
    final driftTrackingEnabled = portfolioProvider.summary['drift_tracking_enabled'] == true ||
        tierFeatures['drift_tracking'] == true ||
        tierSlug == 'max';
    final driftMap = holding['drift_tracking'] as Map<String, dynamic>?;
    final bool isNearDriftThreshold = driftTrackingEnabled && (driftMap?['is_near_threshold'] == true);

    final String? gracePeriodEndsAtStr = driftTrackingEnabled ? holding['grace_period_ends_at']?.toString() : null;
    int? daysLeft;
    if (gracePeriodEndsAtStr != null) {
      final end = DateTime.tryParse(gracePeriodEndsAtStr);
      if (end != null) {
        daysLeft = end.difference(DateTime.now()).inDays;
      }
    }

    return GestureDetector(
      onTap: () => _showEditHoldingSheet(context, holding),
      child: Container(
        margin: const EdgeInsets.only(bottom: 10),
        decoration: BoxDecoration(
          color: context.bgAlt,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: context.divider.withOpacity(0.6)),
          boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.03), blurRadius: 12, offset: const Offset(0, 4))],
        ),
        child: Column(
          children: [
            IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
              Container(
                width: 4,
                decoration: BoxDecoration(
                  color: accentColor,
                  borderRadius: const BorderRadius.horizontal(left: Radius.circular(20)),
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          CompanyAvatar(
                            logoUrl: holding['logo_url'],
                            symbol: symbol,
                            size: 42,
                            borderRadius: 12,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Flexible(
                                      child: Text(
                                        symbol,
                                        style: TextStyle(fontWeight: FontWeight.w900, color: context.textDark, fontSize: 15, letterSpacing: -0.3),
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text(
                                '₦${fmt.format(val)}',
                                style: TextStyle(fontWeight: FontWeight.w900, color: context.textDark, fontSize: 15, letterSpacing: -0.5),
                              ),
                              const SizedBox(height: 4),
                              if (returnPct != 0)
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: (isUp ? context.halal : context.haram).withOpacity(0.1),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Icon(isUp ? Icons.arrow_upward_rounded : Icons.arrow_downward_rounded,
                                          size: 9, color: isUp ? context.halal : context.haram),
                                      const SizedBox(width: 2),
                                      Text(
                                        '${isUp ? '+' : ''}${returnPct.toStringAsFixed(2)}%',
                                        style: TextStyle(color: isUp ? context.halal : context.haram, fontSize: 10, fontWeight: FontWeight.w800),
                                      ),
                                    ],
                                  ),
                                )
                              else
                                Text('${shares.toStringAsFixed(0)} shares',
                                    style: TextStyle(color: context.textMuted, fontSize: 10, fontWeight: FontWeight.w600)),
                            ],
                          ),
                        ],
                      ),
                      Padding(
                        padding: const EdgeInsets.only(top: 10),
                        child: Row(
                          children: [
                            if (returnPct != 0)
                              Text('${shares.toStringAsFixed(0)} shares',
                                  style: TextStyle(color: context.textMuted, fontSize: 10, fontWeight: FontWeight.w600)),
                            if (totalDividends > 0) ...[  
                              const SizedBox(width: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                decoration: BoxDecoration(color: context.primary.withOpacity(0.08), borderRadius: BorderRadius.circular(5)),
                                child: Text('₦${fmt.format(totalDividends)} div', style: TextStyle(color: context.primary, fontSize: 9, fontWeight: FontWeight.w800)),
                              ),
                            ],
                            if (purificationDue > 0) ...[  
                              const SizedBox(width: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                decoration: BoxDecoration(color: context.haram.withOpacity(0.08), borderRadius: BorderRadius.circular(5)),
                                child: Text('₦${fmt.format(purificationDue)} to purify', style: TextStyle(color: context.haram, fontSize: 9, fontWeight: FontWeight.w800)),
                              ),
                            ],
                            const Spacer(),
                            if (badgeText == 'Purification Due' || badgeText == 'Watching')
                              (badgeText == 'Watching' && hasBeenPurified)
                                  ? Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                      decoration: BoxDecoration(
                                        color: context.halal.withOpacity(0.1),
                                        border: Border.all(color: context.halal.withOpacity(0.25)),
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Icon(Icons.check_circle_outline, size: 12, color: context.halal),
                                          const SizedBox(width: 4),
                                          Text('Purified', style: TextStyle(color: context.halal, fontSize: 10, fontWeight: FontWeight.w800)),
                                        ],
                                      ),
                                    )
                                  : GestureDetector(
                                      onTap: () {
                                        DefaultTabController.of(context).animateTo(2);
                                      },
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                        decoration: BoxDecoration(
                                          color: const Color(0xFFF59E0B).withOpacity(0.1),
                                          border: Border.all(color: const Color(0xFFF59E0B).withOpacity(0.25)),
                                          borderRadius: BorderRadius.circular(8),
                                        ),
                                        child: Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            Icon(badgeText == 'Watching' ? Icons.visibility_outlined : Icons.water_drop_outlined, size: 12, color: const Color(0xFFD97706)),
                                            const SizedBox(width: 4),
                                            Text(badgeText == 'Watching' ? 'Watching' : 'Purify Now', style: const TextStyle(color: Color(0xFFD97706), fontSize: 10, fontWeight: FontWeight.w800)),
                                          ],
                                        ),
                                      ),
                                    ),
                            const SizedBox(width: 6),
                            Tooltip(
                              message: 'Edit holding',
                              child: InkWell(
                                borderRadius: BorderRadius.circular(7),
                                onTap: () => _showEditHoldingSheet(context, holding),
                                child: Container(
                                  padding: const EdgeInsets.all(5),
                                  decoration: BoxDecoration(
                                    color: context.bgAlt,
                                    borderRadius: BorderRadius.circular(7),
                                    border: Border.all(color: context.divider.withOpacity(0.6)),
                                  ),
                                  child: Icon(Icons.edit_outlined, size: 13, color: context.textMuted),
                                ),
                              ),
                            ),
                            const SizedBox(width: 6),
                            Tooltip(
                              message: 'Delete holding',
                              child: InkWell(
                                borderRadius: BorderRadius.circular(7),
                                onTap: () => _confirmAndDeleteHolding(context, holding),
                                child: Container(
                                  padding: const EdgeInsets.all(5),
                                  decoration: BoxDecoration(
                                    color: context.haram.withOpacity(0.08),
                                    borderRadius: BorderRadius.circular(7),
                                    border: Border.all(color: context.haram.withOpacity(0.25)),
                                  ),
                                  child: Icon(Icons.delete_outline_rounded, size: 13, color: context.haram),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
            if (daysLeft != null)
              Container(
                margin: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: const Color(0xFFEF4444).withOpacity(0.1),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: const Color(0xFFEF4444).withOpacity(0.3)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.warning_amber_rounded, size: 14, color: Color(0xFFEF4444)),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        daysLeft! > 0
                            ? 'Grace period ends in $daysLeft day${daysLeft! > 1 ? 's' : ''}. Please plan to exit your position.'
                            : 'Grace period has expired. Please sell immediately.',
                        style: const TextStyle(
                          color: Color(0xFFEF4444),
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            if (isNearDriftThreshold && daysLeft == null)
              Container(
                margin: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: const Color(0xFFD97706).withOpacity(0.1),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: const Color(0xFFD97706).withOpacity(0.3)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.trending_up_rounded, size: 14, color: Color(0xFFD97706)),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        '90-Day Drift Tracking: Approaching AAOIFI threshold (Impure Rev: ${(num.tryParse(driftMap?['impure_income_ratio']?.toString() ?? '0') ?? 0).toStringAsFixed(1)}%, Debt: ${(num.tryParse(driftMap?['debt_ratio']?.toString() ?? '0') ?? 0).toStringAsFixed(1)}%).',
                        style: const TextStyle(
                          color: Color(0xFFB45309),
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildTickerSymbolField(_HoldingFormData form) {
    return RawAutocomplete<Map<String, dynamic>>(
      textEditingController: form.symbol,
      focusNode: form.symbolFocus,
      optionsBuilder: (TextEditingValue textEditingValue) {
        if (textEditingValue.text == '') {
          return const Iterable<Map<String, dynamic>>.empty();
        }
        final stocks = Provider.of<StockProvider>(context, listen: false).ngxStocks;
        return stocks.where((stock) {
          final symbol = stock['symbol']?.toString().toLowerCase() ?? '';
          final name = stock['name']?.toString().toLowerCase() ?? '';
          final query = textEditingValue.text.toLowerCase();
          return symbol.contains(query) || name.contains(query);
        });
      },
      displayStringForOption: (option) => option['symbol']?.toString() ?? '',
      onSelected: (Map<String, dynamic> selection) {
        form.price.text = selection['latest_price']?.toString() ?? '0.00';
      },
      fieldViewBuilder: (BuildContext context, TextEditingController textEditingController, FocusNode focusNode, VoidCallback onFieldSubmitted) {
        return _buildTextField(
          'Ticker Symbol',
          controller: textEditingController,
          focusNode: focusNode,
          prefixIcon: Icons.search,
          hint: 'CMFC',
        );
      },
      optionsViewBuilder: (BuildContext context, AutocompleteOnSelected<Map<String, dynamic>> onSelected, Iterable<Map<String, dynamic>> options) {
        return Align(
          alignment: Alignment.topLeft,
          child: Padding(
            padding: const EdgeInsets.only(top: 8.0),
            child: Material(
              elevation: 12.0,
              borderRadius: BorderRadius.circular(16),
              color: context.bg,
              shadowColor: Colors.black.withOpacity(0.5),
              clipBehavior: Clip.antiAlias,
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  maxHeight: 260,
                  maxWidth: MediaQuery.of(context).size.width - 88,
                  minWidth: MediaQuery.of(context).size.width - 88,
                ),
                child: ListView.separated(
                  padding: EdgeInsets.zero,
                  shrinkWrap: true,
                  itemCount: options.length,
                  separatorBuilder: (context, index) => Divider(height: 1, color: context.divider.withOpacity(0.3)),
                  itemBuilder: (BuildContext context, int index) {
                    final option = options.elementAt(index);
                    return InkWell(
                      onTap: () => onSelected(option),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 14.0),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(option['symbol'] ?? '', style: TextStyle(fontWeight: FontWeight.w900, color: context.textDark, fontSize: 14)),
                                  Text(option['name'] ?? '', style: TextStyle(color: context.textMuted, fontSize: 12), maxLines: 1, overflow: TextOverflow.ellipsis),
                                ],
                              ),
                            ),
                            Text('₦${option['latest_price']}', style: TextStyle(fontWeight: FontWeight.w800, color: context.primary, fontSize: 13)),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildTextField(String label, {required TextEditingController controller, FocusNode? focusNode, String? hint, IconData? prefixIcon, IconData? suffixIcon, TextInputType? keyboardType, bool readOnly = false, VoidCallback? onTap}) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: TextStyle(color: context.textDark, fontWeight: FontWeight.w800, fontSize: 13)),
        const SizedBox(height: 8),
        TextField(
          controller: controller,
          focusNode: focusNode,
          keyboardType: keyboardType,
          readOnly: readOnly,
          onTap: onTap,
          style: TextStyle(color: context.textDark, fontWeight: FontWeight.w700),
          decoration: InputDecoration(
            hintText: hint,
            hintStyle: TextStyle(color: context.textMuted, fontWeight: FontWeight.w600),
            prefixIcon: prefixIcon != null ? Icon(prefixIcon, color: context.textMuted, size: 20) : null,
            suffixIcon: suffixIcon != null ? Icon(suffixIcon, color: context.textMuted, size: 20) : null,
            filled: true,
            fillColor: context.bg,
            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: context.divider, width: 2)),
            enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: context.divider, width: 2)),
            focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: context.primary, width: 2)),
          ),
        ),
      ],
    );
  }

  void _showAddHoldingSheet(BuildContext context) {
    if (GuestGate.isGuest(context)) {
      GuestGate.showAuthPrompt(
        context,
        title: 'Create a Free Account',
        message: 'Create a free account or sign in to add holdings and track your halal portfolio.',
      );
      return;
    }

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => const AddHoldingBottomSheet(),
    );
  }

  Future<bool> _confirmAndDeleteHolding(BuildContext dialogContext, dynamic holding) async {
    final symbol = holding['symbol']?.toString() ?? 'this holding';
    final int? holdingId = int.tryParse(holding['id']?.toString() ?? '');
    if (holdingId == null) return false;

    final bool? confirm = await showDialog<bool>(
      context: dialogContext,
      barrierDismissible: true,
      builder: (ctx) => Dialog(
        backgroundColor: context.bg,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(color: context.haram.withOpacity(0.1), shape: BoxShape.circle),
                child: Icon(Icons.warning_amber_rounded, color: context.haram, size: 36),
              ),
              const SizedBox(height: 20),
              Text('Remove $symbol?', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
              const SizedBox(height: 12),
              Text(
                'Are you sure you want to delete $symbol from your portfolio? This action cannot be undone.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 14, color: context.textMuted, height: 1.5, fontWeight: FontWeight.w500),
              ),
              const SizedBox(height: 28),
              Row(
                children: [
                  Expanded(
                    child: TextButton(
                      onPressed: () => Navigator.pop(ctx, false),
                      style: TextButton.styleFrom(
                        backgroundColor: context.bgAlt,
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30)),
                      ),
                      child: Text('Cancel', style: TextStyle(color: context.textDark, fontWeight: FontWeight.w700)),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: TextButton(
                      onPressed: () => Navigator.pop(ctx, true),
                      style: TextButton.styleFrom(
                        backgroundColor: context.haram,
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30)),
                      ),
                      child: const Text('Delete', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700)),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
    if (confirm != true || !mounted) return false;

    final provider = Provider.of<PortfolioProvider>(context, listen: false);
    final ok = await provider.deleteHolding(holdingId);
    if (!mounted) return ok;
    if (ok) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('$symbol removed from portfolio'), backgroundColor: context.primary),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(provider.error ?? 'Failed to remove $symbol'), backgroundColor: context.haram),
      );
    }
    return ok;
  }

  void _showEditHoldingSheet(BuildContext context, dynamic holding) {
    final form = _HoldingFormData();
    form.symbol.text = holding['symbol']?.toString() ?? '';
    form.shares.text = holding['shares'] == null ? '' : holding['shares'].toString();
    form.price.text = holding['average_buy_price'] == null ? '' : holding['average_buy_price'].toString();

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.bg,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
      builder: (bottomSheetContext) {
        bool isSaving = false;
        return StatefulBuilder(builder: (ctx, setState) {
          return Padding(
            padding: EdgeInsets.only(bottom: MediaQuery.of(bottomSheetContext).viewInsets.bottom),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(28, 24, 28, 16),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Edit Holding', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.3)),
                          const SizedBox(height: 4),
                          Text('Adjust your position size and average price', style: TextStyle(fontSize: 12, color: context.textMuted)),
                        ],
                      ),
                      GestureDetector(
                        onTap: () => Navigator.pop(bottomSheetContext),
                        child: Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(color: context.bgAlt, shape: BoxShape.circle),
                          child: Icon(Icons.close, size: 16, color: context.textMuted),
                        ),
                      ),
                    ],
                  ),
                ),
                Divider(color: context.divider, height: 1),
                Padding(
                  padding: const EdgeInsets.all(28),
                  child: Column(
                    children: [
                      _buildTickerSymbolField(form),
                      const SizedBox(height: 16),
                      Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('SHARES', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: context.textMuted, letterSpacing: 0.8)),
                                const SizedBox(height: 8),
                                TextField(
                                  controller: form.shares,
                                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                                  style: TextStyle(fontWeight: FontWeight.w800, color: context.textDark, fontSize: 16),
                                  decoration: InputDecoration(
                                    filled: true,
                                    fillColor: context.bgAlt,
                                    contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: context.divider, width: 2)),
                                    enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: context.divider, width: 2)),
                                    focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: context.primary, width: 2)),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 16),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('AVG PRICE (₦)', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: context.textMuted, letterSpacing: 0.8)),
                                const SizedBox(height: 8),
                                TextField(
                                  controller: form.price,
                                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                                  style: TextStyle(fontWeight: FontWeight.w800, color: context.textDark, fontSize: 16),
                                  decoration: InputDecoration(
                                    filled: true,
                                    fillColor: context.bgAlt,
                                    contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: context.divider, width: 2)),
                                    enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: context.divider, width: 2)),
                                    focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: context.primary, width: 2)),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 24),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: () => Navigator.pop(bottomSheetContext),
                              style: OutlinedButton.styleFrom(
                                foregroundColor: context.textDark,
                                side: BorderSide(color: context.divider, width: 2),
                                padding: const EdgeInsets.symmetric(vertical: 16),
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                              ),
                              child: const Text('Cancel', style: TextStyle(fontWeight: FontWeight.w800)),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            flex: 2,
                            child: ElevatedButton(
                              onPressed: isSaving ? null : () async {
                                final sharesText = form.shares.text.trim();
                                final priceText = form.price.text.trim();
                                final shares = double.tryParse(sharesText);
                                final price = priceText.isEmpty ? 0.0 : double.tryParse(priceText);
                                if (shares == null || shares < 0) {
                                  ScaffoldMessenger.of(bottomSheetContext).showSnackBar(
                                    SnackBar(content: const Text('Please enter a valid number of shares.'), backgroundColor: context.haram),
                                  );
                                  return;
                                }
                                if (price == null || price < 0) {
                                  ScaffoldMessenger.of(bottomSheetContext).showSnackBar(
                                    SnackBar(content: const Text('Please enter a valid average buy price.'), backgroundColor: context.haram),
                                  );
                                  return;
                                }

                                if (shares == 0) {
                                  final deleted = await _confirmAndDeleteHolding(bottomSheetContext, holding);
                                  if (deleted && bottomSheetContext.mounted) {
                                    Navigator.pop(bottomSheetContext);
                                  }
                                  return;
                                }

                                setState(() => isSaving = true);
                                try {
                                  final provider = Provider.of<PortfolioProvider>(context, listen: false);
                                  final int holdingId = int.parse(holding['id'].toString());
                                  final ok = await provider.updateHolding(holdingId, shares, price, symbol: form.symbol.text.trim());
                                  if (ok) {
                                    if (bottomSheetContext.mounted) Navigator.pop(bottomSheetContext);
                                  } else if (bottomSheetContext.mounted) {
                                    ScaffoldMessenger.of(bottomSheetContext).showSnackBar(
                                      SnackBar(content: Text(provider.error ?? 'Failed to update holding'), backgroundColor: context.haram),
                                    );
                                  }
                                } catch (e) {
                                  if (bottomSheetContext.mounted) {
                                    ScaffoldMessenger.of(bottomSheetContext).showSnackBar(
                                      SnackBar(content: Text('Failed to save: $e'), backgroundColor: context.haram),
                                    );
                                  }
                                } finally {
                                  if (bottomSheetContext.mounted) setState(() => isSaving = false);
                                }
                              },
                              style: ElevatedButton.styleFrom(
                                backgroundColor: context.primary,
                                foregroundColor: Colors.white,
                                padding: const EdgeInsets.symmetric(vertical: 16),
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                                elevation: 0,
                              ),
                              child: isSaving 
                                ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                                : const Text('Save Changes', style: TextStyle(fontWeight: FontWeight.w800)),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      SizedBox(
                        width: double.infinity,
                        child: TextButton.icon(
                          onPressed: isSaving ? null : () async {
                            setState(() => isSaving = true);
                            final deleted = await _confirmAndDeleteHolding(bottomSheetContext, holding);
                            if (bottomSheetContext.mounted) {
                              setState(() => isSaving = false);
                              if (deleted) Navigator.pop(bottomSheetContext);
                            }
                          },
                          icon: const Icon(Icons.delete_outline, size: 20),
                          label: const Text('Delete Holding', style: TextStyle(fontWeight: FontWeight.w800)),
                          style: TextButton.styleFrom(
                            foregroundColor: context.haram,
                            padding: const EdgeInsets.symmetric(vertical: 16),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          );
        });
      },
    );
  }
}

class _HoldingFormData {
  final TextEditingController symbol = TextEditingController();
  final TextEditingController shares = TextEditingController();
  final TextEditingController price = TextEditingController();
  final TextEditingController date = TextEditingController();
  final FocusNode symbolFocus = FocusNode();

  void dispose() {
    symbol.dispose();
    shares.dispose();
    price.dispose();
    date.dispose();
    symbolFocus.dispose();
  }
}

class _ImportHoldingItem {
  String symbol;
  String companyName;
  String status;
  String? logoUrl;
  bool matched;
  double currentPrice;
  final TextEditingController sharesController;
  final TextEditingController priceController;
  final TextEditingController dateController;

  _ImportHoldingItem({
    required this.symbol,
    required this.companyName,
    required this.status,
    this.logoUrl,
    required this.matched,
    this.currentPrice = 0.0,
    required double shares,
    required double price,
    required String date,
  })  : sharesController = TextEditingController(text: shares > 0 ? (shares == shares.roundToDouble() ? shares.toInt().toString() : shares.toString()) : ''),
        priceController = TextEditingController(text: price > 0 ? price.toStringAsFixed(2) : ''),
        dateController = TextEditingController(text: date);

  void dispose() {
    sharesController.dispose();
    priceController.dispose();
    dateController.dispose();
  }
}

class AddHoldingBottomSheet extends StatefulWidget {
  final String? preSelectedSymbol;
  final double? preSelectedPrice;
  const AddHoldingBottomSheet({Key? key, this.preSelectedSymbol, this.preSelectedPrice}) : super(key: key);
  @override
  State<AddHoldingBottomSheet> createState() => _AddHoldingBottomSheetState();
}

class _AddHoldingBottomSheetState extends State<AddHoldingBottomSheet> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final List<_HoldingFormData> _holdings = [];
  double _estimatedTotal = 0.0;
  bool _isSubmitting = false;
  String? _brokerName;
  bool _isLinking = false;

  // Import Statement State
  String _importStage = 'upload'; // 'upload' | 'parsing' | 'preview'
  final List<_ImportHoldingItem> _importHoldings = [];
  String _detectedBroker = '';
  String? _statementParseError;
  bool _isStatementPasswordRequired = false;
  final TextEditingController _statementPasswordController = TextEditingController();
  PlatformFile? _pendingPlatformFile;
  bool _isSubmittingImport = false;
  double _importEstimatedTotal = 0.0;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _addNewHoldingForm();
    // Pre-fill symbol if provided
    if (widget.preSelectedSymbol != null && _holdings.isNotEmpty) {
      _holdings.first.symbol.text = widget.preSelectedSymbol!;
    }
    // Pre-fill price if provided
    if (widget.preSelectedPrice != null && _holdings.isNotEmpty && widget.preSelectedPrice! > 0) {
      _holdings.first.price.text = widget.preSelectedPrice!.toStringAsFixed(2);
      _calculateTotal();
    }
  }

  void _addNewHoldingForm() {
    final form = _HoldingFormData();
    form.shares.addListener(_calculateTotal);
    form.price.addListener(_calculateTotal);
    setState(() {
      _holdings.add(form);
    });
  }

  void _calculateTotal() {
    double total = 0.0;
    for (var form in _holdings) {
      double shares = double.tryParse(form.shares.text) ?? 0.0;
      double price = double.tryParse(form.price.text) ?? 0.0;
      total += (shares * price);
    }
    setState(() {
      _estimatedTotal = total;
    });
  }

  @override
  void dispose() {
    for (var form in _holdings) {
      form.shares.removeListener(_calculateTotal);
      form.price.removeListener(_calculateTotal);
      form.dispose();
    }
    for (var item in _importHoldings) {
      item.sharesController.removeListener(_calculateImportTotal);
      item.priceController.removeListener(_calculateImportTotal);
      item.dispose();
    }
    _statementPasswordController.dispose();
    _tabController.dispose();
    super.dispose();
  }

  void _calculateImportTotal() {
    double total = 0.0;
    for (var item in _importHoldings) {
      double sh = double.tryParse(item.sharesController.text) ?? 0.0;
      double pr = double.tryParse(item.priceController.text) ?? 0.0;
      total += (sh * pr);
    }
    setState(() {
      _importEstimatedTotal = total;
    });
  }

  Future<void> _pickAndParseStatement({String? password}) async {
    PlatformFile? targetFile = _pendingPlatformFile;

    if (targetFile == null) {
      try {
        final result = await FilePicker.pickFiles(
          type: FileType.custom,
          allowedExtensions: ['pdf', 'csv', 'xlsx', 'xls', 'txt'],
        );

        if (result.isEmpty) return;
        targetFile = result.first;
      } catch (e) {
        setState(() {
          _statementParseError = 'Error picking file: $e';
        });
        return;
      }
    }

    final selectedFile = targetFile!;

    setState(() {
      _statementParseError = null;
      _importStage = 'parsing';
    });

    final fileBytes = await selectedFile.readAsBytes();

    if (!mounted) return;
    final provider = Provider.of<PortfolioProvider>(context, listen: false);
    final response = await provider.parseStatement(
      filePath: selectedFile.path,
      fileBytes: fileBytes,
      fileName: selectedFile.name,
      password: password,
    );

    if (!mounted) return;

    if (response != null && response['password_required'] == true) {
      setState(() {
        _isStatementPasswordRequired = true;
        _pendingPlatformFile = selectedFile;
        _statementParseError = response['message']?.toString() ?? 'This PDF statement is password-protected.';
        _importStage = 'upload';
      });
      return;
    }

    if (response != null && response['holdings'] != null) {
      final List rawHoldings = response['holdings'] as List;
      if (rawHoldings.isEmpty) {
        setState(() {
          _statementParseError = 'No equity holdings could be extracted. Please check the file or use Manual Entry.';
          _importStage = 'upload';
        });
        return;
      }

      for (var item in _importHoldings) {
        item.dispose();
      }
      _importHoldings.clear();

      for (var h in rawHoldings) {
        final item = _ImportHoldingItem(
          symbol: (h['symbol'] ?? '').toString().toUpperCase(),
          companyName: (h['company_name'] ?? h['symbol'] ?? '').toString(),
          status: (h['status'] ?? 'doubtful').toString().toLowerCase(),
          logoUrl: h['logo_url'],
          matched: h['matched'] == true,
          currentPrice: num.tryParse(h['current_price']?.toString() ?? '0')?.toDouble() ?? 0.0,
          shares: num.tryParse(h['shares']?.toString() ?? '0')?.toDouble() ?? 0.0,
          price: num.tryParse(h['average_buy_price']?.toString() ?? h['current_price']?.toString() ?? '0')?.toDouble() ?? 0.0,
          date: (h['purchase_date'] ?? DateTime.now().toString().substring(0, 10)).toString(),
        );

        item.sharesController.addListener(_calculateImportTotal);
        item.priceController.addListener(_calculateImportTotal);
        _importHoldings.add(item);
      }

      setState(() {
        _detectedBroker = (response['broker'] ?? 'Broker Statement').toString();
        _isStatementPasswordRequired = false;
        _statementPasswordController.clear();
        _pendingPlatformFile = null;
        _importStage = 'preview';
      });
      _calculateImportTotal();
    } else {
      setState(() {
        _statementParseError = provider.error ?? 'Failed to parse statement. Please ensure it is a valid broker statement.';
        _importStage = 'upload';
      });
    }
  }

  void _handleBulkFailure(PortfolioProvider provider) {
    if (!mounted) return;
    if (provider.lastErrorUpgradeRequired) {
      final tier = provider.lastUpgradeTier ?? 'pro';
      final msg = provider.error ?? 'You have reached your portfolio holding limit.';
      final parentNavigator = Navigator.of(context);
      final rootContext = parentNavigator.context;
      parentNavigator.pop();
      Future.microtask(() {
        if (rootContext.mounted) {
          showModalBottomSheet(
            context: rootContext,
            isScrollControlled: true,
            backgroundColor: Colors.transparent,
            builder: (_) => UpgradePaywallBottomSheet(
              requiredTier: tier,
              featureKey: 'portfolio_limit',
              message: msg,
            ),
          );
        }
      });
      return;
    }

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(provider.error ?? 'Failed to add holdings.'), backgroundColor: context.haram),
    );
  }

  Future<void> _submitImportedHoldings() async {
    List<Map<String, dynamic>> payload = [];
    for (var item in _importHoldings) {
      final sym = item.symbol.trim().toUpperCase();
      if (sym.isEmpty) continue;
      final shares = double.tryParse(item.sharesController.text) ?? 0;
      if (shares <= 0) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('$sym: Shares must be greater than 0.'), backgroundColor: context.haram),
        );
        return;
      }
      final price = double.tryParse(item.priceController.text) ?? 0;
      if (price < 0) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('$sym: Price cannot be negative.'), backgroundColor: context.haram),
        );
        return;
      }
      payload.add({
        'symbol': sym,
        'name': item.companyName.isNotEmpty ? item.companyName : sym,
        'shares': shares,
        'average_buy_price': price,
        'purchase_date': item.dateController.text.trim().isEmpty
            ? DateTime.now().toString().substring(0, 10)
            : item.dateController.text.trim(),
      });
    }

    if (payload.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: const Text('Please make sure at least one holding has valid shares.'), backgroundColor: context.haram),
      );
      return;
    }

    setState(() => _isSubmittingImport = true);
    final provider = Provider.of<PortfolioProvider>(context, listen: false);
    bool success = await provider.bulkAddHoldings(payload);
    setState(() => _isSubmittingImport = false);

    if (success) {
      final prefs = await SharedPreferences.getInstance();
      const zakatDateKey = 'irshad_zakat_hawl_date';
      final existingDate = prefs.getString(zakatDateKey);
      final hasZakatDate = existingDate != null && existingDate.trim().isNotEmpty;
      final isDismissed = prefs.getBool('irshad_zakat_date_dismissed') ?? false;

      if (!hasZakatDate && !isDismissed) {
        String firstPurchaseDate = payload.firstWhere(
          (p) => p['purchase_date'] != null,
          orElse: () => {'purchase_date': DateTime.now().toString().substring(0, 10)},
        )['purchase_date'];
        if (mounted) _showZakatDatePrompt(firstPurchaseDate);
      } else {
        if (mounted) {
          final messenger = ScaffoldMessenger.of(context);
          final halalColor = context.halal;
          Navigator.pop(context);
          messenger.showSnackBar(
            SnackBar(content: Text('Successfully added ${payload.length} holdings from statement!'), backgroundColor: halalColor),
          );
        }
      }
    } else {
      _handleBulkFailure(provider);
    }
  }

  Future<void> _submitHoldings() async {
    List<Map<String, dynamic>> payload = [];
    for (int i = 0; i < _holdings.length; i++) {
      final form = _holdings[i];
      final sym = form.symbol.text.trim().toUpperCase();
      final sharesRaw = form.shares.text.trim();
      final priceRaw = form.price.text.trim();
      if (sym.isEmpty && sharesRaw.isEmpty && priceRaw.isEmpty) continue;
      if (sym.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Holding #${i + 1}: Ticker symbol cannot be empty.'), backgroundColor: context.haram),
        );
        return;
      }
      final shares = double.tryParse(sharesRaw);
      if (shares == null || shares <= 0) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('$sym: Please enter a valid number of shares (> 0).'), backgroundColor: context.haram),
        );
        return;
      }
      final price = priceRaw.isEmpty ? 0.0 : double.tryParse(priceRaw);
      if (price == null || price < 0) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('$sym: Please enter a valid average buy price.'), backgroundColor: context.haram),
        );
        return;
      }

      payload.add({
        'symbol': sym,
        'shares': shares,
        'average_buy_price': price,
        'purchase_date': form.date.text.trim().isEmpty
            ? DateTime.now().toString().substring(0, 10)
            : form.date.text.trim(),
      });
    }

    if (payload.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: const Text('Please enter at least one holding with a symbol and shares.'), backgroundColor: context.haram),
      );
      return;
    }

    setState(() => _isSubmitting = true);
    final provider = Provider.of<PortfolioProvider>(context, listen: false);
    bool success = await provider.bulkAddHoldings(payload);
    setState(() => _isSubmitting = false);

    if (success) {
      final prefs = await SharedPreferences.getInstance();
      const zakatDateKey = 'irshad_zakat_hawl_date';
      final existingDate = prefs.getString(zakatDateKey);
      final hasZakatDate = existingDate != null && existingDate.trim().isNotEmpty;
      final isDismissed = prefs.getBool('irshad_zakat_date_dismissed') ?? false;

      if (!hasZakatDate && !isDismissed) {
        String firstPurchaseDate = payload.firstWhere((p) => p['purchase_date'] != null, orElse: () => {'purchase_date': DateTime.now().toString().substring(0, 10)})['purchase_date'];
        if (mounted) _showZakatDatePrompt(firstPurchaseDate);
      } else {
        if (mounted) Navigator.pop(context);
      }
    } else {
      _handleBulkFailure(provider);
    }
  }

  void _showZakatDatePrompt(String purchaseDate) {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => Dialog(
        backgroundColor: context.bg,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(color: context.bgAlt, shape: BoxShape.circle),
                child: Icon(Icons.calculate_outlined, color: context.primary, size: 32),
              ),
              const SizedBox(height: 24),
              Text('Set Zakat Hawl Date?', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
              const SizedBox(height: 16),
              Text(
                'We noticed you haven\'t set a Zakat Hawl Date. Based on your purchase, would you like to set your Hawl date to $purchaseDate?',
                textAlign: TextAlign.center,
                style: TextStyle(color: context.textMuted, fontSize: 14, height: 1.6),
              ),
              const SizedBox(height: 32),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () async {
                        final prefs = await SharedPreferences.getInstance();
                        await prefs.setBool('irshad_zakat_date_dismissed', true);
                        if (mounted) Navigator.pop(ctx);
                        if (mounted) Navigator.pop(this.context);
                      },
                      style: OutlinedButton.styleFrom(
                        foregroundColor: context.textDark,
                        side: BorderSide(color: context.divider),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                        padding: const EdgeInsets.symmetric(vertical: 16),
                      ),
                      child: const Text('Not Now', style: TextStyle(fontWeight: FontWeight.w800)),
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: ElevatedButton(
                      onPressed: () async {
                        final provider = Provider.of<PortfolioProvider>(this.context, listen: false);
                        bool updated = await provider.updateZakatDate(purchaseDate);
                        if (updated) {
                          final prefs = await SharedPreferences.getInstance();
                          await prefs.setString('irshad_zakat_hawl_date', purchaseDate);
                        }
                        if (mounted) Navigator.pop(ctx);
                        if (mounted) _showZakatConfirmation(purchaseDate);
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: context.primary,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        elevation: 0,
                      ),
                      child: const Text('Yes, Set Date', style: TextStyle(fontWeight: FontWeight.w800)),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _showZakatConfirmation(String date) {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => Dialog(
        backgroundColor: context.bg,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(color: context.halal.withOpacity(0.1), shape: BoxShape.circle),
                child: Icon(Icons.check_circle_outline, color: context.halal, size: 32),
              ),
              const SizedBox(height: 24),
              Text('Zakat Hawl Set', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
              const SizedBox(height: 16),
              Text(
                'Your Zakat Hawl Date has been successfully set to $date. We will calculate your due Zakat starting from this date.',
                textAlign: TextAlign.center,
                style: TextStyle(color: context.textMuted, fontSize: 14, height: 1.6),
              ),
              const SizedBox(height: 32),
              ElevatedButton(
                onPressed: () {
                  Navigator.pop(ctx);
                  if (mounted) Navigator.pop(this.context);
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: context.primary,
                  foregroundColor: Colors.white,
                  minimumSize: const Size(double.infinity, 56),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                  elevation: 0,
                ),
                child: const Text('Awesome', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      height: MediaQuery.of(context).size.height * 0.9,
      decoration: BoxDecoration(
        color: context.bg,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      padding: const EdgeInsets.only(top: 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Add Holdings', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: context.textDark)),
                    const SizedBox(height: 4),
                    Text('Update your portfolio tracking.', style: TextStyle(fontSize: 14, color: context.textMuted)),
                  ],
                ),
                GestureDetector(
                  onTap: () => Navigator.pop(context),
                  child: Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(color: context.divider),
                    ),
                    child: Icon(Icons.close, size: 16, color: context.textMuted),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),
          TabBar(
            controller: _tabController,
            isScrollable: true,
            tabAlignment: TabAlignment.start,
            labelColor: context.primary,
            unselectedLabelColor: context.textMuted,
            indicatorColor: context.primary,
            labelStyle: const TextStyle(fontWeight: FontWeight.w700),
            padding: const EdgeInsets.symmetric(horizontal: 24),
            tabs: const [
              Tab(text: 'Manual Entry'),
              Tab(icon: Row(mainAxisAlignment: MainAxisAlignment.center, children: [Icon(Icons.description_outlined, size: 16), SizedBox(width: 4), Text('Import Statement')])),
            ],
          ),
          Expanded(
            child: TabBarView(
              controller: _tabController,
              children: [
                _buildManualEntryTab(),
                _buildImportTab(),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildManualEntryTab() {
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(24),
            children: [
              for (int i = 0; i < _holdings.length; i++)
                _buildHoldingForm(i),
              const SizedBox(height: 16),
              Builder(builder: (context) {
                final appState = Provider.of<AppStateProvider>(context, listen: false);
                final tierSlug = appState.userProfile?['tier']?['slug'];
                final dynamic rawLimit = (appState.userProfile?['tier']?['features'] as Map<String, dynamic>?)?['portfolio_limit'];
                final currentOwned = Provider.of<PortfolioProvider>(context, listen: false).holdings.length;
                final currentTotal = currentOwned + _holdings.length;
                int limit = -1;
                if (rawLimit is num) {
                  limit = rawLimit.toInt();
                } else if (tierSlug == 'free') {
                  limit = 3;
                } else if (tierSlug == 'pro') {
                  limit = 7;
                }
                
                if (limit != -1 && currentTotal >= limit) {
                  if (currentOwned >= limit) {
                    return Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: context.primary.withOpacity(0.08),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: context.primary.withOpacity(0.25)),
                      ),
                      child: Text(
                        'Plan limit ($currentOwned/$limit tickers) reached. You can still add shares to an already-owned stock, or upgrade to add new tickers.',
                        style: TextStyle(color: context.textDark, fontSize: 12, fontWeight: FontWeight.w600, height: 1.4),
                      ),
                    );
                  }
                  return const SizedBox.shrink();
                }
                
                return GestureDetector(
                  onTap: _addNewHoldingForm,
                  child: Container(
                    width: double.infinity,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  decoration: BoxDecoration(
                    color: context.bgAlt,
                    border: Border.all(color: context.primary.withOpacity(0.5), style: BorderStyle.solid),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.add, color: context.primary, size: 20),
                      const SizedBox(width: 8),
                      Text('Add Another Holding', style: TextStyle(color: context.primary, fontWeight: FontWeight.w800)),
                    ],
                  ),
                ),
              );
              }),
            ],
          ),
        ),
        Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: context.bg,
            border: Border(top: BorderSide(color: context.divider)),
          ),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('Estimated Total', style: TextStyle(color: context.textDark, fontWeight: FontWeight.w800, fontSize: 16)),
                  Text('₦${_estimatedTotal.toStringAsFixed(2)}', style: TextStyle(color: context.primary, fontWeight: FontWeight.w900, fontSize: 24)),
                ],
              ),
              const SizedBox(height: 24),
              Row(
                children: [
                  Expanded(
                    child: TextButton(
                      onPressed: () => Navigator.pop(context),
                      child: Text('Cancel', style: TextStyle(color: context.textDark, fontWeight: FontWeight.w800, fontSize: 16)),
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    flex: 2,
                    child: ElevatedButton(
                      onPressed: _isSubmitting ? null : _submitHoldings,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: context.primary,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        elevation: 0,
                      ),
                      child: _isSubmitting 
                        ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                        : const Text('Confirm Addition', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildHoldingForm(int index) {
    final form = _holdings[index];
    return Container(
      margin: const EdgeInsets.only(bottom: 24),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: context.bgAlt,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: context.divider.withOpacity(0.5)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('HOLDING #${index + 1}', style: TextStyle(color: context.primary, fontWeight: FontWeight.w900, fontSize: 12, letterSpacing: 1.2)),
              if (_holdings.length > 1)
                GestureDetector(
                  onTap: () {
                    setState(() {
                      form.shares.removeListener(_calculateTotal);
                      form.price.removeListener(_calculateTotal);
                      _holdings.removeAt(index);
                      _calculateTotal();
                    });
                  },
                  child: Icon(Icons.close, size: 16, color: context.textMuted),
                )
            ],
          ),
          const SizedBox(height: 20),
          Row(
            children: [
              Expanded(child: _buildTickerSymbolField(form)),
              const SizedBox(width: 16),
              Expanded(child: _buildTextField('Shares', controller: form.shares, hint: '0', keyboardType: TextInputType.numberWithOptions(decimal: true))),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(child: _buildTextField('Avg Price (₦)', controller: form.price, hint: '0.00', keyboardType: TextInputType.numberWithOptions(decimal: true))),
              const SizedBox(width: 16),
              Expanded(child: _buildTextField(
                'Purchase Date', 
                controller: form.date, 
                hint: 'yyyy-mm-dd', 
                suffixIcon: Icons.calendar_today_outlined,
                readOnly: true,
                onTap: () async {
                  DateTime? picked = await showDatePicker(
                    context: context,
                    initialDate: DateTime.now(),
                    firstDate: DateTime(2000),
                    lastDate: DateTime.now(),
                    builder: (context, child) {
                      return Theme(
                        data: Theme.of(context).copyWith(
                          colorScheme: Theme.of(context).colorScheme.copyWith(
                            primary: context.primary,
                            onPrimary: Colors.white,
                            onSurface: context.textDark,
                          ),
                        ),
                        child: child!,
                      );
                    },
                  );
                  if (picked != null) {
                    form.date.text = "${picked.year}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}";
                  }
                },
              )),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildTickerSymbolField(_HoldingFormData form) {
    return RawAutocomplete<Map<String, dynamic>>(
      textEditingController: form.symbol,
      focusNode: form.symbolFocus,
      optionsBuilder: (TextEditingValue textEditingValue) {
        if (textEditingValue.text == '') {
          return const Iterable<Map<String, dynamic>>.empty();
        }
        final stocks = Provider.of<StockProvider>(context, listen: false).ngxStocks;
        return stocks.where((stock) {
          final symbol = stock['symbol']?.toString().toLowerCase() ?? '';
          final name = stock['name']?.toString().toLowerCase() ?? '';
          final query = textEditingValue.text.toLowerCase();
          return symbol.contains(query) || name.contains(query);
        });
      },
      displayStringForOption: (option) => option['symbol']?.toString() ?? '',
      onSelected: (Map<String, dynamic> selection) {
        form.price.text = selection['latest_price']?.toString() ?? '0.00';
        _calculateTotal();
      },
      fieldViewBuilder: (BuildContext context, TextEditingController textEditingController, FocusNode focusNode, VoidCallback onFieldSubmitted) {
        return _buildTextField(
          'Ticker Symbol',
          controller: textEditingController,
          focusNode: focusNode,
          prefixIcon: Icons.search,
          hint: 'CMFC',
        );
      },
      optionsViewBuilder: (BuildContext context, AutocompleteOnSelected<Map<String, dynamic>> onSelected, Iterable<Map<String, dynamic>> options) {
        return Align(
          alignment: Alignment.topLeft,
          child: Padding(
            padding: const EdgeInsets.only(top: 8.0),
            child: Material(
              elevation: 12.0,
              borderRadius: BorderRadius.circular(16),
              color: context.bg,
              shadowColor: Colors.black.withOpacity(0.5),
              clipBehavior: Clip.antiAlias,
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  maxHeight: 260,
                  maxWidth: MediaQuery.of(context).size.width - 88,
                  minWidth: MediaQuery.of(context).size.width - 88,
                ),
                child: ListView.separated(
                  padding: EdgeInsets.zero,
                  shrinkWrap: true,
                  itemCount: options.length,
                  separatorBuilder: (context, index) => Divider(height: 1, color: context.divider.withOpacity(0.3)),
                  itemBuilder: (BuildContext context, int index) {
                    final option = options.elementAt(index);
                    return InkWell(
                      onTap: () => onSelected(option),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 14.0),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(option['symbol'] ?? '', style: TextStyle(fontWeight: FontWeight.w800, color: context.textDark, fontSize: 15)),
                                  const SizedBox(height: 2),
                                  Text(option['name'] ?? '', style: TextStyle(color: context.textMuted, fontSize: 13), maxLines: 1, overflow: TextOverflow.ellipsis),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildTextField(String label, {required TextEditingController controller, FocusNode? focusNode, String? hint, IconData? prefixIcon, IconData? suffixIcon, TextInputType? keyboardType, bool readOnly = false, VoidCallback? onTap}) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: TextStyle(color: context.textDark, fontWeight: FontWeight.w800, fontSize: 13)),
        const SizedBox(height: 8),
        TextField(
          controller: controller,
          focusNode: focusNode,
          keyboardType: keyboardType,
          readOnly: readOnly,
          onTap: onTap,
          style: TextStyle(color: context.textDark, fontWeight: FontWeight.w700),
          decoration: InputDecoration(
            hintText: hint,
            hintStyle: TextStyle(color: context.textMuted, fontWeight: FontWeight.w600),
            prefixIcon: prefixIcon != null ? Icon(prefixIcon, color: context.textMuted, size: 20) : null,
            suffixIcon: suffixIcon != null ? Icon(suffixIcon, color: context.textMuted, size: 20) : null,
            filled: true,
            fillColor: context.bg,
            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
            enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: context.divider.withOpacity(0.5))),
            focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: context.primary)),
          ),
        ),
      ],
    );
  }

  Widget _buildImportTab() {
    if (_importStage == 'parsing') {
      return _buildImportParsingView();
    } else if (_importStage == 'preview') {
      return _buildImportPreviewView();
    }
    return _buildImportUploadView();
  }

  Widget _buildImportUploadView() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            decoration: BoxDecoration(
              color: context.primary.withOpacity(0.1),
              borderRadius: BorderRadius.circular(24),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.file_upload_outlined, color: context.primary, size: 16),
                const SizedBox(width: 8),
                Text('Bulk Import', style: TextStyle(color: context.primary, fontWeight: FontWeight.w800, fontSize: 12)),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Text('Upload Statement', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
          const SizedBox(height: 8),
          Text(
            'Upload your trade log or portfolio statement (PDF, CSV, or Excel) to automatically extract your holdings.',
            textAlign: TextAlign.center,
            style: TextStyle(color: context.textMuted, fontSize: 13, height: 1.5),
          ),
          const SizedBox(height: 20),

          if (_statementParseError != null) ...[
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: context.haram.withOpacity(0.08),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: context.haram.withOpacity(0.2)),
              ),
              child: Row(
                children: [
                  Icon(Icons.error_outline, color: context.haram, size: 20),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      _statementParseError!,
                      style: TextStyle(color: context.textDark, fontSize: 12, fontWeight: FontWeight.w600),
                    ),
                  ),
                  GestureDetector(
                    onTap: () => setState(() => _statementParseError = null),
                    child: Icon(Icons.close, size: 16, color: context.textMuted),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
          ],

          if (_isStatementPasswordRequired) ...[
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: context.primary.withOpacity(0.08),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: context.primary.withOpacity(0.2)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(Icons.lock_outline, color: context.primary, size: 18),
                      const SizedBox(width: 8),
                      Text('Password-Protected PDF', style: TextStyle(color: context.textDark, fontWeight: FontWeight.w800, fontSize: 14)),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Enter your password (e.g. CSCS number, Date of Birth DDMMYYYY, or phone number) to unlock:',
                    style: TextStyle(color: context.textMuted, fontSize: 12),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _statementPasswordController,
                    obscureText: true,
                    style: TextStyle(color: context.textDark, fontWeight: FontWeight.w700),
                    decoration: InputDecoration(
                      hintText: 'Enter statement password',
                      hintStyle: TextStyle(color: context.textMuted, fontSize: 13),
                      filled: true,
                      fillColor: context.bg,
                      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: ElevatedButton(
                          onPressed: () {
                            if (_statementPasswordController.text.trim().isNotEmpty) {
                              _pickAndParseStatement(password: _statementPasswordController.text.trim());
                            }
                          },
                          style: ElevatedButton.styleFrom(
                            backgroundColor: context.primary,
                            foregroundColor: Colors.white,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                            padding: const EdgeInsets.symmetric(vertical: 12),
                          ),
                          child: const Text('Unlock & Parse', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                        ),
                      ),
                      const SizedBox(width: 8),
                      TextButton(
                        onPressed: () {
                          setState(() {
                            _isStatementPasswordRequired = false;
                            _pendingPlatformFile = null;
                            _statementPasswordController.clear();
                            _statementParseError = null;
                          });
                        },
                        child: Text('Cancel', style: TextStyle(color: context.textMuted, fontWeight: FontWeight.w700)),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
          ],

          GestureDetector(
            onTap: () => _pickAndParseStatement(),
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(vertical: 40, horizontal: 20),
              decoration: BoxDecoration(
                color: context.bgAlt,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: context.divider, style: BorderStyle.solid, width: 2),
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Container(
                    width: 64,
                    height: 64,
                    decoration: BoxDecoration(color: context.bg, shape: BoxShape.circle),
                    child: Icon(Icons.cloud_upload_outlined, size: 28, color: context.primary),
                  ),
                  const SizedBox(height: 16),
                  Text('Tap to Browse Statement', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: context.textDark)),
                  const SizedBox(height: 6),
                  Text('Supports PDF, CSV, and XLSX (up to 15MB)', style: TextStyle(fontSize: 12, color: context.textMuted)),
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: context.bg,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: context.divider.withOpacity(0.5)),
                    ),
                    child: Text(
                      'Meristem • Stanbic IBTC • CSCS • Bamboo • Chapel Hill',
                      style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: context.textMuted),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildImportParsingView() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            SizedBox(
              width: 50,
              height: 50,
              child: CircularProgressIndicator(color: context.primary, strokeWidth: 3),
            ),
            const SizedBox(height: 24),
            Text('Analyzing Statement...', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: context.textDark)),
            const SizedBox(height: 8),
            Text(
              'Extracting stocks, calculating weighted-average purchase prices, and screening Shariah compliance against AAOIFI standards...',
              textAlign: TextAlign.center,
              style: TextStyle(color: context.textMuted, fontSize: 13, height: 1.5),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildImportPreviewView() {
    return Column(
      children: [
        // Top banner: broker name & holding count
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
          decoration: BoxDecoration(
            color: context.bgAlt,
            border: Border(bottom: BorderSide(color: context.divider.withOpacity(0.5))),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: context.primary.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      _detectedBroker.isEmpty ? 'Broker Statement' : _detectedBroker,
                      style: TextStyle(color: context.primary, fontWeight: FontWeight.w800, fontSize: 11),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    '${_importHoldings.length} stocks detected',
                    style: TextStyle(color: context.textDark, fontWeight: FontWeight.w800, fontSize: 13),
                  ),
                ],
              ),
              GestureDetector(
                onTap: () {
                  setState(() {
                    _importStage = 'upload';
                    _pendingPlatformFile = null;
                  });
                },
                child: Row(
                  children: [
                    Icon(Icons.refresh, size: 14, color: context.textMuted),
                    const SizedBox(width: 4),
                    Text('Re-upload', style: TextStyle(color: context.textMuted, fontSize: 12, fontWeight: FontWeight.w700)),
                  ],
                ),
              ),
            ],
          ),
        ),

        // Scrollable list of holding cards
        Expanded(
          child: ListView.separated(
            padding: const EdgeInsets.all(16),
            itemCount: _importHoldings.length,
            separatorBuilder: (context, index) => const SizedBox(height: 12),
            itemBuilder: (context, index) => _buildImportHoldingCard(index),
          ),
        ),

        // Bottom confirmation summary
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: context.bg,
            border: Border(top: BorderSide(color: context.divider)),
          ),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('Estimated Investment', style: TextStyle(color: context.textDark, fontWeight: FontWeight.w800, fontSize: 15)),
                  Text(
                    '₦${_importEstimatedTotal.toStringAsFixed(2)}',
                    style: TextStyle(color: context.primary, fontWeight: FontWeight.w900, fontSize: 20),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: TextButton(
                      onPressed: () => Navigator.pop(context),
                      child: Text('Cancel', style: TextStyle(color: context.textDark, fontWeight: FontWeight.w800, fontSize: 15)),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    flex: 2,
                    child: ElevatedButton(
                      onPressed: _isSubmittingImport ? null : _submitImportedHoldings,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: context.primary,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        elevation: 0,
                      ),
                      child: _isSubmittingImport
                          ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                          : Text('Confirm & Add (${_importHoldings.length})', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildImportHoldingCard(int index) {
    final item = _importHoldings[index];
    Color badgeBg;
    Color badgeColor;
    String badgeText;

    switch (item.status) {
      case 'halal':
      case 'compliant':
        badgeBg = context.halal.withOpacity(0.12);
        badgeColor = context.halal;
        badgeText = 'HALAL';
        break;
      case 'purify':
        badgeBg = Colors.orange.withOpacity(0.12);
        badgeColor = Colors.orange[800] ?? Colors.orange;
        badgeText = 'PURIFY';
        break;
      case 'doubtful':
        badgeBg = Colors.amber.withOpacity(0.15);
        badgeColor = Colors.amber[900] ?? Colors.amber;
        badgeText = 'DOUBTFUL';
        break;
      default:
        badgeBg = context.haram.withOpacity(0.12);
        badgeColor = context.haram;
        badgeText = 'NON-COMPLIANT';
    }

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: context.bgAlt,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: context.divider.withOpacity(0.6)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CompanyAvatar(symbol: item.symbol, logoUrl: item.logoUrl, size: 36),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(item.symbol, style: TextStyle(fontWeight: FontWeight.w900, color: context.textDark, fontSize: 14)),
                    const SizedBox(height: 2),
                    Text(item.companyName, style: TextStyle(color: context.textMuted, fontSize: 11), maxLines: 1, overflow: TextOverflow.ellipsis),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(color: badgeBg, borderRadius: BorderRadius.circular(8)),
                child: Text(badgeText, style: TextStyle(color: badgeColor, fontWeight: FontWeight.w900, fontSize: 10)),
              ),
              const SizedBox(width: 8),
              GestureDetector(
                onTap: () {
                  setState(() {
                    item.sharesController.removeListener(_calculateImportTotal);
                    item.priceController.removeListener(_calculateImportTotal);
                    item.dispose();
                    _importHoldings.removeAt(index);
                    _calculateImportTotal();
                  });
                },
                child: Icon(Icons.delete_outline, size: 18, color: context.textMuted),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _buildTextField(
                  'Shares',
                  controller: item.sharesController,
                  hint: '0',
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _buildTextField(
                  'Avg Price (₦)',
                  controller: item.priceController,
                  hint: '0.00',
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _buildTextField(
                  'Date',
                  controller: item.dateController,
                  hint: 'yyyy-mm-dd',
                  readOnly: true,
                  suffixIcon: Icons.calendar_today_outlined,
                  onTap: () async {
                    DateTime? picked = await showDatePicker(
                      context: context,
                      initialDate: DateTime.tryParse(item.dateController.text) ?? DateTime.now(),
                      firstDate: DateTime(2000),
                      lastDate: DateTime.now(),
                    );
                    if (picked != null) {
                      item.dateController.text = "${picked.year}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}";
                    }
                  },
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildBrokerTab() {
    return Padding(
      padding: const EdgeInsets.all(32),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            decoration: BoxDecoration(
              color: context.halal.withOpacity(0.1),
              borderRadius: BorderRadius.circular(24),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.verified_user_outlined, color: context.halal, size: 16),
                const SizedBox(width: 8),
                Text('End-to-End Encrypted', style: TextStyle(color: context.halal, fontWeight: FontWeight.w800, fontSize: 12)),
              ],
            ),
          ),
          const SizedBox(height: 24),
          Text('Link your Broker', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
          const SizedBox(height: 16),
          Text(
            'Connect your brokerage account to Irshad to seamlessly track your Shariah-compliant investments.',
            textAlign: TextAlign.center,
            style: TextStyle(color: context.textMuted, fontSize: 14, height: 1.6),
          ),
          const SizedBox(height: 32),
          Text('SELECT AN INSTITUTION', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: context.textMuted, letterSpacing: 1.0)),
          const SizedBox(height: 16),
          Expanded(
            child: GridView.count(
              crossAxisCount: 2,
              crossAxisSpacing: 16,
              mainAxisSpacing: 16,
              childAspectRatio: 1.2,
              children: ['Meristem', 'Stanbic IBTC', 'CSCS', 'Risevest'].map((broker) {
                bool isSelected = _brokerName == broker;
                return GestureDetector(
                  onTap: () => setState(() => _brokerName = broker),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    decoration: BoxDecoration(
                      color: isSelected ? context.primary.withOpacity(0.1) : context.bgAlt,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: isSelected ? context.primary : context.divider, width: 2),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          width: 48,
                          height: 48,
                          decoration: BoxDecoration(
                            color: isSelected ? context.bg : context.bgAlt,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          alignment: Alignment.center,
                          child: Text(broker[0], style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: context.textDark)),
                        ),
                        const SizedBox(height: 8),
                        Text(broker, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: context.textDark)),
                      ],
                    ),
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 16),
          ElevatedButton(
            onPressed: null,
            style: ElevatedButton.styleFrom(
              backgroundColor: context.primary,
              foregroundColor: Colors.white,
              disabledBackgroundColor: context.divider,
              minimumSize: const Size(double.infinity, 56),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              elevation: 0,
            ),
            child: const Text('Coming Soon', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: Colors.grey)),
          ),
        ],
      ),
    );
  }
}
