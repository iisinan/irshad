import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import 'package:irshad_mobile/core/theme/app_theme.dart';
import '../providers/admin_provider.dart';

class AdminGalleryScreen extends StatefulWidget {
  const AdminGalleryScreen({super.key});

  @override
  State<AdminGalleryScreen> createState() => _AdminGalleryScreenState();
}

class _AdminGalleryScreenState extends State<AdminGalleryScreen> {
  final ImagePicker _picker = ImagePicker();
  bool _uploading = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AdminProvider>().fetchGallery();
    });
  }

  Future<void> _pickAndUpload() async {
    final XFile? picked = await _picker.pickImage(source: ImageSource.gallery, imageQuality: 88);
    if (picked == null || !mounted) return;

    final titleCtrl = TextEditingController();
    final captionCtrl = TextEditingController();
    final badgeCtrl = TextEditingController(text: 'Highlights');

    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Slide Details'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: titleCtrl, decoration: const InputDecoration(labelText: 'Title (optional)')),
              const SizedBox(height: 8),
              TextField(controller: badgeCtrl, decoration: const InputDecoration(labelText: 'Badge (optional)')),
              const SizedBox(height: 8),
              TextField(controller: captionCtrl, maxLines: 2, decoration: const InputDecoration(labelText: 'Caption (optional)')),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Upload')),
        ],
      ),
    );

    if (confirm == true && mounted) {
      setState(() => _uploading = true);
      try {
        final formData = FormData.fromMap({
          'image': await MultipartFile.fromFile(picked.path, filename: picked.name),
          if (titleCtrl.text.trim().isNotEmpty) 'title': titleCtrl.text.trim(),
          if (badgeCtrl.text.trim().isNotEmpty) 'badge': badgeCtrl.text.trim(),
          if (captionCtrl.text.trim().isNotEmpty) 'caption': captionCtrl.text.trim(),
          'is_active': '1',
        });
        await context.read<AdminProvider>().uploadGalleryImage(formData);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Picture added to Landing Gallery')));
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Upload failed: $e')));
        }
      } finally {
        if (mounted) setState(() => _uploading = false);
      }
    }

    titleCtrl.dispose();
    captionCtrl.dispose();
    badgeCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<AdminProvider>();

    return Scaffold(
      backgroundColor: context.bg,
      appBar: AppBar(
        title: Text('Landing Gallery', style: TextStyle(fontWeight: FontWeight.w900, color: context.textDark, letterSpacing: -0.5)),
        backgroundColor: context.bg,
        elevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, color: context.textDark, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        actions: [
          IconButton(
            icon: _uploading
                ? SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: context.primary))
                : Icon(Icons.add_photo_alternate_rounded, color: context.primary),
            onPressed: _uploading ? null : _pickAndUpload,
          ),
        ],
      ),
      body: provider.isLoading
          ? Center(child: CircularProgressIndicator(color: context.primary))
          : provider.galleryImages.isEmpty
              ? Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.photo_library_outlined, size: 42, color: context.textMuted),
                      const SizedBox(height: 10),
                      Text('No landing gallery slides yet.', style: TextStyle(color: context.textMuted)),
                      const SizedBox(height: 14),
                      ElevatedButton.icon(
                        onPressed: _uploading ? null : _pickAndUpload,
                        icon: const Icon(Icons.add_photo_alternate_rounded),
                        label: const Text('Upload Picture'),
                      ),
                    ],
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(20),
                  itemCount: provider.galleryImages.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 14),
                  itemBuilder: (context, index) {
                    final item = provider.galleryImages[index];
                    final id = (item['id'] as num).toInt();
                    final isActive = item['is_active'] == true;

                    return Container(
                      clipBehavior: Clip.hardEdge,
                      decoration: BoxDecoration(
                        color: context.bgAlt,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: context.divider),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if ((item['image_url'] ?? '').toString().isNotEmpty)
                            Image.network(
                              item['image_url'].toString(),
                              height: 170,
                              width: double.infinity,
                              fit: BoxFit.cover,
                            ),
                          Padding(
                            padding: const EdgeInsets.all(14),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text((item['title'] ?? 'Untitled Slide').toString(), style: TextStyle(fontWeight: FontWeight.w800, color: context.textDark)),
                                      if ((item['caption'] ?? '').toString().isNotEmpty)
                                        Text(item['caption'].toString(), maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: context.textMuted)),
                                    ],
                                  ),
                                ),
                                IconButton(
                                  icon: Icon(isActive ? Icons.visibility_rounded : Icons.visibility_off_rounded, color: isActive ? context.primary : context.textMuted),
                                  onPressed: () => context.read<AdminProvider>().updateGalleryImage(id, {'is_active': !isActive}),
                                ),
                                IconButton(
                                  icon: const Icon(Icons.delete_outline, color: Color(0xFFEF4444)),
                                  onPressed: () => context.read<AdminProvider>().deleteGalleryImage(id),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}
