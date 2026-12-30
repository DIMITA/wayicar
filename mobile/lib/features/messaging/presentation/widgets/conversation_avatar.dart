import 'package:flutter/material.dart';

import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_theme.dart';
import '../../domain/conversation.dart';

/// Initials on soft green, white on green for Wayicar (Figma « Avatar »).
class ConversationAvatar extends StatelessWidget {
  const ConversationAvatar(this.conversation, {super.key}) : _size = AppSizes.conversationAvatar;

  const ConversationAvatar.small(this.conversation, {super.key}) : _size = AppSizes.chatAvatar;

  final Conversation conversation;
  final double _size;

  @override
  Widget build(BuildContext context) {
    final isSupport = conversation.isSupport;
    final style = _size == AppSizes.chatAvatar ? context.textStyles.labelMedium : context.textStyles.titleSmall;
    return ExcludeSemantics(
      child: CircleAvatar(
        radius: _size / 2,
        backgroundColor: isSupport ? context.colors.primary : context.tokens.brandSoft,
        child: Text(
          conversation.initials,
          style: style?.copyWith(color: isSupport ? context.colors.onPrimary : context.colors.onPrimaryContainer),
        ),
      ),
    );
  }
}
