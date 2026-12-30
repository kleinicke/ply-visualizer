import { CalibTxtParser, type CalibTxtData } from '../../engine/src/depth/CalibTxtParser';

/** Cached stereo scenes use the same calibration as a manually selected calib.txt. */
export function parseStereoCalibration(content: string): CalibTxtData {
  const calibration = CalibTxtParser.parse(content);
  CalibTxtParser.validate(calibration);
  return calibration;
}
