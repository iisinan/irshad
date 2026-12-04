import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:irshad_mobile/core/theme/app_theme.dart';
import '../providers/admin_provider.dart';

class AdminTickersScreen extends StatefulWidget {
  const AdminTickersScreen({super.key});

  @override
  State<AdminTickersScreen> createState() => _AdminTickersScreenState();
}

class _AdminTickersScreenState extends State<AdminTickersScreen> with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  String _search = '';

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AdminProvider>().fetchTickersAndAlerts();
    });
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _showStatusDialog(Map<String, dynamic> ticker) async {
    final symbol = (ticker['symbol'] ?? '').toString();
    String selectedStatus = (ticker['current_status'] ?? 'halal').toString();
    final reasonCtrl = TextEditingController();

    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Update $symbol Status'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: ['halal', 'non-compliant', 'doubtful'].contains(selectedStatus) ? selectedStatus : 'doubtful',
                items: const [
                  DropdownMenuItem(value: 'halal', child: Text('Halal')),
                  DropdownMenuItem(value: 'non-compliant', child: Text('Non-Compliant')),
                  DropdownMenuItem(value: 'doubtful', child: Text('Doubtful')),
                ],
                onChanged: (v) => setDialogState(() => selectedStatus = v ?? 'doubtful'),
                decoration: const InputDecoration(labelText: 'Compliance Status'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: reasonCtrl,
                maxLines: 2,
                decoration: const InputDecoration(labelText: 'Reason / Note'),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            ElevatedButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );

    if (saved == true && mounted) {
      try {
        await context.read<AdminProvider>().updateTickerStatus(symbol, selectedStatus, reasonCtrl.text.trim());
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$symbol updated to $selectedStatus')));
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Failed to update: $e')));
        }
      }
    }
    reasonCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<AdminProvider>();
    final filteredTickers = provider.tickers.where((t) {
      if (_search.trim().isEmpty) return true;
      final q = _search.toLowerCase();
      return (t['symbol'] ?? '').toString().toLowerCase().contains(q) ||
          (t['name'] ?? '').toString().toLowerCase().contains(q);
    }).toList();

    return Scaffold(
      backgroundColor: context.bg,
      appBar: AppBar(
        title: Text('Alerts & Stocks', style: TextStyle(fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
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
            Tab(text: 'Stocks (${filteredTickers.length})'),
            Tab(text: 'Alerts (${provider.alerts.length})'),
          ],
        ),
      ),
      body: provider.isLoading
          ? Center(child: CircularProgressIndicator(color: context.primary))
          : TabBarView(
              controller: _tabController,
              children: [
                Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(20, 14, 20, 6),
                      child: TextField(
                        onChanged: (v) => setState(() => _search = v),
                        decoration: InputDecoration(
                          hintText: 'Filter by ticker or name...',
                          prefixIcon: const Icon(Icons.search_rounded),
                          filled: true,
                          fillColor: context.bgAlt,
                          border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                        ),
                      ),
                    ),
                    Expanded(
                      child: ListView.separated(
                        padding: const EdgeInsets.all(20),
                        itemCount: filteredTickers.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 12),
                        itemBuilder: (context, index) {
                          final ticker = filteredTickers[index];
                          final status = (ticker['current_status'] ?? 'doubtful').toString();
                          final color = status == 'halal'
                              ? const Color(0xFF10B981)
                              : (status == 'non-compliant' ? const Color(0xFFEF4444) : const Color(0xFFF59E0B));

                          return InkWell(
                            onTap: () => _showStatusDialog(ticker),
                            borderRadius: BorderRadius.circular(16),
                            child: Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: context.bgAlt,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(color: context.divider),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text((ticker['symbol'] ?? '').toString(), style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: context.textDark)),
                                        Text((ticker['name'] ?? '').toString(), maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: context.textMuted)),
                                      ],
                                    ),
                                  ),
                                  Text('₦${ticker['latest_price'] ?? 0}', style: TextStyle(fontWeight: FontWeight.w700, color: context.textDark)),
                                  const SizedBox(width: 10),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                    decoration: BoxDecoration(color: color.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(8)),
                                    child: Text(status.toUpperCase(), style: TextStyle(color: color, fontSize: 10.5, fontWeight: FontWeight.w800)),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                  ],
                ),
                provider.alerts.isEmpty
                    ? Center(child: Text('No active admin alerts.', style: TextStyle(color: context.textMuted)))
                    : ListView.separated(
                        padding: const EdgeInsets.all(20),
                        itemCount: provider.alerts.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 12),
                        itemBuilder: (context, index) {
                          final alert = provider.alerts[index];
                          final id = (alert['id'] as num?)?.toInt() ?? 0;
                          return Container(
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: context.bgAlt,
                              borderRadius: BorderRadius.circular(16),
                              border: Border.all(color: context.divider),
                            ),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text((alert['title'] ?? alert['symbol'] ?? 'Alert').toString(), style: TextStyle(fontWeight: FontWeight.w800, color: context.textDark)),
                                      if (alert['message'] != null)
                                        Text(alert['message'].toString(), style: TextStyle(fontSize: 12.5, color: context.textMuted)),
                                    ],
                                  ),
                                ),
                                TextButton(
                                  onPressed: id > 0 ? () => context.read<AdminProvider>().resolveAlert(id) : null,
                                  child: const Text('Resolve'),
                                ),
                              ],
                            ),
                          );
                        },
                      ),
              ],
            ),
    );
  }
}
