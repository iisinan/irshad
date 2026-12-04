import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import '../../../core/api/api_service.dart';

class AdminProvider with ChangeNotifier {
  final ApiService _api = ApiService();

  bool _isLoading = false;
  bool get isLoading => _isLoading;

  List<Map<String, dynamic>> _users = [];
  List<Map<String, dynamic>> get users => _users;

  // Overview stats
  Map<String, dynamic> _overviewStats = {};
  Map<String, dynamic> get overviewStats => _overviewStats;

  // Compliance Reviews
  List<Map<String, dynamic>> _complianceQueue = [];
  List<Map<String, dynamic>> get complianceQueue => _complianceQueue;

  List<Map<String, dynamic>> _complianceHistory = [];
  List<Map<String, dynamic>> get complianceHistory => _complianceHistory;

  // Tickers & Alerts
  List<Map<String, dynamic>> _tickers = [];
  List<Map<String, dynamic>> get tickers => _tickers;

  List<Map<String, dynamic>> _alerts = [];
  List<Map<String, dynamic>> get alerts => _alerts;

  // Zakat Settings
  Map<String, dynamic> _zakatSettings = {
    'zakat_exchange_rate': '1600',
    'zakat_gold_price_override': '',
  };
  Map<String, dynamic> get zakatSettings => _zakatSettings;

  // Finances
  bool _isLoadingFinances = false;
  bool get isLoadingFinances => _isLoadingFinances;

  String? _financesError;
  String? get financesError => _financesError;

  Map<String, dynamic> _financesSummary = {};
  Map<String, dynamic> get financesSummary => _financesSummary;

  Map<String, dynamic> _financesCharts = {};
  Map<String, dynamic> get financesCharts => _financesCharts;

  List<Map<String, dynamic>> _financesTransactions = [];
  List<Map<String, dynamic>> get financesTransactions => _financesTransactions;

  int _financesPage = 1;
  int get financesPage => _financesPage;

  int _financesLastPage = 1;
  int get financesLastPage => _financesLastPage;

  // Inbox / Suggestions
  List<Map<String, dynamic>> _inboxConversations = [];
  List<Map<String, dynamic>> get inboxConversations => _inboxConversations;

  // Email Campaigns
  List<Map<String, dynamic>> _campaignAudiences = [];
  List<Map<String, dynamic>> get campaignAudiences => _campaignAudiences;

  List<Map<String, dynamic>> _campaigns = [];
  List<Map<String, dynamic>> get campaigns => _campaigns;

  // Thematic Baskets
  List<Map<String, dynamic>> _baskets = [];
  List<Map<String, dynamic>> get baskets => _baskets;

  // Resources
  List<Map<String, dynamic>> _resources = [];
  List<Map<String, dynamic>> get resources => _resources;

  // Landing Gallery
  List<Map<String, dynamic>> _galleryImages = [];
  List<Map<String, dynamic>> get galleryImages => _galleryImages;

  // Financial Data Review Queue
  List<Map<String, dynamic>> _financialQueue = [];
  List<Map<String, dynamic>> get financialQueue => _financialQueue;

  Future<void> fetchOverviewStats() async {
    _isLoading = true;
    notifyListeners();
    try {
      final response = await _api.get('admin/stats');
      if (response.data is Map) {
        _overviewStats = Map<String, dynamic>.from(response.data);
      }
    } catch (e) {
      debugPrint('Error fetching admin overview stats: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> fetchFinances({
    int page = 1,
    String search = '',
    String status = 'all',
    String type = 'all',
    String plan = 'all',
  }) async {
    _isLoadingFinances = true;
    _financesError = null;
    notifyListeners();
    try {
      final params = <String, dynamic>{'page': page, 'per_page': 20};
      if (search.trim().isNotEmpty) params['search'] = search.trim();
      if (status != 'all') params['status'] = status;
      if (type != 'all') params['type'] = type;
      if (plan != 'all') params['plan'] = plan;

      final response = await _api.get('admin/finances', queryParameters: params);
      final data = response.data as Map<String, dynamic>? ?? {};

      _financesSummary = Map<String, dynamic>.from(data['summary'] ?? {});
      _financesCharts = Map<String, dynamic>.from(data['charts'] ?? {});

      final pager = data['transactions'] as Map<String, dynamic>? ?? {};
      _financesPage = (pager['current_page'] as num?)?.toInt() ?? 1;
      _financesLastPage = (pager['last_page'] as num?)?.toInt() ?? 1;
      final rawList = pager['data'] as List? ?? [];
      _financesTransactions = rawList
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    } catch (e) {
      debugPrint('Error fetching admin finances: $e');
      _financesError = 'Unable to load payment records.';
    } finally {
      _isLoadingFinances = false;
      notifyListeners();
    }
  }

  Future<Map<String, dynamic>?> verifyFinanceTransaction(int id) async {
    try {
      final response = await _api.post('admin/finances/$id/verify', {});
      final data = response.data is Map ? Map<String, dynamic>.from(response.data) : <String, dynamic>{};
      return data;
    } catch (e) {
      debugPrint('Error verifying finance transaction $id: $e');
      rethrow;
    }
  }

  Future<void> fetchUsers() async {
    _isLoading = true;
    notifyListeners();
    try {
      final response = await _api.get('admin/users');
      final raw = response.data is Map ? (response.data['users'] ?? response.data['data'] ?? []) : [];
      _users = (raw as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    } catch (e) {
      debugPrint('Error fetching admin users: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  // ── Compliance Reviews ────────────────────────────────────────
  Future<void> fetchComplianceQueue({String search = ''}) async {
    _isLoading = true;
    notifyListeners();
    try {
      final params = <String, dynamic>{'per_page': 50};
      if (search.trim().isNotEmpty) params['search'] = search.trim();
      final responses = await Future.wait([
        _api.get('admin/compliance-reviews', queryParameters: params),
        _api.get('admin/compliance-reviews/history', queryParameters: params),
      ]);
      final pendingRaw = responses[0].data is Map ? (responses[0].data['data'] ?? []) : [];
      final historyRaw = responses[1].data is Map ? (responses[1].data['data'] ?? []) : [];
      _complianceQueue = (pendingRaw as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
      _complianceHistory = (historyRaw as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    } catch (e) {
      debugPrint('Error fetching compliance queue: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> approveComplianceReview(int id) async {
    await _api.post('admin/compliance-reviews/$id/approve', {});
    await fetchComplianceQueue();
  }

  Future<void> rejectComplianceReview(int id) async {
    await _api.post('admin/compliance-reviews/$id/reject', {});
    await fetchComplianceQueue();
  }

  // ── Tickers & Alerts ──────────────────────────────────────────
  Future<void> fetchTickersAndAlerts() async {
    _isLoading = true;
    notifyListeners();
    try {
      final responses = await Future.wait([
        _api.get('stocks/ngx', queryParameters: {'per_page': 500}),
        _api.get('admin/alerts'),
      ]);
      final stocksRaw = responses[0].data is Map ? (responses[0].data['data'] ?? []) : (responses[0].data is List ? responses[0].data : []);
      final alertsRaw = responses[1].data is Map ? (responses[1].data['data'] ?? responses[1].data['alerts'] ?? []) : (responses[1].data is List ? responses[1].data : []);
      _tickers = (stocksRaw as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
      _alerts = (alertsRaw as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    } catch (e) {
      debugPrint('Error fetching tickers & alerts: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> updateTickerStatus(String symbol, String status, String reason) async {
    await _api.put('stocks/$symbol/status', {'status': status, 'reason': reason});
    await fetchTickersAndAlerts();
  }

  Future<void> resolveAlert(int id) async {
    await _api.post('admin/alerts/$id/resolve', {});
    _alerts.removeWhere((a) => a['id'] == id);
    notifyListeners();
  }

  // ── Zakat Settings ────────────────────────────────────────────
  Future<void> fetchZakatSettings() async {
    _isLoading = true;
    notifyListeners();
    try {
      final response = await _api.get('settings');
      if (response.data is Map && response.data['data'] is Map) {
        _zakatSettings = {
          ..._zakatSettings,
          ...Map<String, dynamic>.from(response.data['data']),
        };
      }
    } catch (e) {
      debugPrint('Error fetching zakat settings: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> saveZakatSettings(String exchangeRate, String goldPriceOverride) async {
    _isLoading = true;
    notifyListeners();
    try {
      await _api.put('admin/settings', {
        'settings': {
          'zakat_exchange_rate': exchangeRate,
          'zakat_gold_price_override': goldPriceOverride,
        },
      });
      _zakatSettings = {
        'zakat_exchange_rate': exchangeRate,
        'zakat_gold_price_override': goldPriceOverride,
      };
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  // ── Inbox / Support Mail ──────────────────────────────────────
  Future<void> fetchInboxConversations() async {
    _isLoading = true;
    notifyListeners();
    try {
      final response = await _api.get('admin/suggestions');
      final raw = response.data is Map ? (response.data['data'] ?? []) : [];
      _inboxConversations = (raw as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    } catch (e) {
      debugPrint('Error fetching admin inbox: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> replyInboxMessage(int suggestionId, String reply) async {
    await _api.post('admin/suggestions/$suggestionId/reply', {'reply': reply});
    await fetchInboxConversations();
  }

  Future<void> markInboxRead(int suggestionId) async {
    await _api.put('admin/suggestions/$suggestionId/status', {'status': 'read'});
  }

  Future<void> deleteInboxMessage(int suggestionId) async {
    await _api.delete('admin/suggestions/$suggestionId');
  }

  // ── Email Broadcast Campaigns ─────────────────────────────────
  Future<void> fetchCampaignAudiences() async {
    _isLoading = true;
    notifyListeners();
    try {
      final response = await _api.get('admin/campaigns/audiences');
      final data = response.data is Map ? (response.data['data'] ?? {}) : {};
      if (data is Map) {
        final aud = data['audiences'] ?? [];
        final cmp = data['campaigns'] ?? [];
        _campaignAudiences = (aud as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        _campaigns = (cmp as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
      }
    } catch (e) {
      debugPrint('Error fetching campaign audiences: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<Map<String, dynamic>> sendCampaign(Map<String, dynamic> payload) async {
    final response = await _api.post('admin/campaigns/send', payload);
    await fetchCampaignAudiences();
    return response.data is Map ? Map<String, dynamic>.from(response.data) : <String, dynamic>{};
  }

  Future<void> sendTestCampaign(Map<String, dynamic> payload) async {
    await _api.post('admin/campaigns/test', payload);
  }

  // ── Thematic Baskets ──────────────────────────────────────────
  Future<void> fetchBaskets() async {
    _isLoading = true;
    notifyListeners();
    try {
      final response = await _api.get('admin/baskets');
      final raw = response.data is Map ? (response.data['data'] ?? []) : [];
      _baskets = (raw as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    } catch (e) {
      debugPrint('Error fetching admin baskets: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> createBasket(Map<String, dynamic> payload) async {
    await _api.post('admin/baskets', payload);
    await fetchBaskets();
  }

  Future<void> updateBasket(int id, Map<String, dynamic> payload) async {
    await _api.put('admin/baskets/$id', payload);
    await fetchBaskets();
  }

  Future<void> deleteBasket(int id) async {
    await _api.delete('admin/baskets/$id');
    _baskets.removeWhere((b) => b['id'] == id);
    notifyListeners();
  }

  Future<void> emailBasket(int id, Map<String, dynamic> payload) async {
    await _api.post('admin/baskets/$id/email', payload);
  }

  // ── Resources ─────────────────────────────────────────────────
  Future<void> fetchResources() async {
    _isLoading = true;
    notifyListeners();
    try {
      final response = await _api.get('resources');
      final raw = response.data is Map ? (response.data['data'] ?? []) : [];
      _resources = (raw as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    } catch (e) {
      debugPrint('Error fetching resources: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> createResource(FormData formData) async {
    await _api.post('resources', formData);
    await fetchResources();
  }

  Future<void> deleteResource(int id) async {
    await _api.delete('resources/$id');
    _resources.removeWhere((r) => r['id'] == id);
    notifyListeners();
  }

  // ── Landing Gallery ───────────────────────────────────────────
  Future<void> fetchGallery() async {
    _isLoading = true;
    notifyListeners();
    try {
      final response = await _api.get('admin/gallery');
      final raw = response.data is Map ? (response.data['data'] ?? []) : [];
      _galleryImages = (raw as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    } catch (e) {
      debugPrint('Error fetching gallery: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> uploadGalleryImage(FormData formData) async {
    await _api.post('admin/gallery', formData);
    await fetchGallery();
  }

  Future<void> updateGalleryImage(int id, Map<String, dynamic> payload) async {
    await _api.put('admin/gallery/$id', payload);
    await fetchGallery();
  }

  Future<void> deleteGalleryImage(int id) async {
    await _api.delete('admin/gallery/$id');
    _galleryImages.removeWhere((g) => g['id'] == id);
    notifyListeners();
  }

  // ── Financial Data Review Queue ───────────────────────────────
  Future<void> fetchFinancialQueue() async {
    _isLoading = true;
    notifyListeners();
    try {
      final response = await _api.get('admin/financial-review');
      final raw = response.data is Map ? (response.data['data'] ?? []) : [];
      _financialQueue = (raw as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    } catch (e) {
      debugPrint('Error fetching financial review queue: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> approveFinancialQueueItem(int id) async {
    await _api.post('admin/financial-review/$id/approve', {});
    _financialQueue.removeWhere((item) => item['id'] == id);
    notifyListeners();
  }

  Future<void> rejectFinancialQueueItem(int id) async {
    await _api.post('admin/financial-review/$id/reject', {});
    _financialQueue.removeWhere((item) => item['id'] == id);
    notifyListeners();
  }
}
