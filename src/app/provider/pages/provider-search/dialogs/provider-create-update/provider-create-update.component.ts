import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnInit } from '@angular/core'
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms'
import { TranslateModule } from '@ngx-translate/core'
import { FloatLabelModule } from 'primeng/floatlabel'
import { InputTextModule } from 'primeng/inputtext'
import { SelectModule } from 'primeng/select'
import { map } from 'rxjs'

import { DialogButtonClicked, DialogPrimaryButtonDisabled, DialogResult } from '@onecx/angular-accelerator'

import { AuthMode, Provider, ProviderType } from 'src/app/shared/generated'
import { ProviderCreateUpdateViewModel } from './provider-create-update.viewmodel'

@Component({
  selector: 'app-provider-create-update',
  imports: [TranslateModule, ReactiveFormsModule, FloatLabelModule, InputTextModule, SelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './provider-create-update.component.html',
  styleUrls: ['./provider-create-update.component.scss']
})
export class ProviderCreateUpdateComponent
  implements
    DialogPrimaryButtonDisabled,
    DialogResult<Provider | undefined>,
    DialogButtonClicked<ProviderCreateUpdateComponent>,
    OnInit
{
  @Input() public vm: ProviderCreateUpdateViewModel = {
    itemToEdit: undefined
  }

  public formGroup: FormGroup

  primaryButtonEnabled = new EventEmitter<boolean>()
  dialogResult: Provider | undefined = undefined

  readonly providerTypeOptions = Object.values(ProviderType)
  readonly authModeOptions = Object.values(AuthMode)

  constructor() {
    this.formGroup = new FormGroup({
      name: new FormControl(null, [Validators.maxLength(255)]),
      description: new FormControl(null, [Validators.maxLength(255)]),
      modelName: new FormControl(null, [Validators.maxLength(255)]),
      llmUrl: new FormControl(null, [Validators.maxLength(255)]),
      type: new FormControl<ProviderType | null>(null, [Validators.required]),
      authMode: new FormControl<AuthMode | null>(null, [Validators.required]),
      apiKey: new FormControl(null, [Validators.maxLength(255)])
    })
    this.formGroup.statusChanges
      .pipe(
        map((status) => {
          return status === 'VALID'
        })
      )
      .subscribe(this.primaryButtonEnabled)
  }

  ocxDialogButtonClicked() {
    this.dialogResult = {
      ...this.vm.itemToEdit,
      ...this.formGroup.value
    }
  }

  ngOnInit() {
    if (this.vm.itemToEdit) {
      this.formGroup.patchValue({
        ...this.vm.itemToEdit
      })
    }
  }
}
