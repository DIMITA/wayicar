import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/shared/media/photo_capture.dart';

class _MockImagePicker extends Mock implements ImagePicker {}

void main() {
  setUpAll(() {
    registerFallbackValue(ImageSource.camera);
    registerFallbackValue(CameraDevice.rear);
  });

  late Directory root;
  late _MockImagePicker picker;
  late ImagePickerPhotoCapture capture;

  setUp(() async {
    root = await Directory.systemTemp.createTemp('photo_capture');
    picker = _MockImagePicker();
    capture = ImagePickerPhotoCapture(
      folder: 'vehicle_drafts',
      prefix: 'vehicle',
      picker: picker,
      directory: () async => root,
    );
  });

  tearDown(() => root.delete(recursive: true));

  test('saves a camera photo in its own folder', () async {
    final temp = File('${root.path}/shot.jpg')..writeAsBytesSync([7]);
    when(
      () => picker.pickImage(
        source: any(named: 'source'),
        maxWidth: any(named: 'maxWidth'),
        maxHeight: any(named: 'maxHeight'),
        imageQuality: any(named: 'imageQuality'),
        preferredCameraDevice: any(named: 'preferredCameraDevice'),
      ),
    ).thenAnswer((_) async => XFile(temp.path));

    final path = await capture.capture(CaptureSource.camera);

    expect(path, startsWith('${root.path}/vehicle_drafts/vehicle_'));
    expect(File(path!).readAsBytesSync(), [7]);
  });

  test('picks several gallery photos at once, each copied', () async {
    final a = File('${root.path}/a.png')..writeAsBytesSync([1]);
    final b = File('${root.path}/b.jpg')..writeAsBytesSync([2]);
    when(
      () => picker.pickMultiImage(
        maxWidth: any(named: 'maxWidth'),
        maxHeight: any(named: 'maxHeight'),
        imageQuality: any(named: 'imageQuality'),
        limit: any(named: 'limit'),
      ),
    ).thenAnswer((_) async => [XFile(a.path), XFile(b.path)]);

    final paths = await capture.captureMany(limit: 4);

    expect(paths, hasLength(2));
    expect(paths.first, endsWith('.png'));
    expect(paths.map((p) => File(p).readAsBytesSync().single), [1, 2]);
    verify(
      () => picker.pickMultiImage(
        maxWidth: any(named: 'maxWidth'),
        maxHeight: any(named: 'maxHeight'),
        imageQuality: any(named: 'imageQuality'),
        limit: 4,
      ),
    ).called(1);
  });

  test('a limit of one falls back to a single pick', () async {
    when(
      () => picker.pickImage(
        source: any(named: 'source'),
        maxWidth: any(named: 'maxWidth'),
        maxHeight: any(named: 'maxHeight'),
        imageQuality: any(named: 'imageQuality'),
        preferredCameraDevice: any(named: 'preferredCameraDevice'),
      ),
    ).thenAnswer((_) async => null);

    expect(await capture.captureMany(limit: 1), isEmpty);
  });
}
