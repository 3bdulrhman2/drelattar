import 'dart:async';

import 'package:timezone/data/latest.dart' as tzdata;

import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:flutter/material.dart';

import '../models/appointment.dart';
import '../models/reception_entry.dart';
import '../services/supabase_service.dart';
import '../services/reception_service.dart';
import '../services/widget_service.dart';
import '../theme/app_theme.dart';
import '../utils/clinic_time.dart';
import '../utils/shared_reception_queue.dart';

class ReceptionTab extends StatefulWidget {
  final List<Appointment>? previewAppointments;
  final ReceptionSnapshot? previewSnapshot;
  final Map<String, dynamic>? previewSettings;
  const ReceptionTab({
    super.key,
    this.previewAppointments,
    this.previewSnapshot,
    this.previewSettings,
  });
  @override
  State<ReceptionTab> createState() => _ReceptionTabState();
}

class _ReceptionTabState extends State<ReceptionTab> {
  List<Appointment> _bookings = [];
  ReceptionSnapshot? _snapshot;
  Map<String, dynamic>? _settings;
  bool _loading = true, _busy = false;
  final Map<String, ReceptionEntry> _pendingAdds = {};
  RealtimeChannel? _sync;
  Timer? _refresh, _clock;
  DateTime? _receivedAt;
  String? _error;
  @override
  void initState() {
    super.initState();
    tzdata.initializeTimeZones();
    if (widget.previewAppointments != null) {
      _bookings = widget.previewAppointments!;
      _snapshot = widget.previewSnapshot;
      _settings = widget.previewSettings;
      _receivedAt = DateTime.now();
      _loading = false;
    } else {
      SupabaseService.appointmentChanges.addListener(_reloadBookings);
      _load();
      _clock = Timer.periodic(const Duration(minutes: 1), (_) {
        if (!mounted) return;
        final server = _snapshot?.cairoNow;
        if (server != null) {
          final live = server.add(
            DateTime.now().difference(_receivedAt ?? DateTime.now()),
          );
          if (!DateUtils.isSameDay(server, live)) {
            _load();
            return;
          }
        }
        setState(() {});
      });
      try {
        _sync = Supabase.instance.client
            .channel('reception-patient-free-sync')
            .onPostgresChanges(
              event: PostgresChangeEvent.update,
              schema: 'public',
              table: 'clinic_booking_sync',
              callback: (_) {
                _refresh?.cancel();
                _refresh = Timer(const Duration(milliseconds: 250), () {
                  if (mounted) _load();
                });
              },
            )
            .subscribe();
      } catch (_) {}
    }
  }

  void _reloadBookings() {
    if (mounted) _load();
  }

  @override
  void dispose() {
    SupabaseService.appointmentChanges.removeListener(_reloadBookings);
    _refresh?.cancel();
    _clock?.cancel();
    final channel = _sync;
    if (channel != null) {
      Supabase.instance.client.removeChannel(channel);
    }
    super.dispose();
  }

  Future<void> _load() async {
    if (widget.previewAppointments != null) return;
    try {
      final r = await Future.wait([
        SupabaseService.getAppointments(forceRefresh: true),
        SupabaseService.getClinicSettings(forceRefresh: true),
        ReceptionService.snapshot(),
      ]);
      if (!mounted) return;
      setState(() {
        _bookings = r[0] as List<Appointment>;
        _settings = r[1] as Map<String, dynamic>?;
        _snapshot = r[2] as ReceptionSnapshot;
        _mergePending();
        WidgetService.walkIns = _snapshot!.entries;
        WidgetService.pushAppointments(_bookings);
        _receivedAt = DateTime.now();
        _error = null;
        _loading = false;
      });
    } catch (_) {
      if (mounted)
        setState(() {
          _error = 'تعذر تحديث الدور. لم يتم تأكيد أي تغيير. أعد المحاولة.';
          _loading = false;
        });
    }
  }

  /// Keeps optimistic (not yet confirmed) walk-ins visible across refreshes.
  void _mergePending() {
    final snap = _snapshot;
    if (snap == null || _pendingAdds.isEmpty) return;
    final extra = _pendingAdds.values.where(
      (p) => !snap.entries.any(
        (e) =>
            e.name == p.name &&
            !e.arrivedAt.isBefore(p.arrivedAt.subtract(const Duration(minutes: 2))),
      ),
    );
    _snapshot = ReceptionSnapshot(snap.cairoNow, [...snap.entries, ...extra]);
  }

  Future<void> _add() async {
    if (widget.previewAppointments != null) return;
    final controller = TextEditingController();
    final ageController = TextEditingController();
    final phoneController = TextEditingController();
    final request = ReceptionService.requestId();
    List<({String id, String label})> saved = [];
    try {
      saved = await ReceptionService.addresses();
    } catch (_) {}
    if (!mounted) return;
    String? address;
    final result = await showDialog<({String name, int? age, String? address, String? phone})>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          title: const Text('إضافة مريض لقائمة انتظار اليوم'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: controller,
                  maxLength: 120,
                  decoration: const InputDecoration(labelText: 'اسم المريض'),
                ),
                TextField(
                  controller: phoneController,
                  keyboardType: TextInputType.phone,
                  maxLength: 16,
                  decoration: const InputDecoration(labelText: 'رقم التليفون (اختياري)'),
                ),
                TextField(
                  controller: ageController,
                  keyboardType: TextInputType.number,
                  maxLength: 3,
                  decoration: const InputDecoration(labelText: 'السن (اختياري)'),
                ),
                DropdownButtonFormField<String?>(
                  key: ValueKey(saved.length),
                  initialValue: address,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'العنوان (اختياري)'),
                  items: [
                    const DropdownMenuItem<String?>(
                      value: null,
                      child: Text('بدون عنوان'),
                    ),
                    ...saved.map(
                      (a) => DropdownMenuItem<String?>(
                        value: a.label,
                        child: Text(a.label, overflow: TextOverflow.ellipsis),
                      ),
                    ),
                  ],
                  onChanged: (v) => setD(() => address = v),
                ),
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: TextButton.icon(
                    onPressed: () async {
                      await _manageAddresses(ctx);
                      try {
                        final fresh = await ReceptionService.addresses();
                        setD(() {
                          saved = fresh;
                          if (!saved.any((a) => a.label == address)) address = null;
                        });
                      } catch (_) {}
                    },
                    icon: const Icon(Icons.edit_location_alt_outlined, size: 18),
                    label: const Text('إدارة العناوين'),
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('إلغاء'),
            ),
            FilledButton(
              onPressed: () {
                final v = controller.text.trim();
                if (v.length < 2) return;
                final ageText = ageController.text.trim();
                final age = int.tryParse(ageText);
                if (ageText.isNotEmpty && (age == null || age > 120)) return;
                final phone = phoneController.text.replaceAll(RegExp(r'[\s-]'), '');
                if (phone.isNotEmpty &&
                    !RegExp(r'^(\+20|0020|0)?1[0125][0-9]{8}$').hasMatch(phone)) {
                  ScaffoldMessenger.of(ctx).showSnackBar(
                    const SnackBar(content: Text('رقم التليفون غير صحيح')),
                  );
                  return;
                }
                Navigator.pop(ctx, (name: v, age: age, address: address, phone: phone.isEmpty ? null : phone));
              },
              child: const Text('إضافة للانتظار'),
            ),
          ],
        ),
      ),
    );
    controller.dispose();
    ageController.dispose();
    phoneController.dispose();
    final name = result?.name;
    if (name == null || !mounted) return;
    // Optimistic: the patient shows in the queue at once; the server save runs in the background.
    final nowLocal = _snapshot == null
        ? DateTime.now()
        : _snapshot!.cairoNow.add(
            DateTime.now().difference(_receivedAt ?? DateTime.now()),
          );
    final temp = ReceptionEntry(
      id: 'pending-$request',
      name: name,
      status: 'waiting',
      arrivedAt: nowLocal,
    );
    setState(() {
      _pendingAdds[request] = temp;
      _mergePending();
    });
    unawaited(_saveAdd(request, name, result!.age, result.address, result.phone));
  }

  Future<void> _manageAddresses(BuildContext context) async {
    final input = TextEditingController();
    var list = <({String id, String label})>[];
    try {
      list = await ReceptionService.addresses();
    } catch (_) {}
    if (!context.mounted) return;
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setM) => AlertDialog(
          title: const Text('العناوين المحفوظة'),
          content: SizedBox(
            width: double.maxFinite,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: input,
                        maxLength: 300,
                        decoration: const InputDecoration(labelText: 'عنوان جديد'),
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.add_circle),
                      tooltip: 'إضافة',
                      onPressed: () async {
                        final v = input.text.trim();
                        if (v.length < 2) return;
                        try {
                          await ReceptionService.addAddress(v);
                          final fresh = await ReceptionService.addresses();
                          input.clear();
                          setM(() => list = fresh);
                        } catch (_) {}
                      },
                    ),
                  ],
                ),
                Flexible(
                  child: ListView(
                    shrinkWrap: true,
                    children: list
                        .map(
                          (a) => ListTile(
                            dense: true,
                            title: Text(a.label),
                            trailing: IconButton(
                              icon: const Icon(Icons.delete_outline, color: Colors.red),
                              tooltip: 'حذف',
                              onPressed: () async {
                                try {
                                  await ReceptionService.deleteAddress(a.id);
                                  final fresh = await ReceptionService.addresses();
                                  setM(() => list = fresh);
                                } catch (_) {}
                              },
                            ),
                          ),
                        )
                        .toList(),
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('تم')),
          ],
        ),
      ),
    );
    input.dispose();
  }

  Future<void> _saveAdd(
    String request,
    String name,
    int? age,
    String? address,
    String? phone,
  ) async {
    try {
      final saved = await ReceptionService.add(
        request,
        name,
        age: age,
        address: address,
        phone: phone,
      );
      _pendingAdds.remove(request);
      await _load();
      if (!mounted) return;
      final apptId = saved?['appointment_id'] as String?;
      String? slot;
      if (apptId != null) {
        slot = _bookings.where((b) => b.id == apptId).firstOrNull?.appointmentTime;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            slot != null
                ? 'تمت الإضافة للانتظار وأُغلق معاد $slot على الموقع'
                : 'تمت الإضافة للانتظار. لا يوجد معاد متاح اليوم ليُغلق على الموقع.',
          ),
        ),
      );
    } catch (_) {
      // Roll back quietly: remove the optimistic row and say so once.
      _pendingAdds.remove(request);
      if (!mounted) return;
      setState(() {
        final snap = _snapshot;
        if (snap != null) {
          _snapshot = ReceptionSnapshot(
            snap.cairoNow,
            snap.entries.where((e) => e.id != 'pending-$request').toList(),
          );
        }
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('لم تتم إضافة المريض. أعد المحاولة.'),
        ),
      );
    }
  }

  Future<void> _status(ReceptionItem item, String value) async {
    if (widget.previewAppointments != null) return;
    if (value == 'in_consultation') {
      final current =
          _snapshot?.entries.any(
                (e) =>
                    DateUtils.isSameDay(e.arrivedAt, _snapshot!.cairoNow) &&
                    e.status == 'in_consultation',
              ) ==
              true ||
          _bookings.any(
            (b) =>
                b.appointmentDate ==
                    _dayKey(_snapshot?.cairoNow ?? DateTime.now()) &&
                b.status == 'in_consultation',
          );
      if (current) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'أنهِ الكشف الحالي أولاً، وباقي المرضى يفضلوا في الانتظار',
            ),
          ),
        );
        return;
      }
      final yes = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('بدء الكشف؟'),
          content: Text('نقل ${item.name} من قائمة الانتظار إلى الدور الحالي؟'),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('يفضل في الانتظار'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('ابدأ الكشف'),
            ),
          ],
        ),
      );
      if (yes != true || !mounted) return;
    }
    if (item.id.startsWith('pending-')) return;
    final before = _snapshot;
    // Optimistic: show the new status at once, confirm in the background.
    if (item.source != 'website' && before != null) {
      setState(() {
        _snapshot = ReceptionSnapshot(
          before.cairoNow,
          before.entries
              .map(
                (e) => e.id == item.id
                    ? ReceptionEntry(
                        id: e.id,
                        name: e.name,
                        status: value,
                        arrivedAt: e.arrivedAt,
                        startedAt: value == 'in_consultation'
                            ? DateTime.now()
                            : e.startedAt,
                        appointmentId: e.appointmentId,
                      )
                    : e,
              )
              .toList(),
        );
      });
    }
    unawaited(_saveStatus(item, value));
  }

  Future<void> _saveStatus(ReceptionItem item, String value) async {
    try {
      if (item.source == 'website') {
        final ok = await SupabaseService.updateAppointmentStatus(item.id, value);
        if (!ok) throw StateError('save failed');
      } else {
        await ReceptionService.status(item.id, value);
      }
      await _load();
    } catch (_) {
      await _load(); // roll back to server truth
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('لم يتم تأكيد التغيير وتمت إعادة الحالة السابقة.'),
          ),
        );
      }
    }
  }

  String _dayKey(DateTime d) =>
      '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
  @override
  Widget build(BuildContext context) {
    final now = _snapshot == null
        ? DateTime.now()
        : _snapshot!.cairoNow.add(
            DateTime.now().difference(_receivedAt ?? DateTime.now()),
          );
    final date =
        '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final linkedIds = (_snapshot?.entries ?? const <ReceptionEntry>[])
        .map((e) => e.appointmentId)
        .whereType<String>()
        .toSet();
    final online = _bookings
        .where(
          (a) =>
              a.appointmentDate == date &&
              a.status != 'cancelled' &&
              !linkedIds.contains(a.id),
        )
        .map(
          (a) => ReceptionItem(
            id: a.id,
            name: a.patientName,
            source: 'website',
            status: a.status,
            time: DateTime.parse('${a.appointmentDate}T${a.appointmentTime}'),
          ),
        )
        .toList();
    final b = Map<String, dynamic>.from(_settings?['bookingSettings'] ?? {});
    final friday = now.weekday == DateTime.friday;
    DateTime? bound(String key) => DateTime.tryParse(
      '$date'
      'T${b[key] ?? ''}',
    );
    final opens = bound(friday ? 'startTimeFriday' : 'startTime'),
        closes = bound(friday ? 'endTimeFriday' : 'endTime');
    ReceptionSchedule? schedule;
    if (_snapshot != null &&
        opens != null &&
        closes != null &&
        closes.isAfter(opens))
      schedule = calculateReception(
        policy: ReceptionPolicy(opensAt: opens, closesAt: closes, now: now),
        website: online,
        walkIns: _snapshot!.entries
            .where((e) => DateUtils.isSameDay(e.arrivedAt, now))
            .map(
              (e) => ReceptionItem(
                id: e.id,
                name: e.name,
                source: 'walkin',
                status: e.status,
                time: e.status == 'in_consultation'
                    ? (e.startedAt ?? e.arrivedAt)
                    : e.arrivedAt,
              ),
            )
            .toList(),
      );
    final items = schedule?.items ?? online;
    final unplaced = schedule?.unplaced ?? <ReceptionItem>[];
    final all = [...items, ...unplaced];
    final visible = all
        .where(
          (i) =>
              i.source != 'website' ||
              ['arrived', 'in_consultation', 'completed'].contains(i.status),
        )
        .toList();
    // Numbers follow the queue (entry) order shared by website and reception
    // patients, not the order people arrived or registered.
    final registered = visible;
    final current = visible
        .where((i) => i.status == 'in_consultation')
        .firstOrNull;
    final waiting = visible
        .where((i) => !['completed', 'in_consultation'].contains(i.status))
        .toList();
    final completed = registered.where((i) => i.status == 'completed').toList();
    final interactive = _snapshot != null && !_busy;
    // Next call follows the existing calculated queue, not display numbering.
    final next = visible
        .where((i) => !['completed', 'in_consultation'].contains(i.status))
        .firstOrNull;
    String number(ReceptionItem i) =>
        _digits((registered.indexOf(i) + 1).toString().padLeft(2, '0'));
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 24),
        children: [
          Text(
            'الدور والاستقبال',
            style: TextStyle(
              fontSize: 23,
              fontWeight: FontWeight.bold,
              color: context.ink,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'قائمة اليوم · ${_digits(date)}',
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.bold,
              color: context.accent,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'الأرقام حسب التسجيل · العرض حسب موعد الكشف',
            style: TextStyle(fontSize: 11, color: context.secondaryInk),
          ),
          const SizedBox(height: 4),
          Text(
            () {
              final bookedToday = _bookings
                  .where(
                    (b) => b.appointmentDate == date && b.status != 'cancelled',
                  )
                  .length;
              final cap =
                  int.tryParse(
                    '${_settings?['bookingSettings']?['maxDailyBookings'] ?? ''}',
                  ) ??
                  25;
              final full = bookedToday >= cap;
              return 'حجوزات اليوم على الموقع: ${_digits('$bookedToday')} من ${_digits('$cap')}${full ? ' · اليوم مكتمل على الموقع' : ''}';
            }(),
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.bold,
              color: context.secondaryInk,
            ),
          ),
          const SizedBox(height: 18),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Text(_error!, style: const TextStyle(color: Colors.red)),
            ),
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: const Color(0xFF173F94),
              borderRadius: BorderRadius.circular(24),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'الدور الحالي',
                  style: TextStyle(color: Colors.white70, fontSize: 12),
                ),
                const SizedBox(height: 8),
                Text(
                  current == null ? '—' : number(current),
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 44,
                    fontWeight: FontWeight.bold,
                    height: 1.2,
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  current?.name ?? 'لا يوجد مريض داخل الكشف',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 19,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                if (current != null) ...[
                  const SizedBox(height: 12),
                  Align(
                    alignment: AlignmentDirectional.centerEnd,
                    child: FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: Colors.white.withValues(alpha: 0.15),
                        foregroundColor: Colors.white,
                      ),
                      onPressed: interactive
                          ? () => _status(current, 'completed')
                          : null,
                      child: const Text('إنهاء الزيارة'),
                    ),
                  ),
                ],
              ],
            ),
          ),
          ...visible
              .where((i) => i.status == 'in_consultation' && i != current)
              .map(
                (i) => _queueCard(context, i, number(i), false, interactive),
              ),
          const SizedBox(height: 22),
          Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: const BoxDecoration(
                  color: Color(0xFF173F94),
                  shape: BoxShape.circle,
                ),
                child: IconButton(
                  onPressed: interactive && schedule != null ? _add : null,
                  tooltip: 'إضافة مريض',
                  icon: const Icon(
                    Icons.person_add_alt,
                    color: Colors.white,
                    size: 21,
                  ),
                ),
              ),
              const SizedBox(width: 9),
              Expanded(
                child: Text(
                  'قائمة الانتظار',
                  style: TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.bold,
                    color: context.ink,
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 7,
                ),
                decoration: BoxDecoration(
                  color: context.panel,
                  borderRadius: BorderRadius.circular(9),
                ),
                child: Text(
                  '${_digits(waiting.length.toString())} متبقين',
                  style: TextStyle(fontSize: 11, color: context.secondaryInk),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          if (_loading)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (waiting.isEmpty)
            Padding(
              padding: const EdgeInsets.all(24),
              child: Text(
                'لا يوجد مرضى في قائمة الانتظار',
                style: TextStyle(color: context.secondaryInk),
              ),
            ),
          ...waiting.map(
            (i) => _queueCard(
              context,
              i,
              number(i),
              unplaced.contains(i),
              interactive,
            ),
          ),
          if (waiting.isNotEmpty) ...[
            const SizedBox(height: 16),
            FilledButton(
              onPressed:
                  interactive &&
                      current == null &&
                      ['waiting', 'arrived'].contains(next?.status)
                  ? () => _status(next!, 'in_consultation')
                  : null,
              style: FilledButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 17),
              ),
              child: const Text(
                'بدء كشف التالي',
                style: TextStyle(fontWeight: FontWeight.bold),
              ),
            ),
          ],
          if (current != null && waiting.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Text(
                'المرضى في الانتظار حتى إنهاء الكشف الحالي وبدء كشف جديد.',
                style: TextStyle(fontSize: 11, color: context.secondaryInk),
              ),
            ),
          const SizedBox(height: 14),
          Text(
            'الأوقات تقديرية للاستقبال. حجوزات الموقع ثابتة، والحجز المنتظر للتأكيد يحتفظ بوقته.',
            style: TextStyle(fontSize: 11, color: context.secondaryInk),
          ),
          if (schedule == null)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Text(
                'الدور المشترك غير جاهز أو مواعيد العمل غير متاحة. لا يتم حفظ أسماء محلياً.',
                style: TextStyle(fontSize: 11, color: context.secondaryInk),
              ),
            ),
          if (unplaced.isNotEmpty)
            const Padding(
              padding: EdgeInsets.only(top: 10),
              child: Text(
                'بعض المرضى بدون موعد متاح داخل وقت العمل',
                style: TextStyle(fontSize: 11, color: Colors.red),
              ),
            ),
          if (completed.isNotEmpty) ...[
            const SizedBox(height: 18),
            ExpansionTile(
              key: const PageStorageKey('reception-completed'),
              initiallyExpanded: false,
              tilePadding: const EdgeInsets.symmetric(horizontal: 4),
              title: Text(
                'تم الكشف (${_digits(completed.length.toString())})',
                style: TextStyle(
                  fontWeight: FontWeight.bold,
                  color: context.ink,
                ),
              ),
              children: completed
                  .map((i) => _queueCard(context, i, number(i), false, false))
                  .toList(),
            ),
          ],
        ],
      ),
    );
  }

  String _digits(String value) {
    const arabic = '٠١٢٣٤٥٦٧٨٩';
    return value.replaceAllMapped(
      RegExp(r'[0-9]'),
      (m) => arabic[int.parse(m[0]!)],
    );
  }

  Widget _queueCard(
    BuildContext context,
    ReceptionItem i,
    String number,
    bool unscheduled,
    bool interactive,
  ) => Container(
    margin: const EdgeInsets.only(top: 10),
    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 17),
    decoration: BoxDecoration(
      color: context.panel,
      borderRadius: BorderRadius.circular(19),
    ),
    child: Row(
      children: [
        Text(
          number,
          style: TextStyle(
            color: context.accent,
            fontSize: 29,
            fontWeight: FontWeight.w500,
          ),
        ),
        const SizedBox(width: 15),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                i.name,
                style: TextStyle(
                  fontWeight: FontWeight.bold,
                  fontSize: 16,
                  color: context.ink,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                '${unscheduled ? 'بدون موعد متاح' : clinicTime('${i.time.hour.toString().padLeft(2, '0')}:${i.time.minute.toString().padLeft(2, '0')}')} · ${i.status == 'pending'
                    ? 'في انتظار التأكيد'
                    : i.status == 'arrived'
                    ? 'حضر العيادة'
                    : i.status == 'completed'
                    ? 'تم الكشف'
                    : i.status == 'in_consultation'
                    ? 'داخل الكشف'
                    : i.source == 'website'
                    ? 'مؤكد · حجز موقع'
                    : 'في الانتظار'}',
                style: TextStyle(fontSize: 10, color: context.secondaryInk),
              ),
            ],
          ),
        ),
        if (i.status == 'in_consultation' ||
            i.status == 'arrived' ||
            i.status == 'waiting' && i.source == 'walkin')
          PopupMenuButton<String>(
            enabled:
                interactive &&
                (i.status == 'in_consultation' ||
                    !(_snapshot?.entries.any(
                              (e) => e.status == 'in_consultation',
                            ) ==
                            true ||
                        _bookings.any(
                          (b) =>
                              b.appointmentDate ==
                                  _dayKey(
                                    _snapshot?.cairoNow ?? DateTime.now(),
                                  ) &&
                              b.status == 'in_consultation',
                        ))),
            icon: Icon(
              Icons.chevron_left,
              color: context.secondaryInk,
              size: 19,
            ),
            onSelected: (value) => _status(i, value),
            itemBuilder: (_) => [
              PopupMenuItem(
                value: i.status == 'in_consultation'
                    ? 'completed'
                    : 'in_consultation',
                child: Text(
                  i.status == 'in_consultation' ? 'تم الكشف' : 'بدء الكشف',
                ),
              ),
            ],
          )
        else
          Icon(Icons.chevron_left, color: context.secondaryInk, size: 19),
      ],
    ),
  );
}
