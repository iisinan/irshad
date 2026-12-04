import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:hive/hive.dart';
import 'dart:async';
import 'dart:convert';
import 'package:dio/dio.dart';
import '../../../../core/api/api_service.dart';
import '../../../../core/utils/market_hours.dart';

class PortfolioProvider extends ChangeNotifier with WidgetsBindingObserver {
  bool _isLoading = false;
  Timer? _pollingTimer;
  bool _isAppActive = true;
  String? _error;
  bool _isGuest = false;
  bool _lastErrorUpgradeRequired = false;
  String? _lastUpgradeTier;
  
  Map<String, dynamic> _summary = {
    'total_balance': 0.0,
    'purification_due': 0.0,
    'health_percentage': 100.0,
  };
  List<dynamic> _holdings = [];
  List<dynamic> _purifications = [];

  bool get isLoading => _isLoading;
  String? get error => _error;
  bool get isGuest => _isGuest;
  bool get lastErrorUpgradeRequired => _lastErrorUpgradeRequired;
  String? get lastUpgradeTier => _lastUpgradeTier;
  Map<String, dynamic> get summary => _summary;
  List<dynamic> get holdings => _holdings;
  List<dynamic> get purifications => _purifications;

  Future<void> _clearCache() async {
    try {
      final box = await Hive.openBox('portfolioBox');
      await box.delete('portfolio_data');
    } catch (_) {}
  }

  void _setErrorFromException(Object e, String fallback) {
    _lastErrorUpgradeRequired = false;
    _lastUpgradeTier = null;
    if (e is DioException) {
      final resData = e.response?.data;
      if (e.response?.statusCode == 403 && resData is Map && resData['upgrade_required'] == true) {
        _lastErrorUpgradeRequired = true;
        _lastUpgradeTier = resData['required_tier']?.toString();
      }
      _error = (resData is Map ? resData['message']?.toString() : null) ?? e.message ?? fallback;
    } else {
      _error = fallback;
    }
  }

  PortfolioProvider() {
    WidgetsBinding.instance.addObserver(this);
    fetchPortfolio();
    _startLivePolling();
  }

  void _startLivePolling() {
    _pollingTimer?.cancel();
    _pollingTimer = Timer.periodic(const Duration(seconds: 60), (_) {
      if (_isAppActive && !_isGuest && MarketHours.isNgxOpen()) {
        fetchPortfolio(silent: true);
      }
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _isAppActive = state == AppLifecycleState.resumed;
    if (_isAppActive && !_isGuest && MarketHours.isNgxOpen()) {
      fetchPortfolio(silent: true);
    }
  }

  @override
  void dispose() {
    _pollingTimer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  Future<void> fetchPortfolio({bool silent = false}) async {
    const storage = FlutterSecureStorage(
      aOptions: AndroidOptions(encryptedSharedPreferences: true),
      iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
    );
    final token = await storage.read(key: 'access_token');
    
    if (token == null) {
      _isGuest = true;
      _isLoading = false;
      notifyListeners();
      return;
    }

    if (!silent) {
      _isLoading = true;
      _error = null;
    }
    _isGuest = false;
    
    // 1. Load instantly from cache
    if (!silent) {
      try {
        final box = await Hive.openBox('portfolioBox');
        final cachedStr = box.get('portfolio_data');
        if (cachedStr != null) {
          final Map<String, dynamic> cached = jsonDecode(cachedStr);
          final int expiry = cached['expiry'] ?? 0;
          if (DateTime.now().millisecondsSinceEpoch < expiry) {
            final data = cached['data'];
            _summary = Map<String, dynamic>.from(data['summary'] ?? {});
            _holdings = List<dynamic>.from(data['holdings'] ?? []);
            _purifications = List<dynamic>.from(data['purifications'] ?? []);
            _isLoading = false;
            notifyListeners();
          }
        }
      } catch (_) {}

      if (_isLoading) notifyListeners(); // only notify if we didn't just notify from cache
    }

    // 2. Fetch live data silently
    try {
      final response = await ApiService().get('portfolio');
      if (response.data['status'] == 'success') {
        final summaryData = response.data['data']['summary'] ?? {};
        _summary = {
          'total_balance': num.tryParse(summaryData['total_balance']?.toString() ?? '0')?.toDouble() ?? 0.0,
          'cash_balance': num.tryParse(summaryData['cash_balance']?.toString() ?? '0')?.toDouble() ?? 0.0,
          'purification_due': num.tryParse(summaryData['purification_due']?.toString() ?? '0')?.toDouble() ?? 0.0,
          'health_percentage': num.tryParse(summaryData['health_percentage']?.toString() ?? '100')?.toDouble() ?? 100.0,
        };
        _holdings = response.data['data']['holdings'] ?? [];
        _purifications = response.data['data']['purifications'] ?? [];
        
        // Save to cache
        try {
          final box = await Hive.openBox('portfolioBox');
          await box.put('portfolio_data', jsonEncode({
            'data': response.data['data'],
            'expiry': DateTime.now().add(const Duration(minutes: 30)).millisecondsSinceEpoch
          }));
        } catch (_) {}
      } else {
        if (_holdings.isEmpty) _error = response.data['message'] ?? 'Failed to fetch portfolio';
      }
    } catch (e) {
      if (_holdings.isEmpty) _error = e.toString();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> linkBroker(String brokerName) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final response = await ApiService().post('broker/link', {
        'broker_name': brokerName,
      });

      if (response.data['status'] == 'success') {
        await fetchPortfolio();
        return true;
      } else {
        _error = response.data['message'] ?? 'Failed to link broker';
        return false;
      }
    } catch (e) {
      _error = e.toString();
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> executeTrade(String symbol, int shares) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final response = await ApiService().post('portfolio/trade', {
        'symbol': symbol,
        'shares': shares,
      });

      if (response.data['status'] == 'success') {
        await fetchPortfolio(); // Refresh portfolio after trade
        return true;
      } else {
        _error = response.data['message'] ?? 'Trade failed';
        return false;
      }
    } catch (e) {
      _error = e.toString();
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> purifyHoldings({String? symbol}) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final payload = symbol != null ? {'symbol': symbol} : {'all': true};
      final response = await ApiService().post('portfolio/purify', payload);

      if (response.data['status'] == 'success') {
        // Invalidate stale cache so the purified state is never overwritten by old data
        try {
          final box = await Hive.openBox('portfolioBox');
          await box.delete('portfolio_data');
        } catch (_) {}
        await fetchPortfolio(); // Refresh portfolio after purification
        return true;
      } else {
        _error = response.data['message'] ?? 'Purification failed';
        return false;
      }
    } on DioException catch (e) {
      final data = e.response?.data;
      _error = (data is Map ? data['message']?.toString() : null) ?? 'Failed to record purification. Please try again.';
      return false;
    } catch (e) {
      _error = e.toString();
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> bulkAddHoldings(List<Map<String, dynamic>> holdings) async {
    _isLoading = true;
    _error = null;
    _lastErrorUpgradeRequired = false;
    _lastUpgradeTier = null;
    notifyListeners();

    try {
      final response = await ApiService().post('portfolio/bulk', {
        'holdings': holdings,
      });

      if (response.data['status'] == 'success') {
        await _clearCache();
        await fetchPortfolio();
        return true;
      } else {
        _error = response.data['message'] ?? 'Failed to add holdings';
        return false;
      }
    } catch (e) {
      _setErrorFromException(e, 'Failed to add holdings');
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> updateHolding(int id, double shares, double averageBuyPrice, {String? symbol}) async {
    _isLoading = true;
    _error = null;
    _lastErrorUpgradeRequired = false;
    _lastUpgradeTier = null;
    notifyListeners();

    try {
      final data = <String, dynamic>{
        'shares': shares,
        'average_buy_price': averageBuyPrice,
      };
      if (symbol != null && symbol.isNotEmpty) {
        data['symbol'] = symbol;
      }
      final response = await ApiService().put('portfolio/$id', data);

      if (response.data['status'] == 'success') {
        await _clearCache();
        await fetchPortfolio();
        return true;
      } else {
        _error = response.data['message'] ?? 'Failed to update holding';
        return false;
      }
    } catch (e) {
      _setErrorFromException(e, 'Failed to update holding');
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> deleteHolding(int id) async {
    _isLoading = true;
    _error = null;
    _lastErrorUpgradeRequired = false;
    _lastUpgradeTier = null;
    final previousHoldings = List<dynamic>.from(_holdings);
    _holdings = _holdings.where((h) => h['id']?.toString() != id.toString()).toList();
    notifyListeners();

    try {
      final response = await ApiService().delete('portfolio/$id');
      if (response.data['status'] == 'success') {
        await _clearCache();
        await fetchPortfolio();
        return true;
      } else {
        _holdings = previousHoldings;
        _error = response.data['message'] ?? 'Failed to remove holding';
        return false;
      }
    } catch (e) {
      _holdings = previousHoldings;
      _setErrorFromException(e, 'Failed to remove holding');
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> updateZakatDate(String date) async {
    try {
      final response = await ApiService().put('profile', {
        'preferences': {'zakat_hawl_date': date}
      });
      return response.data['status'] == 'success';
    } catch (e) {
      debugPrint('Failed to update zakat date: $e');
      return false;
    }
  }

  Future<Map<String, dynamic>?> parseStatement({
    String? filePath,
    List<int>? fileBytes,
    required String fileName,
    String? password,
  }) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      MultipartFile multipartFile;
      if (fileBytes != null) {
        multipartFile = MultipartFile.fromBytes(fileBytes, filename: fileName);
      } else if (filePath != null) {
        multipartFile = await MultipartFile.fromFile(filePath, filename: fileName);
      } else {
        throw Exception('No file data provided');
      }

      final formData = FormData.fromMap({
        'statement': multipartFile,
        if (password != null && password.isNotEmpty) 'password': password,
      });

      final response = await ApiService().dio.post(
        'portfolio/statement/parse',
        data: formData,
        options: Options(
          headers: {
            'Accept': 'application/json',
          },
        ),
      );

      final data = response.data;
      if (data is Map && (data['status'] == 'password_required' || data['data']?['password_required'] == true)) {
        return {
          'password_required': true,
          'message': data['message'] ?? 'Statement is password-protected.',
        };
      }

      if (data is Map && data['status'] == 'success') {
        return data['data'] as Map<String, dynamic>;
      } else {
        _error = data['message'] ?? 'Unable to parse statement.';
        return null;
      }
    } on DioException catch (e) {
      final resData = e.response?.data;
      if (resData is Map && (resData['status'] == 'password_required' || resData['data']?['password_required'] == true)) {
        return {
          'password_required': true,
          'message': resData['message'] ?? 'Statement is password-protected.',
        };
      }
      _error = (resData is Map ? resData['message']?.toString() : null) ?? e.message ?? 'Failed to parse statement.';
      return null;
    } catch (e) {
      _error = e.toString();
      return null;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }


  void clear() {
    _summary = {
      'total_balance': 0.0,
      'purification_due': 0.0,
      'health_percentage': 100.0,
    };
    _holdings = [];
    _purifications = [];
    _error = null;
    _lastErrorUpgradeRequired = false;
    _lastUpgradeTier = null;
    _isGuest = true;
    _clearCache();
    notifyListeners();
  }
}
