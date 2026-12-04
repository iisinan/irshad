import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:irshad_mobile/core/theme/app_theme.dart';
import '../providers/admin_provider.dart';

class AdminBasketsScreen extends StatefulWidget {
  const AdminBasketsScreen({super.key});

  @override
  State<AdminBasketsScreen> createState() => _AdminBasketsScreenState();
}

class _AdminBasketsScreenState extends State<AdminBasketsScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AdminProvider>().fetchBaskets();
    });
  }

  Future<void> _openBasketForm({Map<String, dynamic>? existing}) async {
    final nameCtrl = TextEditingController(text: (existing?['name'] ?? '').toString());
    final taglineCtrl = TextEditingController(text: (existing?['tagline'] ?? '').toString());
    final descCtrl = TextEditingController(text: (existing?['description'] ?? '').toString());
    final categoryCtrl = TextEditingController(text: (existing?['category'] ?? 'Thematic').toString());
    final symbolsList = (existing?['symbols'] as List?)?.map((e) => e.toString()).join(', ') ?? '';
    final symbolsCtrl = TextEditingController(text: symbolsList);
    String minTier = (existing?['min_tier'] ?? 'pro').toString();

    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text(existing == null ? 'Create Thematic Basket' : 'Edit Basket'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Basket Name *')),
                const SizedBox(height: 8),
                TextField(controller: taglineCtrl, decoration: const InputDecoration(labelText: 'Tagline')),
                const SizedBox(height: 8),
                TextField(controller: categoryCtrl, decoration: const InputDecoration(labelText: 'Category')),
                const SizedBox(height: 8),
                TextField(
                  controller: symbolsCtrl,
                  decoration: const InputDecoration(labelText: 'Tickers (comma-separated) *', hintText: 'DANGCEM, MTNN, SEPLAT'),
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: minTier == 'max' ? 'max' : 'pro',
                  items: const [
                    DropdownMenuItem(value: 'pro', child: Text('Rawdah (Pro)')),
                    DropdownMenuItem(value: 'max', child: Text('Noor (Max)')),
                  ],
                  onChanged: (v) => setDialogState(() => minTier = v ?? 'pro'),
                  decoration: const InputDecoration(labelText: 'Minimum Tier'),
                ),
                const SizedBox(height: 8),
                TextField(controller: descCtrl, maxLines: 2, decoration: const InputDecoration(labelText: 'Description')),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Save')),
          ],
        ),
      ),
    );

    if (saved == true && mounted) {
      final symbols = symbolsCtrl.text.split(',').map((s) => s.trim().toUpperCase()).where((s) => s.isNotEmpty).toList();
      if (nameCtrl.text.trim().isEmpty || symbols.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Name and at least one ticker are required')));
      } else {
        final payload = {
          'name': nameCtrl.text.trim(),
          'tagline': taglineCtrl.text.trim(),
          'description': descCtrl.text.trim(),
          'category': categoryCtrl.text.trim(),
          'min_tier': minTier,
          'symbols': symbols,
        };
        try {
          if (existing == null) {
            await context.read<AdminProvider>().createBasket(payload);
          } else {
            await context.read<AdminProvider>().updateBasket((existing['id'] as num).toInt(), payload);
          }
        } catch (e) {
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Save failed: $e')));
          }
        }
      }
    }
    nameCtrl.dispose();
    taglineCtrl.dispose();
    descCtrl.dispose();
    categoryCtrl.dispose();
    symbolsCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<AdminProvider>();

    return Scaffold(
      backgroundColor: context.bg,
      appBar: AppBar(
        title: Text('Thematic Baskets', style: TextStyle(fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
        backgroundColor: context.bg,
        elevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, color: context.textDark, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        actions: [
          IconButton(icon: Icon(Icons.add_rounded, color: context.primary), onPressed: () => _openBasketForm()),
        ],
      ),
      body: provider.isLoading
          ? Center(child: CircularProgressIndicator(color: context.primary))
          : provider.baskets.isEmpty
              ? Center(child: Text('No curated baskets yet.', style: TextStyle(color: context.textMuted)))
              : ListView.separated(
                  padding: const EdgeInsets.all(20),
                  itemCount: provider.baskets.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 12),
                  itemBuilder: (context, index) {
                    final basket = provider.baskets[index];
                    final id = (basket['id'] as num).toInt();
                    final symbols = (basket['symbols'] as List?)?.join(', ') ?? '';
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
                                child: Text((basket['name'] ?? '').toString(), style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: context.textDark)),
                              ),
                              IconButton(
                                icon: const Icon(Icons.edit_outlined, size: 18),
                                onPressed: () => _openBasketForm(existing: basket),
                              ),
                              IconButton(
                                icon: const Icon(Icons.delete_outline, size: 18, color: Color(0xFFEF4444)),
                                onPressed: () => context.read<AdminProvider>().deleteBasket(id),
                              ),
                            ],
                          ),
                          if ((basket['tagline'] ?? '').toString().isNotEmpty)
                            Text(basket['tagline'].toString(), style: TextStyle(fontSize: 12.5, color: context.textMuted)),
                          const SizedBox(height: 8),
                          Text('Tickers: $symbols', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: context.primary)),
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}
