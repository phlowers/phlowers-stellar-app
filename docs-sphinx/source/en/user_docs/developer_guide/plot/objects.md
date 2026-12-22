# Plot Data Object Creation

`createPlotData.ts` and `createPlotDataObject.ts` are the two files that turn 3D coordinate arrays into Plotly.js data objects for rendering. They handle three types of objects:
- **Spans** (`PlotlyDrawings.span`) - main structural elements
- **Supports** (`PlotlyDrawings.support`) - support structures with numbered labels
- **Insulators** (`PlotlyDrawings.insulator`) - insulator elements

## How It Works

### `createPlotData.ts`

This is the entry point. It takes section output data and plot options, then:
1. Loops through spans, supports, and insulators
2. Calls `createDataObject()` for each type
3. Flattens everything into one array of Plotly data objects

```typescript
const plotData = createPlotData(sectionData, {
  view: '3d',
  side: 'profile',
  startSupport: 0,
  endSupport: 5,
  invert: false
});
```

### `createPlotDataObject.ts`

This does the actual work of transforming coordinates into Plotly objects.

**`createDataObject()`** - The main function:
- Slices the data based on support indices (spans exclude the end, supports/insulators include it)
- Extracts x, y, z coordinates from each point
- Transforms coordinates based on view:
  - **3D**: Uses x, y, z directly with `scatter3d`
  - **2D Profile**: Projects onto XZ plane (x→x, z→z, y→y)
  - **2D Face**: Projects onto YZ plane (y→x, z→z, swaps axes)
- Applies styling (colors, line width, markers, text labels)

**Helper functions:**
- `getLine()` - Returns color, dash style, and width (thicker in 3D) from `PlotlyDrawings`
- `getMode()` - Returns `'text+lines+markers'` for supports, `'lines+markers'` for others
- `getText()` - Labels supports with their `number` field from the `Support` model on the highest point
- `getMarker()` - Sets marker sizes (varies by type and view)

## Quick Reference

**Coordinate transformations:**
- 3D: `x, y, z` → `x, y, z` (scatter3d)
- 2D Profile: `x, y, z` → `x, z, y` (scatter)
- 2D Face: `x, y, z` → `y, z, y` (scatter, swaps x/y)

**Styling:**
- Spans: `PlotlyDrawings.span.color`, width 8 (3D) or 4 (2D)
- Supports: `PlotlyDrawings.support.color`, width 8 (3D) or 4 (2D), shows numbered labels
- Insulators: `PlotlyDrawings.insulator.color`, width 8 (3D) or 4 (2D)

**Note:** Support labels display the `number` field from the `Support` model, not a derived index.

## Style Configuration Summary

### Lines

All line styles use `dash: 'solid'`. Line width varies by view mode (thicker in 3D):

| Type | Color | Width (3D) | Width (2D) |
|------|-------|------------|------------|
| **Spans** | `PlotlyDrawings.span.color` | 8 | 4 |
| **Supports** | `PlotlyDrawings.support.color` | 8 | 4 |
| **Insulators** | `PlotlyDrawings.insulator.color` | 8 | 4 |

### Markers

Marker sizes vary by object type and view mode:

| Type | Size (3D) | Size (2D) |
|------|-----------|-----------|
| **Spans** | 3 | 5 |
| **Supports** | 3 | 4 |
| **Insulators** | 4 | 6 |

### Text

- **Mode**: 
  - Supports: `'text+lines+markers'` (displays text labels)
  - All others: `'lines+markers'` (no text labels)
  
- **Text Labels** (Supports only):
  - Display: Support `number` field from the `Support` model on the highest point (maximum z-coordinate)
  - Position: `'top center'` (applied to all data objects)
  - Logic: Only the point with the highest z-value in each support gets labeled; all other points have empty strings. Falls back to an empty string if the support or its `number` is not available.

- **Text Position**: `'top center'` (applied globally to all data objects)
