/**
 * Attributes of a LAZ cloud that the host has not decoded yet.
 *
 * LAZ point formats 6-10 compress every attribute apart from the others, so a
 * file opens with its positions, colours and intensity, and the rest (GPS
 * time, classification, scan angle, ...) is decoded when something first
 * needs it: a colour mode, a double-clicked point's values in the Info tab, a
 * saved PLY or an agent command. Until then
 * `SpatialData.deferredScalarFields` lists their names.
 *
 * The host reads them from the file again. If that is no longer the file the
 * cloud came from, the names are withdrawn and the load fails with the
 * reason: values of another file's points must never colour this one.
 */
import type { ScalarArray, SpatialData } from './interfaces';
import { LasAssembly, unpackLasRange, type PackedLasRange } from './parsers/lasAssembly';
import { isClassFieldName } from './utils/classColors';
import { hasIntensityData } from './utils/intensity';
import { parseScalarColorMode } from './utils/scalarFields';

interface FieldsMessage {
  type: 'scalarFieldsRequest';
  requestId: string;
  sourceId: string;
  fields: string[];
}

interface PendingLoad {
  assembly: LasAssembly;
  resolve(fields: Record<string, ScalarArray>): void;
  reject(error: Error): void;
}

let post: ((message: FieldsMessage) => void) | null = null;
let nextRequest = 0;
const pending = new Map<string, PendingLoad>();
/** The loads under way for a cloud, by field, so no field is decoded twice. */
const loading = new WeakMap<SpatialData, Map<string, Promise<void>>>();
/** The colour mode last asked for, which an earlier one still loading must not replace. */
const wantedModes = new WeakMap<SpatialData, symbol>();

/**
 * Load what a cloud's opening colours need: one without colours or intensity
 * starts with the colours of a class field (`defaultClassColorMode`). A file
 * that can no longer be read opens without, and the reason is returned.
 */
export async function loadOpeningFields(data: SpatialData): Promise<string | null> {
  if (data.hasColors || hasIntensityData(data)) {
    return null;
  }
  const classes = missingScalarFields(data).filter(isClassFieldName);
  try {
    await loadScalarFields(data, classes);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** Where requests go: the extension host that opened the file. */
export function configureDeferredFields(send: (message: FieldsMessage) => void): void {
  post = send;
}

/** The names among `fields` (default: all) that the cloud has but has not loaded. */
export function missingScalarFields(data: SpatialData, fields?: readonly string[]): string[] {
  const names = data.deferredScalarFields?.names ?? [];
  return names.filter(name => !data.scalarFields?.[name] && (!fields || fields.includes(name)));
}

/** Load the named attributes (default: all) into `data.scalarFields`. */
export async function loadScalarFields(
  data: SpatialData,
  fields?: readonly string[]
): Promise<void> {
  const missing = missingScalarFields(data, fields);
  if (missing.length === 0) {
    return;
  }
  let underWay = loading.get(data);
  if (!underWay) {
    underWay = new Map();
    loading.set(data, underWay);
  }
  const unasked = missing.filter(name => !underWay.has(name));
  if (unasked.length > 0) {
    const load = request(data, unasked).finally(() => {
      unasked.forEach(name => underWay.delete(name));
    });
    unasked.forEach(name => underWay.set(name, load));
  }
  await Promise.all(new Set(missing.map(name => underWay.get(name))));
}

async function request(data: SpatialData, fields: string[]): Promise<void> {
  const { sourceId } = data.deferredScalarFields!;
  try {
    const loaded = await new Promise<Record<string, ScalarArray>>((resolve, reject) => {
      if (!post) {
        throw new Error('no extension host to read them');
      }
      const requestId = `fields-${++nextRequest}`;
      const assembly = new LasAssembly(data.vertexCount, { fieldsOnly: true });
      pending.set(requestId, { assembly, resolve, reject });
      post({ type: 'scalarFieldsRequest', requestId, sourceId, fields });
    });
    const absent = fields.find(name => !loaded[name]);
    if (absent) {
      throw new Error(`the file has no ${absent}`);
    }
    // In the order a complete decode lists them, whichever was loaded first.
    const known: Record<string, ScalarArray> = { ...data.scalarFields, ...loaded };
    const order = data.deferredScalarFields?.names ?? [];
    data.scalarFields = Object.fromEntries(
      [...new Set([...order, ...Object.keys(known)])]
        .filter(name => known[name])
        .map(name => [name, known[name]])
    );
  } catch (error) {
    const lost = missingScalarFields(data);
    data.deferredScalarFields = undefined;
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not load ${lost.join(', ')} of ${data.fileName}: ${reason}. ` +
        'Open the file again to use these attributes; until then they are left out, also when saving.'
    );
  }
}

/** One decoded range of a request's attributes. */
export function handleScalarFieldRange(message: {
  requestId: string;
  startIndex: number;
  vertexCount: number;
  lasRange: unknown;
}): void {
  const load = pending.get(message.requestId);
  try {
    load?.assembly.add(
      message.startIndex,
      unpackLasRange(message.lasRange as PackedLasRange),
      message.vertexCount
    );
  } catch (error) {
    pending.delete(message.requestId);
    load?.reject(error instanceof Error ? error : new Error(String(error)));
  }
}

/** The end of a request: every range was sent, or `error` says why not. */
export function handleScalarFieldsDone(message: { requestId: string; error?: string }): void {
  const load = pending.get(message.requestId);
  pending.delete(message.requestId);
  if (!load) {
    return;
  }
  try {
    if (message.error !== undefined) {
      throw new Error(message.error);
    }
    load.resolve(load.assembly.finish().scalarFields);
  } catch (error) {
    load.reject(error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * The load a colour mode has to wait for, or null when it can be shown now.
 * Resolves to whether that mode is still the one last asked for.
 */
export function loadForColorMode(data: SpatialData, colorMode: string): Promise<boolean> | null {
  const asked = Symbol(colorMode);
  wantedModes.set(data, asked);
  const field = parseScalarColorMode(colorMode)?.field;
  if (field === undefined || missingScalarFields(data, [field]).length === 0) {
    return null;
  }
  return loadScalarFields(data, [field]).then(() => wantedModes.get(data) === asked);
}
