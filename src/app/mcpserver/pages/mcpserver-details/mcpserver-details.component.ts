import { AsyncPipe } from '@angular/common'
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, EventEmitter, OnInit } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms'
import { LetDirective } from '@ngrx/component'
import { Store } from '@ngrx/store'
import { TranslateModule, TranslatePipe } from '@ngx-translate/core'
import { map, Observable } from 'rxjs'
import { PrimeIcons } from 'primeng/api'
import { FloatLabelModule } from 'primeng/floatlabel'
import { InputTextModule } from 'primeng/inputtext'
import { PasswordModule } from 'primeng/password'
import { SelectModule } from 'primeng/select'

import { Action, AngularAcceleratorModule, BreadcrumbService, ObjectDetailItem } from '@onecx/angular-accelerator'
import { UserService } from '@onecx/angular-integration-interface'
import { AngularRemoteComponentsModule, SLOT_SERVICE, SlotService } from '@onecx/angular-remote-components'
import { AuthMode, ExecutionPolicy } from 'src/app/shared/generated'

import { ApplicationInfo, ApplicationService, AuthMode, ExecutionPolicy, Tool } from 'src/app/shared/generated'
import { MCPServerDetailsActions } from './mcpserver-details.actions'
import { selectMCPServerDetailsViewModel } from './mcpserver-details.selectors'
import { MCPServerDetailsViewModel } from './mcpserver-details.viewmodel'

@Component({
  selector: 'app-mcpserver-details',
  imports: [
    AsyncPipe,
    AngularAcceleratorModule,
    LetDirective,
    FloatLabelModule,
    AngularRemoteComponentsModule,
    InputTextModule,
    PasswordModule,
    SelectModule,
    TranslateModule,
    ReactiveFormsModule,
    PortalPageComponent
  ],
  providers: [{ provide: SLOT_SERVICE, useExisting: SlotService }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mcpserver-details.component.html',
  styleUrls: ['./mcpserver-details.component.scss']
})
export class MCPServerDetailsComponent implements OnInit {
  private readonly store = inject(Store)
  private readonly breadcrumbService = inject(BreadcrumbService)
  private readonly userService = inject(UserService)
  private readonly applicationService = inject(ApplicationService)
  private readonly destroyRef = inject(DestroyRef)

  viewModel$: Observable<MCPServerDetailsViewModel> = this.store.select(selectMCPServerDetailsViewModel)

  headerLabels$: Observable<ObjectDetailItem[]> = this.viewModel$.pipe(
    map((vm) => {
      const labels: ObjectDetailItem[] = [
        {
          label: 'MCPSERVER_DETAILS.FORM.NAME',
          labelPipe: TranslatePipe,
          value: vm.details?.name
        },
        {
          label: 'MCPSERVER_DETAILS.FORM.URL',
          labelPipe: TranslatePipe,
          value: vm.details?.url
        }
      ]
      return labels
    })
  )

  headerActions$: Observable<Action[]> = this.viewModel$.pipe(
    map((vm) => {
      const actions: Action[] = [
        {
          titleKey: 'MCPSERVER_DETAILS.GENERAL.BACK',
          labelKey: 'MCPSERVER_DETAILS.GENERAL.BACK',
          show: 'always',
          permission: 'MCPSERVER#BACK',
          showCondition: !vm.editMode,
          actionCallback: () => {
            globalThis.history.back()
          }
        },
        {
          titleKey: 'MCPSERVER_DETAILS.GENERAL.EDIT',
          labelKey: 'MCPSERVER_DETAILS.GENERAL.EDIT',
          show: 'always',
          icon: PrimeIcons.PENCIL,
          conditional: true,
          showCondition: !vm.editMode,
          actionCallback: () => {
            this.edit()
          }
        },
        {
          titleKey: 'MCPSERVER_DETAILS.GENERAL.CANCEL',
          labelKey: 'MCPSERVER_DETAILS.GENERAL.CANCEL',
          show: 'always',
          icon: PrimeIcons.TIMES,
          conditional: true,
          showCondition: vm.editMode,
          disabled: vm.isSubmitting,
          actionCallback: () => {
            this.cancel()
          }
        },
        {
          titleKey: 'MCPSERVER_DETAILS.GENERAL.SAVE',
          labelKey: 'MCPSERVER_DETAILS.GENERAL.SAVE',
          show: 'always',
          icon: PrimeIcons.SAVE,
          conditional: true,
          disabled: vm.isSubmitting,
          showCondition: vm.editMode,
          actionCallback: () => {
            this.save()
          }
        },
        {
          titleKey: 'MCPSERVER_DETAILS.GENERAL.DELETE',
          labelKey: 'MCPSERVER_DETAILS.GENERAL.DELETE',
          icon: PrimeIcons.TRASH,
          show: 'asOverflow',
          btnClass: '',
          conditional: true,
          showCondition: !vm.editMode,
          actionCallback: () => {
            this.delete()
          }
        }
      ]
      return actions
    })
  )

  public formGroup = new FormGroup({
    apiKey: new FormControl<string | null>(null, [Validators.maxLength(255)]),
    name: new FormControl<string | null>(null, [Validators.required, Validators.maxLength(255)]),
    description: new FormControl<string | null>(null, [Validators.required, Validators.maxLength(1024)]),
    url: new FormControl<string | null>(null, [Validators.required, Validators.maxLength(2048)]),
    authMode: new FormControl<AuthMode | null>(null),
    executionPolicy: new FormControl<ExecutionPolicy | null>(null),
    external: new FormControl<boolean>(false, { nonNullable: true }),
    productName: new FormControl<string | null>(null, [Validators.maxLength(255)]),
    appId: new FormControl<string | null>(null, [Validators.maxLength(255)])
  })
  readonly authModeOptions = Object.values(AuthMode)
  readonly executionPolicyOptions = Object.values(ExecutionPolicy).filter((policy) => policy !== ExecutionPolicy.Allow)
  readonly serverTypeOptions = [
    { labelKey: 'MCPSERVER_DETAILS.FORM.TYPE_INTERNAL', value: false },
    { labelKey: 'MCPSERVER_DETAILS.FORM.TYPE_EXTERNAL', value: true }
  ]
  hasAPIKeyPermission = false
  readonly applicationSelectorSlot = 'onecx-ai-provider-application-selector'
  readonly applicationSelection = new EventEmitter<{ productName: string | null; appId: string | null }>()
  applicationSelectorUnavailable = false
  private loadedProductName: string | null = null

  constructor(
    private readonly store: Store,
    private readonly breadcrumbService: BreadcrumbService,
    private readonly userService: UserService,
    private readonly destroyRef: DestroyRef,
    private readonly slotService: SlotService,
    private readonly changeDetector: ChangeDetectorRef
  ) {
    this.formGroup = new FormGroup({
      apiKey: new FormControl(null, [Validators.maxLength(255)]),
      name: new FormControl(null, [Validators.required, Validators.maxLength(255)]),
      description: new FormControl(null, [Validators.required, Validators.maxLength(1024)]),
      url: new FormControl(null, [Validators.required, Validators.maxLength(2048)]),
      authMode: new FormControl<AuthMode | null>(null),
      executionPolicy: new FormControl<ExecutionPolicy | null>(null),
      external: new FormControl<boolean>(false, { nonNullable: true }),
      productName: new FormControl<string | null>(null, [Validators.maxLength(255)]),
      appId: new FormControl<string | null>(null, [Validators.maxLength(255)])
    })
    this.formGroup.disable()

    this.formGroup
      .get('external')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((external) => this.onServerTypeChanged(external))

    // A different product invalidates the chosen app; loading the saved product must keep its appId
    this.formGroup
      .get('productName')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((productName) => {
        if (productName !== this.loadedProductName) {
          this.formGroup.get('appId')?.setValue(null)
        }
      })

    this.applicationSelection.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ productName, appId }) => {
      const product = this.formGroup.controls['productName']
      const app = this.formGroup.controls['appId']
      if (product.value !== productName || app.value !== appId) {
        product.setValue(productName)
        app.setValue(appId)
        product.markAsDirty()
        app.markAsDirty()
        this.changeDetector.markForCheck()
      }
    })

    this.viewModel$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((vm) => {
      if (!vm.editMode) {
        this.loadedProductName = vm.details?.productName ?? null
        this.formGroup.patchValue({
          apiKey: vm.details?.apiKey ?? null,
          name: vm.details?.name ?? null,
          description: vm.details?.description ?? null,
          url: vm.details?.url ?? null,
          authMode: vm.details?.authMode ?? null,
          executionPolicy: vm.details?.executionPolicy ?? null,
          external: vm.details?.external ?? true,
          productName: vm.details?.productName ?? null,
          appId: vm.details?.appId ?? null
        })
        this.onServerTypeChanged(this.formGroup.controls['external'].value)
        this.formGroup.markAsPristine()
      }

      if (vm.editMode) this.formGroup.enable()
      else this.formGroup.disable()
    })

    this.userService
      .hasPermission('MCPSERVER#CHANGE_API_KEY')
      .then((res) => (this.hasAPIKeyPermission = res))
      .catch((err) => console.error(err))

  ngOnInit(): void {
    this.slotService
      .init()
      .then(() => {
        this.slotService
          .isSomeComponentDefinedForSlot(this.applicationSelectorSlot)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe((defined) => {
            this.applicationSelectorUnavailable = !defined
            this.changeDetector.markForCheck()
          })
      })
      .catch((error) => {
        console.error('Failed to initialize the application selector slot', error)
        this.applicationSelectorUnavailable = true
        this.changeDetector.markForCheck()
      })
    this.breadcrumbService.setItems([
      {
        titleKey: 'MCPSERVER_DETAILS.BREADCRUMB',
        labelKey: 'MCPSERVER_DETAILS.BREADCRUMB',
        routerLink: '../'
      }
    ])
  }

  edit() {
    this.store.dispatch(MCPServerDetailsActions.editButtonClicked())
  }

  private onServerTypeChanged(external: boolean) {
    const productName = this.formGroup.get('productName')
    const appId = this.formGroup.get('appId')
    if (external) {
      productName?.setValue(null, { emitEvent: false })
      appId?.setValue(null, { emitEvent: false })
      productName?.clearValidators()
      appId?.clearValidators()
    } else {
      productName?.setValidators([Validators.required, Validators.maxLength(255)])
      appId?.setValidators([Validators.required, Validators.maxLength(255)])
    }
    productName?.updateValueAndValidity({ emitEvent: false })
    appId?.updateValueAndValidity({ emitEvent: false })
  }

  cancel() {
    this.store.dispatch(MCPServerDetailsActions.cancelButtonClicked({ dirty: this.formGroup.dirty }))
  }

  save() {
    if (this.formGroup.invalid) {
      this.formGroup.markAllAsTouched()
      return
    }

    const value = this.formGroup.getRawValue()
    const external = value.external
    const details: Partial<Tool> = {
      apiKey: value.apiKey ?? undefined,
      name: value.name ?? undefined,
      description: value.description ?? undefined,
      url: value.url ?? undefined,
      authMode: value.authMode ?? undefined,
      executionPolicy: value.executionPolicy ?? undefined,
      external,
      productName: external ? undefined : (value.productName ?? undefined),
      appId: external ? undefined : (value.appId ?? undefined)
    }
    this.store.dispatch(MCPServerDetailsActions.saveButtonClicked({ details }))
  }

  delete() {
    this.store.dispatch(MCPServerDetailsActions.deleteButtonClicked())
  }

  toggleApiKeyVisibility() {
    this.store.dispatch(MCPServerDetailsActions.apiKeyVisibilityToggled())
  }
}
