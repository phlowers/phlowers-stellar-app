# How to Create a Plot

A quick guide to using the plot system to visualize section data in 2D or 3D.


## The Basics

The plot system has three main pieces:

- **PlotService** - Manages all the plot data and settings
- **StudioComponent** - The container that sets everything up
- **SectionPlotComponent** - Actually draws the plot

When you give `StudioComponent` a section, it automatically:
1. Waits for the Python worker to be ready
2. Fetches the section data
3. Passes it to `SectionPlotComponent` to render

## Quick Start

Just use the `StudioComponent` in your template:

```text
<app-studio
  [section]="mySection"
  [isSupportZoom]="true"
></app-studio>
```

The component handles loading states and errors automatically. That's it!

## Changing Plot Options

Use `PlotService` to change how the plot looks:

```typescript
constructor(public plotService: PlotService) {}

// Switch between 2D and 3D
plotService.plotOptionsChange({ view: '2d' });

// Show different support range
plotService.plotOptionsChange({
  startSupport: 0,
  endSupport: 5
});

// Change viewing angle (2D only)
plotService.plotOptionsChange({ side: 'face' });
```

### Available Options

```typescript
interface PlotOptions {
  view: '2d' | '3d';           // 2D or 3D view
  side: 'profile' | 'face';    // Viewing angle (2D only)
  startSupport: number;         // First support to show
  endSupport: number;           // Last support to show
  invert: boolean;              // Flip Y-axis (3D only)
}
```

## How It Works

### Data Flow

1. You provide a `section` to `StudioComponent`
2. `StudioComponent` calls `plotService.refreshSection(section)`
3. The service fetches data from the Python worker
4. Data flows into `SectionPlotComponent` via signals
5. The plot automatically updates when data or options change

### Plot Rendering

`SectionPlotComponent` uses an Angular `effect()` to watch for changes. When data arrives, it:
- Transforms the raw data into Plotly format
- Creates the plot in a `<div id="plotly-output">` element
- Preserves camera position in 3D mode

### Studio view kept between visits

`StudioPageComponent` saves the view of the section (3D camera, 2D axis ranges, scaling factors, resolution, visible
supports) in `localStorage` (`StudioViewPersistenceService`) each time one of these signals changes (an `effect()`), and
a last time, also in `section.studio_view_state`, when the studio is left. It restores it when the section is opened
again. The 3D `aspectRatio` is not saved: it is computed again from the scaling factors after each calculation (`PlotService.updateAspectRatio`).
The engine normalises the data extents so that the longest side is 1, which makes the box of the "View" presets much
smaller than the "Auto" one (Plotly `aspectmode: 'data'`, unit volume) for the same camera distance:
`normalizeAspectRatio` rescales it so that "Uniform" matches "Auto", "Reduced in x" is "Auto" with x/5 and "Reduced
in z" is "Auto" with z/2.

Wheel zoom in 3D moves the WebGL camera without the camera signal catching up, and the router detaches the page from
the DOM before `ngOnDestroy`. `SectionPlotComponent.ngOnDestroy` therefore reads the live camera and zoom from its own
plot element (`PlotOptionsService.refreshCamera(plotElement)`, `refreshZoom2d(plotElement)`), not from the document.
Without a plot element, both methods leave the signals untouched, and `refreshCamera` also keeps the camera when the
plot has none to read (a 2D plot), so a missing plot never erases the saved view.

### Reset view button

The Plotly modebar has a custom "Reset view" button (`customResetView`, `createPlot.ts`). In 3D it puts the camera back
to the one the studio opens with (profile view, flipped when the plot axis is inverted); in 2D it puts both axes back to
their full extent. It replaces the native `resetCameraDefault3d` / `resetCameraLastSave3d`, which stay removed: the first
goes to Plotly's own diagonal camera, the second to the first camera of the plot, a bad restored one included. The
button goes through `Plotly.relayout`, so the existing `plotly_relayout` handler refreshes the camera / zoom signals and
the new view is persisted. The axis direction it needs is read from `layout.meta.invert`, set by `createPlot`.

## Common Tasks

### Recalculate with Different Climate Parameters

```typescript
await plotService.calculateCharge(
  50,    // wind pressure (Pa)
  20,    // cable temperature (°C)
  0      // ice thickness (mm)
);
```

### Get Current Camera Position

```typescript
const camera = plotService.getCamera();
// Camera is automatically preserved during updates
```

### Reset Everything

```typescript
plotService.resetAll(); // Clears plot and all state
```

## Error Handling

The system handles errors automatically. Common errors:
- `NO_CABLE_FOUND` - Cable data missing
- `CALCULATION_ERROR` with the `NonLinearCableNotAvailable` diagnostic - The selected cable is non-linear (polynomial), which mechaphlowers does not support yet
- `CALCULATION_ERROR` - Calculation failed
- `SOLVER_DID_NOT_CONVERGE` - Solver couldn't find solution
- `PYODIDE_LOAD_ERROR` - Python worker didn't load

Errors show up in the `StudioComponent` template automatically.

## Cleanup

Don't forget to clean up when your component is destroyed:

```typescript
ngOnDestroy() {
  if (this.subscription) {
    this.subscription.unsubscribe();
  }
  this.plotService.resetAll();
}
```

## Full Example

```typescript
@Component({
  selector: 'app-my-plot',
  template: `
    <app-studio
      [section]="currentSection()"
      [isSupportZoom]="true"
    ></app-studio>
    
    <button (click)="toggleView()">Toggle 2D/3D</button>
  `,
  imports: [StudioComponent]
})
export class MyPlotComponent {
  currentSection = signal<Section | null>(null);
  
  constructor(public plotService: PlotService) {}
  
  toggleView() {
    const current = this.plotService.plotOptions();
    this.plotService.plotOptionsChange({
      view: current.view === '3d' ? '2d' : '3d'
    });
  }
}
```

## Tips

- The plot updates automatically when data or options change - you usually don't need to manually refresh
- Always use `plotOptionsChange()` instead of directly setting options
- Camera position is preserved automatically in 3D mode
- Make sure the Python worker is ready before calling `refreshSection()`
