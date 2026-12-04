import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:irshad_mobile/core/theme/app_theme.dart';
import '../providers/admin_provider.dart';

class AdminComplianceScreen extends StatefulWidget {
  const AdminComplianceScreen({super.key});

  @override
  State<AdminComplianceScreen> createState() => _AdminComplianceScreenState();
}

class _AdminComplianceScreenState extends State<AdminComplianceScreen> with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  final TextEditingController _searchController = TextEditingController();
  bool _processing = false;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AdminProvider>().fetchComplianceQueue();
    });
  }

  @override
  void dispose() {
    _tabController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  Color _statusColor(String? status) {
    final s = (status ?? '').toLowerCase();
    if (s == 'halal' || s == 'approved') return const Color(0xFF10B981);
    if (s == 'non-compliant' || s == 'rejected') return const Color(0xFFEF4444);
    return const Color(0xFFF59E0B);
  }

  Future<void> _handleAction(int id, bool approve) async {
    setState(() => _processing = true);
    try {
      final provider = context.read<AdminProvider>();
      if (approve) {
        await provider.approveComplianceReview(id);
      } else {
        await provider.rejectComplianceReview(id);
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(approve ? 'Compliance review approved' : 'Compliance review rejected')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Action failed: $e')));
      }
    } finally {
      if (mounted) setState(() => _processing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<AdminProvider>();

    return Scaffold(
      backgroundColor: context.bg,
      appBar: AppBar(
        title: Text('Compliance Reviews', style: TextStyle(fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
        backgroundColor: context.bg,
        elevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, color: context.textDark, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        bottom: TabBar(
          controller: _tabController,
          labelColor: context.primary,
          unselectedLabelColor: context.textMuted,
          indicatorColor: context.primary,
          tabs: [
            Tab(text: 'Pending (${provider.complianceQueue.length})'),
            Tab(text: 'History (${provider.complianceHistory.length})'),
          ],
        ),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
            child: TextField(
              controller: _searchController,
              onSubmitted: (val) => context.read<AdminProvider>().fetchComplianceQueue(search: val),
              decoration: InputDecoration(
                hintText: 'Search symbol or company...',
                prefixIcon: const Icon(Icons.search_rounded),
                suffixIcon: IconButton(
                  icon: const Icon(Icons.refresh_rounded),
                  onPressed: () => context.read<AdminProvider>().fetchComplianceQueue(search: _searchController.text),
                ),
                filled: true,
                fillColor: context.bgAlt,
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
              ),
            ),
          ),
          Expanded(
            child: provider.isLoading
                ? Center(child: CircularProgressIndicator(color: context.primary))
                : TabBarView(
                    controller: _tabController,
                    children: [
                      _buildList(provider.complianceQueue, isPending: true),
                      _buildList(provider.complianceHistory, isPending: false),
                    ],
                  ),
          ),
        ],
      ),
    );
  }

  Widget _buildList(List<Map<String, dynamic>> items, {required bool isPending}) {
    if (items.isEmpty) {
      return Center(
        child: Text(
          isPending ? 'No pending compliance reviews.' : 'No review history yet.',
          style: TextStyle(color: context.textMuted, fontWeight: FontWeight.w600),
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: () => context.read<AdminProvider>().fetchComplianceQueue(search: _searchController.text),
      child: ListView.separated(
        padding: const EdgeInsets.all(20),
        itemCount: items.length,
        separatorBuilder: (_, __) => const SizedBox(height: 14),
        itemBuilder: (context, index) {
          final review = items[index];
          final company = review['company'] is Map ? Map<String, dynamic>.from(review['company']) : <String, dynamic>{};
          final symbol = (company['symbol'] ?? review['symbol'] ?? 'N/A').toString();
          final name = (company['name'] ?? '').toString();
          final oldStatus = (review['old_status'] ?? '—').toString();
          final newStatus = (review['new_status'] ?? '—').toString();
          final reason = (review['reason'] ?? '').toString();
          final id = (review['id'] as num?)?.toInt() ?? 0;

          return Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: context.bgAlt,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: context.divider),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(symbol, style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: context.textDark)),
                          if (name.isNotEmpty)
                            Text(name, style: TextStyle(fontSize: 12, color: context.textMuted)),
                        ],
                      ),
                    ),
                    _statusChip(oldStatus, _statusColor(oldStatus)),
                    const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 6),
                      child: Icon(Icons.arrow_forward_rounded, size: 16),
                    ),
                    _statusChip(newStatus, _statusColor(newStatus)),
                  ],
                ),
                if (reason.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Text(reason, style: TextStyle(fontSize: 12.5, color: context.textMuted, height: 1.45)),
                ],
                if (isPending && id > 0) ...[
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: _processing ? null : () => _handleAction(id, false),
                          icon: const Icon(Icons.close_rounded, size: 16, color: Color(0xFFEF4444)),
                          label: const Text('Reject', style: TextStyle(color: Color(0xFFEF4444), fontWeight: FontWeight.w700)),
                          style: OutlinedButton.styleFrom(
                            side: const BorderSide(color: Color(0xFFEF4444)),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: ElevatedButton.icon(
                          onPressed: _processing ? null : () => _handleAction(id, true),
                          icon: const Icon(Icons.check_rounded, size: 16),
                          label: const Text('Approve', style: TextStyle(fontWeight: FontWeight.w800)),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: context.primary,
                            foregroundColor: Colors.white,
                            elevation: 0,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _statusChip(String label, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        label.toUpperCase(),
        style: TextStyle(color: color, fontSize: 10.5, fontWeight: FontWeight.w800),
      ),
    );
  }
}
