import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../core/api/api_service.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/company_avatar.dart';
import '../../../core/widgets/stock_screen_counter_badge.dart';
import '../../../core/widgets/ticker_video_player_dialog.dart';
import '../../../core/widgets/upgrade_paywall_bottom_sheet.dart';
import 'stock_detail_screen.dart';
import '../providers/stock_provider.dart';

class StockScreenerScreen extends StatefulWidget {
  const StockScreenerScreen({super.key});

  @override
  State<StockScreenerScreen> createState() => _StockScreenerScreenState();
}

class _StockScreenerScreenState extends State<StockScreenerScreen> {
  bool _isLoading = false;
  List<dynamic> _results = [];
  String _errorMessage = '';

  // Filter state
  List<String> _selectedStatuses = [];
  List<String> _selectedSectors = [];
  double? _minMarketCap;
  double? _maxPe;

  int _currentPage = 1;
  bool _hasMore = true;
  final ScrollController _scrollController = ScrollController();

  bool get _isDefaultFilter =>
      _selectedStatuses.isEmpty &&
      _selectedSectors.isEmpty &&
      _minMarketCap == null &&
      _maxPe == null;

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    // If it's default, we don't need to apply filters, the Provider handles it.
    if (!_isDefaultFilter) {
      _applyFilters();
    }
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (_scrollController.position.pixels >= _scrollController.position.maxScrollExtent - 200) {
      if (_isDefaultFilter) {
        final provider = Provider.of<StockProvider>(context, listen: false);
        if (!provider.isLoading) {
          provider.fetchNgxStocks(loadMore: true);
        }
      } else {
        if (!_isLoading && _hasMore) {
          _loadMore();
        }
      }
    }
  }

  Future<void> _loadMore() async {
    setState(() => _isLoading = true);
    try {
      _currentPage++;
      final Map<String, dynamic> queryParams = {'page': _currentPage, 'per_page': 10};
      if (_selectedStatuses.isNotEmpty) queryParams['status'] = _selectedStatuses.join(',');
      if (_selectedSectors.isNotEmpty) queryParams['sector'] = _selectedSectors.join(',');
      if (_minMarketCap != null) queryParams['min_market_cap'] = _minMarketCap;
      if (_maxPe != null) queryParams['pe_max'] = _maxPe;

      final response = await ApiService().get('stocks/ngx', queryParameters: queryParams);
      if (response.statusCode == 200 && response.data['status'] == 'success') {
        final newData = response.data['data']?['data'] ?? response.data['data'] ?? [];
        if (mounted) {
          setState(() {
            _results.addAll(newData);
            _hasMore = newData.isNotEmpty && newData.length >= 10;
          });
        }
      }
    } catch (e) {
      debugPrint('Load more error: $e');
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _applyFilters() async {
    if (_isDefaultFilter) {
      // Just rely on StockProvider, trigger a refresh if needed
      Provider.of<StockProvider>(context, listen: false).fetchNgxStocks();
      return;
    }

    if (mounted) {
      setState(() {
        _errorMessage = '';
        _currentPage = 1;
        _hasMore = true;
        _results.clear();
        _isLoading = true;
      });
    }

    try {
      final Map<String, dynamic> queryParams = {'page': _currentPage, 'per_page': 10};
      if (_selectedStatuses.isNotEmpty) queryParams['status'] = _selectedStatuses.join(',');
      if (_selectedSectors.isNotEmpty) queryParams['sector'] = _selectedSectors.join(',');
      if (_minMarketCap != null) queryParams['min_market_cap'] = _minMarketCap;
      if (_maxPe != null) queryParams['pe_max'] = _maxPe;

      final response = await ApiService().get('stocks/ngx', queryParameters: queryParams);
      if (response.statusCode == 200 && response.data['status'] == 'success') {
        final data = response.data['data']?['data'] ?? response.data['data'] ?? [];
        
        if (mounted) {
          setState(() {
            _results = data;
            _results = _results.where((s) => (double.tryParse(s['latest_price']?.toString() ?? '0') ?? 0.0) > 0 && s['asset_class'] != 'mutual_fund').toList();
            _hasMore = data.length >= 10;
          });
        }
      } else {
        if (mounted && _results.isEmpty) setState(() => _errorMessage = 'Failed to load screener data.');
      }
    } catch (e) {
      if (mounted && _results.isEmpty) setState(() => _errorMessage = 'Error: $e');
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  void _showFilterBottomSheet() {
    // Temporary variables for the bottom sheet state
    List<String> tempStatuses = List.from(_selectedStatuses);
    List<String> tempSectors = List.from(_selectedSectors);
    double? tempMinCap = _minMarketCap;
    double? tempMaxPe = _maxPe;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.bgAlt,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (context) {
        return StatefulBuilder(builder: (context, setModalState) {
          return Padding(
            padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
            child: Container(
              padding: const EdgeInsets.all(24),
              height: MediaQuery.of(context).size.height * 0.7,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('Filters', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: context.textDark)),
                      IconButton(
                        icon: Icon(Icons.close, color: context.textMuted),
                        onPressed: () => Navigator.pop(context),
                      ),
                    ],
                  ),
                  Divider(color: context.divider),
                  Expanded(
                    child: ListView(
                      children: [
                        const SizedBox(height: 16),
                        Text('Compliance Status', style: TextStyle(fontWeight: FontWeight.w600, color: context.textDark)),
                        const SizedBox(height: 12),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: ['halal', 'doubtful', 'non-halal'].map((status) {
                            final isSelected = tempStatuses.contains(status);
                            return FilterChip(
                              label: Text(status == 'halal' ? 'SHARIAH COMPLIANT' : ((status == 'non-halal' || status == 'non-compliant') ? 'SHARIAH NON-COMPLIANT' : 'DOUBTFUL'), style: TextStyle(color: isSelected ? Colors.black : context.textMuted, fontSize: 12, fontWeight: FontWeight.bold)),
                              selected: isSelected,
                              selectedColor: context.primary,
                              backgroundColor: context.bg,
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20), side: BorderSide(color: isSelected ? context.primary : context.divider)),
                              onSelected: (bool selected) {
                                setModalState(() {
                                  if (selected) {
                                    tempStatuses.add(status);
                                  } else {
                                    tempStatuses.remove(status);
                                  }
                                });
                              },
                            );
                          }).toList(),
                        ),
                        const SizedBox(height: 24),
                        Text('Sector', style: TextStyle(fontWeight: FontWeight.w600, color: context.textDark)),
                        const SizedBox(height: 12),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: ['Financial Services', 'Technology', 'Healthcare', 'Consumer Goods', 'Industrial Goods', 'Oil and Gas'].map((sector) {
                            final isSelected = tempSectors.contains(sector);
                            return FilterChip(
                              label: Text(sector, style: TextStyle(color: isSelected ? Colors.black : context.textMuted, fontSize: 12)),
                              selected: isSelected,
                              selectedColor: context.primary,
                              backgroundColor: context.bg,
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20), side: BorderSide(color: isSelected ? context.primary : context.divider)),
                              onSelected: (bool selected) {
                                setModalState(() {
                                  if (selected) {
                                    tempSectors.add(sector);
                                  } else {
                                    tempSectors.remove(sector);
                                  }
                                });
                              },
                            );
                          }).toList(),
                        ),
                        const SizedBox(height: 24),
                        Text('Max P/E Ratio', style: TextStyle(fontWeight: FontWeight.w600, color: context.textDark)),
                        Slider(
                          value: tempMaxPe ?? 50.0,
                          min: 0,
                          max: 100,
                          divisions: 20,
                          activeColor: context.primary,
                          inactiveColor: context.divider,
                          label: tempMaxPe != null ? tempMaxPe!.toStringAsFixed(1) : 'Any',
                          onChanged: (value) {
                            setModalState(() {
                              tempMaxPe = value == 100 ? null : value;
                            });
                          },
                        ),
                        Center(
                          child: Text(
                            tempMaxPe != null ? '< ${tempMaxPe!.toStringAsFixed(1)}' : 'Any',
                            style: TextStyle(color: context.textMuted),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    height: 50,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: context.primary,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(25)),
                      ),
                      onPressed: () {
                        setState(() {
                          _selectedStatuses = List.from(tempStatuses);
                          _selectedSectors = List.from(tempSectors);
                          _minMarketCap = tempMinCap;
                          _maxPe = tempMaxPe;
                        });
                        Navigator.pop(context);
                        _applyFilters();
                      },
                      child: const Text('Apply Filters', style: TextStyle(color: Colors.black, fontWeight: FontWeight.bold)),
                    ),
                  ),
                  const SizedBox(height: 8),
                  SizedBox(
                    width: double.infinity,
                    child: TextButton(
                      onPressed: () {
                        setModalState(() {
                          tempStatuses.clear();
                          tempSectors.clear();
                          tempMinCap = null;
                          tempMaxPe = null;
                        });
                      },
                      child: Text('Clear All', style: TextStyle(color: context.textMuted)),
                    ),
                  ),
                ],
              ),
            ),
          );
        });
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final provider = Provider.of<StockProvider>(context);
    final displayList = (_isDefaultFilter ? provider.ngxStocks : _results).where((s) => s['asset_class'] != 'mutual_fund').toList();
    final isLoading = _isDefaultFilter ? (provider.isLoading && provider.ngxStocks.isEmpty) : (_isLoading && _results.isEmpty);
    final errorMessage = _isDefaultFilter ? (provider.error ?? '') : _errorMessage;
    final hasMore = _isDefaultFilter ? true : _hasMore; // provider handles its own pagination

    return Column(
      children: [
        _buildFilterBar(),
        Divider(height: 1, thickness: 1, color: context.divider),
        Expanded(
          child: isLoading
              ? Center(child: CircularProgressIndicator(color: context.primary))
              : errorMessage.isNotEmpty
                  ? Center(child: Text(errorMessage, style: TextStyle(color: context.haram)))
                  : displayList.isEmpty
                      ? _buildEmptyState()
                      : RefreshIndicator(
                          onRefresh: _isDefaultFilter ? () => provider.fetchNgxStocks() : _applyFilters,
                          color: context.primary,
                          backgroundColor: context.bgAlt,
                          child: ListView.builder(
                            controller: _scrollController,
                            itemCount: displayList.length + ((!_isDefaultFilter && hasMore) || (_isDefaultFilter && provider.isLoading) ? 1 : 0),
                            padding: const EdgeInsets.only(bottom: 100, top: 4),
                            itemBuilder: (context, index) {
                              if (index == displayList.length) {
                                return Center(child: Padding(padding: const EdgeInsets.all(16), child: CircularProgressIndicator(color: context.primary)));
                              }
                              return TweenAnimationBuilder(
                                tween: Tween<double>(begin: 0, end: 1),
                                duration: Duration(milliseconds: 300 + (index % 10) * 50),
                                curve: Curves.easeOutCubic,
                                builder: (context, value, child) {
                                  return Opacity(
                                    opacity: value,
                                    child: Transform.translate(
                                      offset: Offset(0, 50 * (1 - value)),
                                      child: child,
                                    ),
                                  );
                                },
                                child: _buildStockItem(displayList[index]),
                              );
                            },
                          ),
                        ),
        ),
      ],
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(40.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: context.primary.withValues(alpha: 0.05),
                shape: BoxShape.circle,
              ),
              child: Icon(Icons.search_off_rounded, size: 40, color: context.primary),
            ),
            const SizedBox(height: 24),
            Text(
              'No Matches Found',
              style: TextStyle(fontSize: 20, color: context.textDark, fontWeight: FontWeight.w900),
            ),
            const SizedBox(height: 12),
            Text(
              'Try adjusting your filters or expanding your search criteria.',
              textAlign: TextAlign.center,
              style: TextStyle(color: context.textMuted, height: 1.5, fontSize: 14),
            ),
            const SizedBox(height: 32),
            ElevatedButton(
              onPressed: () {
                setState(() {
                  _selectedStatuses.clear();
                  _selectedSectors.clear();
                  _minMarketCap = null;
                  _maxPe = null;
                });
                _applyFilters();
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: context.textDark,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                elevation: 0,
                minimumSize: const Size(200, 50),
              ),
              child: const Text('Clear Filters', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFilterBar() {
    int activeFiltersCount = _selectedStatuses.length + _selectedSectors.length + (_minMarketCap != null ? 1 : 0) + (_maxPe != null ? 1 : 0);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20.0, vertical: 6.0),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: [
            const StockScreenCounterBadge(),
            const SizedBox(width: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
              decoration: BoxDecoration(
                border: Border.all(color: context.divider),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Row(
                children: [
                  Text('🇳🇬', style: TextStyle(fontSize: 14)), // Flag for NGX
                  SizedBox(width: 6),
                  Text('NGX listed', style: TextStyle(color: context.textDark, fontSize: 13, fontWeight: FontWeight.w600)),
                ],
              ),
            ),
            if (_selectedStatuses.isNotEmpty) ...[
              const SizedBox(width: 12),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                decoration: BoxDecoration(
                  border: Border.all(color: context.divider),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  children: [
                    Text(_selectedStatuses.map((s) => s == 'halal' ? 'SHARIAH COMPLIANT' : ((s == 'non-halal' || s == 'non-compliant') ? 'SHARIAH NON-COMPLIANT' : 'DOUBTFUL')).join(', '), style: TextStyle(color: context.textDark, fontSize: 11, fontWeight: FontWeight.bold)),
                  ],
                ),
              ),
            ],
             if (_selectedSectors.isNotEmpty) ...[
              const SizedBox(width: 12),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                decoration: BoxDecoration(
                  border: Border.all(color: context.divider),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  children: [
                    Text('${_selectedSectors.length} Sectors', style: TextStyle(color: context.textDark, fontSize: 11, fontWeight: FontWeight.bold)),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildStockItem(dynamic stock) {
    final priceChange = double.tryParse(stock['price_change']?.toString() ?? '0') ?? 0.0;
    final priceChangePct = double.tryParse(stock['price_change_pct']?.toString() ?? '0') ?? 0.0;
    final isPositive = priceChangePct != 0 ? priceChangePct >= 0 : priceChange >= 0;

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      decoration: BoxDecoration(
        color: context.bgAlt,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
        border: Border.all(color: context.divider.withValues(alpha: 0.5), width: 1),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          onTap: () {
            StockDetailScreen.openWithLoading(context, stock);
          },
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                CompanyAvatar(
                  logoUrl: stock['logo_url'],
                  symbol: stock['symbol'] ?? 'S',
                  size: 36,
                  borderRadius: 18,
                  fontSize: 14,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text(
                            stock['symbol'],
                            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: context.textDark, letterSpacing: -0.3),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        stock['name'] ?? 'Unknown',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontSize: 12, color: context.textMuted, fontWeight: FontWeight.w500),
                      ),
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 6,
                        runSpacing: 4,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(color: context.divider.withOpacity(0.5), borderRadius: BorderRadius.circular(4)),
                            child: Text(
                              (stock['sector'] ?? 'Unknown').toUpperCase(),
                              style: TextStyle(color: context.textDark.withOpacity(0.7), fontSize: 9, fontWeight: FontWeight.w700, letterSpacing: 0.2),
                            ),
                          ),
                          if (stock['industry'] != null && stock['industry'].toString().isNotEmpty)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                              decoration: BoxDecoration(color: context.divider.withOpacity(0.5), borderRadius: BorderRadius.circular(4)),
                              child: Text(
                                stock['industry'].toString().toUpperCase(),
                                style: TextStyle(color: context.textDark.withOpacity(0.7), fontSize: 9, fontWeight: FontWeight.w700, letterSpacing: 0.2),
                              ),
                            ),
                          if (stock['has_video'] == true)
                            GestureDetector(
                              onTap: () {
                                if (stock['video_locked'] == true) {
                                  showModalBottomSheet(
                                    context: context,
                                    isScrollControlled: true,
                                    backgroundColor: Colors.transparent,
                                    builder: (_) => const UpgradePaywallBottomSheet(
                                      requiredTier: 'pro',
                                      featureKey: 'ticker_video',
                                      message: 'Ticker video breakdowns are exclusive to Rawdha and Noor plans.',
                                    ),
                                  );
                                } else if (stock['video_url'] != null && stock['video_url'].toString().isNotEmpty) {
                                  showDialog(
                                    context: context,
                                    builder: (_) => TickerVideoPlayerDialog(
                                      title: (stock['video_title'] ?? '${stock['symbol']} Video Analysis').toString(),
                                      url: stock['video_url'].toString(),
                                    ),
                                  );
                                }
                              },
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                decoration: BoxDecoration(
                                  color: stock['video_locked'] == true
                                      ? const Color(0xFFD97706).withOpacity(0.14)
                                      : context.primary.withOpacity(0.12),
                                  borderRadius: BorderRadius.circular(100),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      stock['video_locked'] == true ? Icons.lock_rounded : Icons.play_arrow_rounded,
                                      size: 11,
                                      color: stock['video_locked'] == true ? const Color(0xFFD97706) : context.primary,
                                    ),
                                    const SizedBox(width: 3),
                                    Text(
                                      'VIDEO',
                                      style: TextStyle(
                                        color: stock['video_locked'] == true ? const Color(0xFFD97706) : context.primary,
                                        fontSize: 9,
                                        fontWeight: FontWeight.w800,
                                        letterSpacing: 0.3,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      '₦${(double.tryParse(stock['latest_price']?.toString() ?? '0') ?? 0.0).toStringAsFixed(2).replaceAllMapped(RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'), (Match m) => '${m[1]},')}',
                      style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14, color: context.textDark),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${isPositive ? '+' : ''}${priceChangePct.toStringAsFixed(2)}%',
                      style: TextStyle(
                        fontWeight: FontWeight.w500,
                        fontSize: 12,
                        color: isPositive ? context.halal : context.haram,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
