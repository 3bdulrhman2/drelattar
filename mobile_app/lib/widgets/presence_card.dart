import 'package:flutter/material.dart';

import '../services/clinic_extras_service.dart';
import '../theme/app_theme.dart';

/// Doctor-in-clinic indicator shown at the top of the website.
class PresenceCard extends StatefulWidget {
  const PresenceCard({super.key});
  @override
  State<PresenceCard> createState() => _PresenceCardState();
}

class _PresenceCardState extends State<PresenceCard> {
  String _mode = 'auto';
  bool _loaded = false;

  @override
  void initState() {
    super.initState();
    ClinicExtrasService.presence()
        .then((m) {
          if (mounted) {
            setState(() {
              _mode = m;
              _loaded = true;
            });
          }
        })
        .catchError((_) {
          if (mounted) setState(() => _loaded = true);
        });
  }

  Future<void> _set(String m) async {
    final old = _mode;
    setState(() => _mode = m);
    try {
      await ClinicExtrasService.setPresence(m);
    } catch (_) {
      if (!mounted) return;
      setState(() => _mode = old);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذر الحفظ. حاول مرة أخرى.')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    Widget opt(String m, String label) => ChoiceChip(
      label: Text(label),
      selected: _mode == m,
      onSelected: _loaded ? (_) => _set(m) : null,
    );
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
            'التلقائي يتبع مواعيد العمل. الاختيار اليدوي يسري اليوم فقط ويرجع تلقائي من بكرة.',
            style: TextStyle(fontSize: 11, color: context.secondaryInk),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            children: [
              opt('auto', 'تلقائي'),
              opt('in', 'الدكتور موجود'),
              opt('out', 'الدكتور غير موجود'),
            ],
          ),
        ],
      ),
    );
  }
}
