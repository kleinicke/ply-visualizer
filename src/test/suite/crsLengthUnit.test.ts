import * as assert from 'assert';
import { crsLengthUnit } from '../../../engine/src/utils/crsLengthUnit';

const GEOGCS =
  'GEOGCS["NAD83",DATUM["D",SPHEROID["GRS 1980",6378137,298.25]],UNIT["degree",0.0174532925199433]]';
const projected = (unit: string) =>
  `PROJCS["Zone (feet) [old]",${GEOGCS},PARAMETER["false_easting",2000000],${unit},AXIS["X",EAST]]`;
const vertical = (unit: string) => `VERT_CS["NAVD88",VERT_DATUM["N",2005],${unit},AXIS["Up",UP]]`;
const US = 'UNIT["US survey foot",0.3048006096012192,AUTHORITY["EPSG","9003"]]';
const FOOT = 'UNIT["foot",0.3048]';
const METRE = 'UNIT["metre",1]';

suite('Unit of a LAS coordinate system', () => {
  test('WKT names the unit of the projected system, not of its parts', () => {
    assert.strictEqual(crsLengthUnit({ wkt: projected(US) }), 'us-ft');
    assert.strictEqual(crsLengthUnit({ wkt: projected(FOOT) }), 'ft');
    assert.strictEqual(crsLengthUnit({ wkt: projected(METRE) }), 'm');
    assert.strictEqual(crsLengthUnit({ wkt: projected('UNIT["chain",20.1168]') }), 'other');
    assert.strictEqual(crsLengthUnit({ wkt: GEOGCS }), null);
    assert.strictEqual(crsLengthUnit({ wkt: 'PROJCRS["cut off' }), null);
  });

  test('WKT 2 keeps the unit beside or inside the axes', () => {
    const base =
      'BASEGEOGCRS["NAD83",DATUM["D",ELLIPSOID["GRS 1980",6378137,298.25,LENGTHUNIT["metre",1]]]]';
    const conversion = 'CONVERSION["c",PARAMETER["False easting",2,LENGTHUNIT["metre",1]]]';
    const foot = 'LENGTHUNIT["US survey foot",0.304800609601219]';
    assert.strictEqual(
      crsLengthUnit({
        wkt: `PROJCRS["z",${base},${conversion},CS[Cartesian,2],AXIS["x",east],${foot}]`,
      }),
      'us-ft'
    );
    assert.strictEqual(
      crsLengthUnit({
        wkt: `PROJCRS["z",${base},${conversion},CS[Cartesian,2],AXIS["x",east,${foot}]]`,
      }),
      'us-ft'
    );
  });

  test('heights in another unit leave no single one, except for the two feet', () => {
    const both = (a: string, b: string) => ({
      wkt: `COMPD_CS["c",${projected(a)},${vertical(b)}]`,
    });
    assert.strictEqual(crsLengthUnit(both(US, US)), 'us-ft');
    assert.strictEqual(crsLengthUnit(both(US, FOOT)), 'us-ft');
    assert.strictEqual(crsLengthUnit(both(US, METRE)), 'other');
  });

  test('GeoTIFF keys', () => {
    const keys = (...entries: number[][]) => [1, 1, 0, entries.length, ...entries.flat()];
    assert.strictEqual(crsLengthUnit({ geoKeyDirectory: keys([3076, 0, 1, 9003]) }), 'us-ft');
    assert.strictEqual(crsLengthUnit({ geoKeyDirectory: keys([3076, 0, 1, 9001]) }), 'm');
    assert.strictEqual(
      crsLengthUnit({ geoKeyDirectory: keys([3076, 0, 1, 9003], [4099, 0, 1, 9001]) }),
      'other'
    );
    assert.strictEqual(
      crsLengthUnit({
        geoKeyDirectory: keys([3076, 0, 1, 32767], [3077, 34736, 1, 1]),
        geoDoubleParams: [5, 0.3048],
      }),
      'ft'
    );
    // Only a system number: UTM is metric, a State Plane zone is not looked up.
    assert.strictEqual(crsLengthUnit({ geoKeyDirectory: keys([3072, 0, 1, 32617]) }), 'm');
    assert.strictEqual(crsLengthUnit({ geoKeyDirectory: keys([3072, 0, 1, 2264]) }), null);
    assert.strictEqual(crsLengthUnit({}), null);
  });
});
