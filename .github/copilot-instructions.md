````instructions
# Coding Standards

All code changes and architectural decisions must strictly adhere to the rules in [coding_standards.md](../coding_standards.md).

## Project overview

Angular 20 micro-frontend with **standalone components**, **OnPush change detection**.

Testing framework: **Jest + jest-preset-angular** — do NOT replace it with Karma/Jasmine or add Jest dependencies for a second test runner.

Linting uses the ESLint **flat config** (`eslint.config.mjs`).

## Before changing code

- Read `package.json`, `project.json`, and `angular.json` (if present) before any change.
- Follow the existing coding style precisely.
- Remove unused imports. Before removing a module import, verify it is not used in the template.
- After changing a component, check the template, the spec file, and every usage of the component's public API.
- Explain all breaking changes before modifying code.
- Use English for all comments and documentation.

### Import section order

```text
Angular (@angular/core, @angular/common, @angular/forms, …)
RxJS interop (@angular/core/rxjs-interop)
RxJS (rxjs, rxjs/operators)
Third-party (primeng/*, ngx-translate/*, file-saver, …)
OneCX (@onecx/*)
Local (src/app/*)
```

### Module Imports

- Between the sections, add a blank line.
- Do not suggest legacy NgModules.
- Avoid adding redundant template imports in spec files since standalone components self-contain their template dependencies.
- If there are multiple imports from the same module, combine them into a single import statement and order them alphabetically.

---

## Angular 20 patterns (mandatory)

### Components

- All components are **standalone** (`standalone: true` in `@Component`).
- Always use **`ChangeDetectionStrategy.OnPush`**.
- Use **`inject()`** for dependency injection — never inject via constructor parameters.
- Do not use `CommonModule` or `BrowserModule` in component templates. Standalone components self-contain their template dependencies. Import only the specific directives/pipes needed by the template.

### Component API — signals only

> **Migration status:** existing components may still use `@Input()`/`@Output()` decorators. Match the existing style of the component being modified; do not introduce signals for component IO as an unrelated migration.

| Decorator (old) | Modern equivalent |
|---|---|
| `@Input()` | `input<T>()` / `input.required<T>()` |
| `@Output() EventEmitter` | `output<T>()` |
| Two-way `@Input()` + `@Output()` | `model<T>()` / `model.required<T>()` |
| `@ViewChild()` | `viewChild<T>()` |
| `@ViewChildren()` | `viewChildren<T>()` |
| `@ContentChildren()` | `contentChildren<T>()` |

Remote components implementing `ocxRemoteComponent` / `ocxRemoteWebcomponent` keep `@Input()` when required by the web-component interface contract.

### Signals — local state

- Writable state → `signal<T>(initialValue)` — always mark `readonly`.
- Derived state → `computed(() => ...)` — always mark `readonly`.
- `computed()` must be pure: no side effects, signal writes, or DOM access.
- Side effects reacting to signal changes → `effect(() => ...)` in the constructor.
- Convert observables to signals with `toSignal()` from `@angular/core/rxjs-interop` where appropriate.
- The app is zone-based (`zone.js` + `provideZoneChangeDetection`); do not migrate to zoneless change detection without an explicit decision.

```typescript
public readonly count = signal(0)
public readonly doubled = computed(() => this.count() * 2)

constructor() {
  effect(() => {
    if (this.visible()) this.resetState()
  })
}
```

```typescript
// Incorrect: side effect inside computed()
public readonly headers = computed(() => {
  this.resetState()
  return new HttpHeaders()
})
```

### Observables & subscriptions

- Prefer `toSignal()` over the `async` pipe for observable-to-template binding.
- Use `takeUntilDestroyed(this.destroyRef)` for subscriptions that must be cleaned up.
- Do **not** use `@UntilDestroy()` from `@ngneat/until-destroy`.
- For cancellable HTTP calls use `Subject` + `switchMap`, not a manual `Subscription` variable.
- Single-emission HTTP calls may use `.subscribe()` without explicit cleanup.
- `EventEmitter` is valid only for `@Output()` or an external API contract such as `ocx-slot [outputs]`. Use `Subject` for internal event streams.

### Templates

- Use `@if`, `@for`, and `@switch`; never use `*ngIf`, `*ngFor`, or `*ngSwitch`.
- Extract conditions with more than one operand into named `computed()` signals or clearly named variables.
- Bind signal values directly: `[prop]="mySignal()"`.
- Use the `async` pipe only for observables that are not converted to signals.

### Angular 19 → 20 migration changes

- `BrowserAnimationsModule` / `provideAnimations()` are removed; do not re-add them unless explicitly required.
- Use functional ngx-translate providers when configuring translation services.
- Use the ESLint flat config (`eslint.config.mjs`) instead of legacy ESLint configuration.
- Generated sources under `src/app/shared/generated/**` must remain auto-generated.

### Notifications (OneCX)

- Use `PortalMessageService` from `@onecx/angular-integration-interface` for all user-visible messages.
- Do not import `ToastModule` or place `<p-toast>` in component templates; the portal shell owns the global toast outlet.

---

## Testing (Jest)

- **100% coverage** (statements, branches, functions, lines) for all new or changed code.
- Use `TestBed.createComponent()` — no shallow rendering and no `NO_ERRORS_SCHEMA`.
- Do not stub templates via `overrideComponent({ set: { template: '' } })`.
- Set signal inputs with `fixture.componentRef.setInput('name', value)` followed by `fixture.detectChanges()`.
- Trigger change detection with `fixture.detectChanges()` and flush pending effects appropriately.
- Test one behavior per `it()` block.
- Name tests: `should <behaviour> when <condition>`.
- Verify that a method or signal exists in the source before writing a test for it.
- Mock services with `jest.Mocked<T>` or a typed `jasmine.createSpyObj`-equivalent object when appropriate.
- Reset spies and restore default mock behavior in `beforeEach()`.
- Keep tests deterministic and clean up asynchronous subscriptions.

---

## Generated API layer

- `src/app/shared/generated/` is entirely auto-generated from `src/assets/api/openapi-bff.yaml`.
- Never edit generated files manually.
- Run `npm run apigen` after changing the OpenAPI specification.
````