import type { SpatialData } from '../interfaces';
import { objSpatialData, offSpatialData, stlSpatialData } from './meshSpatialData';
import {
  pcdSpatialData,
  pointSpatialData,
  textCloudSpatialData,
  type FileFacts,
} from './pointSpatialData';

/**
 * What a host that decodes outside the page posts, and how it becomes file
 * data. The format registry (`builtinFormats.ts`) calls the same functions for
 * a file the page decodes, so a file looks the same wherever it was opened.
 */
const DECODED = {
  objData: objSpatialData,
  stlData: stlSpatialData,
  offData: offSpatialData,
  pcdData: pcdSpatialData,
  ptsData: textCloudSpatialData,
  xyzVariantData: textCloudSpatialData,
  npyData: pointSpatialData,
} satisfies Record<string, (payload: any, facts: FileFacts) => SpatialData>;

export type DecodedFileType = keyof typeof DECODED;

export interface DecodedFileMessage extends FileFacts {
  type: DecodedFileType;
  data: unknown;
  /** An OBJ's material library, found beside it or dropped with it. */
  materials?: { fileName: string; data: unknown };
}

export function decodedSpatialData(message: DecodedFileMessage): SpatialData {
  const convert = DECODED[message.type] as (payload: unknown, facts: FileFacts) => SpatialData;
  return convert(message.data, message);
}
