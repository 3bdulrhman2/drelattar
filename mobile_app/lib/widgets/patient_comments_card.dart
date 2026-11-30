import 'package:flutter/material.dart';

import '../services/clinic_extras_service.dart';
import '../theme/app_theme.dart';

/// Website comments waiting for the doctor's approval (آراء العملاء).
class PatientCommentsCard extends StatefulWidget {
  const PatientCommentsCard({super.key});
  @override
  State<PatientCommentsCard> createState() => _PatientCommentsCardState();
}

class _PatientCommentsCardState extends State<PatientCommentsCard> {
  List<PatientComment> _items = [];
  bool _loading = true, _failed = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await ClinicExtrasService.comments();
      if (!mounted) return;
      setState(() {
        _items = r;
        _loading = false;
        _failed = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _failed = true;
      });
    }
  }

  Future<void> _act(PatientComment c, String status) async {
    final old = _items;
    setState(() {
      _items = _items
          .map(
            (x) => x.id == c.id
                ? PatientComment(
                    id: x.id,
                    author: x.author,
                    text: x.text,
                    status: status,
                    createdAt: x.createdAt,
                    rating: x.rating,
                  )
                : x,
          )
          .toList();
    });
    try {
      await ClinicExtrasService.setCommentStatus(c.id, status);
    } catch (_) {
      if (!mounted) return;
      setState(() => _items = old);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذر الحفظ. حاول مرة أخرى.')),
      );
    }
  }

  Future<void> _delete(PatientComment c) async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('حذف التعليق نهائياً؟'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('إلغاء'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('حذف'),
          ),
        ],
      ),
    );
    if (yes != true) return;
    final old = _items;
    setState(() => _items = _items.where((x) => x.id != c.id).toList());
    try {
      await ClinicExtrasService.deleteComment(c.id);
    } catch (_) {
      if (!mounted) return;
      setState(() => _items = old);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذر الحذف. حاول مرة أخرى.')),
      );
    }
  }

  Widget _stars(int n) => Row(
    mainAxisSize: MainAxisSize.min,
    children: List.generate(
      5,
      (i) => Icon(
        i < n ? Icons.star : Icons.star_border,
        size: 14,
        color: Colors.amber.shade700,
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final pending = _items.where((e) => e.status == 'pending').length;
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
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'تعليقات وآراء الموقع ($pending بانتظار الموافقة)',
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.bold,
                  color: context.ink,
                ),
              ),
              IconButton(
                onPressed: () {
                  setState(() => _loading = true);
                  _load();
                },
                icon: const Icon(Icons.refresh, size: 20),
              ),
            ],
          ),
          Text(
            'التعليق لا يظهر في الموقع إلا بعد موافقتك.',
            style: TextStyle(fontSize: 11, color: context.secondaryInk),
          ),
          const SizedBox(height: 12),
          if (_loading)
            const Padding(
              padding: EdgeInsets.all(16),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_failed)
            Text(
              'تعذر تحميل التعليقات. اضغط تحديث.',
              style: TextStyle(fontSize: 12, color: context.secondaryInk),
            )
          else if (_items.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 16),
              child: Center(
                child: Text(
                  'لا توجد تعليقات حتى الآن',
                  style: TextStyle(fontSize: 12, color: context.secondaryInk),
                ),
              ),
            )
          else
            ..._items.map((c) {
              final color = c.status == 'approved'
                  ? Colors.green
                  : c.status == 'rejected'
                  ? Colors.red
                  : Colors.orange;
              final label = c.status == 'approved'
                  ? 'منشور'
                  : c.status == 'rejected'
                  ? 'مرفوض'
                  : 'بانتظار الموافقة';
              return Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: context.canvas,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: context.rule),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            c.author,
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              fontSize: 13,
                              color: context.ink,
                            ),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: color.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            label,
                            style: TextStyle(
                              fontSize: 10,
                              color: color,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (c.rating != null) ...[
                      const SizedBox(height: 4),
                      _stars(c.rating!),
                    ],
                    const SizedBox(height: 6),
                    Text(
                      c.text,
                      style: TextStyle(fontSize: 12, color: context.ink),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      children: [
                        if (c.status != 'approved')
                          FilledButton(
                            onPressed: () => _act(c, 'approved'),
                            style: FilledButton.styleFrom(
                              backgroundColor: Colors.green,
                            ),
                            child: const Text('موافقة'),
                          ),
                        if (c.status != 'rejected')
                          OutlinedButton(
                            onPressed: () => _act(c, 'rejected'),
                            child: const Text('رفض'),
                          ),
                        TextButton(
                          onPressed: () => _delete(c),
                          child: const Text(
                            'حذف',
                            style: TextStyle(color: Colors.red),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }
}
