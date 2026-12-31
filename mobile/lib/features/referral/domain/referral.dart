import 'package:flutter/foundation.dart';

import '../../../core/network/result.dart';

enum ReferralStatus {
  pending('PENDING', 'En attente'),
  rewarded('REWARDED', 'Avoir reçu'),
  rejected('REJECTED', 'Refusé'),
  expired('EXPIRED', 'Expiré');

  const ReferralStatus(this.apiName, this.label);

  final String apiName;
  final String label;

  static ReferralStatus fromApi(Object? value) =>
      values.firstWhere((status) => status.apiName == value, orElse: () => pending);
}

int _int(Object? value) => (value as num?)?.toInt() ?? 0;

DateTime _date(Object? value) => DateTime.parse(value! as String);

/// Someone who signed up with the code of the user.
@immutable
class SponsoredFriend {
  const SponsoredFriend({required this.firstName, required this.status, required this.amount, required this.expiresAt});

  factory SponsoredFriend.fromJson(Map<String, dynamic> json) => SponsoredFriend(
    firstName: json['firstName'] as String? ?? '',
    status: ReferralStatus.fromApi(json['status']),
    amount: _int(json['amount']),
    expiresAt: _date(json['expiresAt']),
  );

  final String firstName;
  final ReferralStatus status;
  final int amount;
  final DateTime expiresAt;
}

/// The code the user entered: what they get after their first rental.
typedef ReferralAttribution = ({ReferralStatus status, int amount, DateTime expiresAt});

/// `GET /me/referral` (WF-37).
@immutable
class ReferralOverview {
  const ReferralOverview({
    required this.code,
    required this.referrerReward,
    required this.refereeReward,
    required this.validityDays,
    required this.canClaim,
    required this.earned,
    required this.friends,
    this.attribution,
  });

  factory ReferralOverview.fromJson(Map<String, dynamic> json) {
    final rewards = json['rewards'] as Map<String, dynamic>? ?? const {};
    final attribution = json['attribution'] as Map<String, dynamic>?;
    return ReferralOverview(
      code: json['code'] as String,
      referrerReward: _int(rewards['referrer']),
      refereeReward: _int(rewards['referee']),
      validityDays: _int(rewards['validityDays']),
      canClaim: json['canClaim'] as bool? ?? false,
      earned: _int(json['earned']),
      friends: ((json['referrals'] as List?) ?? const [])
          .map((item) => SponsoredFriend.fromJson(item as Map<String, dynamic>))
          .toList(),
      attribution: attribution == null
          ? null
          : (
              status: ReferralStatus.fromApi(attribution['status']),
              amount: _int(attribution['amount']),
              expiresAt: _date(attribution['expiresAt']),
            ),
    );
  }

  final String code;
  final int referrerReward;
  final int refereeReward;
  final int validityDays;

  /// The account is new enough to enter the code of a friend.
  final bool canClaim;
  final int earned;
  final List<SponsoredFriend> friends;
  final ReferralAttribution? attribution;
}

abstract interface class ReferralRepository {
  Future<Result<ReferralOverview>> overview();

  Future<Result<ReferralOverview>> claim(String code);

  /// The amount added to the wallet.
  Future<Result<int>> redeemCoupon(String code);
}
