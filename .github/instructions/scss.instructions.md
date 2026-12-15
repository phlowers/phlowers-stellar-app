---
applyTo: "**/*.scss,**/*.html"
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
 
One SCSS file per component.
Style overrides for PrimeNG must use PrimeNG CSS variables only — no global selectors.
 
## No new Tailwind
 
Tailwind is likely to be removed from the project. Do not add utility classes in HTML templates or
`@apply` in SCSS, since every addition is more to rewrite later: write plain CSS / SCSS instead.
Existing usage stays until that refactor.