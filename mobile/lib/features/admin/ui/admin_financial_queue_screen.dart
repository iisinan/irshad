import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:irshad_mobile/core/theme/app_theme.dart';
import '../providers/admin_provider.dart';

class AdminFinancialQueueScreen extends StatefulWidget {
  const AdminFinancialQueueScreen({super.key});

  @override
  State<AdminFinancialQueueScreen> createState() => _AdminFinancialQueueScreenState();
}

class _AdminFinancialQueueScreenState extends State<AdminFinancialQueueScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AdminProvider>().fetchFinancialQueue();
    });
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<AdminProvider>();

    return Scaffold(
      backgroundColor: context.bg,
      appBar: AppBar(
        title: Text('Financial Data Queue', style: TextStyle(fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
        backgroundColor: context.bg,
        elevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, color: context.textDark, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: provider.isLoading
          ? Center(child: CircularProgressIndicator(color: context.primary))
          : provider.financialQueue.isEmpty
              ? Center(child: Text('No pending financial data extractions.', style: TextStyle(color: context.textMuted)))
              : RefreshIndicator(
                  onRefresh: () => context.read<AdminProvider>().fetchFinancialQueue(),
                  child: ListView.separated(
                    padding: const EdgeInsets.all(20),
                    itemCount: provider.financialQueue.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 12),
                    itemBuilder: (context, index) {
                      final item = provider.financialQueue[index];
                      final company = item['company'] is Map ? Map<String, dynamic>.from(item['company']) : <String, dynamic>{};
                      final extracted = item['extracted_data'] is Map ? Map<String, dynamic>.from(item['extracted_data']) : <String, dynamic>{};
                      final id = (item['id'] as num).toInt();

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
                            Text(
                              '${company['symbol'] ?? 'N/A'} — ${company['name'] ?? ''}',
                              style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: context.textDark),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              'Period: ${extracted['reporting_period'] ?? '—'} ${extracted['financial_year'] ?? ''} · Debt: ${extracted['total_debt'] ?? '—'} · Cash: ${extracted['cash'] ?? '—'}',
                              style: TextStyle(fontSize: 12.5, color: context.textMuted),
                            ),
                            const SizedBox(height: 14),
                            Row(
                              children: [
                                Expanded(
                                  child: OutlinedButton(
                                    onPressed: () => context.read<AdminProvider>().rejectFinancialQueueItem(id),
                                    style: OutlinedButton.styleFrom(side: const BorderSide(color: Color(0xFFEF4444))),
                                    child: const Text('Reject', style: TextStyle(color: Color(0xFFEF4444))),
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: ElevatedButton(
                                    onPressed: () => context.read<AdminProvider>().approveFinancialQueueItem(id),
                                    style: ElevatedButton.styleFrom(backgroundColor: context.primary, foregroundColor: Colors.white, elevation: 0),
                                    child: const Text('Approve'),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      );
                    },
                  ),
                ),
    );
  }
}
