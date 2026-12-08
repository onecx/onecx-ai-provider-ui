# Coding Standards — onecx-ai-provider-ui

All code changes and architectural decisions must strictly follow this document and the repository instructions in `.github/copilot-instructions.md`.

---

## Architecture

```text
src/app/
  app.module.ts              # Root application module
  app-routing.module.ts      # Application routes
  app.component.ts           # Root standalone shell component
  app.component.spec.ts
  app-entrypoint.component.ts
  app-entrypoint.component.html
  app.reducers.ts            # Root NgRx reducers
  app.state.ts               # Root application state
  onecx-ai-provider.remote.module.ts
  dashboard/                 # Dashboard feature
  provider/                  # AI provider and model feature
  agent/                     # Agent and tool-rule feature
  mcpserver/                 # MCP server feature
  scaffold/                  # Agent scaffold feature
  skill/                     # Agent skill feature
  remotes/                   # Remote components exposed via Module Federation
  shared/
    generated/              # ⚠️ Entirely auto-generated API code
    selectors/              # Shared router and OneCX selectors
  _provider-mixins.scss
src/assets/
  api/                      # OpenAPI definition for the BFF
  i18n/                     # Translation resources
src/environments/           # Environment-specific configuration
```

### Generated API layer

`src/app/shared/generated/` is entirely auto-generated from `src/assets/api/openapi-bff.yaml`.

- Never edit generated files manually.
- Run `npm run apigen` after changing the API specification.
- Generated output must not be formatted or patched as an application source change.
- Use the generated `Tool`, `UpdateToolRequest`, `Agent`, `Provider`, and service types instead of creating duplicate API models.

---

## Code style

The project uses Prettier and ESLint flat configuration (`npm run lint`).

- Component selectors: `app-` prefix, kebab-case.
- Use kebab-case filenames for components and concise feature-based directories.
- Use short inline section comments to group class members consistently:

```typescript
// signals
public readonly visible = signal(false)

// data
public viewModel$: Observable<ViewModel> = this.store.select(selectViewModel)

// api
private readonly service = inject(ExampleService)

// state
public readonly loading = signal(false)
```

- Keep public methods small and focused.
- Remove dead code and unused imports.
- Import sections must follow Angular, RxJS interop, RxJS, third-party, OneCX, and local modules.
- Separate import sections with one blank line.
- Combine imports from the same module.

---

## Angular architecture

- Components should be standalone, use `ChangeDetectionStrategy.OnPush`, and inject dependencies with `inject()`.
- Match the existing component API style until a dedicated signals migration is planned and approved.
- Remote components and web-component contracts keep `@Input()`/`@Output()` if required by OneCX interfaces.
- Do not introduce legacy modules, constructor-based DI, or `CUSTOM_ELEMENTS_SCHEMA` as replacements for real imports/packages.
- Use Angular-native `takeUntilDestroyed()` for subscriptions that need cleanup.
- Do not use `@UntilDestroy()`.
- Single-emission HTTP requests may use `.subscribe()` without explicit subscription cleanup.
- Cancellable streams should use `switchMap` and `takeUntilDestroyed()` rather than manually managed `Subscription` variables.

### Reactive state

- Use `signal()` for writable component state.
- Use `computed()` for derived state.
- `computed()` must remain pure: no writes, side effects, DOM access, or subscriptions.
- Use `effect()` for side effects triggered by signals.
- Prefer `toSignal()` for observable-to-template bindings.
- Use `Subject` for internal events; reserve `EventEmitter` for `@Output()` or external OneCX contracts.

### Templates

- Use `@if`, `@for`, and `@switch`; do not use `*ngIf`, `*ngFor`, or `*ngSwitch`.
- Bind signal values directly: `[prop]="mySignal()"`.
- Extract multi-operand conditions into named `computed()` properties or clear variables.
- Interactive elements must have meaningful accessibility attributes and translations.

### Forms and API models

- Keep Angular form values and API models separated.
- Form controls may use `null` for empty values.
- Normalize form values into API-compatible types inside a small `save()` mapper or in the effect, never by broad casts such as `as Tool` or `as UpdateToolRequest`.
- Use `?? undefined` for optional API fields while mapping `null` form values to API values.
- Do not use non-null assertions (`!`) to hide missing required values after validation.
- Required fields must be verified by Angular validators before dispatching save actions.
- External MCP servers must not send `productName` or `appId`.
- Internal MCP servers require `productName` and `appId`.

### NgRx

- Actions describe user or system events; effects perform side effects and API calls.
- Components dispatch actions instead of calling services directly.
- Reducers contain state transitions only.
- Selectors expose typed view models or state slices.
- Preserve existing action names and feature-state structure unless a migration explicitly requires changes.

### OneCX permissions

- Use real OneCX permission keys from `helm/values.yaml`.
- Search and detail page permissions must match the feature keys, for example:
  - `MCPSERVER#SEARCH`
  - `MCPSERVER#VIEW`
  - `MCPSERVER#EDIT`
- Permission inputs on `ocx-interactive-data-view` must receive a real permission name or an explicitly bound empty array.
- Do not pass a string representation such as `editPermission="[]"`; use `[editPermission]="[]"`.

---

## Testing

The project uses **Jest + jest-preset-angular**.

- Run tests with the Nx Jest target or `npx jest` for focused specs.
- Use `TestBed.createComponent()`; do not use shallow rendering.
- Do not use `NO_ERRORS_SCHEMA` or template stubs.
- Mock services with typed Jest mocks: `jest.Mocked<T>` or `jasmine.createSpyObj` only where existing Jasmine compatibility requires it.
- Reset spies and default mock return values in `beforeEach()` before creating the component.
- Verify every branch of `save()`: valid, invalid, external, internal, null, and undefined values.
- Test one behavior per `it()` block.
- Test names must describe behavior and condition:
  - `should <behaviour> when <condition>`
- Target 100% statements, branches, functions, and lines for changed MCP, Agent, and other application code.

### Test setup

```typescript
await TestBed.configureTestingModule({
  imports: [ExampleComponent],
  providers: [
    provideHttpClient(),
    provideHttpClientTesting(),
    provideTranslateTestingService({
      de: require('src/assets/i18n/de.json'),
      en: require('src/assets/i18n/en.json')
    })
  ]
}).compileComponents()

fixture = TestBed.createComponent(ExampleComponent)
component = fixture.componentInstance
fixture.detectChanges()
```

- Use `fixture.detectChanges()` instead of manually forcing shallow lifecycle behavior.
- Use `fixture.componentRef.setInput()` for signal inputs, if present.
- For observables, prefer deterministic `of()` or `throwError()` mocks.
- Never leave asynchronous behavior pending after a test.

---

## Validation

Before completing code changes, run the relevant available checks:

```bash
npm run build
npm run lint
npm run test
```

For focused work, use the targeted Jest/Nx test command before running the complete suite.

Never mark work complete if build, lint, or tests fail.
