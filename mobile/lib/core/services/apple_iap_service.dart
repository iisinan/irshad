import 'dart:async';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:in_app_purchase_platform_interface/in_app_purchase_platform_interface.dart';
import 'package:in_app_purchase_storekit/in_app_purchase_storekit.dart';
import '../api/api_service.dart';

class ApplePlanSpec {
  final String productId;
  final String slug; // 'pro' | 'max'
  final String name;
  final String cycle; // 'quarterly' | 'yearly'
  final String fallbackPrice;
  final String regularPrice;
  final String periodLabel;

  const ApplePlanSpec({
    required this.productId,
    required this.slug,
    required this.name,
    required this.cycle,
    required this.fallbackPrice,
    required this.regularPrice,
    required this.periodLabel,
  });
}

class ApplePurchaseOutcome {
  final bool success;
  final bool cancelled;
  final bool restored;
  final String? planName;
  final String? errorMessage;

  const ApplePurchaseOutcome({
    required this.success,
    this.cancelled = false,
    this.restored = false,
    this.planName,
    this.errorMessage,
  });
}

/// Strictly iOS-only StoreKit 2 subscription service.
/// Never executes any billing logic on Android (Google Play AAB stays untouched).
class AppleIapService {
  AppleIapService._();
  static final AppleIapService instance = AppleIapService._();

  static const List<ApplePlanSpec> plans = [
    ApplePlanSpec(
      productId: 'com.irshad.rawdha.quarterly',
      slug: 'pro',
      name: 'Rawdha',
      cycle: 'quarterly',
      fallbackPrice: '₦6,500',
      regularPrice: '₦7,500',
      periodLabel: '/ quarter',
    ),
    ApplePlanSpec(
      productId: 'com.irshad.rawdha.yearly',
      slug: 'pro',
      name: 'Rawdha',
      cycle: 'yearly',
      fallbackPrice: '₦25,000',
      regularPrice: '₦30,000',
      periodLabel: '/ year',
    ),
    ApplePlanSpec(
      productId: 'com.irshad.noor.quarterly',
      slug: 'max',
      name: 'Noor',
      cycle: 'quarterly',
      fallbackPrice: '₦8,500',
      regularPrice: '₦10,000',
      periodLabel: '/ quarter',
    ),
    ApplePlanSpec(
      productId: 'com.irshad.noor.yearly',
      slug: 'max',
      name: 'Noor',
      cycle: 'yearly',
      fallbackPrice: '₦33,000',
      regularPrice: '₦40,000',
      periodLabel: '/ year',
    ),
  ];

  static Set<String> get productIds => plans.map((p) => p.productId).toSet();

  bool _initialized = false;
  bool _isRestoring = false;
  StreamSubscription<List<PurchaseDetails>>? _purchaseSub;
  final Map<String, ProductDetails> _productsById = {};
  Completer<ApplePurchaseOutcome>? _activeCompleter;

  bool get isSupported => !kIsWeb && Platform.isIOS;

  InAppPurchasePlatform? get _platform =>
      isSupported ? InAppPurchasePlatform.instance : null;

  Future<bool> ensureInitialized() async {
    if (!isSupported) return false;
    if (_initialized) return true;

    try {
      InAppPurchaseStoreKitPlatform.registerPlatform();
      final available = await _platform!.isAvailable();
      if (!available) return false;

      _purchaseSub?.cancel();
      _purchaseSub = _platform!.purchaseStream.listen(
        _onPurchaseUpdates,
        onError: (Object err) {
          debugPrint('AppleIapService stream error: $err');
          _completeActive(ApplePurchaseOutcome(
            success: false,
            errorMessage: err.toString(),
          ));
        },
      );
      _initialized = true;
      return true;
    } catch (e) {
      debugPrint('AppleIapService init error: $e');
      return false;
    }
  }

  Future<Map<String, ProductDetails>> loadProducts() async {
    if (!await ensureInitialized()) return {};
    try {
      final response = await _platform!.queryProductDetails(productIds);
      if (response.error != null) {
        debugPrint('AppleIapService query error: ${response.error!.message}');
      }
      for (final p in response.productDetails) {
        _productsById[p.id] = p;
      }
    } catch (e) {
      debugPrint('AppleIapService loadProducts error: $e');
    }
    return Map.unmodifiable(_productsById);
  }

  String displayPriceFor(ApplePlanSpec spec) {
    final storeProduct = _productsById[spec.productId];
    return storeProduct?.price ?? spec.fallbackPrice;
  }

  Future<ApplePurchaseOutcome> purchase(String productId) async {
    if (!await ensureInitialized()) {
      return const ApplePurchaseOutcome(
        success: false,
        errorMessage: 'App Store is unavailable on this device right now.',
      );
    }

    if (!_productsById.containsKey(productId)) {
      await loadProducts();
    }
    final product = _productsById[productId];
    if (product == null) {
      return const ApplePurchaseOutcome(
        success: false,
        errorMessage: 'This subscription is currently unavailable in the App Store.',
      );
    }

    _isRestoring = false;
    _activeCompleter = Completer<ApplePurchaseOutcome>();

    try {
      final param = PurchaseParam(productDetails: product);
      final started = await _platform!.buyNonConsumable(purchaseParam: param);
      if (!started) {
        _completeActive(const ApplePurchaseOutcome(
          success: false,
          errorMessage: 'Could not start App Store checkout.',
        ));
      }
    } catch (e) {
      _completeActive(ApplePurchaseOutcome(
        success: false,
        errorMessage: e.toString(),
      ));
    }

    return _activeCompleter!.future.timeout(
      const Duration(minutes: 3),
      onTimeout: () => const ApplePurchaseOutcome(
        success: false,
        errorMessage: 'Purchase timed out. Please tap Restore Purchases if charged.',
      ),
    );
  }

  Future<ApplePurchaseOutcome> restorePurchases() async {
    if (!await ensureInitialized()) {
      return const ApplePurchaseOutcome(
        success: false,
        errorMessage: 'App Store is unavailable on this device right now.',
      );
    }

    _isRestoring = true;
    _activeCompleter = Completer<ApplePurchaseOutcome>();

    try {
      await _platform!.restorePurchases();
    } catch (e) {
      _completeActive(ApplePurchaseOutcome(
        success: false,
        errorMessage: e.toString(),
      ));
    }

    return _activeCompleter!.future.timeout(
      const Duration(seconds: 20),
      onTimeout: () => const ApplePurchaseOutcome(
        success: false,
        restored: true,
        errorMessage: 'No active App Store subscriptions were found for this Apple ID.',
      ),
    );
  }

  Future<void> _onPurchaseUpdates(List<PurchaseDetails> purchases) async {
    for (final purchase in purchases) {
      if (purchase.status == PurchaseStatus.pending) {
        continue;
      }

      if (purchase.status == PurchaseStatus.canceled) {
        if (purchase.pendingCompletePurchase) {
          await _platform?.completePurchase(purchase);
        }
        _completeActive(const ApplePurchaseOutcome(
          success: false,
          cancelled: true,
        ));
        continue;
      }

      if (purchase.status == PurchaseStatus.error) {
        if (purchase.pendingCompletePurchase) {
          await _platform?.completePurchase(purchase);
        }
        _completeActive(ApplePurchaseOutcome(
          success: false,
          errorMessage: purchase.error?.message ?? 'App Store purchase failed.',
        ));
        continue;
      }

      if (purchase.status == PurchaseStatus.purchased ||
          purchase.status == PurchaseStatus.restored) {
        final jws = purchase.verificationData.serverVerificationData;
        final verified = await _verifyWithBackend(jws);

        if (purchase.pendingCompletePurchase) {
          await _platform?.completePurchase(purchase);
        }

        if (verified['verified'] == true) {
          _completeActive(ApplePurchaseOutcome(
            success: true,
            restored: purchase.status == PurchaseStatus.restored || _isRestoring,
            planName: verified['plan']?.toString(),
          ));
        } else {
          _completeActive(ApplePurchaseOutcome(
            success: false,
            errorMessage: verified['error']?.toString() ??
                'Purchase completed, but verification failed. Tap Restore Purchases.',
          ));
        }
      }
    }
  }

  Future<Map<String, dynamic>> _verifyWithBackend(String signedTransaction) async {
    try {
      final res = await ApiService().post('subscription/apple/verify', {
        'signed_transaction': signedTransaction,
      });
      if (res.data is Map) {
        return Map<String, dynamic>.from(res.data as Map);
      }
      return {'verified': false, 'error': 'Unexpected server response.'};
    } catch (e) {
      debugPrint('AppleIapService backend verify error: $e');
      return {'verified': false, 'error': 'Could not verify purchase with Irshad servers.'};
    }
  }

  void _completeActive(ApplePurchaseOutcome outcome) {
    final c = _activeCompleter;
    if (c != null && !c.isCompleted) {
      c.complete(outcome);
    }
  }

  void dispose() {
    _purchaseSub?.cancel();
    _purchaseSub = null;
    _initialized = false;
  }
}
