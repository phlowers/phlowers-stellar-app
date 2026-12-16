import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  model,
  OnInit,
  output,
  signal,
  viewChild
} from '@angular/core';
import { GeopositioningService } from '@services/geopositioning/geopositioning.service';
import { stripLocalization } from '@shared/domain/helpers/geopositioning.helpers';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TabsModule } from 'primeng/tabs';
import { DialogModule } from 'primeng/dialog';
import { DividerModule } from 'primeng/divider';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { InputNumberModule } from 'primeng/inputnumber';
import { Section, Support, CatalogMaintenance, CatalogLine, CatalogCable } from '@shared/domain';
import { SupportsTableComponent } from './supportsTable/supportsTable.component';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { CreateEditView } from '@shared/types';
import { StudioComponent } from '@shared/components/studio/studio.component';
import { createEmptySupport } from '@shared/domain/helpers/sections.helpers';
import { createSectionTypes } from './section-mock';
import { TranslocoService, TranslocoPipe } from '@jsverse/transloco';
import { MaintenanceService } from '@shared/catalog/services/maintenance.service';
import { debounce, sortBy, orderBy, uniqBy } from 'lodash';
import { LinesService } from '@shared/catalog/services/lines.service';
import { CablesService } from '@shared/catalog/services/cables.service';
import { MessageModule } from 'primeng/message';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { PaginatorModule } from 'primeng/paginator';
import { v4 as uuidv4 } from 'uuid';
import { LabelType, NgxSliderModule, Options } from '@angular-slider/ngx-slider';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { PlotOptionsService } from '@services/plot/plot-options.service';
import { translateSupportSliderValue } from '@shared/helpers/supportSliderLabel.helpers';
import { SupportSliderSelection } from '@shared/helpers/supportSliderLabel.interfaces';
import { DEFAULT_TABLE_ROWS_PER_PAGE, TABLE_ROWS_PER_PAGE_OPTIONS } from '@shared/constants/tablePagination';
import { LocationComponent } from './location/location.component';
import {
  DEBOUNCED_REFRESH_STUDIO_DELAY,
  lineTablePropertiesToSectionProperties,
  orderedLineTableProperties,
  orderedMaintenanceTableProperties
} from './manualSection.constantes';
import {
  applyLinesCascadeFilter,
  applyLinesFallback,
  extractStartAnchor,
  getStartAfterFirstSupportDeletion,
  getStartFromAnchorSupport,
  sortCatalogLines
} from './manualSection.helpers';
import { LineTableProperties, SectionStart, StartAnchor } from './manualSection.interfaces';
import { LocationData } from './location/location.interfaces';
import { extractBranchIdr } from '@shared/helpers/extract-branch-idr.helpers';

/**
 * Manual section editor component.
 *
 * Provides a tabbed form for editing section general information, supports,
 * and a graphical studio view. Includes cascading filters for maintenance
 * teams, lines, and cables catalogs.
 */
@Component({
  selector: 'app-manual-section',
  imports: [
    TabsModule,
    RadioButtonModule,
    InputTextModule,
    DialogModule,
    DividerModule,
    SelectModule,
    SupportsTableComponent,
    InputNumberModule,
    IconComponent,
    StudioComponent,
    TextareaModule,
    FormsModule,
    MessageModule,
    ButtonComponent,
    PaginatorModule,
    NgxSliderModule,
    LocationComponent,
    TranslocoPipe
  ],
  templateUrl: './manualSection.component.html',
  styleUrl: './manualSection.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ManualSectionComponent implements OnInit {
  tabValue = signal<string>('general');
  mode = input.required<CreateEditView>();
  section = input.required<Section>();
  sectionChange = output<Section>();
  locationChange = output<LocationData>();
  /** Anchor kept while supports are inserted before support 0; its start is computed on validation. */
  startAnchor = model<StartAnchor | null>(null);
  studio = viewChild(StudioComponent);
  cablesFilterTable = signal<CatalogCable[]>([]);
  isNameUnique = input<boolean>();
  private readonly transloco = inject(TranslocoService);
  readonly sectionTypes = createSectionTypes(this.transloco);
  readonly noVoltageLabel = this.transloco.translate('manual-section.no-voltage');
  readonly currentPageReportTemplate = this.transloco.translate('manual-section.current-page-report');
  private readonly maintenanceService = inject(MaintenanceService);
  private readonly linesService = inject(LinesService);
  private readonly cablesService = inject(CablesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly geopositioning = inject(GeopositioningService);
  readonly plotService = inject(PlotService);
  private readonly spanService = inject(PlotSpanService);
  readonly plotOptionsService = inject(PlotOptionsService);

  /** Handle positions while a slider endpoint is being dragged; `null` once the drag ended. */
  private readonly liveSelection = signal<SupportSliderSelection | null>(null);

  //TODO: To put into the plot service
  sliderOptions = computed<Options>(() => {
    return {
      floor: 0,
      ceil: (this.section().supports?.length ?? 100) - 1,
      step: 1,
      showTicks: true,
      showTicksValues: true,
      animate: false,
      animateOnMove: false,
      disabled: this.plotService.loading(),
      // Read at call time: ngx-slider ignores functions when deciding whether options changed
      translate: (value: number, label: LabelType) => {
        const supports = this.section().supports;
        const { startSupport, endSupport } = this.plotOptionsService.plotOptions();
        return translateSupportSliderValue(value, label, {
          supportNumber: supports?.[value]?.number,
          supportsCount: supports?.length ?? 0,
          selection: this.liveSelection() ?? { start: startSupport, end: endSupport }
        });
      }
    };
  });

  maintenanceFilterTable = signal<CatalogMaintenance[]>([]);
  linesFilterTable = signal<CatalogLine[]>([]);
  firstSupport = signal<number>(0);
  rowsSupport = signal<number>(DEFAULT_TABLE_ROWS_PER_PAGE);
  rowsSupportOptions = signal(TABLE_ROWS_PER_PAGE_OPTIONS);
  supportsPageLoading = signal<boolean>(false);

  maintenanceTeamRead = signal<string>('');
  maintenanceCenterRead = signal<string>('');
  regionalTeamRead = signal<string>('');
  linkAdrRead = signal<string>('');
  litAdrRead = signal<string>('');

  /** Bumped when the start is changed in place, so `startGps` and the location inputs are refreshed. */
  readonly startRevision = signal(0);

  /** Start GPS of the section: foot of its first support. */
  readonly startGps = computed(() => {
    this.startRevision();
    return this.geopositioning.getStartGps(this.section());
  });

  readonly uniqueMaintenanceCenters = computed(() =>
    orderBy(uniqBy(this.maintenanceFilterTable(), 'maintenance_center_id'), ['maintenance_center'], ['asc'])
  );

  readonly uniqueRegionalTeams = computed(() => uniqBy(this.maintenanceFilterTable(), 'regional_team_id'));

  readonly uniqueMaintenanceTeams = computed(() => uniqBy(this.maintenanceFilterTable(), 'maintenance_team_id'));

  readonly uniqueCableNames = computed(() => uniqBy(this.cablesFilterTable(), 'name'));

  readonly uniqueVoltageIdr = computed(() => uniqBy(this.linesFilterTable(), 'voltage_idr'));

  readonly uniqueLinkIdr = computed(() => orderBy(uniqBy(this.linesFilterTable(), 'link_idr'), ['link_idr'], ['asc']));

  readonly uniqueLinkAdr = computed(() => orderBy(uniqBy(this.linesFilterTable(), 'link_adr'), ['link_adr'], ['asc']));

  readonly uniqueLitIdr = computed(() => orderBy(uniqBy(this.linesFilterTable(), 'lit_idr'), ['lit_idr'], ['asc']));

  readonly uniqueLitAdr = computed(() => orderBy(uniqBy(this.linesFilterTable(), 'lit_idr'), ['lit_adr'], ['asc']));

  readonly uniqueBranchIdr = computed(() =>
    orderBy(uniqBy(this.linesFilterTable(), 'branch_idr'), ['branch_idr'], ['asc'])
  );

  /** Branch number extracted from the raw `branch_idr` (BRANCHE_IDR), for display purposes only. */
  readonly branchNumberRead = computed(() => {
    const rawBranchCode = this.section().branch_idr;
    return rawBranchCode ? extractBranchIdr(rawBranchCode) : '';
  });

  /**
   * Short branch number derived from the raw `branch_idr`, used to pre-select the matching
   * option in the branch catalog dropdown (`uniqueBranchIdr()`, whose `branch_idr` values are
   * short catalog references, not the raw BRANCHE_IDR). Kept as a one-way, UI-only selection
   * value so the raw `branch_idr` is never silently overwritten by the catalog's own value —
   * see `onBranchSelect`.
   */
  readonly selectedBranchNumber = computed<string | undefined>(() => {
    const rawBranchCode = this.section().branch_idr;
    return rawBranchCode ? extractBranchIdr(rawBranchCode) : undefined;
  });

  async setupFilterTables() {
    await Promise.all([this.setupMaintenanceFilter(), this.setupLinesFilter(), this.setupCablesFilter()]);
  }

  private async setupMaintenanceFilter(): Promise<void> {
    const table = await this.maintenanceService.getMaintenance();
    this.maintenanceFilterTable.set(sortBy(table, 'maintenance_team'));
    if (this.mode() !== 'view') return;
    this.maintenanceTeamRead.set(
      table.find((item) => item.maintenance_team_id === this.section().maintenance_team_id)?.maintenance_team ?? ''
    );
    this.maintenanceCenterRead.set(
      table.find((item) => item.maintenance_center_id === this.section().maintenance_center_id)?.maintenance_center ??
        ''
    );
    this.regionalTeamRead.set(
      table.find((item) => item.regional_team_id === this.section().regional_team_id)?.regional_team ?? ''
    );
  }

  private async setupLinesFilter(): Promise<void> {
    const allLinesTable = await this.linesService.getLines();
    const filtered = applyLinesCascadeFilter(allLinesTable, this.section());
    const { lines: linesTable, patchedVoltage } = applyLinesFallback(allLinesTable, filtered, this.section());
    if (patchedVoltage !== undefined) {
      // Local-only heuristic: auto-correct voltage_idr when a mismatch leaves the filter empty.
      // Intentionally not calling onSectionChange() — this is a display correction, not a user edit.
      (this.section() as unknown as Record<string, unknown>)['voltage_idr'] = patchedVoltage;
    }
    this.linesFilterTable.set(sortCatalogLines(linesTable));
    if (this.mode() !== 'view') return;
    const linkLine = linesTable.find((item) => item.link_idr === this.section().link_idr);
    this.linkAdrRead.set(linkLine?.link_adr ?? '');
    const litLine = linesTable.find((item) => item.lit_idr === this.section().lit_idr);
    this.litAdrRead.set(litLine?.lit_adr ?? '');
  }

  private async setupCablesFilter(): Promise<void> {
    const cablesTable = await this.cablesService.getCables();
    this.cablesFilterTable.set(sortBy(cablesTable, 'name'));
  }

  ngOnInit() {
    void this.setupFilterTables();
    // Re-populate line dropdowns if the catalog import completes after this component opens.
    this.linesService.imported$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      void this.setupLinesFilter();
    });
  }

  tabValueChange = (event: string | number) => {
    this.tabValue.set(String(event));
    if (event === 'graphical') {
      this.spanService.section.set(this.section());
      this.plotService.plotOptionsChange({
        startSupport: 0,
        endSupport: this.section().supports?.length ?? 0
      });
    }
  };

  onNextTab() {
    this.tabValue.set('supports');
  }

  onPreviousTab() {
    this.tabValue.set('general');
  }

  updateSupportsAmount(amount: number) {
    const currentSupports = this.section().supports || [];
    if (amount === currentSupports.length) {
      return;
    }
    if (amount < 2) {
      amount = 2;
    }
    if (amount > currentSupports.length) {
      this.section().supports = [
        ...currentSupports,
        ...Array.from({ length: amount - currentSupports.length }, createEmptySupport)
      ] as Support[];
    } else {
      const supports = currentSupports.slice(0, amount);
      const lastSupport = supports.at(-1)!;
      lastSupport.spanLength = null;
      this.section().supports = supports;
    }
    this.onSectionChange();
  }

  onSupportsAmountChangeInput(event: { originalEvent: { type: string }; value: string | number | null }) {
    if (event.originalEvent.type === 'mousedown' && event.value !== null) {
      this.updateSupportsAmount(Number(event.value));
    }
  }

  onSupportsAmountChangeBlur(event: Event) {
    const target = event.target as HTMLInputElement;
    this.updateSupportsAmount(Number(target.value));
  }

  async addSupport(index: number, position: 'before' | 'after') {
    const newSupport = createEmptySupport();
    if (position === 'before') {
      if (index === 0 && !this.startAnchor() && this.geopositioning.getStartGps(this.section())) {
        await this.captureStartAnchor();
      }
      this.section().supports?.splice(index, 0, newSupport);
    } else {
      this.section().supports?.splice(index + 1, 0, newSupport);
    }
    this.onSectionChange();
  }

  /**
   * Keeps the former first support as anchor before a support is inserted before it on a geolocated section, so
   * that the new start can be computed from it on validation. Existing supports keep their position.
   * When the anchor cannot be determined, the geolocation is removed.
   */
  private async captureStartAnchor(): Promise<void> {
    const section = this.section();
    const supports = (section.supports ?? []).map((support) => ({ ...support }));
    const localization = await this.geopositioning.resolveLocalization({ ...section, supports });
    const anchor = extractStartAnchor(supports, localization);
    if (anchor) {
      this.startAnchor.set(anchor);
      section.start_azimuth = null;
      this.startRevision.update((revision) => revision + 1);
    } else {
      this.applyStart(null);
    }
  }

  async deleteSupport(uuid: string) {
    const currentSupports = this.section().supports ?? [];
    if (currentSupports.length <= 2) {
      return;
    }
    const anchor = this.startAnchor();
    const deletesGeolocatedStart =
      currentSupports[0].uuid === uuid && this.geopositioning.getStartGps(this.section()) !== null;
    const previousSupports = currentSupports.map((support) => ({ ...support }));
    const localization = deletesGeolocatedStart
      ? await this.geopositioning.resolveLocalization({ ...this.section(), supports: previousSupports })
      : null;
    const supports = this.section().supports?.filter((support) => support.uuid !== uuid) || [];
    const lastSupport = supports.at(-1)!;
    lastSupport.spanLength = null;
    this.section().supports = supports;
    if (anchor?.supportUuid === uuid) {
      this.startAnchor.set(null);
      this.applyStart(null);
    } else if (supports[0].uuid === anchor?.supportUuid) {
      this.startAnchor.set(null);
      this.applyStart(getStartFromAnchorSupport(anchor, supports[0]));
    } else if (deletesGeolocatedStart) {
      this.applyStart(getStartAfterFirstSupportDeletion(previousSupports, localization));
    }
    this.onSectionChange();
  }

  /**
   * Moves the section start to the new first support, or removes the geolocation when no start can be kept.
   * @param start - New start point and azimuth, or null to remove the geolocation
   */
  private applyStart(start: SectionStart | null) {
    const section = this.section();
    if (start) {
      Object.assign(
        section,
        this.geopositioning.setStartGps(
          section,
          { latitude: start.latitude, longitude: start.longitude },
          start.azimuth
        )
      );
    } else {
      Object.assign(section, stripLocalization(section));
    }
    this.startRevision.update((revision) => revision + 1);
  }

  duplicateSupport(uuid: string) {
    const index = this.section().supports?.findIndex((support: Support) => support.uuid === uuid);
    if (index !== undefined) {
      const support = this.section().supports?.[index];
      if (support) {
        const newSupport = {
          ...support,
          uuid: uuidv4()
        };
        this.section().supports?.splice(index + 1, 0, newSupport as Support);
      }
    }
    this.onSectionChange();
  }

  onSectionTypeChange(event: { value: string }) {
    if (event.value === 'guard') {
      this.section().electric_phase_number = 0;
      this.onSectionChange();
    }
  }

  onSupportChange(change: { uuid: string; support: Partial<Support> }) {
    const support = this.section().supports?.find((support: Support) => support.uuid === change.uuid);
    if (support) {
      Object.assign(support, change.support);
    }
    this.onSectionChange();
  }

  async onMaintenanceSelect(
    event: { value: string },
    type: 'maintenance_center_id' | 'regional_team_id' | 'maintenance_team_id'
  ) {
    if (!event.value) {
      let found = false;
      orderedMaintenanceTableProperties.forEach((id) => {
        if (id === type) {
          found = true;
        }
        if (found) {
          (this.section() as unknown as Record<string, unknown>)[id] = undefined;
        }
      });
    }

    let maintenanceTable = await this.maintenanceService.getMaintenance();
    orderedMaintenanceTableProperties.forEach((id) => {
      if (id === type) {
        maintenanceTable = maintenanceTable.filter(
          (item) => !event.value || item[id as keyof CatalogMaintenance] === event.value
        );
      } else {
        maintenanceTable = maintenanceTable.filter(
          (item) =>
            !this.section()[id as keyof Section] ||
            item[id as keyof CatalogMaintenance] === this.section()[id as keyof Section]
        );
      }
    });
    this.maintenanceFilterTable.set(sortBy(maintenanceTable, 'maintenance_team'));
    if (maintenanceTable.length === 1) {
      orderedMaintenanceTableProperties.forEach((id) => {
        (this.section() as unknown as Record<string, unknown>)[id] =
          maintenanceTable[0][id as keyof CatalogMaintenance];
      });
    }
  }

  async onLinesSelect(event: { value: string }, type: LineTableProperties) {
    if (!event.value) {
      let found = false;
      orderedLineTableProperties.forEach((id) => {
        if (id === type) {
          found = true;
        }
        if (found) {
          (this.section() as unknown as Record<string, unknown>)[lineTablePropertiesToSectionProperties[id]] =
            undefined;
        }
      });
    }

    const allLinesTable = await this.linesService.getLines();
    const filtered = applyLinesCascadeFilter(allLinesTable, this.section(), type, event.value);
    const { lines: linesTable, patchedVoltage } = applyLinesFallback(allLinesTable, filtered, this.section());
    if (patchedVoltage !== undefined) {
      (this.section() as unknown as Record<string, unknown>)['voltage_idr'] = patchedVoltage;
    }
    this.linesFilterTable.set(sortCatalogLines(linesTable));
    if (linesTable.length === 1) {
      orderedLineTableProperties.forEach((id) => {
        // Skip branch_idr: it holds the raw BRANCHE_IDR, which must remain an imported
        // value and never be overwritten by the short catalog reference. Branch selection is
        // UI-only (selectedBranchNumber) and does not persist to branch_idr.
        if (id === 'branch_idr') return;
        (this.section() as unknown as Record<string, unknown>)[lineTablePropertiesToSectionProperties[id]] =
          linesTable[0][id];
      });
    }
  }

  /**
   * Handles branch selection from the catalog dropdown.
   *
   * The catalog only exposes the short branch number (e.g. "1", "1.0"), not the raw BRANCHE_IDR
   * stored in `branch_idr`. The dropdown's `ngModel` stays one-way (bound to
   * `selectedBranchNumber`), so `branch_idr` remains a UI-only state — never mapped from
   * the short catalog value. This preserves the raw identifier on imported sections and ensures
   * the cascading filter only updates related properties (voltage, link, etc.).
   */
  async onBranchSelect(event: { value: string }) {
    await this.onLinesSelect(event, 'branch_idr');
    this.onSectionChange();
  }

  onSectionChange() {
    this.sectionChange.emit(this.section());
  }

  private supportsPageRequestId = 0;

  onSupportsPageChange(event: { rows?: number; page?: number }) {
    const rows = event.rows ?? DEFAULT_TABLE_ROWS_PER_PAGE;
    const first = (event.page ?? 0) * rows;
    const requestId = ++this.supportsPageRequestId;

    // Building a page of edit-mode rows is synchronous and blocks the main thread, so nothing
    // repaints between the click and the new rows. For large pages, show the table's loading mask
    // and let the browser paint it (rAF fires before the paint, the timeout after) before starting
    // the blocking render.
    // ponytail: page-size threshold, not a measurement — small pages render faster than the extra
    // frame would cost. Time the previous render instead if the rows-per-page options change.
    if (rows <= DEFAULT_TABLE_ROWS_PER_PAGE) {
      this.applySupportsPage(first, rows);
      this.supportsPageLoading.set(false);
      return;
    }

    this.supportsPageLoading.set(true);
    requestAnimationFrame(() =>
      setTimeout(() => {
        // A later request may have applied its own (possibly synchronous) page in the meantime.
        if (requestId !== this.supportsPageRequestId) return;
        this.applySupportsPage(first, rows);
        this.supportsPageLoading.set(false);
      })
    );
  }

  private applySupportsPage(first: number, rows: number) {
    this.rowsSupport.set(rows);
    this.firstSupport.set(first);
  }

  debounceUpdateSliderOptions = debounce((key: 'endSupport' | 'startSupport', value: number) => {
    this.plotService.plotOptionsChange({ [key]: value });
  }, DEBOUNCED_REFRESH_STUDIO_DELAY);

  /** Follows the handles while dragging so tick labels stay in sync before the selection is committed. */
  onSliderUserChange({ value, highValue }: { value?: number; highValue?: number }) {
    const { startSupport, endSupport } = this.plotOptionsService.plotOptions();
    this.liveSelection.set({ start: value ?? startSupport, end: highValue ?? endSupport });
  }

  //TODO: To put into the plot service
  updateSliderOptions({ value, highValue }: { value?: number; highValue?: number }) {
    this.liveSelection.set(null);
    const options = this.plotOptionsService.plotOptions();
    [
      { val: value, key: 'startSupport' as const, opt: options.startSupport },
      { val: highValue, key: 'endSupport' as const, opt: options.endSupport }
    ].forEach(({ val, key, opt }) => {
      if (val !== undefined && val !== opt) {
        this.debounceUpdateSliderOptions(key, val);
      }
    });
  }
}
