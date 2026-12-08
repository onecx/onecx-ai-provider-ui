import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { ActivatedRoute } from '@angular/router'
import { Store } from '@ngrx/store'
import { MockStore, provideMockStore } from '@ngrx/store/testing'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { PrimeIcons } from 'primeng/api'
import { of, firstValueFrom } from 'rxjs'

import { BreadcrumbService } from '@onecx/angular-accelerator'
import { UserService } from '@onecx/angular-integration-interface'
import { provideUserServiceMock } from '@onecx/angular-integration-interface/mocks'
import { provideTranslateTestingService } from '@onecx/angular-testing'
import { AlwaysGrantPermissionChecker, HAS_PERMISSION_CHECKER, providePermissionService } from '@onecx/angular-utils'

import { AuthMode, ExecutionPolicy } from 'src/app/shared/generated'
import { MCPServerDetailsActions } from './mcpserver-details.actions'
import { MCPServerDetailsComponent } from './mcpserver-details.component'
import { MCPServerDetailsHarness } from './mcpserver-details.harness'
import { initialState } from './mcpserver-details.reducers'
import { selectMCPServerDetailsViewModel } from './mcpserver-details.selectors'
import { MCPServerDetailsViewModel } from './mcpserver-details.viewmodel'

// Required fields for an internal server; saving is blocked without them.
const validServer = {
  name: 'srv',
  description: 'desc',
  url: 'https://example.com',
  productName: 'onecx-crm',
  appId: 'crm-app'
}

describe('MCPServerDetailsComponent', () => {
  const origAddEventListener = window.addEventListener
  const origPostMessage = window.postMessage

  let listeners: any[] = []
  window.addEventListener = (_type: any, listener: any) => {
    listeners.push(listener)
  }

  window.removeEventListener = (_type: any, listener: any) => {
    listeners = listeners.filter((l) => l !== listener)
  }

  window.postMessage = (m: any) => {
    listeners.forEach((l) =>
      l({
        data: m,
        stopImmediatePropagation: () => undefined,
        stopPropagation: () => undefined
      })
    )
  }

  afterAll(() => {
    window.addEventListener = origAddEventListener
    window.postMessage = origPostMessage
  })

  let component: MCPServerDetailsComponent
  let fixture: ComponentFixture<MCPServerDetailsComponent>
  let store: MockStore<Store>
  let mcpserverDetails: MCPServerDetailsHarness
  let translateService: TranslateService

  const mockActivatedRoute = {
    snapshot: {
      data: {}
    }
  }
  const createBaseDetails = (): NonNullable<MCPServerDetailsViewModel['details']> => ({
    apiKey: '',
    description: '',
    name: '',
    url: '',
    authMode: AuthMode.ApiKey,
    executionPolicy: ExecutionPolicy.AlwaysAsk
  })

  const baseMCPServerDetailsViewModel: MCPServerDetailsViewModel = {
    details: createBaseDetails(),
    detailsLoadingIndicator: false,
    detailsLoaded: true,
    backNavigationPossible: true,
    editMode: false,
    isSubmitting: false,
    isApiKeyHidden: false
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MCPServerDetailsComponent],
      providers: [
        ...providePermissionService(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateTestingService({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        }),
        provideMockStore({
          initialState: { mcpserver: { details: initialState } }
        }),
        BreadcrumbService,
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        provideUserServiceMock(),
        {
          provide: HAS_PERMISSION_CHECKER,
          useClass: AlwaysGrantPermissionChecker
        }
      ]
    }).compileComponents()
  })

  beforeEach(async () => {
    const userServiceMock = TestBed.inject(UserService)
    jest.spyOn(userServiceMock, 'getPermissions').mockReturnValue(of(['MCPSERVER#BACK', 'MCPSERVER#CHANGE_API_KEY']))

    translateService = TestBed.inject(TranslateService)
    translateService.use('en')

    store = TestBed.inject(MockStore)
    store.overrideSelector(selectMCPServerDetailsViewModel, baseMCPServerDetailsViewModel)
    store.refreshState()

    fixture = TestBed.createComponent(MCPServerDetailsComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
    mcpserverDetails = await TestbedHarnessEnvironment.harnessForFixture(fixture, MCPServerDetailsHarness)
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should log an error when hasPermission rejects', async () => {
    const error = new Error('permission check failed')
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const userServiceMock = TestBed.inject(UserService)
    jest.spyOn(userServiceMock, 'hasPermission').mockReturnValue(Promise.reject(error))

    const rejectingFixture = TestBed.createComponent(MCPServerDetailsComponent)
    rejectingFixture.detectChanges()

    await Promise.resolve()

    expect(consoleSpy).toHaveBeenCalledWith(error)
    consoleSpy.mockRestore()
  })

  it('should display correct breadcrumbs', () => {
    const breadcrumbService = component['breadcrumbService']
    jest.spyOn(breadcrumbService, 'setItems')

    component.ngOnInit()
    fixture.detectChanges()

    expect(breadcrumbService.setItems).toHaveBeenCalledTimes(1)
    expect(breadcrumbService.setItems).toHaveBeenCalledWith([
      { titleKey: 'MCPSERVER_DETAILS.BREADCRUMB', labelKey: 'MCPSERVER_DETAILS.BREADCRUMB', routerLink: '../' }
    ])
  })

  it('should display translated headers', async () => {
    const pageHeader = await mcpserverDetails.getHeader()
    expect(await pageHeader.getHeaderText()).toEqual('Tools (MCP) Details')
    expect(await pageHeader.getSubheaderText()).toEqual('Display Tools (MCP) details')
  })

  it('should disable all form controls outside edit mode', () => {
    expect(component.formGroup.disabled).toBe(true)
    Object.values(component.formGroup.controls).forEach((control) => {
      expect(control.disabled).toBe(true)
    })
  })

  it('should render the API key label with its input', async () => {
    await fixture.whenStable()
    fixture.detectChanges()

    const apiKeyInput = fixture.nativeElement.querySelector('input#mcpServer_detail_apiKey')
    const apiKeyLabel = fixture.nativeElement.querySelector('label[for="mcpServer_detail_apiKey"]')

    expect(apiKeyInput).toBeTruthy()
    expect(apiKeyLabel).toBeTruthy()
  })

  it('should have 2 inline actions', async () => {
    const actions = await firstValueFrom(component.headerActions$)
    const inlineActions = actions.filter((a) => a.show === 'always' && (!a.conditional || a.showCondition))

    expect(inlineActions).toHaveLength(2)

    const backAction = inlineActions.find((a) => a.labelKey === 'MCPSERVER_DETAILS.GENERAL.BACK')
    expect(backAction).toBeTruthy()

    const editAction = inlineActions.find((a) => a.icon === PrimeIcons.PENCIL)
    expect(editAction).toBeTruthy()
  })

  it('should have overflow menu button', async () => {
    const pageHeader = await mcpserverDetails.getHeader()
    const overflowAction = await pageHeader.getOverflowActionMenuButton()
    expect(overflowAction).toBeTruthy()
  })

  it('should call history.back on back button click', async () => {
    const actions = await firstValueFrom(component.headerActions$)
    const backAction = actions.find((a) => a.labelKey === 'MCPSERVER_DETAILS.GENERAL.BACK')

    jest.spyOn(globalThis.history, 'back')
    backAction?.actionCallback?.()
    expect(globalThis.history.back).toHaveBeenCalledTimes(1)
  })

  it('should dispatch when the edit, cancel, and save header callbacks are invoked', async () => {
    jest.spyOn(store, 'dispatch')
    store.overrideSelector(selectMCPServerDetailsViewModel, {
      ...baseMCPServerDetailsViewModel,
      editMode: true
    })
    store.refreshState()
    fixture.detectChanges()
    component.formGroup.patchValue(validServer)

    const actions = await firstValueFrom(component.headerActions$)
    actions.find((action) => action.labelKey === 'MCPSERVER_DETAILS.GENERAL.EDIT')?.actionCallback?.()
    actions.find((action) => action.labelKey === 'MCPSERVER_DETAILS.GENERAL.CANCEL')?.actionCallback?.()
    actions.find((action) => action.labelKey === 'MCPSERVER_DETAILS.GENERAL.SAVE')?.actionCallback?.()

    expect(store.dispatch).toHaveBeenCalledWith(MCPServerDetailsActions.editButtonClicked())
    expect(store.dispatch).toHaveBeenCalledWith(
      MCPServerDetailsActions.cancelButtonClicked({ dirty: component.formGroup.dirty })
    )
    expect(store.dispatch).toHaveBeenCalledWith(
      MCPServerDetailsActions.saveButtonClicked({
        details: {
          apiKey: '',
          name: 'srv',
          description: 'desc',
          url: 'https://example.com',
          authMode: AuthMode.ApiKey,
          executionPolicy: ExecutionPolicy.AlwaysAsk,
          external: true,
          productName: undefined,
          appId: undefined
        }
      })
    )
  })

  it('should display item details in page header', async () => {
    const labels = [
      { label: 'HELLO_DETAILS.FORM.ID', labelPipe: TranslatePipe, value: 'test id' },
      { label: 'first', value: 'first value' },
      { label: 'second', value: 'second value' },
      { label: 'third', icon: PrimeIcons.PLUS },
      { label: 'fourth', value: 'fourth value', icon: PrimeIcons.QUESTION }
    ] as any[]
    component.headerLabels$ = of(labels)

    const emittedLabels = await firstValueFrom(component.headerLabels$)
    expect(emittedLabels).toHaveLength(5)

    const testDetailItem = emittedLabels.find((l) => l.label === 'HELLO_DETAILS.FORM.ID')
    expect(testDetailItem?.value).toEqual('test id')
    expect(testDetailItem?.icon).toBeUndefined()

    const firstDetailItem = emittedLabels.find((l) => l.label === 'first')
    expect(firstDetailItem?.value).toEqual('first value')
    expect(firstDetailItem?.icon).toBeUndefined()

    const secondDetailItem = emittedLabels.find((l) => l.label === 'second')
    expect(secondDetailItem?.value).toEqual('second value')
    expect(secondDetailItem?.icon).toBeUndefined()

    const thirdDetailItem = emittedLabels.find((l) => l.label === 'third')
    expect(thirdDetailItem?.value).toBeFalsy()
    expect(thirdDetailItem?.icon).toContain(PrimeIcons.PLUS)

    const fourthDetailItem = emittedLabels.find((l) => l.label === 'fourth')
    expect(fourthDetailItem?.value).toEqual('fourth value')
    expect(fourthDetailItem?.icon).toContain(PrimeIcons.QUESTION)
  })

  it('edit clicked should dispatch edit action', () => {
    jest.spyOn(store, 'dispatch')
    component.edit()
    expect(store.dispatch).toHaveBeenCalledWith(MCPServerDetailsActions.editButtonClicked())
  })

  it('save clicked should dispatch save action', () => {
    jest.spyOn(store, 'dispatch')
    store.overrideSelector(selectMCPServerDetailsViewModel, {
      ...baseMCPServerDetailsViewModel,
      editMode: true
    })
    store.refreshState()
    fixture.detectChanges()
    component.formGroup.patchValue(validServer)
    component.save()
    expect(store.dispatch).toHaveBeenCalledWith(
      MCPServerDetailsActions.saveButtonClicked({
        details: {
          apiKey: '',
          name: 'srv',
          description: 'desc',
          url: 'https://example.com',
          authMode: AuthMode.ApiKey,
          executionPolicy: ExecutionPolicy.AlwaysAsk,
          external: true,
          productName: undefined,
          appId: undefined
        }
      })
    )
  })

  it('save clicked should not dispatch when an internal server lacks product or app', () => {
    jest.spyOn(store, 'dispatch')
    store.overrideSelector(selectMCPServerDetailsViewModel, {
      ...baseMCPServerDetailsViewModel,
      editMode: true
    })
    store.refreshState()
    fixture.detectChanges()
    component.formGroup.patchValue({ ...validServer, external: false, productName: null, appId: null })
    component.save()
    expect(store.dispatch).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: MCPServerDetailsActions.saveButtonClicked.type })
    )
  })

  it('should load and save authentication and execution settings', () => {
    jest.spyOn(store, 'dispatch')
    const details = {
      ...createBaseDetails(),
      authMode: AuthMode.Oauth,
      executionPolicy: ExecutionPolicy.AlwaysAllow
    }
    store.overrideSelector(selectMCPServerDetailsViewModel, {
      ...baseMCPServerDetailsViewModel,
      details
    })
    store.refreshState()
    fixture.detectChanges()

    expect(component.formGroup.get('authMode')?.value).toBe(AuthMode.Oauth)
    expect(component.formGroup.get('executionPolicy')?.value).toBe(ExecutionPolicy.AlwaysAllow)

    store.overrideSelector(selectMCPServerDetailsViewModel, {
      ...baseMCPServerDetailsViewModel,
      details,
      editMode: true
    })
    store.refreshState()
    fixture.detectChanges()

    component.formGroup.patchValue(validServer)
    component.save()
    expect(store.dispatch).toHaveBeenCalledWith(
      MCPServerDetailsActions.saveButtonClicked({
        details: {
          apiKey: '',
          name: 'srv',
          description: 'desc',
          url: 'https://example.com',
          authMode: AuthMode.Oauth,
          executionPolicy: ExecutionPolicy.AlwaysAllow,
          external: true,
          productName: undefined,
          appId: undefined
        }
      })
    )
  })

  it('should require product and app for internal servers and clear them for external ones', () => {
    const details = { ...createBaseDetails(), external: false, productName: 'onecx-crm', appId: 'crm-app' }
    store.overrideSelector(selectMCPServerDetailsViewModel, {
      ...baseMCPServerDetailsViewModel,
      details
    })
    store.refreshState()
    fixture.detectChanges()
    store.overrideSelector(selectMCPServerDetailsViewModel, {
      ...baseMCPServerDetailsViewModel,
      details,
      editMode: true
    })
    store.refreshState()
    fixture.detectChanges()

    const productName = component.formGroup.get('productName')
    const appId = component.formGroup.get('appId')
    expect(productName?.value).toBe('onecx-crm')
    expect(appId?.value).toBe('crm-app')

    appId?.setValue(null)
    expect(appId?.valid).toBe(false)

    component.formGroup.get('external')?.setValue(true)
    expect(productName?.value).toBeNull()
    expect(appId?.value).toBeNull()
    expect(appId?.valid).toBe(true)
  })

  it('should clear the app when the product is changed to a different one', () => {
    const details = { ...createBaseDetails(), external: false, productName: 'onecx-crm', appId: 'crm-app' }
    store.overrideSelector(selectMCPServerDetailsViewModel, {
      ...baseMCPServerDetailsViewModel,
      details
    })
    store.refreshState()
    fixture.detectChanges()
    store.overrideSelector(selectMCPServerDetailsViewModel, {
      ...baseMCPServerDetailsViewModel,
      details,
      editMode: true
    })
    store.refreshState()
    fixture.detectChanges()

    component.formGroup.get('productName')?.setValue('onecx-portal')
    expect(component.formGroup.get('appId')?.value).toBeNull()
  })

  it('should not offer the deprecated allow execution policy', () => {
    expect(component.executionPolicyOptions).toEqual([
      ExecutionPolicy.AlwaysAsk,
      ExecutionPolicy.AlwaysAllow,
      ExecutionPolicy.NeverAsk
    ])
    expect(component.executionPolicyOptions).not.toContain(ExecutionPolicy.Allow)
  })

  it('should load the external flag and default it to true for existing servers without the flag', () => {
    store.overrideSelector(selectMCPServerDetailsViewModel, {
      ...baseMCPServerDetailsViewModel,
      details: { ...createBaseDetails(), external: true }
    })
    store.refreshState()
    fixture.detectChanges()
    expect(component.formGroup.get('external')?.value).toBe(true)

    store.overrideSelector(selectMCPServerDetailsViewModel, {
      ...baseMCPServerDetailsViewModel,
      details: createBaseDetails()
    })
    store.refreshState()
    fixture.detectChanges()
    expect(component.formGroup.get('external')?.value).toBe(true)
  })

  it('cancel clicked should dispatch cancel action', () => {
    jest.spyOn(store, 'dispatch')
    store.overrideSelector(selectMCPServerDetailsViewModel, {
      ...baseMCPServerDetailsViewModel,
      editMode: true
    })
    store.refreshState()
    fixture.detectChanges()
    component.cancel()
    expect(store.dispatch).toHaveBeenCalledWith(MCPServerDetailsActions.cancelButtonClicked({ dirty: false }))
  })

  it('delete clicked should dispatch delete action', async () => {
    jest.spyOn(store, 'dispatch')
    const actions = await firstValueFrom(component.headerActions$)
    const deleteAction = actions.find((a) => a.labelKey === 'MCPSERVER_DETAILS.GENERAL.DELETE')
    expect(deleteAction).toBeDefined()
    deleteAction?.actionCallback?.()
    expect(store.dispatch).toHaveBeenCalledWith(MCPServerDetailsActions.deleteButtonClicked())
  })

  it('should work with details', async () => {
    store.overrideSelector(selectMCPServerDetailsViewModel, {
      ...baseMCPServerDetailsViewModel,
      details: { id: 'my-id', name: 'my-name', apiKey: 'my-apikey' }
    })
    store.refreshState()
    fixture.detectChanges()

    const labels = await firstValueFrom(component.headerLabels$)
    const nameItem = labels.find((l) => l.label === 'MCPSERVER_DETAILS.FORM.NAME')
    expect(nameItem?.value).toEqual('my-name')
  })

  it('should render empty header details when details are missing', async () => {
    store.overrideSelector(selectMCPServerDetailsViewModel, {
      ...baseMCPServerDetailsViewModel,
      details: undefined
    } as any)
    store.refreshState()
    fixture.detectChanges()

    const labels = await firstValueFrom(component.headerLabels$)
    const nameItem = labels.find((l) => l.label === 'MCPSERVER_DETAILS.FORM.NAME')
    expect(nameItem?.value).toBeFalsy()
    expect(component.formGroup.get('name')?.value).toBeFalsy()
  })

  it('should dispatch apiKeyVisibilityToggled on toggleApiKeyVisibility', () => {
    jest.spyOn(store, 'dispatch')
    component.toggleApiKeyVisibility()
    expect(store.dispatch).toHaveBeenCalledWith(MCPServerDetailsActions.apiKeyVisibilityToggled())
  })

  describe('application loading', () => {
    let httpMock: HttpTestingController

    beforeEach(() => {
      httpMock = TestBed.inject(HttpTestingController)
    })

    it('should load applications and build the deduplicated product list', () => {
      const applications = [
        { productName: 'onecx-crm', appId: 'crm-app', name: 'CRM' },
        { productName: 'onecx-crm', appId: 'crm-admin', name: 'CRM Admin' },
        { productName: 'onecx-portal', appId: 'portal', name: 'Portal' },
        { productName: undefined, appId: 'orphan', name: 'Orphan' }
      ]
      httpMock
        .match((req) => req.url.endsWith('/applications'))
        .forEach((req) => {
          expect(req.request.method).toBe('GET')
          req.flush(applications)
        })

      expect(component.applications).toEqual(applications)
      expect(component.products).toEqual(['onecx-crm', 'onecx-portal'])
    })

    it('should fall back to empty lists when loading applications fails', () => {
      httpMock
        .match((req) => req.url.endsWith('/applications'))
        .forEach((req) => req.flush('boom', { status: 500, statusText: 'Server Error' }))

      expect(component.applications).toEqual([])
      expect(component.products).toEqual([])
    })
  })

  describe('product and app autocomplete', () => {
    it('searchProducts filters products by the query', () => {
      component.products = ['onecx-crm', 'onecx-portal', 'other-product']

      component.searchProducts({ query: 'onecx' } as any)

      expect(component.productSuggestions).toEqual(['onecx-crm', 'onecx-portal'])
    })

    it('searchProducts falls back to an empty query when query is nullish', () => {
      component.products = ['onecx-crm', 'other-product']

      component.searchProducts({ query: undefined } as any)

      expect(component.productSuggestions).toEqual(['onecx-crm', 'other-product'])
    })

    it('searchApps filters all app ids by the query when no product is selected', () => {
      component.applications = [
        { productName: 'onecx-crm', appId: 'crm-app' },
        { productName: 'onecx-portal', appId: 'portal' },
        { productName: 'onecx-portal', appId: undefined }
      ]

      component.searchApps({ query: 'crm' } as any)

      expect(component.appSuggestions).toEqual(['crm-app'])
    })

    it('searchApps restricts app ids to the selected product', () => {
      component.applications = [
        { productName: 'onecx-crm', appId: 'crm-app' },
        { productName: 'onecx-crm', appId: 'crm-admin' },
        { productName: 'onecx-portal', appId: 'portal' }
      ]
      component.formGroup.get('productName')?.setValue('onecx-crm')

      component.searchApps({ query: '' } as any)

      expect(component.appSuggestions).toEqual(['crm-app', 'crm-admin'])
    })
  })

  it('should map null required and internal fields to undefined in the save payload', () => {
    jest.spyOn(store, 'dispatch')
    jest.spyOn(component.formGroup, 'invalid', 'get').mockReturnValue(false)

    component.formGroup.patchValue({
      name: null,
      description: null,
      url: null,
      apiKey: null,
      authMode: null,
      executionPolicy: null,
      external: false,
      productName: null,
      appId: null
    })

    component.save()

    expect(store.dispatch).toHaveBeenCalledWith(
      MCPServerDetailsActions.saveButtonClicked({
        details: {
          apiKey: undefined,
          name: undefined,
          description: undefined,
          url: undefined,
          authMode: undefined,
          executionPolicy: undefined,
          external: false,
          productName: undefined,
          appId: undefined
        }
      })
    )
  })
})
