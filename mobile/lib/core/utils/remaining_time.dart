const expiredDeadlineLabel = 'Délai dépassé';

/// « 1 h 45 min », « 12 min 05 s », « 40 s », « 2 j 3 h ».
String formatRemaining(Duration remaining) {
  if (remaining <= Duration.zero) return expiredDeadlineLabel;
  final days = remaining.inDays;
  final hours = remaining.inHours % 24;
  final minutes = remaining.inMinutes % 60;
  final seconds = (remaining.inSeconds % 60).toString().padLeft(2, '0');
  if (days > 0) return '$days j $hours h';
  if (remaining.inHours > 0) return '${remaining.inHours} h ${minutes.toString().padLeft(2, '0')} min';
  if (minutes > 0) return '$minutes min $seconds s';
  return '${remaining.inSeconds} s';
}
