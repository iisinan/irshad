import 'package:dio/dio.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:irshad_mobile/core/theme/app_theme.dart';
import '../providers/admin_provider.dart';

class AdminResourcesScreen extends StatefulWidget {
  const AdminResourcesScreen({super.key});

  @override
  State<AdminResourcesScreen> createState() => _AdminResourcesScreenState();
}

class _AdminResourcesScreenState extends State<AdminResourcesScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AdminProvider>().fetchResources();
    });
  }

  Future<void> _openCreateDialog() async {
    final titleCtrl = TextEditingController();
    final scholarCtrl = TextEditingController(text: 'Irshad');
    final categoryCtrl = TextEditingController(text: 'Investment Literacy');
    final urlCtrl = TextEditingController();
    String type = 'video';
    String? pickedPath;
    String? pickedName;

    final submit = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Add Resource'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(controller: titleCtrl, decoration: const InputDecoration(labelText: 'Title *')),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: type,
                  items: const [
                    DropdownMenuItem(value: 'video', child: Text('Video')),
                    DropdownMenuItem(value: 'document', child: Text('Document (PDF)')),
                  ],
                  onChanged: (v) => setDialogState(() => type = v ?? 'video'),
                  decoration: const InputDecoration(labelText: 'Type'),
                ),
                const SizedBox(height: 8),
                TextField(controller: scholarCtrl, decoration: const InputDecoration(labelText: 'Author / Scholar')),
                const SizedBox(height: 8),
                TextField(controller: categoryCtrl, decoration: const InputDecoration(labelText: 'Category')),
                const SizedBox(height: 8),
                TextField(controller: urlCtrl, decoration: const InputDecoration(labelText: 'External URL (or upload file below)')),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: () async {
                    final result = await FilePicker.pickFiles(
                      type: FileType.custom,
                      allowedExtensions: ['mp4', 'mov', 'webm', 'pdf', 'doc', 'docx'],
                    );
                    if (result.isNotEmpty && result.first.path != null) {
                      setDialogState(() {
                        pickedPath = result.first.path;
                        pickedName = result.first.name;
                      });
                    }
                  },
                  icon: const Icon(Icons.upload_file_rounded),
                  label: Text(pickedName ?? 'Pick Video / PDF File'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Upload')),
          ],
        ),
      ),
    );

    if (submit == true && mounted) {
      if (titleCtrl.text.trim().isEmpty || (pickedPath == null && urlCtrl.text.trim().isEmpty)) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Title and either a file or URL are required')));
      } else {
        try {
          final map = <String, dynamic>{
            'title': titleCtrl.text.trim(),
            'type': type,
            'scholar': scholarCtrl.text.trim(),
            'category': categoryCtrl.text.trim(),
          };
          if (pickedPath != null) {
            map['file'] = await MultipartFile.fromFile(pickedPath!, filename: pickedName);
          } else {
            map['url'] = urlCtrl.text.trim();
          }
          await context.read<AdminProvider>().createResource(FormData.fromMap(map));
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Resource added')));
          }
        } catch (e) {
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Upload failed: $e')));
          }
        }
      }
    }
    titleCtrl.dispose();
    scholarCtrl.dispose();
    categoryCtrl.dispose();
    urlCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<AdminProvider>();

    return Scaffold(
      backgroundColor: context.bg,
      appBar: AppBar(
        title: Text('Resources', style: TextStyle(fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
        backgroundColor: context.bg,
        elevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, color: context.textDark, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        actions: [
          IconButton(icon: Icon(Icons.add_rounded, color: context.primary), onPressed: _openCreateDialog),
        ],
      ),
      body: provider.isLoading
          ? Center(child: CircularProgressIndicator(color: context.primary))
          : provider.resources.isEmpty
              ? Center(child: Text('No resources uploaded yet.', style: TextStyle(color: context.textMuted)))
              : ListView.separated(
                  padding: const EdgeInsets.all(20),
                  itemCount: provider.resources.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 12),
                  itemBuilder: (context, index) {
                    final res = provider.resources[index];
                    final id = (res['id'] as num).toInt();
                    final isVideo = (res['type'] ?? '').toString().toLowerCase() == 'video';
                    return Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: context.bgAlt,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: context.divider),
                      ),
                      child: Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(color: context.primary.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(12)),
                            child: Icon(isVideo ? Icons.videocam_rounded : Icons.description_rounded, color: context.primary),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text((res['title'] ?? '').toString(), style: TextStyle(fontWeight: FontWeight.w800, color: context.textDark)),
                                Text('${res['category'] ?? ''} · ${res['scholar'] ?? 'Irshad'}', style: TextStyle(fontSize: 12, color: context.textMuted)),
                              ],
                            ),
                          ),
                          IconButton(
                            icon: const Icon(Icons.delete_outline, color: Color(0xFFEF4444)),
                            onPressed: () => context.read<AdminProvider>().deleteResource(id),
                          ),
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}
