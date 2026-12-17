import { provideHttpClientTesting } from '@angular/common/http/testing'
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { ActivatedRoute } from '@angular/router'
import { TranslateService } from '@ngx-translate/core'

import { BreadcrumbService } from '@onecx/angular-accelerator'
import { provideUserServiceMock } from '@onecx/angular-integration-interface/mocks'
import { provideTranslateTestingService } from '@onecx/angular-testing'
import { AlwaysGrantPermissionChecker, HAS_PERMISSION_CHECKER } from '@onecx/angular-utils'

import { AuthMode, ProviderType } from 'src/app/shared/generated'
import { ProviderCreateUpdateComponent } from './provider-create-update.component'

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(), // Deprecated
    removeListener: jest.fn(), // Deprecated
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn()
  }))
})

describe('ProviderCreateUpdateComponent', () => {
  let component: ProviderCreateUpdateComponent
  let fixture: ComponentFixture<ProviderCreateUpdateComponent>

  const mockActivatedRoute = {}

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProviderCreateUpdateComponent],
      providers: [
        BreadcrumbService,
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        provideTranslateTestingService({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        }),
        provideUserServiceMock(),
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        {
          provide: HAS_PERMISSION_CHECKER,
          useClass: AlwaysGrantPermissionChecker
        }
      ]
    }).compileComponents()

    const translate = TestBed.inject(TranslateService)
    translate.setFallbackLang('en')
    fixture = TestBed.createComponent(ProviderCreateUpdateComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should set dialogResult with merged itemToEdit and form values on ocxDialogButtonClicked', () => {
    component.vm.itemToEdit = {
      id: '1',
      name: 'Old',
      description: 'OldDesc',
      modelName: 'model',
      llmUrl: 'OldUrl',
      type: ProviderType.Ollama,
      authMode: AuthMode.Oauth,
      apiKey: 'OldKey'
    } as any
    component.formGroup.setValue({
      name: 'New',
      description: 'NewDesc',
      modelName: 'NewModel',
      llmUrl: 'NewUrl',
      type: ProviderType.Openai,
      authMode: AuthMode.ApiKey,
      apiKey: 'NewKey'
    })
    component.ocxDialogButtonClicked()
    expect(component.dialogResult).toEqual({
      id: '1',
      name: 'New',
      description: 'NewDesc',
      modelName: 'NewModel',
      llmUrl: 'NewUrl',
      type: ProviderType.Openai,
      authMode: AuthMode.ApiKey,
      apiKey: 'NewKey'
    })
  })

  it('should patch formGroup with itemToEdit on ngOnInit', () => {
    component.vm.itemToEdit = {
      id: '2',
      name: 'Patched',
      description: 'PatchedDesc',
      modelName: 'PatchedModel',
      llmUrl: 'PatchedUrl',
      type: ProviderType.Anthropic,
      authMode: AuthMode.ApiKey,
      apiKey: 'PatchedKey'
    } as any
    component.formGroup.reset()
    component.ngOnInit()
    expect(component.formGroup.value).toEqual({
      name: 'Patched',
      description: 'PatchedDesc',
      modelName: 'PatchedModel',
      llmUrl: 'PatchedUrl',
      type: ProviderType.Anthropic,
      authMode: AuthMode.ApiKey,
      apiKey: 'PatchedKey'
    })
  })

  it('should not patch formGroup on ngOnInit when there is no itemToEdit', () => {
    component.vm.itemToEdit = undefined
    component.formGroup.reset()
    component.ngOnInit()
    expect(component.formGroup.value).toEqual({
      name: null,
      description: null,
      modelName: null,
      llmUrl: null,
      type: null,
      authMode: null,
      apiKey: null
    })
  })

  it('should require type and authMode', () => {
    component.formGroup.reset()
    expect(component.formGroup.get('type')?.hasError('required')).toBe(true)
    expect(component.formGroup.get('authMode')?.hasError('required')).toBe(true)
  })

  it('should emit primaryButtonEnabled based on form validity', () => {
    const emissions: boolean[] = []
    component.primaryButtonEnabled.subscribe((enabled) => emissions.push(enabled))

    component.formGroup.patchValue({ name: 'Valid', type: ProviderType.Openai, authMode: null })
    expect(emissions[emissions.length - 1]).toBe(false)

    component.formGroup.get('authMode')?.setValue(AuthMode.ApiKey)
    expect(emissions[emissions.length - 1]).toBe(true)

    component.formGroup.get('name')?.setValue('a'.repeat(256))
    expect(emissions[emissions.length - 1]).toBe(false)

    component.formGroup.get('name')?.setValue('Valid')
    component.formGroup.get('type')?.setValue(null)
    expect(emissions[emissions.length - 1]).toBe(false)
  })
})
