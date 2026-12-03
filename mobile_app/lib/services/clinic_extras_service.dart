import 'package:supabase_flutter/supabase_flutter.dart';

class PatientComment {
  final String id, author, text, status, createdAt;
  final int? rating;
  const PatientComment({
    required this.id,
    required this.author,
    required this.text,
    required this.status,
    required this.createdAt,
    this.rating,
  });
  factory PatientComment.fromJson(Map<String, dynamic> j) => PatientComment(
    id: j['id'].toString(),
    author: j['author_name']?.toString() ?? '',
    text: j['comment']?.toString() ?? '',
    status: j['status']?.toString() ?? 'pending',
    createdAt: j['created_at']?.toString() ?? '',
    rating: int.tryParse(j['rating']?.toString() ?? ''),
  );
}

/// Website comments (patient_comments) and the doctor-in-clinic indicator.
class ClinicExtrasService {
  static SupabaseClient get _c => Supabase.instance.client;

  static Future<List<PatientComment>> comments() async {
    final r = await _c
        .from('patient_comments')
        .select('id,author_name,comment,rating,status,created_at')
        .order('created_at', ascending: false)
        .limit(300);
    return (r as List)
        .map((e) => PatientComment.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  static Future<void> setCommentStatus(String id, String status) async {
    await _c
        .from('patient_comments')
        .update({
          'status': status,
          'approved_at': status == 'approved'
              ? DateTime.now().toUtc().toIso8601String()
              : null,
        })
        .eq('id', id);
  }

  static Future<void> deleteComment(String id) async {
    await _c.from('patient_comments').delete().eq('id', id);
  }

  /// 'auto' | 'in' | 'out' | 'gps' (manual choice counts only for today, Cairo time).
  static Future<String> presence() async {
    final r = await _c.rpc('get_clinic_presence');
    final m = r is Map ? r['mode']?.toString() : null;
    return (m == 'in' || m == 'out' || m == 'gps') ? m! : 'auto';
  }

  static Future<void> setPresence(String mode) async {
    await _c.rpc('set_clinic_presence', params: {'p_mode': mode});
  }

  /// Full presence state: mode, date, gps flag and clinic geofence config.
  static Future<Map<String, dynamic>> presenceState() async {
    final r = await _c.rpc('get_clinic_presence');
    return r is Map ? Map<String, dynamic>.from(r) : <String, dynamic>{};
  }

  /// Saves the clinic geofence (called from the "set clinic location here" button).
  static Future<void> setPresenceGeo(double lat, double lng, int radiusMeters) async {
    await _c.rpc('set_clinic_presence_geo', params: {
      'p_lat': lat,
      'p_lng': lng,
      'p_radius': radiusMeters,
    });
  }
}
