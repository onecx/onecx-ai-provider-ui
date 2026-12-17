import { AsyncPipe } from '@angular/common'
import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core'
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms'
import { LetDirective } from '@ngrx/component'
import { Store } from '@ngrx/store'
import { TranslateModule } from '@ngx-translate/core'
import { map, Observable } from 'rxjs'

import { PrimeIcons } from 'primeng/api'
import { InputTextModule } from 'primeng/inputtext'
import { PasswordModule } from 'primeng/password'
import { TooltipModule } from 'primeng/tooltip'
import { FloatLabelModule } from 'primeng/floatlabel'
import { SelectModule } from 'primeng/select'
import { TabsModule } from 'primeng/tabs'
import { ButtonModule } from 'primeng/button'

import { Action, AngularAcceleratorModule, BreadcrumbService } from '@onecx/angular-accelerator'
import { UserService } from '@onecx/angular-integration-interface'
import { PortalPageComponent } from '@onecx/angular-utils'

import { AuthMode, Model, Provider, ProviderType } from 'src/app/shared/generated'
import { selectProviderDetailsViewModel } from './provider-details.selectors'
import { ProviderDetailsViewModel } from './provider-details.viewmodel'
import { ProviderDetailsActions } from './provider-details.actions'
import { ProviderSearchActions } from '../provider-search/provider-search.actions'

@Component({
  selector: 'app-provider-details',
  imports: [
    AsyncPipe,
    AngularAcceleratorModule,
    TranslateModule,
    FormsModule,
    FloatLabelModule,
    ReactiveFormsModule,
    LetDirective,
    InputTextModule,
    PasswordModule,
    PortalPageComponent,
    TooltipModule,
    SelectModule,
    TabsModule,
    ButtonModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './provider-details.component.html',
  styleUrls: ['./provider-details.component.scss']
})
export class ProviderDetailsComponent implements OnInit {
  private readonly store = inject(Store)
  private readonly breadcrumbService = inject(BreadcrumbService)
  private readonly user = inject(UserService)

  viewModel$!: Observable<ProviderDetailsViewModel>
  headerActions$!: Observable<Action[]>
  public formGroup = new FormGroup({
    name: new FormControl<string | null>(null, [Validators.maxLength(255)]),
    description: new FormControl<string | null>(null, [Validators.maxLength(255)]),
    llmUrl: new FormControl<string | null>(null, [Validators.maxLength(255)]),
    type: new FormControl<ProviderType | null>(null, [Validators.required]),
    authMode: new FormControl<AuthMode | null>(null, [Validators.required]),
    apiKey: new FormControl<string | null>(null, [Validators.maxLength(255)])
  })
  readonly providerTypeOptions = Object.values(ProviderType)
  readonly authModeOptions = Object.values(AuthMode)

  ngOnInit(): void {
    this.viewModel$ = this.store.select(selectProviderDetailsViewModel)

    this.headerActions$ = this.viewModel$.pipe(
      map((vm) => {
        const actions: Action[] = [
          {
            titleKey: 'PROVIDER_DETAILS.GENERAL.BACK',
            labelKey: 'PROVIDER_DETAILS.GENERAL.BACK',
            show: 'always',
            icon: PrimeIcons.ARROW_LEFT,
            conditional: true,
            showCondition: !vm.editMode,
            actionCallback: () => {
              globalThis.history.back()
            }
          },
          {
            titleKey: 'PROVIDER_DETAILS.GENERAL.EDIT',
            labelKey: 'PROVIDER_DETAILS.GENERAL.EDIT',
            show: 'always',
            icon: PrimeIcons.PENCIL,
            conditional: true,
            showCondition: !vm.editMode,
            actionCallback: () => {
              this.toggleEditMode(true)
            }
          },
          {
            titleKey: 'PROVIDER_DETAILS.GENERAL.DELETE',
            labelKey: 'PROVIDER_DETAILS.GENERAL.DELETE',
            icon: PrimeIcons.TRASH,
            show: 'asOverflow',
            btnClass: '',
            conditional: true,
            showCondition: !vm.editMode,
            actionCallback: () => {
              this.delete(vm.details?.id ?? '')
            }
          },
          {
            titleKey: 'PROVIDER_DETAILS.GENERAL.CANCEL',
            labelKey: 'PROVIDER_DETAILS.GENERAL.CANCEL',
            show: 'always',
            icon: PrimeIcons.TIMES,
            conditional: true,
            showCondition: vm.editMode,
            actionCallback: () => {
              this.toggleEditMode(false)
            }
          },
          {
            titleKey: 'PROVIDER_DETAILS.GENERAL.SAVE',
            labelKey: 'PROVIDER_DETAILS.GENERAL.SAVE',
            show: 'always',
            icon: PrimeIcons.SAVE,
            conditional: true,
            disabled: vm.isSubmitting,
            showCondition: vm.editMode,
            actionCallback: () => {
              this.save()
            }
          }
        ]
        return actions
      })
    )

    this.viewModel$.subscribe((Provider) => {
      this.formGroup.patchValue({
        name: Provider.details?.name ?? '',
        description: Provider.details?.description,
        llmUrl: Provider.details?.llmUrl,
        type: Provider.details?.type,
        authMode: Provider.details?.authMode,
        apiKey: Provider.details?.apiKey
      })
      if (!Provider.editMode) {
        this.formGroup.disable()
      }
    })
    this.formGroup.disable()

    this.breadcrumbService.setItems([
      {
        titleKey: 'PROVIDER_DETAILS.BREADCRUMB',
        labelKey: 'PROVIDER_DETAILS.BREADCRUMB',
        routerLink: '../'
      }
    ])
  }

  edit(id: string) {
    this.store.dispatch(ProviderSearchActions.editProviderDetailsButtonClicked({ id }))
  }

  save() {
    if (this.formGroup.invalid) {
      // PrimeNG highlights invalid controls only when they are dirty
      this.formGroup.markAllAsTouched()
      Object.values(this.formGroup.controls).forEach((control) => control.markAsDirty())
      return
    }

    const currentDetails = this.formGroup.getRawValue()
    const details: Provider = {
      id: undefined,
      name: currentDetails.name ?? '',
      description: currentDetails.description ?? undefined,
      type: currentDetails.type ?? undefined,
      llmUrl: currentDetails.llmUrl ?? undefined,
      apiKey: currentDetails.apiKey ?? undefined,
      authMode: currentDetails.authMode ?? undefined
    }
    this.store.dispatch(ProviderDetailsActions.providerUpdateRequested({ details }))
  }

  delete(id: string) {
    this.store.dispatch(ProviderSearchActions.deleteProviderButtonClicked({ id }))
  }

  createModelInPlace() {
    this.store.dispatch(ProviderDetailsActions.providerModelCreateClicked())
  }

  editModel(model: Model) {
    if (!model.id) {
      return
    }
    this.store.dispatch(ProviderDetailsActions.providerModelEditClicked({ model }))
  }

  deleteModel(model: Model) {
    if (!model.id) {
      return
    }
    this.store.dispatch(ProviderDetailsActions.providerModelDeleteClicked({ modelId: model.id }))
  }

  toggleEditMode(value: boolean) {
    this.store.dispatch(ProviderDetailsActions.providerDetailsEditModeSet({ editMode: value }))
    if (value) {
      this.formGroup.enable()
    } else {
      this.formGroup.disable()
    }
    const hasApiKeyPermission = this.user.hasPermission('PROVIDER#CHANGE_API_KEY')
    if (typeof hasApiKeyPermission === 'boolean') {
      if (!hasApiKeyPermission) {
        this.formGroup.get('apiKey')?.disable()
      }
      return
    }
    void hasApiKeyPermission.then((hasPermission) => {
      if (!hasPermission) {
        this.formGroup.get('apiKey')?.disable()
      }
    })
  }

  toggleApiKeyVisibility() {
    this.store.dispatch(ProviderDetailsActions.apiKeyVisibilityToggled())
  }
}
