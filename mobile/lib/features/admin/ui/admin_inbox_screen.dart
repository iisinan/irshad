import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:irshad_mobile/core/theme/app_theme.dart';
import '../providers/admin_provider.dart';

class AdminInboxScreen extends StatefulWidget {
  const AdminInboxScreen({super.key});

  @override
  State<AdminInboxScreen> createState() => _AdminInboxScreenState();
}

class _AdminInboxScreenState extends State<AdminInboxScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AdminProvider>().fetchInboxConversations();
    });
  }

  void _openConversation(Map<String, dynamic> conv) {
    final user = conv['user'] is Map ? Map<String, dynamic>.from(conv['user']) : <String, dynamic>{};
    final messages = (conv['messages'] as List?)?.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList() ?? [];
    final replyController = TextEditingController();

    for (final m in messages) {
      if (m['status'] == 'unread' && m['is_admin_reply'] != true && m['id'] != null) {
        context.read<AdminProvider>().markInboxRead((m['id'] as num).toInt());
      }
    }

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom),
        child: Container(
          height: MediaQuery.of(ctx).size.height * 0.78,
          decoration: BoxDecoration(
            color: context.bg,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          ),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 18, 12, 12),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text((user['name'] ?? 'User').toString(), style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: context.textDark)),
                          Text((user['email'] ?? '').toString(), style: TextStyle(fontSize: 12, color: context.textMuted)),
                        ],
                      ),
                    ),
                    IconButton(icon: const Icon(Icons.close_rounded), onPressed: () => Navigator.pop(ctx)),
                  ],
                ),
              ),
              const Divider(height: 1),
              Expanded(
                child: ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: messages.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (_, i) {
                    final m = messages[i];
                    final isAdmin = m['is_admin_reply'] == true;
                    return Align(
                      alignment: isAdmin ? Alignment.centerRight : Alignment.centerLeft,
                      child: Container(
                        constraints: BoxConstraints(maxWidth: MediaQuery.of(ctx).size.width * 0.78),
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        decoration: BoxDecoration(
                          color: isAdmin ? context.primary : context.bgAlt,
                          borderRadius: BorderRadius.circular(14),
                          border: isAdmin ? null : Border.all(color: context.divider),
                        ),
                        child: Text(
                          (m['message'] ?? '').toString(),
                          style: TextStyle(
                            color: isAdmin ? Colors.white : context.textDark,
                            fontSize: 13.5,
                            height: 1.4,
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
                child: Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: replyController,
                        decoration: InputDecoration(
                          hintText: 'Write a reply...',
                          filled: true,
                          fillColor: context.bgAlt,
                          border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    IconButton.filled(
                      onPressed: () async {
                        final text = replyController.text.trim();
                        if (text.isEmpty) return;
                        final lastUserMsg = messages.lastWhere(
                          (m) => m['is_admin_reply'] != true,
                          orElse: () => messages.last,
                        );
                        final id = (lastUserMsg['id'] as num?)?.toInt();
                        if (id == null) return;
                        final nav = Navigator.of(ctx);
                        final messenger = ScaffoldMessenger.of(context);
                        await context.read<AdminProvider>().replyInboxMessage(id, text);
                        if (mounted) {
                          nav.pop();
                          messenger.showSnackBar(const SnackBar(content: Text('Reply sent')));
                        }
                      },
                      icon: const Icon(Icons.send_rounded),
                      style: IconButton.styleFrom(backgroundColor: context.primary, foregroundColor: Colors.white),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<AdminProvider>();

    return Scaffold(
      backgroundColor: context.bg,
      appBar: AppBar(
        title: Text('Inbox & Support', style: TextStyle(fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
        backgroundColor: context.bg,
        elevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, color: context.textDark, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: provider.isLoading
          ? Center(child: CircularProgressIndicator(color: context.primary))
          : provider.inboxConversations.isEmpty
              ? Center(child: Text('Inbox is empty.', style: TextStyle(color: context.textMuted)))
              : RefreshIndicator(
                  onRefresh: () => context.read<AdminProvider>().fetchInboxConversations(),
                  child: ListView.separated(
                    padding: const EdgeInsets.all(20),
                    itemCount: provider.inboxConversations.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 12),
                    itemBuilder: (context, index) {
                      final conv = provider.inboxConversations[index];
                      final user = conv['user'] is Map ? Map<String, dynamic>.from(conv['user']) : <String, dynamic>{};
                      final hasUnread = conv['has_unread'] == true;
                      final messages = (conv['messages'] as List?) ?? [];
                      final lastMsg = messages.isNotEmpty && messages.last is Map ? (messages.last['message'] ?? '').toString() : '';

                      return InkWell(
                        onTap: () => _openConversation(conv),
                        borderRadius: BorderRadius.circular(16),
                        child: Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: context.bgAlt,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: hasUnread ? context.primary : context.divider),
                          ),
                          child: Row(
                            children: [
                              CircleAvatar(
                                backgroundColor: context.primary.withValues(alpha: 0.14),
                                child: Text(
                                  (user['name'] ?? 'U').toString().substring(0, 1).toUpperCase(),
                                  style: TextStyle(color: context.primary, fontWeight: FontWeight.w900),
                                ),
                              ),
                              const SizedBox(width: 14),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Expanded(
                                          child: Text((user['name'] ?? 'User').toString(), style: TextStyle(fontWeight: FontWeight.w800, color: context.textDark)),
                                        ),
                                        if (hasUnread)
                                          Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                            decoration: BoxDecoration(color: context.primary, borderRadius: BorderRadius.circular(999)),
                                            child: const Text('NEW', style: TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800)),
                                          ),
                                      ],
                                    ),
                                    const SizedBox(height: 3),
                                    Text(lastMsg, maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, color: context.textMuted)),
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
    );
  }
}
