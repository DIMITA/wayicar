import 'package:flutter/foundation.dart';

import 'vehicle.dart';
import 'vehicle_codes.dart';

int? _int(Object? value) => (value as num?)?.toInt();

/// A version of a vehicle document (GET /me/vehicles/:id/documents).
@immutable
class VehicleDocument {
  const VehicleDocument({
    required this.id,
    required this.type,
    required this.status,
    required this.validity,
    this.documentNumber,
    this.holderName,
    this.expiryDate,
    this.issuingAuthority,
    this.rejectionReason,
    this.reviewMessage,
    this.replacementRequestedAt,
    this.createdAt,
  });

  factory VehicleDocument.fromJson(Map<String, dynamic> json) => VehicleDocument(
        id: json['id'] as String,
        type: VehicleDocumentType.fromApi(json['type']) ?? VehicleDocumentType.registration,
        status: DocumentStatus.fromApi(json['status']),
        validity: DocumentValidity.fromApi(json['validity']),
        documentNumber: json['documentNumber'] as String?,
        holderName: json['holderName'] as String?,
        expiryDate: json['expiryDate'] as String?,
        issuingAuthority: json['issuingAuthority'] as String?,
        rejectionReason: json['rejectionReason'] as String?,
        reviewMessage: json['reviewMessage'] as String?,
        replacementRequestedAt: parseInstant(json['replacementRequestedAt']),
        createdAt: parseInstant(json['createdAt']),
      );

  final String id;
  final VehicleDocumentType type;
  final DocumentStatus status;
  final DocumentValidity validity;
  final String? documentNumber;
  final String? holderName;
  final String? expiryDate;
  final String? issuingAuthority;
  final String? rejectionReason;
  final String? reviewMessage;

  /// Support asks for a new document (message in [reviewMessage]).
  final DateTime? replacementRequestedAt;
  final DateTime? createdAt;
}

@immutable
class PriceRule {
  const PriceRule({
    required this.id,
    required this.kind,
    required this.label,
    required this.startDate,
    required this.endDate,
    required this.dailyPrice,
    required this.discountPercent,
    required this.status,
  });

  factory PriceRule.fromJson(Map<String, dynamic> json) => PriceRule(
        id: json['id'] as String,
        kind: PriceRuleKind.fromApi(json['kind']),
        label: json['label'] as String?,
        startDate: json['startDate'] as String? ?? '',
        endDate: json['endDate'] as String? ?? '',
        dailyPrice: _int(json['dailyPrice']),
        discountPercent: _int(json['discountPercent']),
        status: PriceRuleStatus.fromApi(json['status']),
      );

  final String id;
  final PriceRuleKind kind;
  final String? label;

  /// Local dates `AAAA-MM-JJ`, both included.
  final String startDate;
  final String endDate;
  final int? dailyPrice;
  final int? discountPercent;
  final PriceRuleStatus status;
}

@immutable
class QuoteOptionLine {
  const QuoteOptionLine({required this.code, required this.unit, required this.quantity, required this.amount});

  factory QuoteOptionLine.fromJson(Map<String, dynamic> json) => QuoteOptionLine(
        code: json['code'] as String? ?? '',
        unit: OptionUnit.fromApi(json['unit']),
        quantity: _int(json['quantity']) ?? 0,
        amount: _int(json['amount']) ?? 0,
      );

  final String code;
  final OptionUnit unit;
  final int quantity;
  final int amount;
}

/// Server quote (GET /me/vehicles/:id/quote): seasonal rates and promotions
/// included; service fees, deposit and taxes come with MFC-05/06.
@immutable
class VehicleQuote {
  const VehicleQuote({
    required this.days,
    required this.baseAmount,
    required this.promotionDiscount,
    required this.longDurationDiscountPercent,
    required this.longDurationDiscount,
    required this.options,
    required this.optionsAmount,
    required this.totalAmount,
    required this.includedKm,
    required this.available,
    required this.unavailableReasons,
  });

  factory VehicleQuote.fromJson(Map<String, dynamic> json) => VehicleQuote(
        days: _int(json['days']) ?? 0,
        baseAmount: _int(json['baseAmount']) ?? 0,
        promotionDiscount: _int(json['promotionDiscount']) ?? 0,
        longDurationDiscountPercent: _int(json['longDurationDiscountPercent']) ?? 0,
        longDurationDiscount: _int(json['longDurationDiscount']) ?? 0,
        options: ((json['options'] as List?) ?? const [])
            .map((item) => QuoteOptionLine.fromJson(item as Map<String, dynamic>))
            .toList(),
        optionsAmount: _int(json['optionsAmount']) ?? 0,
        totalAmount: _int(json['totalAmount']) ?? 0,
        includedKm: _int(json['includedKm']),
        available: json['available'] as bool? ?? false,
        unavailableReasons: ((json['unavailableReasons'] as List?) ?? const []).map((r) => r.toString()).toList(),
      );

  final int days;
  final int baseAmount;
  final int promotionDiscount;
  final int longDurationDiscountPercent;
  final int longDurationDiscount;
  final List<QuoteOptionLine> options;
  final int optionsAmount;
  final int totalAmount;
  final int? includedKm;
  final bool available;
  final List<String> unavailableReasons;
}

@immutable
class Maintenance {
  const Maintenance({
    required this.id,
    required this.type,
    required this.status,
    required this.startAt,
    required this.endAt,
    required this.description,
    required this.resolution,
    required this.critical,
    this.cost,
    this.provider,
    this.mileageKm,
    this.hasInvoice = false,
  });

  factory Maintenance.fromJson(Map<String, dynamic> json) => Maintenance(
        id: json['id'] as String,
        type: MaintenanceType.fromApi(json['type']),
        status: MaintenanceStatus.fromApi(json['status']),
        startAt: parseInstant(json['startAt'])!,
        endAt: parseInstant(json['endAt']),
        description: json['description'] as String?,
        resolution: json['resolution'] as String?,
        critical: json['critical'] as bool? ?? false,
        cost: _int(json['cost']),
        provider: json['provider'] as String?,
        mileageKm: _int(json['mileageKm']),
        hasInvoice: json['hasInvoice'] as bool? ?? false,
      );

  final String id;
  final MaintenanceType type;
  final MaintenanceStatus status;
  final DateTime startAt;

  /// Null: immobilised without end date.
  final DateTime? endAt;
  final String? description;
  final String? resolution;

  /// Only Wayicar can close it.
  final bool critical;

  /// Paid by the owner, in FCFA (MFC-12I).
  final int? cost;
  final String? provider;
  final int? mileageKm;
  final bool hasInvoice;

  bool get isClosed => status == MaintenanceStatus.closed;

  bool get canExtend => !isClosed && status != MaintenanceStatus.resolved;

  bool get canResolve => !isClosed && status != MaintenanceStatus.resolved;

  bool get canClose => status == MaintenanceStatus.resolved && !critical;
}

/// Answer of a declaration or an extension: the bookings it touches.
@immutable
class MaintenanceChange {
  const MaintenanceChange({required this.maintenance, required this.impactedBookingIds});

  factory MaintenanceChange.fromJson(Map<String, dynamic> json) => MaintenanceChange(
        maintenance: Maintenance.fromJson(json),
        impactedBookingIds: ((json['impactedBookingIds'] as List?) ?? const []).map((id) => id.toString()).toList(),
      );

  final Maintenance maintenance;
  final List<String> impactedBookingIds;
}

@immutable
class VehicleHistoryEntry {
  const VehicleHistoryEntry({
    required this.id,
    required this.action,
    required this.byOwner,
    required this.fromStatus,
    required this.toStatus,
    required this.changedFields,
    required this.reason,
    required this.comment,
    required this.occurredAt,
  });

  /// [ownerId] tells the owner's own actions from Wayicar's.
  factory VehicleHistoryEntry.fromJson(Map<String, dynamic> json, {String? ownerId}) {
    final details = json['details'];
    final changes = details is Map ? details['changes'] : null;
    final actorId = json['actorId'] as String?;
    return VehicleHistoryEntry(
      id: json['id'] as String,
      action: json['action'] as String? ?? '',
      byOwner: actorId != null && actorId == ownerId,
      fromStatus: json['fromStatus'] == null ? null : VehicleStatus.fromApi(json['fromStatus']),
      toStatus: json['toStatus'] == null ? null : VehicleStatus.fromApi(json['toStatus']),
      changedFields: changes is Map ? changes.keys.map((key) => key.toString()).toList() : const [],
      reason: json['reason'] as String?,
      comment: json['comment'] as String?,
      occurredAt: parseInstant(json['occurredAt']),
    );
  }

  final String id;
  final String action;
  final bool byOwner;
  final VehicleStatus? fromStatus;
  final VehicleStatus? toStatus;
  final List<String> changedFields;
  final String? reason;
  final String? comment;
  final DateTime? occurredAt;

  String get label => historyActionLabel(action);
}
