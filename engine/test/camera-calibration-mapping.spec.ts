import { expect, test } from '@playwright/test';
import { ColmapParser } from '../src/depth/ColmapParser';
import { parseCalibrationFile } from '../src/depth/calibrationFileParser';
import { writeCamerasBinary } from './helpers/colmapFixture';
import { YamlCalibrationParser } from '../src/depth/YamlCalibrationParser';

test('COLMAP registry preserves exact OpenCV model identity and coefficient order', async () => {
  const parsed = await ColmapParser.parse(`
1 RADIAL 640 480 500 320 240 0.1 -0.02
2 OPENCV_FISHEYE 800 600 510 470 400 300 0.08 -0.02 0.004 -0.0005
`);
  const cameras = ColmapParser.toCameraFormat(parsed).cameras;
  expect(cameras.camera_1.camera_model).toBe('pinhole-opencv');
  expect(cameras.camera_1.coefficients).toEqual([0.1, -0.02, 0, 0, 0]);
  expect(cameras.camera_2.camera_model).toBe('fisheye-opencv');
  expect(cameras.camera_2.coefficients).toEqual([0.08, -0.02, 0.004, -0.0005]);
  expect(cameras.camera_2.source_camera_model).toBe('opencv_fisheye');
});

test('COLMAP fisheye and full OpenCV models map onto their viewer projections', async () => {
  const cameras = ColmapParser.toCameraFormat(
    await ColmapParser.parse(`# Camera list
1 SIMPLE_RADIAL_FISHEYE 640 480 300 320 240 0.05
2 RADIAL_FISHEYE 640 480 300 320 240 0.05 -0.01
3 SIMPLE_FISHEYE 640 480 300 320 240
4 FISHEYE 640 480 300 310 320 240
5 FULL_OPENCV 640 480 500 510 320 240 0.1 -0.02 0.001 0.002 0.003 0.004 0.005 0.006
`)
  ).cameras;
  expect(cameras.camera_1).toMatchObject({
    camera_model: 'fisheye-opencv',
    fx: 300,
    fy: 300,
    cx: 320,
    cy: 240,
    coefficients: [0.05, 0, 0, 0],
  });
  expect(cameras.camera_2.coefficients).toEqual([0.05, -0.01, 0, 0]);
  expect(cameras.camera_3).toMatchObject({ camera_model: 'fisheye-equidistant', coefficients: [] });
  expect(cameras.camera_4).toMatchObject({ fx: 300, fy: 310, cx: 320, cy: 240 });
  expect(cameras.camera_5).toMatchObject({
    camera_model: 'pinhole-opencv',
    fy: 510,
    coefficients: [0.1, -0.02, 0.001, 0.002, 0.003, 0.004, 0.005, 0.006],
  });
});

test('COLMAP models without a matching projection are named, not approximated', async () => {
  await expect(ColmapParser.parse('1 FOV 640 480 500 510 320 240 0.9\n')).rejects.toThrow(
    /camera 1 \(FOV\) cannot be projected/
  );
  // A usable camera beside an unsupported one still loads.
  const parsed = await ColmapParser.parse(
    '1 FOV 640 480 500 510 320 240 0.9\n2 PINHOLE 640 480 500 510 320 240\n'
  );
  expect(Object.keys(parsed.cameras)).toEqual(['camera_2']);
});

test('COLMAP cameras.bin loads as calibration from its bytes', async () => {
  const bytes = writeCamerasBinary([
    { id: 7, modelId: 1, width: 640, height: 480, params: [500, 520, 320, 240] },
    {
      id: 9,
      modelId: 5,
      width: 800,
      height: 600,
      params: [510, 470, 400, 300, 0.08, -0.02, 0.004, -0.0005],
    },
  ]);
  const data = await parseCalibrationFile(bytes, 'cameras.bin');
  expect(Object.keys(data.cameras)).toEqual(['camera_7', 'camera_9']);
  expect(data.cameras.camera_7).toMatchObject({ camera_model: 'pinhole-ideal', fx: 500, fy: 520 });
  expect(data.cameras.camera_9).toMatchObject({
    camera_model: 'fisheye-opencv',
    coefficients: [0.08, -0.02, 0.004, -0.0005],
  });
  // The same text goes through the same reader.
  const text = await parseCalibrationFile(
    new TextEncoder().encode('7 PINHOLE 640 480 500 520 320 240\n'),
    'cameras.txt'
  );
  expect(text.cameras.camera_7).toEqual(data.cameras.camera_7);
  await expect(parseCalibrationFile(new Uint8Array([1, 2, 3]), 'other.bin')).rejects.toThrow(
    /not a COLMAP cameras.bin/
  );
});

test('ROS equidistant calibration is not misread as pinhole distortion', () => {
  const result = YamlCalibrationParser.parse(
    `
image_width: 640
image_height: 480
camera_name: fisheye
camera_matrix: { rows: 3, cols: 3, data: [510, 0, 320, 0, 470, 240, 0, 0, 1] }
distortion_model: equidistant
distortion_coefficients: { rows: 1, cols: 4, data: [0.08, -0.02, 0.004, -0.0005] }
`,
    'camera_info.yaml'
  );
  const camera = YamlCalibrationParser.toCameraFormat(result).cameras.fisheye;
  expect(camera.camera_model).toBe('fisheye-opencv');
  expect(camera.coefficients).toEqual([0.08, -0.02, 0.004, -0.0005]);
});

test('Kalibr radtan ordering is converted to the explicit OpenCV layout', () => {
  const result = YamlCalibrationParser.parse(
    `
cam0:
  camera_model: pinhole
  intrinsics: [500, 490, 320, 240]
  distortion_model: radtan
  distortion_coeffs: [0.1, -0.02, 0.003, -0.004]
  resolution: [640, 480]
`,
    'camchain.yaml'
  );
  const camera = YamlCalibrationParser.toCameraFormat(result).cameras.cam0;
  expect(camera.camera_model).toBe('pinhole-opencv');
  expect(camera.coefficients).toEqual([0.1, -0.02, 0.003, -0.004, 0]);
});
