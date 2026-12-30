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

/// « 9 h 58 » above one hour, « 4:32 » below (Figma 08c, 10).
String formatRemainingShort(Duration remaining) {
  if (remaining <= Duration.zero) return expiredDeadlineLabel;
  final minutes = (remaining.inMinutes % 60).toString().padLeft(2, '0');
  if (remaining.inHours > 0) return '${remaining.inHours}\u00a0h $minutes';
  return '${remaining.inMinutes}:${(remaining.inSeconds % 60).toString().padLeft(2, '0')}';
}

/// « 1 j 6 h », « 5 h », « 40 min » (Figma 21).
String formatRemainingRound(Duration remaining) {
  if (remaining.inDays > 0) return '${remaining.inDays}\u00a0j ${remaining.inHours % 24}\u00a0h';
  if (remaining.inHours > 0) return '${remaining.inHours}\u00a0h';
  return '${remaining.inMinutes}\u00a0min';
}
