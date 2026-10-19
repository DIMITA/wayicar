import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/features/kyc/data/kyc_photo_capture.dart';

class _MockImagePicker extends Mock implements ImagePicker {}

void main() {
  setUpAll(() {
    registerFallbackValue(ImageSource.camera);
    registerFallbackValue(CameraDevice.rear);
  });

  late Directory root;
  late _MockImagePicker picker;
  late ImagePickerKycPhotoCapture capture;

  setUp(() async {
    root = await Directory.systemTemp.createTemp('kyc_capture');
    picker = _MockImagePicker();
    capture = ImagePickerKycPhotoCapture(picker: picker, directory: () async => root);
  });

  tearDown(() => root.delete(recursive: true));

  void pickerReturns(XFile? file) => when(() => picker.pickImage(
        source: any(named: 'source'),
        maxWidth: any(named: 'maxWidth'),
        maxHeight: any(named: 'maxHeight'),
        imageQuality: any(named: 'imageQuality'),
        preferredCameraDevice: any(named: 'preferredCameraDevice'),
      )).thenAnswer((_) async => file);

  test('copies the picked photo into the app storage so it survives a restart', () async {
    final temp = File('${root.path}/tmp_image.jpg')..writeAsBytesSync([1, 2, 3]);
    pickerReturns(XFile(temp.path));

    final path = await capture.capture(CaptureSource.gallery);

    expect(path, isNot(temp.path));
    expect(path, startsWith('${root.path}/kyc_drafts/'));
    expect(File(path!).readAsBytesSync(), [1, 2, 3]);
    verify(() => picker.pickImage(
          source: ImageSource.gallery,
          maxWidth: any(named: 'maxWidth'),
          maxHeight: any(named: 'maxHeight'),
          imageQuality: any(named: 'imageQuality'),
          preferredCameraDevice: CameraDevice.rear,
        )).called(1);
  });

  test('opens the front camera for the selfie', () async {
    pickerReturns(null);

    expect(await capture.capture(CaptureSource.camera, selfie: true), isNull);

    verify(() => picker.pickImage(
          source: ImageSource.camera,
          maxWidth: any(named: 'maxWidth'),
          maxHeight: any(named: 'maxHeight'),
          imageQuality: any(named: 'imageQuality'),
          preferredCameraDevice: CameraDevice.front,
        )).called(1);
  });

  test('deletes a saved photo and ignores a missing one', () async {
    final file = File('${root.path}/a.jpg')..writeAsBytesSync([1]);

    await capture.delete(file.path);
    await capture.delete(file.path);

    expect(file.existsSync(), isFalse);
  });
}
