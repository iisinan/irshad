import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:irshad_mobile/core/theme/app_theme.dart';
import '../providers/admin_provider.dart';

class AdminZakatSettingsScreen extends StatefulWidget {
  const AdminZakatSettingsScreen({super.key});

  @override
  State<AdminZakatSettingsScreen> createState() => _AdminZakatSettingsScreenState();
}

class _AdminZakatSettingsScreenState extends State<AdminZakatSettingsScreen> {
  final TextEditingController _exchangeRateController = TextEditingController();
  final TextEditingController _goldOverrideController = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      final provider = context.read<AdminProvider>();
      await provider.fetchZakatSettings();
      if (mounted) {
        _exchangeRateController.text = (provider.zakatSettings['zakat_exchange_rate'] ?? '1600').toString();
        _goldOverrideController.text = (provider.zakatSettings['zakat_gold_price_override'] ?? '').toString();
      }
    });
  }

  @override
  void dispose() {
    _exchangeRateController.dispose();
    _goldOverrideController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<AdminProvider>();
    return Scaffold(
      backgroundColor: context.bg,
      appBar: AppBar(
        title: Text('Zakat Settings', style: TextStyle(fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
        backgroundColor: context.bg,
        elevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, color: context.textDark, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('GLOBAL ZAKAT PARAMETERS', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: context.textMuted)),
            const SizedBox(height: 16),
            TextField(
              controller: _exchangeRateController,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(
                labelText: 'USD → NGN Exchange Rate (₦)',
                filled: true,
                fillColor: context.bgAlt,
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide(color: context.divider)),
                enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide(color: context.divider)),
              ),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _goldOverrideController,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(
                labelText: 'Gold Price per Gram Override (₦, optional)',
                hintText: 'Leave empty for live market price',
                filled: true,
                fillColor: context.bgAlt,
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide(color: context.divider)),
                enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide(color: context.divider)),
              ),
            ),
            const SizedBox(height: 32),
            SizedBox(
              width: double.infinity,
              height: 54,
              child: ElevatedButton(
                onPressed: provider.isLoading
                    ? null
                    : () async {
                        final messenger = ScaffoldMessenger.of(context);
                        final nav = Navigator.of(context);
                        try {
                          await context.read<AdminProvider>().saveZakatSettings(
                                _exchangeRateController.text.trim(),
                                _goldOverrideController.text.trim(),
                              );
                          if (mounted) {
                            messenger.showSnackBar(const SnackBar(content: Text('Zakat settings saved')));
                            nav.pop();
                          }
                        } catch (e) {
                          if (mounted) {
                            messenger.showSnackBar(SnackBar(content: Text('Failed to save: $e')));
                          }
                        }
                      },
                style: ElevatedButton.styleFrom(
                  backgroundColor: context.primary,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                  elevation: 0,
                ),
                child: provider.isLoading
                    ? const SizedBox(height: 22, width: 22, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 3))
                    : const Text('Save Settings', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
