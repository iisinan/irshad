import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:irshad_mobile/core/theme/app_theme.dart';
import '../providers/admin_provider.dart';

class AdminMessagingScreen extends StatefulWidget {
  const AdminMessagingScreen({super.key});

  @override
  State<AdminMessagingScreen> createState() => _AdminMessagingScreenState();
}

class _AdminMessagingScreenState extends State<AdminMessagingScreen> {
  final _subjectCtrl = TextEditingController();
  final _bodyCtrl = TextEditingController();
  final _customEmailsCtrl = TextEditingController();
  final _ctaLabelCtrl = TextEditingController();
  final _ctaUrlCtrl = TextEditingController();
  final _testEmailCtrl = TextEditingController();

  String _recipientGroup = 'all_verified';
  bool _alsoInApp = false;
  bool _sending = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AdminProvider>().fetchCampaignAudiences();
    });
  }

  @override
  void dispose() {
    _subjectCtrl.dispose();
    _bodyCtrl.dispose();
    _customEmailsCtrl.dispose();
    _ctaLabelCtrl.dispose();
    _ctaUrlCtrl.dispose();
    _testEmailCtrl.dispose();
    super.dispose();
  }

  Future<void> _sendBroadcast() async {
    if (_subjectCtrl.text.trim().isEmpty || _bodyCtrl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Subject and body are required')));
      return;
    }
    setState(() => _sending = true);
    try {
      final res = await context.read<AdminProvider>().sendCampaign({
        'subject': _subjectCtrl.text.trim(),
        'body': _bodyCtrl.text.trim(),
        'recipient_group': _recipientGroup,
        if (_recipientGroup == 'custom') 'custom_emails': _customEmailsCtrl.text.trim(),
        if (_ctaLabelCtrl.text.trim().isNotEmpty) 'cta_label': _ctaLabelCtrl.text.trim(),
        if (_ctaUrlCtrl.text.trim().isNotEmpty) 'cta_url': _ctaUrlCtrl.text.trim(),
        'also_notify_in_app': _alsoInApp,
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text((res['message'] ?? 'Broadcast sent').toString())));
        _subjectCtrl.clear();
        _bodyCtrl.clear();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Failed to send: $e')));
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _sendTest() async {
    if (_testEmailCtrl.text.trim().isEmpty || _subjectCtrl.text.trim().isEmpty || _bodyCtrl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Enter test email, subject, and body')));
      return;
    }
    setState(() => _sending = true);
    try {
      await context.read<AdminProvider>().sendTestCampaign({
        'test_email': _testEmailCtrl.text.trim(),
        'subject': _subjectCtrl.text.trim(),
        'body': _bodyCtrl.text.trim(),
        if (_ctaLabelCtrl.text.trim().isNotEmpty) 'cta_label': _ctaLabelCtrl.text.trim(),
        if (_ctaUrlCtrl.text.trim().isNotEmpty) 'cta_url': _ctaUrlCtrl.text.trim(),
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Test email sent')));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Test failed: $e')));
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<AdminProvider>();
    final audiences = provider.campaignAudiences;

    return Scaffold(
      backgroundColor: context.bg,
      appBar: AppBar(
        title: Text('Send Messages', style: TextStyle(fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
        backgroundColor: context.bg,
        elevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, color: context.textDark, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            DropdownButtonFormField<String>(
              initialValue: audiences.any((a) => a['key'] == _recipientGroup)
                  ? _recipientGroup
                  : (audiences.isNotEmpty ? audiences.first['key']?.toString() : null),
              items: audiences.map((a) {
                final key = (a['key'] ?? '').toString();
                final label = (a['label'] ?? key).toString();
                final count = a['count'];
                return DropdownMenuItem(
                  value: key,
                  child: Text(count != null ? '$label ($count)' : label),
                );
              }).toList(),
              onChanged: (v) => setState(() => _recipientGroup = v ?? 'all_verified'),
              decoration: InputDecoration(
                labelText: 'Audience',
                filled: true,
                fillColor: context.bgAlt,
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
              ),
            ),
            if (_recipientGroup == 'custom') ...[
              const SizedBox(height: 12),
              TextField(
                controller: _customEmailsCtrl,
                maxLines: 2,
                decoration: InputDecoration(
                  labelText: 'Custom Emails (comma-separated)',
                  filled: true,
                  fillColor: context.bgAlt,
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                ),
              ),
            ],
            const SizedBox(height: 12),
            TextField(
              controller: _subjectCtrl,
              decoration: InputDecoration(
                labelText: 'Subject',
                filled: true,
                fillColor: context.bgAlt,
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _bodyCtrl,
              maxLines: 5,
              decoration: InputDecoration(
                labelText: 'Message Body',
                filled: true,
                fillColor: context.bgAlt,
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _ctaLabelCtrl,
                    decoration: InputDecoration(
                      labelText: 'CTA Label (optional)',
                      filled: true,
                      fillColor: context.bgAlt,
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    controller: _ctaUrlCtrl,
                    decoration: InputDecoration(
                      labelText: 'CTA URL (optional)',
                      filled: true,
                      fillColor: context.bgAlt,
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                    ),
                  ),
                ),
              ],
            ),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Also send in-app inbox notification', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
              value: _alsoInApp,
              onChanged: (v) => setState(() => _alsoInApp = v),
            ),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _testEmailCtrl,
                    decoration: InputDecoration(
                      hintText: 'test@example.com',
                      filled: true,
                      fillColor: context.bgAlt,
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                OutlinedButton(
                  onPressed: _sending ? null : _sendTest,
                  child: const Text('Send Test'),
                ),
              ],
            ),
            const SizedBox(height: 18),
            SizedBox(
              width: double.infinity,
              height: 52,
              child: ElevatedButton.icon(
                onPressed: _sending ? null : _sendBroadcast,
                icon: const Icon(Icons.send_rounded),
                label: Text(_sending ? 'Sending...' : 'Send Broadcast', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                style: ElevatedButton.styleFrom(
                  backgroundColor: context.primary,
                  foregroundColor: Colors.white,
                  elevation: 0,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
              ),
            ),
            if (provider.campaigns.isNotEmpty) ...[
              const SizedBox(height: 28),
              Text('RECENT CAMPAIGNS', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: context.textMuted)),
              const SizedBox(height: 10),
              ...provider.campaigns.take(10).map((c) => Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: context.bgAlt,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: context.divider),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text((c['subject'] ?? '').toString(), style: TextStyle(fontWeight: FontWeight.w800, color: context.textDark)),
                        const SizedBox(height: 4),
                        Text(
                          'Group: ${c['recipient_group']} · Sent: ${c['sent_count'] ?? 0} · Failed: ${c['failed_count'] ?? 0}',
                          style: TextStyle(fontSize: 12, color: context.textMuted),
                        ),
                      ],
                    ),
                  )),
            ],
          ],
        ),
      ),
    );
  }
}
