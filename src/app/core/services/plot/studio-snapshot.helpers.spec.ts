import { GetSectionOutput } from '@services/worker_python/tasks/types';
import {
  buildFontFaceCss,
  decodeSvgDataUrl,
  findFontFaceUrl,
  getSnapshotHostStyle,
  injectStyleInSvg,
  mergeObstaclesIntoLitData,
  resolveStudioSnapshotOptions
} from './studio-snapshot.helpers';
import { STUDIO_SNAPSHOT_DEFAULT_SCALE, STUDIO_SNAPSHOT_FALLBACK_SIZE } from './studio-snapshot.constantes';
import { StudioSnapshotCurrentState } from './studio-snapshot.interfaces';

const camera = { eye: { x: 1, y: 2, z: 3 } } as never;
const zoom2d = { x: [0, 1], y: [2, 3] } as never;
const current: StudioSnapshotCurrentState = {
  startSupport: 0,
  endSupport: 2,
  view: '3d',
  side: 'profile',
  invert: false,
  displayOptions: {
    loads: true,
    baseState: false,
    transparentBackground: false,
    measurePoints: true,
    floor: true,
    obstacles: true
  },
  camera,
  zoom2d,
  obstacleUuid: 'o1',
  obstaclePointIndex: 1,
  distanceType: 'oblique',
  scalingFactors: { x: 1, y: 1, z: 1, aspectMode: 'data' },
  plotSize: { width: 640, height: 480 }
};

describe('resolveStudioSnapshotOptions', () => {
  it('defaults every option to the current studio state', () => {
    expect(resolveStudioSnapshotOptions({}, current)).toEqual({
      ...current,
      plotSize: undefined,
      width: 640,
      height: 480,
      scale: STUDIO_SNAPSHOT_DEFAULT_SCALE
    });
  });

  it('lets overrides win, merging display options field by field', () => {
    const options = resolveStudioSnapshotOptions(
      { invert: true, width: 100, scale: 1, displayOptions: { loads: false }, distanceType: null, obstacleUuid: null },
      current
    );
    expect(options).toMatchObject({
      invert: true,
      width: 100,
      height: 480,
      scale: 1,
      distanceType: null,
      obstacleUuid: null
    });
    expect(options.displayOptions).toEqual({ ...current.displayOptions, loads: false });
  });

  it('keeps the current camera and zoom only for the current view, side and span window', () => {
    expect(resolveStudioSnapshotOptions({}, current)).toMatchObject({ camera, zoom2d });
    for (const override of [
      { view: '2d' as const },
      { side: 'face' as const },
      { startSupport: 1 },
      { endSupport: 3 }
    ]) {
      expect(resolveStudioSnapshotOptions(override, current)).toMatchObject({ camera: null, zoom2d: null });
    }
  });

  it('honours an explicit camera or zoom, even null or on another view', () => {
    const other = { eye: { x: 9, y: 9, z: 9 } } as never;
    expect(resolveStudioSnapshotOptions({ camera: null }, current).camera).toBeNull();
    expect(resolveStudioSnapshotOptions({ view: '2d', camera: other, zoom2d: null }, current)).toMatchObject({
      camera: other,
      zoom2d: null
    });
  });

  it('falls back to a default size when the plot is not mounted', () => {
    expect(resolveStudioSnapshotOptions({}, { ...current, plotSize: null })).toMatchObject(
      STUDIO_SNAPSHOT_FALLBACK_SIZE
    );
  });
});

describe('mergeObstaclesIntoLitData', () => {
  const litData = { coords: {} } as unknown as GetSectionOutput;

  it('returns the output unchanged without obstacle', () => {
    expect(mergeObstaclesIntoLitData(litData, [])).toBe(litData);
  });

  it('adds the projected obstacles to a copy of the output', () => {
    const obstacles = [{ uuid: 'o1' }] as never;
    const merged = mergeObstaclesIntoLitData(litData, obstacles);
    expect(merged.obstacles).toBe(obstacles);
    expect(litData.obstacles).toBeUndefined();
  });
});

describe('getSnapshotHostStyle', () => {
  it('lays the element out at full size, outside the viewport', () => {
    const style = getSnapshotHostStyle(300, 200);
    expect(style).toContain('width:300px');
    expect(style).toContain('height:200px');
    expect(style).toContain('left:-100000px');
    expect(style).not.toContain('display:none');
  });
});

describe('icon font embedding', () => {
  const fontRule = (family: string, weight: string, src: string) =>
    ({
      cssText: '@font-face {}',
      style: { getPropertyValue: (name: string) => ({ 'font-family': family, 'font-weight': weight, src })[name] ?? '' }
    }) as unknown as CSSRule;
  const sheet = (rules: CSSRule[], href: string | null = 'http://app.test/assets/styles.css') =>
    ({ href, cssRules: rules }) as unknown as CSSStyleSheet;

  it('finds the file of the font face of the family and weight, relative to its style sheet', () => {
    const sheets = [
      sheet([
        { cssText: '.a {}' } as CSSRule,
        fontRule('"Font Awesome 7 Free"', '400', 'url("../webfonts/regular.woff2")'),
        fontRule('"Font Awesome 7 Free"', '900', 'url("../webfonts/solid.woff2") format("woff2")')
      ])
    ];
    expect(findFontFaceUrl(sheets, 'Font Awesome 7 Free', '900', 'http://app.test/')).toBe(
      'http://app.test/webfonts/solid.woff2'
    );
  });

  it('resolves against the document for an inline style sheet, and skips unreadable sheets', () => {
    const unreadable = {
      href: null,
      get cssRules(): CSSRuleList {
        throw new Error('cross-origin');
      }
    } as unknown as CSSStyleSheet;
    const inline = sheet([fontRule('Font Awesome 7 Free', '900', 'url(solid.woff2)')], null);
    expect(findFontFaceUrl([unreadable, inline], 'Font Awesome 7 Free', '900', 'http://app.test/')).toBe(
      'http://app.test/solid.woff2'
    );
  });

  it('returns null without a matching font face', () => {
    expect(
      findFontFaceUrl([sheet([fontRule('Other', '900', 'url(a.woff2)')])], 'Font Awesome 7 Free', '900', '')
    ).toBeNull();
  });

  it('builds the font face and embeds it in the SVG', () => {
    const css = buildFontFaceCss('Font Awesome 7 Free', '900', 'data:font/woff2;base64,AAA');
    expect(css).toBe(
      "@font-face{font-family:'Font Awesome 7 Free';font-weight:900;src:url(data:font/woff2;base64,AAA);}"
    );
    expect(injectStyleInSvg('<svg width="1"><g/></svg>', css)).toBe(
      `<svg width="1"><defs><style>${css}</style></defs><g/></svg>`
    );
  });

  it('decodes the SVG data URL of Plotly', () => {
    expect(decodeSvgDataUrl(`data:image/svg+xml,${encodeURIComponent('<svg a="b"/>')}`)).toBe('<svg a="b"/>');
  });
});
