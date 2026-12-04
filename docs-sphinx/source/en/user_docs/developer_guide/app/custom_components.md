# Custom components
We're using PrimeNG library for our base components and not RTE's latest design system since we're ahead of it's release.  
However we do have to respect it's design to date (and to a degree). Therefore we had to create some custom atomic components for design or feature purpose and some interface component to pre-initialize some PrimeNG components.

## Icons
- selector: app-icon
- input: icon = `input.required<PossibleIconNames>()` // defines icon to display
**PossibleIconNames** type reference an array of all possible values from material symbols font loaded from `public/` folder

implementation ex:  
```text
<app-icon icon="electric_bolt" />
<app-icon [icon]="dynamicImplementationValue" />
```

## Button
- selectors:
  - button[app-btn]
  - button[app-button]
  - a[app-btn]
  - a[app-button]
- inputs:
  - btnSize = `input<'s' | 'm' | 'l'>('m')` // defines button sizings
  - btnStyle = `input<'base' | 'outlined' | 'text' | 'danger'>('base')` // defines button aspect
  - btnLoading = `input<boolean>(false)` // disable click, add disabled look and a loading spinner to the button

All It's content is projected.  
Icons used through `<app-icon>` component or the OOCSS `.app-icon` will go on the right of the text with attribute `iconRight`.  
All other projected contents will be in text oriented wrapper.

implementation ex:  
```text
<button icon="electric_bolt">
  <span class="app-icon" iconRight>android</span> <!-- icon is on right side of button -->
  my button label
</button>

<a app-button [routerLink]="routeToAComponent" btnSize="s" btnStyle="text">
  link text
</a>
```

## card
- selector: app-card
- input: role = `input.required<string>()` // Defines the aria-role for the card

tabindex is dynamicaly added for role `button` and `link`. It is not implemented for other potentially interactive oriented roles like menuitem or tooltip as it will unlikly be used as such elements.  
All It's content is projected.

implementation ex:
```text
<app-card role="button" (click)="alertClick()" (keyup)="EnterKey($event)">
  I'm a button card
</app-card>

<app-card role="article">
  <header>
    <h3>article title</h3>
  </header>

  <main>article card</main>
</app-card>
```

## Accordion
Accordion is fully from PrimeNG but we had to use built-in mecanics to change header's chevron icons. 
This change is integrated in app-accordion-header component so you should use it instead of p-accordion-header.  
Content is projected inside p-accordion-header so feel free to inject whatever you need.

implementation ex:
```HTML
<p-accordion value="0">
  <p-accordion-panel value="0">
    <app-accordion-header>
      <app-icon icon="search" />
      Header title
    </app-accordion-header>

    <p-accordion-content>
      <p class="m-0">
        Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do
        eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad
        minim veniam, quis nostrud exercitation ullamco laboris nisi ut
        aliquip ex ea commodo consequat. Duis aute irure dolor in
        reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla
        pariatur. Excepteur sint occaecat cupidatat non proident, sunt in
        culpa qui officia deserunt mollit anim id est laborum.
      </p>
    </p-accordion-content>
  </p-accordion-panel>
</p-accordion>
```

## side-tabs & side-tab
Side-tabs component is an horizontal tabs like folders which toggle like an accordion.  
Wrapper is side-tabs and all contents is injected with side-tab through input signal and templateRef

### side-tabs
- selector: app-side-tabs
- no-input

### side-tab
- selector: app-side-tab
- input: label = `input.required<string>()` // Defines the tab control button

implementation ex:
```HTML
<app-side-tabs>
  <app-side-tab label="button label 1">
    <ng-template>
      content is anything you want but must be in a ng-template
    </ng-template>
  </app-side-tab>

  <app-side-tab label="button label 2">
    <ng-template>
      content is anything you want but must be in a ng-template
    </ng-template>
  </app-side-tab>
</app-side-tabs>
```

## Modals (p-dialog)
Every modal of the application is a PrimeNG `p-dialog`. A modal must only be closed by an explicit user action:
- the `Escape` key,
- the close icon (cross) of the header,
- its `Cancel` (or `Close`) button when it has one.

A click on the mask (outside the modal) must never close it, so that data being typed is not lost.  
PrimeNG defaults already match this rule (`dismissableMask` is `false`, `closeOnEscape` and `closable` are `true`): never set `dismissableMask` to `true` on a `p-dialog`.

implementation ex:
```text
<p-dialog [visible]="isOpen()" (visibleChange)="onVisibleChange($event)" [modal]="true" dismissableMask="false">
  ...
</p-dialog>
```

The export progress dialog (`closable="false"`) is the only exception: it has no close icon because the user cannot interrupt the export.  
Each modal has a unit test checking that `dismissableMask` is `false` on its `Dialog` component.
