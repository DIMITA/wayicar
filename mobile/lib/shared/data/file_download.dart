import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';

import '../../core/network/app_failure.dart';
import '../../core/network/result.dart';

/// A downloaded file and the name the API gives it.
@immutable
class DownloadedFile {
  const DownloadedFile({required this.bytes, required this.filename});

  static final empty = DownloadedFile(bytes: Uint8List(0), filename: '');

  final Uint8List bytes;
  final String filename;
}

final _filenamePattern = RegExp(r'filename="?([^";]+)"?');

Future<Result<DownloadedFile>> downloadFile(
  Dio dio,
  String path, {
  required String fallbackName,
  Map<String, dynamic>? query,
}) async {
  try {
    final response = await dio.get<List<int>>(
      path,
      queryParameters: query,
      options: Options(responseType: ResponseType.bytes),
    );
    final disposition = response.headers.value('content-disposition') ?? '';
    return Success(DownloadedFile(
      bytes: Uint8List.fromList(response.data ?? const []),
      filename: _filenamePattern.firstMatch(disposition)?.group(1) ?? fallbackName,
    ));
  } on DioException catch (error) {
    return Failure(AppFailure.fromDioException(_withJsonBody(error)));
  }
}

/// A bytes request also gets its error body as bytes: decoded so the French
/// message of the API reaches the screen.
DioException _withJsonBody(DioException error) {
  final response = error.response;
  final data = response?.data;
  if (response == null || data is! List<int>) return error;
  try {
    return error.copyWith(
      response: Response(
        requestOptions: response.requestOptions,
        statusCode: response.statusCode,
        headers: response.headers,
        data: jsonDecode(utf8.decode(data)),
      ),
    );
  } on FormatException {
    return error;
  }
}

/// Keeps a file where the user can find it again, and returns its path.
typedef FileSaver = Future<String> Function(DownloadedFile file);

/// The app's documents folder: visible in the « Fichiers » app on iOS
/// (`UIFileSharingEnabled`), private to the app on Android. No native plugin
/// beyond `path_provider` (Xcode 15.2).
Future<String> saveToDocuments(DownloadedFile file) async {
  final folder = await getApplicationDocumentsDirectory();
  final name = file.filename.replaceAll(RegExp(r'[^\w.\- ]'), '_');
  final target = File('${folder.path}/$name');
  await target.writeAsBytes(file.bytes, flush: true);
  return target.path;
}

final fileSaverProvider = Provider<FileSaver>((ref) => saveToDocuments);

const fileSaveFailure = 'Le fichier n’a pas pu être enregistré. Vérifiez l’espace libre du téléphone.';

/// The message to show once [result] is saved, or why it is not.
Future<String> savedFileMessage(Result<DownloadedFile> result, FileSaver save) async {
  switch (result) {
    case Success(:final value):
      try {
        return 'Fichier enregistré dans les documents de l’application : ${(await save(value)).split('/').last}';
      } on FileSystemException {
        return fileSaveFailure;
      }
    case Failure(:final failure):
      return failure.message;
  }
}
