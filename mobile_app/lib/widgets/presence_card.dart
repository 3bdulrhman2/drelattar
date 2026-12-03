import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:intl/intl.dart';
import 'package:permission_handler/permission_handler.dart';

import '../services/clinic_extras_service.dart';
import '../services/presence_geo_service.dart';
import '../theme/app_theme.dart';

/// Doctor-in-clinic indicator shown at the top of the website.
/// Three modes: schedule (auto), manual (today only), and GPS geofence.
class PresenceCard extends StatefulWidget {
  const PresenceCard({super.key});
  @override
  State<PresenceCard> createState() => _PresenceCardState();
}

class _PresenceCardState extends State<PresenceCard> {
  String _mode = 'auto';
  bool _loaded = false;
  bool _busy = false;
  double? _geoLat, _geoLng;
  int _radius = 150;
  bool? _gpsIn;
  DateTime? _gpsAt;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final s = await ClinicExtrasService.presenceState();
      if (!mounted) return;
      setState(() {
        final m = s['mode']?.toString() ?? 'auto';
        _mode = (m == 'in' || m == 'out' || m == 'gps') ? m : 'auto';
        final geo = s['geo'];
        if (geo is Map) {
          _geoLat = (geo['lat'] as num?)?.toDouble();
          _geoLng = (geo['lng'] as num?)?.toDouble();
          _radius = (geo['radius'] as num?)?.toInt() ?? 150;
        }
        final gps = s['gps'];
        if (gps is Map) {
          _gpsIn = gps['in'] == true;
          _gpsAt = DateTime.tryParse(gps['at']?.toString() ?? '')?.toLocal();
        }
        _loaded = true;
      });
    } catch (_) {
      if (mounted) setState(() => _loaded = true);
    }
  }

  Future<void> _set(String m) async {
    if (_busy) return;
    if (m == 'gps') {
      await _enableGps();
      return;
    }
    final old = _mode;
    setState(() => _mode = m);
    try {
      await ClinicExtrasService.setPresence(m);
      await PresenceGeoService.instance.syncWithServer();
    } catch (_) {
      if (!mounted) return;
      setState(() => _mode = old);
      _snack('تعذر الحفظ. حاول مرة أخرى.');
    }
  }

  Future<void> _enableGps() async {
    // One Arabic explainer up front: what it does, privacy, and the Android
    // permission steps that follow.
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('الحضور التلقائي بالموقع (GPS)'),
        content: const Text(
          'لما تفعّل الوضع ده، التطبيق بيتابع موقع الهاتف ويقارنه بموقع العيادة: '
          'لما تدخل نطاق العيادة بيكتب في قاعدة البيانات إن الدكتور موجود، ولما تخرج بيكتب غير موجود.\n\n'
          'مفيش أي سجل للموقع بيتحفظ أو يتعرض — اللي بيتبعت بس حالة (موجود/غير موجود) وقت ما بتتغير.\n\n'
          'أندرويد هيظهر إشعار ثابت صغير طول ما الخاصية شغالة، وهيطلب السماح بالموقع «طوال الوقت» '
          'واستثناء التطبيق من توفير البطارية عشان الخاصية تفضل شغالة في الخلفية.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('إلغاء')),
          FilledButton(onPressed: () => Navigator.pop(c, true), child: const Text('متابعة')),
        ],
      ),
    );
    if (ok != true || !mounted) return;

    setState(() => _busy = true);
    try {
      // 1) Location permission.
      var whenInUse = await Permission.locationWhenInUse.request();
      if (!whenInUse.isGranted) {
        _snack('الخاصية محتاجة إذن الموقع. فعّله من إعدادات التطبيق.');
        await openAppSettings();
        return;
      }
      // 2) Background ("all the time") — Android 11+ opens a settings screen.
      var always = await Permission.locationAlways.status;
      if (!always.isGranted) {
        if (!mounted) return;
        await showDialog(
          context: context,
          builder: (c) => AlertDialog(
            title: const Text('السماح بالموقع طوال الوقت'),
            content: const Text(
              'عشان الحضور يتحدث حتى والتطبيق مقفول، اختر «السماح طوال الوقت» '
              'للموقع من الشاشة اللي هتفتح دلوقتي.',
            ),
            actions: [
              FilledButton(onPressed: () => Navigator.pop(c), child: const Text('فتح الإعدادات')),
            ],
          ),
        );
        always = await Permission.locationAlways.request();
      }
      // 3) Battery optimisation exemption so the system does not kill tracking.
      if (await Permission.ignoreBatteryOptimizations.status.isDenied) {
        await Permission.ignoreBatteryOptimizations.request();
      }
      // 4) Clinic coordinates must exist; capture them here if missing.
      if (_geoLat == null || _geoLng == null) {
        await _setClinicHere();
        if (_geoLat == null) return;
      }
      // 5) Switch the mode and start watching.
      await ClinicExtrasService.setPresence('gps');
      await PresenceGeoService.instance.syncWithServer();
      if (!mounted) return;
      setState(() => _mode = 'gps');
      _snack('اتفعل الحضور التلقائي بالموقع.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _setClinicHere() async {
    setState(() => _busy = true);
    try {
      final pos = await Geolocator.getCurrentPosition(
        desiredAccuracy: LocationAccuracy.high,
      );
      await ClinicExtrasService.setPresenceGeo(
        pos.latitude,
        pos.longitude,
        _radius,
      );
      if (!mounted) return;
      setState(() {
        _geoLat = pos.latitude;
        _geoLng = pos.longitude;
      });
      _snack('اتحفظ موقع العيادة من موقعك الحالي.');
      await PresenceGeoService.instance.syncWithServer();
    } catch (_) {
      if (mounted) _snack('تعذر تحديد الموقع. تأكد من تشغيل الـ GPS والإذن.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _saveRadius(double v) async {
    final r = v.round();
    setState(() => _radius = r);
    final lat = _geoLat, lng = _geoLng;
    if (lat == null || lng == null) return;
    try {
      await ClinicExtrasService.setPresenceGeo(lat, lng, r);
      await PresenceGeoService.instance.syncWithServer();
    } catch (_) {
      if (mounted) _snack('تعذر حفظ النطاق.');
    }
  }

  void _snack(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  @override
  Widget build(BuildContext context) {
    Widget opt(String m, String label) => ChoiceChip(
      label: Text(label),
      selected: _mode == m,
      onSelected: (_loaded && !_busy) ? (_) => _set(m) : null,
    );
    final gpsFresh = _gpsAt != null &&
        DateTime.now().difference(_gpsAt!).inHours < 3;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: context.panel,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: context.rule),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.medical_services_outlined, size: 18, color: AppColors.royal),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'الدكتور في العيادة (يظهر أعلى الموقع)',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.bold,
                    color: context.ink,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            'التلقائي يتبع مواعيد العمل، اليدوي يسري اليوم فقط، وGPS يتبع موقع الهاتف. يوم الإغلاق يغلّب على كل الأوضاع.',
            style: TextStyle(fontSize: 11, color: context.secondaryInk),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            children: [
              opt('auto', 'تلقائي'),
              opt('in', 'الدكتور موجود'),
              opt('out', 'الدكتور غير موجود'),
              opt('gps', 'GPS'),
            ],
          ),
          if (_mode == 'gps') ...[
            const Divider(height: 24),
            Row(
              children: [
                Icon(
                  gpsFresh ? Icons.gps_fixed : Icons.gps_not_fixed,
                  size: 16,
                  color: gpsFresh ? Colors.green : Colors.orange,
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    _gpsAt == null
                        ? 'لسه مفيش تحديث من الـ GPS'
                        : 'آخر تحديث: ${DateFormat('h:mm a').format(_gpsAt!)} — '
                            '${_gpsIn == true ? 'داخل العيادة' : 'خارج العيادة'}'
                            '${gpsFresh ? '' : ' (قديم، الشارة راجعة للجدول)'}',
                    style: TextStyle(fontSize: 12, color: context.ink),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: _busy ? null : _setClinicHere,
                icon: const Icon(Icons.my_location, size: 18),
                label: Text(_geoLat == null
                    ? 'تعيين موقع العيادة من موقعي الحالي'
                    : 'إعادة تعيين موقع العيادة'),
              ),
            ),
            const SizedBox(height: 4),
            Row(
              children: [
                Text('النطاق: $_radius متر', style: TextStyle(fontSize: 12, color: context.ink)),
                Expanded(
                  child: Slider(
                    value: _radius.toDouble(),
                    min: 50,
                    max: 500,
                    divisions: 18,
                    onChanged: (v) => setState(() => _radius = v.round()),
                    onChangeEnd: _saveRadius,
                  ),
                ),
              ],
            ),
            Text(
              'لا يُحفظ أي سجل للموقع — يُرسل فقط (موجود/غير موجود) عند تغيّرها.',
              style: TextStyle(fontSize: 11, color: context.secondaryInk),
            ),
          ],
        ],
      ),
    );
  }
}
