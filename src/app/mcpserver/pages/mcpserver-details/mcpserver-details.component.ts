import { AsyncPipe } from '@angular/common'
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject } from '@angular/core'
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
import { PortalPageComponent } from '@onecx/angular-utils'

import { AuthMode, ExecutionPolicy, Tool } from 'src/app/shared/generated'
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
    InputTextModule,
    PasswordModule,
    SelectModule,
    TranslateModule,
    ReactiveFormsModule,
    PortalPageComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mcpserver-details.component.html',
  styleUrls: ['./mcpserver-details.component.scss']
})
export class MCPServerDetailsComponent implements OnInit {
  private readonly store = inject(Store)
  private readonly breadcrumbService = inject(BreadcrumbService)
  private readonly userService = inject(UserService)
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
    executionPolicy: new FormControl<ExecutionPolicy | null>(null)
  })
  readonly authModeOptions = Object.values(AuthMode)
  readonly executionPolicyOptions = Object.values(ExecutionPolicy).filter((policy) => policy !== ExecutionPolicy.Allow)
  hasAPIKeyPermission = false

  ngOnInit(): void {
    this.formGroup.disable()

    this.viewModel$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((vm) => {
      if (!vm.editMode) {
        this.formGroup.patchValue({
          apiKey: vm.details?.apiKey,
          name: vm.details?.name,
          description: vm.details?.description,
          url: vm.details?.url,
          authMode: vm.details?.authMode,
          executionPolicy: vm.details?.executionPolicy
        })
        this.formGroup.markAsPristine()
      }

      if (vm.editMode) this.formGroup.enable()
      else this.formGroup.disable()
    })

    this.userService
      .hasPermission('MCPSERVER#CHANGE_API_KEY')
      .then((res) => (this.hasAPIKeyPermission = res))
      .catch((err) => console.error(err))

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

  cancel() {
    this.store.dispatch(MCPServerDetailsActions.cancelButtonClicked({ dirty: this.formGroup.dirty }))
  }

  save() {
    const currentDetails = this.formGroup.getRawValue()
    const details: Tool = {
      id: undefined,
      name: currentDetails.name ?? '',
      description: currentDetails.description ?? undefined,
      url: currentDetails.url ?? undefined,
      authMode: currentDetails.authMode ?? undefined,
      executionPolicy: currentDetails.executionPolicy ?? undefined,
      apiKey: currentDetails.apiKey ?? undefined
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
