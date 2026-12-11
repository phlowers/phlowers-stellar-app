---
applyTo: "**/*.scss"
---

# SCSS — BEM strict, avoid deep nesting

```scss
.my-component {
  gap: var(--spacing-md);

  &__header { }
  &__header--sticky { }

  &__item {
    &--selected { }

    &__icon { // element-of-element: keep exceptions like this shallow
      &--active { }
    }
  }
}
```

Prefer flat `&__block--modifier` selectors. Nesting an element inside another element
(`&__item__icon`) or a state modifier inside it (`&__item__icon--active`) is tolerated when it
mirrors the actual DOM structure, but never nest beyond what's needed to express block → element →
modifier for that specific node.

One SCSS file per component. All styling of our own markup goes in SCSS (BEM classes); never add
Tailwind utility classes (`flex`, `gap-2`, `mb-0`…) in HTML templates, nor new `@apply`
in SCSS — write plain CSS declarations (use `@extend %placeholder` for typography). Tailwind
classes are tolerated only on PrimeNG components that consume them (e.g. `styleClass`). Our own typography
utilities (`text-*`, `heading-*` from `src/styles/_utils.scss`) are not Tailwind and remain allowed in templates.
Style overrides for PrimeNG must use PrimeNG CSS variables only — no global selectors.
