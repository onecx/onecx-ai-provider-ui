import { provideHttpClientTesting } from '@angular/common/http/testing'
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { ActivatedRoute } from '@angular/router'
import { TranslateService } from '@ngx-translate/core'

import { BreadcrumbService } from '@onecx/angular-accelerator'
import { provideUserServiceMock } from '@onecx/angular-integration-interface/mocks'
import { provideTranslateTestingService } from '@onecx/angular-testing'
import { AlwaysGrantPermissionChecker, HAS_PERMISSION_CHECKER } from '@onecx/angular-utils'

import { ScaffoldCreateUpdateComponent } from './scaffold-create-update.component'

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

describe('ScaffoldCreateUpdateComponent', () => {
  let component: ScaffoldCreateUpdateComponent
  let fixture: ComponentFixture<ScaffoldCreateUpdateComponent>

  const mockActivatedRoute = {}

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScaffoldCreateUpdateComponent],
      providers: [
        provideHttpClientTesting(),
        provideHttpClient(withInterceptorsFromDi()),
        provideUserServiceMock(),
        provideTranslateTestingService({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        }),
        {
          provide: HAS_PERMISSION_CHECKER,
          useClass: AlwaysGrantPermissionChecker
        },
        BreadcrumbService,
        { provide: ActivatedRoute, useValue: mockActivatedRoute }
      ]
    }).compileComponents()

    const translate = TestBed.inject(TranslateService)
    translate.setFallbackLang('en')
    fixture = TestBed.createComponent(ScaffoldCreateUpdateComponent)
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
      systemPrompt: 'systemPrompt',
      skills: [{ id: 'skill1', name: 'Skill 1' }]
    } as any
    component.formGroup.setValue({
      name: 'New',
      systemPrompt: 'NewSystemPrompt',
      skills: [
        { id: 'skill1', name: 'Skill 1' },
        { id: 'skill2', name: 'Skill 2' }
      ]
    })
    component.ocxDialogButtonClicked()
    expect(component.dialogResult).toEqual({
      id: '1',
      name: 'New',
      systemPrompt: 'NewSystemPrompt',
      skills: [
        { id: 'skill1', name: 'Skill 1' },
        { id: 'skill2', name: 'Skill 2' }
      ]
    })
  })

  it('should patch formGroup with itemToEdit on ngOnInit', () => {
    component.vm.itemToEdit = {
      id: '2',
      name: 'Patched',
      systemPrompt: 'PatchedSystemPrompt',
      skills: [{ id: 'skill1', name: 'Skill 1' }]
    } as any
    component.formGroup.setValue({ name: null, systemPrompt: null, skills: null })
    component.ngOnInit()
    expect(component.formGroup.value).toEqual({
      name: 'Patched',
      systemPrompt: 'PatchedSystemPrompt',
      skills: [{ id: 'skill1', name: 'Skill 1' }]
    })
  })

  it('should default skills to an empty array when itemToEdit has no skills ngOnInit', () => {
    component.vm.itemToEdit = {
      id: '3',
      name: 'NoSkills',
      systemPrompt: 'NoSkillsSystemPrompt'
    } as any
    component.ngOnInit()
    expect(component.formGroup.value.skills).toEqual([])
  })
})
