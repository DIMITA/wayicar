import 'package:hive/hive.dart';

class KycDraft extends HiveObject {
  String docType;
  String? docFrontLocalPath;
  String? docBackLocalPath;
  String? selfieLocalPath;
  String? docFrontUploadedUrl;
  String? docBackUploadedUrl;
  String? selfieUploadedUrl;

  KycDraft({required this.docType});
}

class KycDraftAdapter extends TypeAdapter<KycDraft> {
  @override
  int get typeId => 0;

  @override
  KycDraft read(BinaryReader reader) {
    final fields = <int, dynamic>{
      for (int i = 0; i < reader.readByte(); i++)
        reader.readByte(): reader.read(),
    };
    return KycDraft(docType: fields[0] as String)
      ..docFrontLocalPath = fields[1] as String?
      ..docBackLocalPath = fields[2] as String?
      ..selfieLocalPath = fields[3] as String?
      ..docFrontUploadedUrl = fields[4] as String?
      ..docBackUploadedUrl = fields[5] as String?
      ..selfieUploadedUrl = fields[6] as String?;
  }

  @override
  void write(BinaryWriter writer, KycDraft obj) {
    writer.writeByte(7);
    writer
      ..writeByte(0)
      ..write(obj.docType)
      ..writeByte(1)
      ..write(obj.docFrontLocalPath)
      ..writeByte(2)
      ..write(obj.docBackLocalPath)
      ..writeByte(3)
      ..write(obj.selfieLocalPath)
      ..writeByte(4)
      ..write(obj.docFrontUploadedUrl)
      ..writeByte(5)
      ..write(obj.docBackUploadedUrl)
      ..writeByte(6)
      ..write(obj.selfieUploadedUrl);
  }
}
