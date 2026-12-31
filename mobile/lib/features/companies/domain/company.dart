import 'package:flutter/foundation.dart';

import '../../../core/network/result.dart';
import '../../../shared/data/file_download.dart';
import '../../../shared/data/json_api.dart';
import '../../../shared/models/status_tone.dart';

enum CompanyStatus {
  pending('PENDING', 'En validation', StatusTone.info),
  active('ACTIVE', 'Actif', StatusTone.success),
  rejected('REJECTED', 'Refusé', StatusTone.danger),
  suspended('SUSPENDED', 'Suspendu', StatusTone.danger);

  const CompanyStatus(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  static CompanyStatus fromApi(Object? value) =>
      values.firstWhere((status) => status.apiName == value, orElse: () => pending);
}

enum CompanyRole {
  manager('MANAGER', 'Gestionnaire'),
  driver('DRIVER', 'Conducteur');

  const CompanyRole(this.apiName, this.label);

  final String apiName;
  final String label;

  static CompanyRole fromApi(Object? value) => value == manager.apiName ? manager : driver;
}

/// The place of the signed-in user in a company (WF-40).
@immutable
class CompanyMembership {
  const CompanyMembership({
    required this.memberId,
    required this.companyId,
    required this.companyName,
    required this.companyStatus,
    required this.role,
    required this.isActive,
    this.monthlyBudget,
  });

  factory CompanyMembership.fromJson(Json json) {
    final company = json['company'] as Json;
    return CompanyMembership(
      memberId: json['memberId'] as String,
      companyId: company['id'] as String,
      companyName: company['name'] as String,
      companyStatus: CompanyStatus.fromApi(company['status']),
      role: CompanyRole.fromApi(json['role']),
      isActive: json['status'] == 'ACTIVE',
      monthlyBudget: intOrNull(json['monthlyBudget']),
    );
  }

  final String memberId;
  final String companyId;
  final String companyName;
  final CompanyStatus companyStatus;
  final CompanyRole role;

  /// False: invited, no answer yet.
  final bool isActive;
  final int? monthlyBudget;

  bool get canBook => isActive && companyStatus == CompanyStatus.active;
}

/// Limits applied to every booking of the company. Null: no limit.
@immutable
class CompanyPolicy {
  const CompanyPolicy({this.maxDays, this.maxDailyPrice, this.categories = const {}, this.monthlyBudget});

  factory CompanyPolicy.fromJson(Json json) => CompanyPolicy(
        maxDays: intOrNull(json['maxDays']),
        maxDailyPrice: intOrNull(json['maxDailyPrice']),
        categories: ((json['categories'] as List?) ?? const []).cast<String>().toSet(),
        monthlyBudget: intOrNull(json['monthlyBudget']),
      );

  final int? maxDays;
  final int? maxDailyPrice;

  /// Empty: every category.
  final Set<String> categories;
  final int? monthlyBudget;

  Json toJson() => {
        'maxDays': maxDays,
        'maxDailyPrice': maxDailyPrice,
        'categories': categories.toList(),
        'monthlyBudget': monthlyBudget,
      };
}

@immutable
class CompanyMember {
  const CompanyMember({
    required this.id,
    required this.phoneMasked,
    required this.role,
    required this.isActive,
    this.name,
    this.monthlyBudget,
  });

  factory CompanyMember.fromJson(Json json) => CompanyMember(
        id: json['id'] as String,
        name: json['name'] as String?,
        phoneMasked: json['phoneMasked'] as String? ?? '',
        role: CompanyRole.fromApi(json['role']),
        isActive: json['status'] == 'ACTIVE',
        monthlyBudget: intOrNull(json['monthlyBudget']),
      );

  final String id;
  final String? name;
  final String phoneMasked;
  final CompanyRole role;
  final bool isActive;
  final int? monthlyBudget;

  String get label => name ?? phoneMasked;
}

@immutable
class Company {
  const Company({
    required this.id,
    required this.name,
    required this.registrationNumber,
    required this.address,
    required this.billingEmail,
    required this.status,
    required this.policy,
    required this.members,
    this.decisionReason,
  });

  factory Company.fromJson(Json json) => Company(
        id: json['id'] as String,
        name: json['name'] as String,
        registrationNumber: json['registrationNumber'] as String? ?? '',
        address: json['address'] as String? ?? '',
        billingEmail: json['billingEmail'] as String? ?? '',
        status: CompanyStatus.fromApi(json['status']),
        decisionReason: json['decisionReason'] as String?,
        policy: CompanyPolicy.fromJson((json['policy'] as Json?) ?? const {}),
        members: jsonList(json['members']).map(CompanyMember.fromJson).toList(),
      );

  final String id;
  final String name;
  final String registrationNumber;
  final String address;
  final String billingEmail;
  final CompanyStatus status;
  final String? decisionReason;
  final CompanyPolicy policy;
  final List<CompanyMember> members;
}

@immutable
class CompanyDraft {
  const CompanyDraft({
    required this.name,
    required this.registrationNumber,
    required this.address,
    required this.billingEmail,
    this.taxNumber,
  });

  final String name;
  final String registrationNumber;
  final String address;
  final String billingEmail;
  final String? taxNumber;

  Json toJson() => {
        'name': name,
        'registrationNumber': registrationNumber,
        'address': address,
        'billingEmail': billingEmail,
        'taxNumber': ?taxNumber,
      };
}

typedef Spending = ({String label, int bookings, int total});

@immutable
class CompanyUsage {
  const CompanyUsage({
    required this.bookings,
    required this.total,
    required this.byDriver,
    required this.byCategory,
    this.remaining,
  });

  factory CompanyUsage.fromJson(Json json) {
    List<Spending> group(Object? rows) => [
          for (final row in jsonList(rows))
            (label: row['label'] as String, bookings: intOf(row['bookings']), total: intOf(row['total'])),
        ];
    return CompanyUsage(
      bookings: intOf(json['bookings']),
      total: intOf(json['total']),
      remaining: intOrNull(json['remaining']),
      byDriver: group(json['byDriver']),
      byCategory: group(json['byCategory']),
    );
  }

  final int bookings;
  final int total;

  /// Null: no monthly budget.
  final int? remaining;
  final List<Spending> byDriver;
  final List<Spending> byCategory;
}

enum CompanyInvoiceState {
  issued('ISSUED', 'À payer', StatusTone.warning),
  overdue('OVERDUE', 'En retard', StatusTone.danger),
  paid('PAID', 'Payée', StatusTone.success);

  const CompanyInvoiceState(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  static CompanyInvoiceState fromApi(Object? value) =>
      values.firstWhere((state) => state.apiName == value, orElse: () => issued);
}

/// The invoice of one month (D-105).
@immutable
class CompanyInvoice {
  const CompanyInvoice({
    required this.id,
    required this.number,
    required this.amount,
    required this.dueAt,
    required this.state,
  });

  factory CompanyInvoice.fromJson(Json json) => CompanyInvoice(
        id: json['id'] as String,
        number: json['number'] as String,
        amount: intOf(json['amount']),
        dueAt: DateTime.parse(json['dueAt'] as String).toLocal(),
        state: CompanyInvoiceState.fromApi(json['state']),
      );

  final String id;
  final String number;
  final int amount;
  final DateTime dueAt;
  final CompanyInvoiceState state;
}

/// What the company owes and may still owe.
@immutable
class CompanyBilling {
  const CompanyBilling({
    required this.isEnabled,
    required this.outstanding,
    required this.available,
    required this.isOverdue,
    required this.paymentTermDays,
    required this.invoices,
  });

  factory CompanyBilling.fromJson(Json json) => CompanyBilling(
        isEnabled: json['enabled'] as bool? ?? false,
        outstanding: intOf(json['outstanding']),
        available: intOf(json['available']),
        isOverdue: json['overdue'] as bool? ?? false,
        paymentTermDays: intOf(json['paymentTermDays']),
        invoices: jsonList(json['invoices']).map(CompanyInvoice.fromJson).toList(),
      );

  final bool isEnabled;
  final int outstanding;
  final int available;

  /// No more booking on the invoice until the late one is paid.
  final bool isOverdue;
  final int paymentTermDays;
  final List<CompanyInvoice> invoices;
}

abstract interface class CompaniesRepository {
  Future<Result<List<CompanyMembership>>> mine();

  Future<Result<void>> create(CompanyDraft draft);

  Future<Result<void>> answer(String memberId, {required bool accept});

  Future<Result<Company>> company(String id);

  Future<Result<void>> changePolicy(String id, CompanyPolicy policy);

  Future<Result<void>> invite(String id, {required String phone, required CompanyRole role, int? monthlyBudget});

  Future<Result<void>> removeMember(String id, String memberId);

  Future<Result<CompanyUsage>> usage(String id, String month);

  Future<Result<DownloadedFile>> statement(String id, String month);

  Future<Result<CompanyBilling>> billing(String id);

  Future<Result<DownloadedFile>> invoiceDocument(String id, CompanyInvoice invoice);

  /// From the wallet of the manager.
  Future<Result<void>> payInvoice(String id, String invoiceId);
}
