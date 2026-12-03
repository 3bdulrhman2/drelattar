import 'dart:async';

import 'package:geolocator/geolocator.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

/// GPS-based doctor presence.
///
/// While the doctor picks GPS mode, the phone watches its own location and
/// compares it with the clinic coordinates the doctor set once. Only a
/// present/absent flag is ever sent to the server — no coordinates, no
/// history, nothing else. The site badge reads that flag while it is fresh
/// and falls back to the schedule when it goes stale.
class PresenceGeoService {
  PresenceGeoService._();
  static final PresenceGeoService instance = PresenceGeoService._();

  static const String _prefsInside = 'presence_geo_inside_v1';

  /// Hysteresis around the configured radius so the state does not flap when
  /// the phone sits near the boundary.
  static const double _enterMarginMeters = 20;
  static const double _exitMarginMeters = 40;

  StreamSubscription<Position>? _sub;
  Timer? _heartbeat;
  bool? _inside;
  double? _clinicLat;
  double? _clinicLng;
  int _radiusMeters = 150;
  bool _writing = false;

  bool get running => _sub != null;
  bool? get inside => _inside;

  SupabaseClient get _c => Supabase.instance.client;

  /// Reads the presence settings and starts or stops watching accordingly.
  /// Safe to call on app start, after login, and after any settings change.
  Future<void> syncWithServer() async {
    try {
      final r = await _c.rpc('get_clinic_presence');
      if (r is! Map) {
        stop();
        return;
      }
      final mode = r['mode']?.toString() ?? 'auto';
      final geo = r['geo'];
      if (mode != 'gps' || geo is! Map || geo['lat'] == null || geo['lng'] == null) {
        stop();
        return;
      }
      _clinicLat = (geo['lat'] as num).toDouble();
      _clinicLng = (geo['lng'] as num).toDouble();
      _radiusMeters = (geo['radius'] as num?)?.toInt() ?? 150;
      await start();
    } catch (_) {
      // Offline or not signed in: keep whatever state we had; the next
      // successful sync decides.
    }
  }

  Future<void> start() async {
    if (_sub != null || _clinicLat == null || _clinicLng == null) return;

    final prefs = await SharedPreferences.getInstance();
    final remembered = prefs.getString(_prefsInside);
    _inside = remembered == 'in' ? true : remembered == 'out' ? false : null;

    final serviceEnabled = await Geolocator.isLocationServiceEnabled();
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (!serviceEnabled ||
        (permission != LocationPermission.always &&
            permission != LocationPermission.whileInUse)) {
      return;
    }

    // Fix the state immediately, then watch for boundary crossings.
    try {
      final pos = await Geolocator.getCurrentPosition(
        desiredAccuracy: LocationAccuracy.medium,
      );
      await _evaluate(pos);
    } catch (_) {}

    const notification = ForegroundNotificationConfig(
      notificationTitle: 'حضور الدكتور التلقائي',
      notificationText:
          'يحدّث التطبيق حالة «الدكتور في العيادة» حسب موقع الهاتف. لا يُحفظ أي سجل للموقع.',
      enableWakeLock: false,
      setOngoing: true,
    );
    _sub = Geolocator.getPositionStream(
      locationSettings: AndroidSettings(
        accuracy: LocationAccuracy.medium,
        distanceFilter: 25,
        foregroundNotificationConfig: notification,
      ),
    ).listen(_evaluate, onError: (_) {});

    // Heartbeat: a stationary phone emits no position events, so without a
    // periodic refresh the server-side timestamp would go stale and the site
    // would fall back to the schedule while the doctor is still inside.
    _heartbeat?.cancel();
    _heartbeat = Timer.periodic(const Duration(minutes: 30), (_) {
      final cur = _inside;
      if (cur != null) _publish(cur);
    });
  }

  void stop() {
    _sub?.cancel();
    _sub = null;
    _heartbeat?.cancel();
    _heartbeat = null;
  }

  Future<void> _evaluate(Position pos) async {
    final lat = _clinicLat;
    final lng = _clinicLng;
    if (lat == null || lng == null) return;
    final d = Geolocator.distanceBetween(pos.latitude, pos.longitude, lat, lng);

    bool? next;
    if (_inside == true) {
      if (d >= _radiusMeters + _exitMarginMeters) next = false;
    } else if (_inside == false) {
      if (d <= _radiusMeters - _enterMarginMeters) next = true;
    } else {
      // First fix: no hysteresis, just decide.
      next = d <= _radiusMeters;
    }
    if (next == null) return;
    await _publish(next);
  }

  Future<void> _publish(bool inside) async {
    if (_writing) return;
    _writing = true;
    _inside = inside;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefsInside, inside ? 'in' : 'out');
      await _c.rpc('set_clinic_presence_gps', params: {'p_in': inside});
    } catch (_) {
      // Keep the local state; the next position update retries the write.
    } finally {
      _writing = false;
    }
  }
}
