import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:irshad_mobile/core/theme/app_theme.dart';
import '../providers/admin_provider.dart';
import 'admin_baskets_screen.dart';
import 'admin_compliance_screen.dart';
import 'admin_finances_screen.dart';
import 'admin_financial_queue_screen.dart';
import 'admin_gallery_screen.dart';
import 'admin_inbox_screen.dart';
import 'admin_messaging_screen.dart';
import 'admin_resources_screen.dart';
import 'admin_tickers_screen.dart';
import 'admin_users_screen.dart';
import 'admin_zakat_settings_screen.dart';

class AdminDashboardScreen extends StatefulWidget {
  const AdminDashboardScreen({super.key});

  @override
  State<AdminDashboardScreen> createState() => _AdminDashboardScreenState();
}

class _AdminDashboardScreenState extends State<AdminDashboardScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AdminProvider>().fetchOverviewStats();
    });
  }

  @override
  Widget build(BuildContext context) {
    final stats = context.watch<AdminProvider>().overviewStats;
    final pendingReviews = (stats['pending_reviews'] as num?)?.toInt() ?? 0;

    return Scaffold(
      backgroundColor: context.bg,
      appBar: AppBar(
        title: Text('Admin Dashboard', style: TextStyle(fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
        backgroundColor: context.bg,
        elevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, color: context.textDark, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        actions: [
          IconButton(
            icon: Icon(Icons.refresh_rounded, color: context.primary),
            onPressed: () => context.read<AdminProvider>().fetchOverviewStats(),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => context.read<AdminProvider>().fetchOverviewStats(),
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(20.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  gradient: LinearGradient(colors: [context.primary, context.primary.withValues(alpha: 0.8)]),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Row(
                      children: [
                        Icon(Icons.shield_rounded, color: Colors.white, size: 36),
                        SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('Irshad Superadmin', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                              SizedBox(height: 2),
                              Text('Full parity mobile control center', style: TextStyle(color: Colors.white70, fontSize: 12.5)),
                            ],
                          ),
                        ),
                      ],
                    ),
                    if (stats.isNotEmpty) ...[
                      const SizedBox(height: 16),
                      Row(
                        children: [
                          _statPill('Stocks', '${stats['total_stocks'] ?? 0}'),
                          const SizedBox(width: 8),
                          _statPill('Halal', '${stats['halal_stocks'] ?? 0}'),
                          const SizedBox(width: 8),
                          _statPill('Reviews', '$pendingReviews'),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 24),
              Text('OPERATIONS & COMPLIANCE', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: context.textMuted, letterSpacing: 0.6)),
              const SizedBox(height: 12),
              _buildAdminCard(
                context,
                'Compliance Reviews',
                'Approve or reject Shariah status changes',
                Icons.fact_check_rounded,
                badge: pendingReviews > 0 ? '$pendingReviews' : null,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminComplianceScreen())),
              ),
              const SizedBox(height: 12),
              _buildAdminCard(
                context,
                'Alerts & Stocks',
                'Manage ticker compliance status & alerts',
                Icons.show_chart_rounded,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminTickersScreen())),
              ),
              const SizedBox(height: 12),
              _buildAdminCard(
                context,
                'Financial Data Queue',
                'Approve or reject scraped financial filings',
                Icons.inbox_rounded,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminFinancialQueueScreen())),
              ),
              const SizedBox(height: 12),
              _buildAdminCard(
                context,
                'Thematic Baskets',
                'Curate halal thematic stock baskets',
                Icons.layers_rounded,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminBasketsScreen())),
              ),
              const SizedBox(height: 22),
              Text('COMMUNITY & CONTENT', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: context.textMuted, letterSpacing: 0.6)),
              const SizedBox(height: 12),
              _buildAdminCard(
                context,
                'Inbox & Support',
                'Read and reply to user messages',
                Icons.mail_rounded,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminInboxScreen())),
              ),
              const SizedBox(height: 12),
              _buildAdminCard(
                context,
                'Send Messages',
                'Broadcast email & in-app announcements',
                Icons.send_rounded,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminMessagingScreen())),
              ),
              const SizedBox(height: 12),
              _buildAdminCard(
                context,
                'Resources',
                'Upload videos & PDF guides',
                Icons.menu_book_rounded,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminResourcesScreen())),
              ),
              const SizedBox(height: 12),
              _buildAdminCard(
                context,
                'Landing Gallery',
                'Upload slideshow photos for iirshad.com',
                Icons.photo_library_rounded,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminGalleryScreen())),
              ),
              const SizedBox(height: 22),
              Text('USERS, FINANCES & SETTINGS', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: context.textMuted, letterSpacing: 0.6)),
              const SizedBox(height: 12),
              _buildAdminCard(
                context,
                'Registered Users',
                'Manage users, roles, and plan overrides',
                Icons.people_alt_rounded,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminUsersScreen())),
              ),
              const SizedBox(height: 12),
              _buildAdminCard(
                context,
                'Finances',
                'Track subscription payments & reconciliations',
                Icons.account_balance_wallet_rounded,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminFinancesScreen())),
              ),
              const SizedBox(height: 12),
              _buildAdminCard(
                context,
                'Zakat Settings',
                'Configure exchange rate & gold price override',
                Icons.calculate_rounded,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminZakatSettingsScreen())),
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  Widget _statPill(String label, String value) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.16),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(value, style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w900)),
            Text(label, style: const TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w600)),
          ],
        ),
      ),
    );
  }

  Widget _buildAdminCard(
    BuildContext context,
    String title,
    String subtitle,
    IconData icon, {
    String? badge,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(15),
        decoration: BoxDecoration(
          color: context.bgAlt,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: context.divider),
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(11),
              decoration: BoxDecoration(color: context.primary.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(12)),
              child: Icon(icon, color: context.primary, size: 22),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800, color: context.textDark)),
                  const SizedBox(height: 2),
                  Text(subtitle, style: TextStyle(fontSize: 12.5, color: context.textMuted)),
                ],
              ),
            ),
            if (badge != null) ...[
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(color: const Color(0xFFEF4444), borderRadius: BorderRadius.circular(999)),
                child: Text(badge, style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w800)),
              ),
              const SizedBox(width: 8),
            ],
            Icon(Icons.arrow_forward_ios_rounded, color: context.textMuted, size: 15),
          ],
        ),
      ),
    );
  }
}
