# Captures du studio (API interne)

`StudioSnapshotService` (`src/app/core/services/plot/studio-snapshot.service.ts`) produit une **capture PNG** du graphique de section du studio, pour les fonctionnalités qui ont besoin d'une image de la section (rapports, exports). Il n'a pas d'interface propre.

```typescript
const { dataUrl, width, height } = await studioSnapshotService.capture({ view: '3d', side: 'profile' });
```

`capture(overrides?)` renvoie `{ dataUrl, width, height }` : une URL `data:image/png;base64,...` et sa taille en pixels (`width * scale`, `height * scale`).

## Options

Chaque option est facultative et prend par défaut l'**état de vue actuel du studio**.

| Option | Valeur par défaut |
|---|---|
| `startSupport`, `endSupport` | fenêtre de portées actuelle |
| `view` (`2d`/`3d`), `side` (`profile`/`face`), `invert` | options du graphique actuelles |
| `displayOptions` (loads, baseState, transparentBackground, measurePoints, floor, obstacles) | options d'affichage actuelles, fusionnées champ par champ |
| `camera` (3D), `zoom2d` (plages d'axes 2D, `null` = autorange) | la caméra / le zoom actuels **uniquement si** la vue, le côté et la fenêtre de portées sont ceux du studio ; sinon caméra par défaut / autorange |
| `obstacleUuid`, `obstaclePointIndex` | obstacle et point sélectionnés |
| `distanceType` | type de distance sélectionné (les distances viennent de la projection de la capture) |
| `scalingFactors` | facteurs d'échelle du menu de vue |
| `width`, `height` | taille actuelle de l'élément du graphique du studio |
| `scale` | `2` (`STUDIO_SNAPSHOT_DEFAULT_SCALE`) |

## Fonctionnement

1. La tâche worker `refreshProjection` est exécutée pour la fenêtre de portées et la vue demandées. Elle ne modifie pas l'étude et son résultat n'est **pas** écrit dans un signal du studio (`PlotService`, `PlotOptionsService`, `ObstacleStateService`…) : le graphique, la caméra et le zoom du studio ne bougent pas. En 3D, `getAspectRatio` est exécutée avec les facteurs d'échelle demandés.
2. Les paramètres de `createPlot` sont assemblés par `buildSectionPlotParams` (`section/helpers/sectionPlotParams.helpers.ts`), **la même fonction que le graphique du studio**, donc les deux dessinent les mêmes traces et annotations.
3. Le graphique est rendu dans un élément temporaire ajouté à `document.body`, dimensionné normalement mais hors de la zone visible (pas `display: none`, WebGL a besoin d'une mise en page), sans écouteur d'événement. `Plotly.toImage` le rastérise en PNG. L'élément est toujours purgé et retiré, même en cas d'échec.

Pendant une capture, `isCapturing` vaut `true` et le graphique du studio affiche son loader habituel.

## Rejets

`capture` est rejetée avec une `StudioSnapshotError` (et journalisée via `LoggerService`) ; `error.code` est un `StudioSnapshotErrorCode` :

- `free-positioning-active` : le mode de positionnement libre pilote la vue ;
- `already-capturing` : une autre capture est en cours ;
- `no-section` : aucune section du studio n'est chargée ;
- `projection-failed` : le worker a renvoyé une erreur ou aucune sortie ;
- `render-failed` : Plotly n'a pas pu rendre ou rastériser le graphique.

**Police d'icônes** : `Plotly.toImage('png')` rastérise le SVG via une `<img>` qui ignore les polices web de la page ; les icônes Font Awesome des annotations seraient absentes. Le service exporte le SVG, y intègre la police Font Awesome en `@font-face` (data URL) puis le dessine sur un canvas. Sans police correspondante (ex. tests unitaires), il retombe sur l'export PNG simple.
