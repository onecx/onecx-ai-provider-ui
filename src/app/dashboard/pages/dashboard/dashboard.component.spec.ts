import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { Store } from '@ngrx/store'
import { MockStore, provideMockStore } from '@ngrx/store/testing'
import { TranslateService } from '@ngx-translate/core'
import { of } from 'rxjs'

import { BreadcrumbService } from '@onecx/angular-accelerator'
import { provideTranslateTestingService } from '@onecx/angular-testing'

import { DashboardComponent } from './dashboard.component'
import { selectDashboardViewModel } from './dashboard.selectors'

describe('DashboardComponent', () => {
  let component: DashboardComponent
  let fixture: ComponentFixture<DashboardComponent>
  let store: MockStore<Store>

  const mockViewModel = {}

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        provideTranslateTestingService({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        }),
        { provide: BreadcrumbService, useValue: { setItems: jest.fn() } },
        provideMockStore()
      ]
    }).compileComponents()

    const translate = TestBed.inject(TranslateService)
    translate.setFallbackLang('en')

    store = TestBed.inject(MockStore)
    jest.spyOn(store, 'select').mockReturnValue(of(mockViewModel))

    fixture = TestBed.createComponent(DashboardComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should select dashboard view model from store', () => {
    expect(store.select).toHaveBeenCalledWith(selectDashboardViewModel)
  })

  it('should provide navigation panels for all dashboard sections', () => {
    expect(component.navigationPanels).toHaveLength(5)
    expect(component.navigationPanels.map((panel) => panel.route)).toEqual([
      '../agent',
      '../scaffold',
      '../skill',
      '../provider',
      '../mcpserver'
    ])
  })
})
