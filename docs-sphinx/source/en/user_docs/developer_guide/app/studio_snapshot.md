# Studio snapshots (internal API)

`StudioSnapshotService` (`src/app/core/services/plot/studio-snapshot.service.ts`) takes a **PNG snapshot** of the studio section plot, for features that need an image of the section (reports, exports). It has no UI of its own.

```typescript
const { dataUrl, width, height } = await studioSnapshotService.capture({ view: '3d', side: 'profile' });
```

`capture(overrides?)` returns `{ dataUrl, width, height }`: a `data:image/png;base64,...` URL and its size in pixels (`width * scale`, `height * scale`).

## Options

Every option is optional and defaults to the **current studio view state**.

| Option | Default |
|---|---|
| `startSupport`, `endSupport` | current span window |
| `view` (`2d`/`3d`), `side` (`profile`/`face`), `invert` | current plot options |
| `displayOptions` (loads, baseState, transparentBackground, measurePoints, floor, obstacles) | current display options, merged field by field |
| `camera` (3D), `zoom2d` (2D axis ranges, `null` = autorange) | the live camera / zoom **only if** view, side and span window equal the current ones; otherwise default camera / autorange |
| `obstacleUuid`, `obstaclePointIndex` | selected obstacle and point |
| `distanceType` | selected distance type (the distances come from the snapshot projection) |
| `scalingFactors` | scaling factors of the view menu |
| `width`, `height` | current size of the studio plot element |
| `scale` | `2` (`STUDIO_SNAPSHOT_DEFAULT_SCALE`) |

## How it works

1. The worker task `refreshProjection` is run for the requested span / view. It does not change the study, and its result is **not** written in any studio signal (`PlotService`, `PlotOptionsService`, `ObstacleStateService`…): the studio plot, camera and zoom stay as they are. For 3D, `getAspectRatio` is run for the requested scaling factors.
2. The `createPlot` parameters are assembled by `buildSectionPlotParams` (`section/helpers/sectionPlotParams.helpers.ts`), **the same function the studio plot uses**, so both draw the same traces and annotations.
3. The plot is rendered in a temporary element appended to `document.body`, laid out at full size but outside the viewport (not `display: none`, WebGL needs a layout), with no event listener. `Plotly.toImage` rasterizes it as PNG. The element is always purged and removed, even on failure.

While a snapshot is taken, `isCapturing` is `true` and the studio plot shows its usual loader.

## Rejections

`capture` rejects with a `StudioSnapshotError` (and logs it through `LoggerService`); `error.code` is a `StudioSnapshotErrorCode`:

- `free-positioning-active`: free positioning mode owns the plot view;
- `already-capturing`: another snapshot is running;
- `no-section`: no studio section is loaded;
- `projection-failed`: the worker returned an error or no output;
- `render-failed`: Plotly could not render or rasterize the plot.

**Icon font**: `Plotly.toImage('png')` rasterizes the SVG through an `<img>`, which ignores page web fonts, so the Font Awesome annotation icons would be missing. The service exports the SVG, embeds the Font Awesome font as a data URL `@font-face`, and draws it on a canvas. Without a matching font face (e.g. unit tests) it falls back to the plain PNG export.
