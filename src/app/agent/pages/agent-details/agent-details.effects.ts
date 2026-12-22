import { Injectable, inject } from '@angular/core'
import { Router } from '@angular/router'
import { Actions, createEffect, ofType } from '@ngrx/effects'
import { concatLatestFrom } from '@ngrx/operators'
import { routerNavigatedAction } from '@ngrx/router-store'
import { Action, Store } from '@ngrx/store'
import { PrimeIcons } from 'primeng/api'
import { catchError, exhaustMap, filter, from, groupBy, map, mergeMap, of, switchMap, tap } from 'rxjs'

import { DialogState, PortalDialogService } from '@onecx/angular-accelerator'
import { PortalMessageService } from '@onecx/angular-integration-interface'
import { filterForNavigatedTo } from '@onecx/ngrx-accelerator'

import { selectBackNavigationPossible } from 'src/app/shared/selectors/onecx.selectors'
import { selectRouteParam, selectUrl } from 'src/app/shared/selectors/router.selectors'
import {
  Agent,
  AgentConfiguration,
  AgentConfigurationVersion,
  AgentGroupService,
  AgentService,
  CreateAgentConfigurationVersion,
  ModelService,
  ProviderService,
  ScaffoldService,
  ToolService,
  UpdateAgentRequest
} from 'src/app/shared/generated'
import { agentDetailsActions } from './agent-details.actions'
import { AgentDetailsComponent } from './agent-details.component'
import { AgentConfigurationVersionPublishComponent } from './dialogs/agent-configuration-version-publish/agent-configuration-version-publish.component'
import { suggestNextVersionName } from './configuration-version-compare/configuration-version-diff'
import { agentDetailsSelectors } from './agent-details.selectors'

@Injectable()
export class AgentDetailsEffects {
  private readonly actions$ = inject(Actions)
  private readonly agentService = inject(AgentService)
  private readonly providerService = inject(ProviderService)
  private readonly modelService = inject(ModelService)
  private readonly scaffoldService = inject(ScaffoldService)
  private readonly toolService = inject(ToolService)
  private readonly agentGroupService = inject(AgentGroupService)
  private readonly router = inject(Router)
  private readonly store = inject(Store)
  private readonly messageService = inject(PortalMessageService)
  private readonly portalDialogService = inject(PortalDialogService)

  navigatedToDetailsPage$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(routerNavigatedAction),
      filterForNavigatedTo(this.router, AgentDetailsComponent),
      concatLatestFrom(() => this.store.select(selectRouteParam('id'))),
      map(([, id]) => {
        return agentDetailsActions.navigatedToDetailsPage({ id })
      })
    )
  })

  loadAgentById$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.navigatedToDetailsPage),
      switchMap(({ id }) => {
        if (!id) {
          return of(agentDetailsActions.agentDetailsLoadingFailedMissingId({ error: 'Missing ID' }))
        }
        return this.agentService.getAgent(id).pipe(
          map((resource) =>
            agentDetailsActions.agentDetailsReceived({
              details: resource
            })
          ),
          catchError((error) =>
            of(
              agentDetailsActions.agentDetailsLoadingFailed({
                error
              })
            )
          )
        )
      })
    )
  })

  loadProviders$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.navigatedToDetailsPage),
      switchMap(() => {
        return this.providerService.findProviderBySearchCriteria({}).pipe(
          map(({ stream }) =>
            agentDetailsActions.agentProvidersReceived({
              providers: stream ?? []
            })
          ),
          catchError((error) =>
            of(
              agentDetailsActions.agentProvidersLoadingFailed({
                error
              })
            )
          )
        )
      })
    )
  })

  loadModels$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.navigatedToDetailsPage),
      switchMap(() => {
        return this.modelService.findModelByCriteria({}).pipe(
          map(({ stream }) =>
            agentDetailsActions.agentModelsReceived({
              models: stream ?? []
            })
          ),
          catchError((error) =>
            of(
              agentDetailsActions.agentModelsLoadingFailed({
                error
              })
            )
          )
        )
      })
    )
  })

  loadScaffolds$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.navigatedToDetailsPage),
      switchMap(() => {
        return this.scaffoldService.findScaffoldByCriteria({}).pipe(
          map(({ stream }) =>
            agentDetailsActions.agentScaffoldsReceived({
              scaffolds: stream ?? []
            })
          ),
          catchError((error) =>
            of(
              agentDetailsActions.agentScaffoldsLoadingFailed({
                error
              })
            )
          )
        )
      })
    )
  })

  loadTools$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.navigatedToDetailsPage),
      switchMap(() => {
        return this.toolService.findToolByCriteria({}).pipe(
          map(({ stream }) =>
            agentDetailsActions.agentToolsReceived({
              tools: stream ?? []
            })
          ),
          catchError((error) =>
            of(
              agentDetailsActions.agentToolsLoadingFailed({
                error
              })
            )
          )
        )
      })
    )
  })

  loadGroups$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.navigatedToDetailsPage),
      switchMap(() => {
        return this.agentGroupService.findAgentGroupByCriteria({}).pipe(
          map(({ stream }) =>
            agentDetailsActions.agentGroupsReceived({
              groups: stream ?? []
            })
          ),
          catchError((error) =>
            of(
              agentDetailsActions.agentGroupsLoadingFailed({
                error
              })
            )
          )
        )
      })
    )
  })

  createGroupInPlace$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.createGroupInPlaceClicked),
      switchMap(({ name }) => {
        return this.agentGroupService.createAgentGroup({ name }).pipe(
          map((group) => {
            this.messageService.success({
              summaryKey: 'AGENT_DETAILS.ASSIGNMENTS.CREATE_GROUP_SUCCESS'
            })
            return agentDetailsActions.createGroupInPlaceSucceeded({ group })
          }),
          catchError((error) => {
            this.messageService.error({
              summaryKey: 'AGENT_DETAILS.ASSIGNMENTS.CREATE_GROUP_FAILED'
            })
            return of(agentDetailsActions.createGroupInPlaceFailed({ error }))
          })
        )
      })
    )
  })

  cancelButtonNotDirty$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.cancelButtonClicked),
      filter((action) => !action.dirty),
      map(() => {
        return agentDetailsActions.cancelEditNotDirty()
      })
    )
  })

  cancelButtonClickedDirty$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.cancelButtonClicked),
      filter((action) => action.dirty),
      switchMap(() => {
        return this.portalDialogService.openDialog<Agent | undefined>(
          'AGENT_DETAILS.CANCEL.HEADER',
          'AGENT_DETAILS.CANCEL.MESSAGE',
          'AGENT_DETAILS.CANCEL.CONFIRM'
        )
      }),
      switchMap((dialogResult) => {
        if (!dialogResult || dialogResult.button == 'secondary') {
          return of(agentDetailsActions.cancelEditBackClicked())
        }
        return of(agentDetailsActions.cancelEditConfirmClicked())
      })
    )
  })

  saveButtonClicked$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.saveButtonClicked),
      concatLatestFrom(() => this.store.select(agentDetailsSelectors.selectDetails)),
      switchMap(([action, details]) => {
        if (!details?.id || details.modificationCount == undefined) {
          return of(agentDetailsActions.updateAgentCancelled())
        }
        const updatedItem = {
          ...details,
          ...action.details
        }
        const itemToEdit: UpdateAgentRequest = {
          modificationCount: details.modificationCount,
          ...updatedItem
        }
        return this.agentService.updateAgent(details.id, itemToEdit).pipe(
          map((response) => {
            this.messageService.success({
              summaryKey: 'AGENT_DETAILS.UPDATE.SUCCESS'
            })
            return agentDetailsActions.updateAgentSucceeded({
              details: response
            })
          }),
          catchError((error) => {
            this.messageService.error({
              summaryKey: 'AGENT_DETAILS.UPDATE.ERROR'
            })
            return of(
              agentDetailsActions.updateAgentFailed({
                error
              })
            )
          })
        )
      })
    )
  })

  publishConfigurationVersionButtonClicked$ = createEffect(() =>
    this.actions$.pipe(
      ofType(agentDetailsActions.publishConfigurationVersionButtonClicked),
      concatLatestFrom(() => [
        this.store.select(agentDetailsSelectors.selectDetails),
        this.store.select(agentDetailsSelectors.selectConfigurationVersions)
      ]),
      switchMap(([, details, versions]) => {
        if (!details?.id) {
          return of(agentDetailsActions.publishConfigurationVersionCancelled())
        }
        const agentId = details.id
        return this.portalDialogService
          .openDialog<string | undefined>(
            'AGENT_DETAILS.PUBLISH_CONFIGURATION.HEADER',
            {
              type: AgentConfigurationVersionPublishComponent,
              inputs: { suggestedName: suggestNextVersionName(versions.map((version) => version.name ?? '')) }
            },
            'AGENT_DETAILS.PUBLISH_CONFIGURATION.FORM.PUBLISH',
            'AGENT_DETAILS.PUBLISH_CONFIGURATION.FORM.CANCEL',
            {
              baseZIndex: 100
            }
          )
          .pipe(
            switchMap((dialogResult) => {
              const name = dialogResult?.result?.trim()
              if (!dialogResult || !name || dialogResult.button === 'secondary') {
                return of(agentDetailsActions.publishConfigurationVersionCancelled())
              }
              return of(agentDetailsActions.publishConfigurationVersionSubmitted({ agentId, name }))
            })
          )
      })
    )
  )

  publishConfigurationVersion$ = createEffect(() =>
    this.actions$.pipe(
      ofType(agentDetailsActions.publishConfigurationVersionSubmitted),
      exhaustMap(({ agentId, name }) => {
        return this.agentService
          .createAgentConfigurationVersion(agentId, { name } as CreateAgentConfigurationVersion)
          .pipe(
            switchMap((created: AgentConfigurationVersion) =>
              this.agentService.activateAgentConfigurationVersion(agentId, created.id!).pipe(
                map((version: AgentConfigurationVersion) => {
                  this.messageService.success({
                    summaryKey: 'AGENT_DETAILS.PUBLISH_CONFIGURATION.SUCCESS'
                  })
                  return agentDetailsActions.publishConfigurationVersionSucceeded({ version })
                }),
                catchError((error: unknown) => {
                  this.messageService.error({
                    summaryKey: 'AGENT_DETAILS.PUBLISH_CONFIGURATION.CREATED_NOT_ACTIVATED'
                  })
                  return of(agentDetailsActions.publishConfigurationVersionFailed({ error }))
                })
              )
            ),
            catchError((error: unknown) => {
              const errorCode = (error as { error?: { errorCode?: string } })?.error?.errorCode
              this.messageService.error({
                summaryKey:
                  errorCode === 'DUPLICATE_AGENT_CONFIGURATION_VERSION_NAME'
                    ? 'AGENT_DETAILS.PUBLISH_CONFIGURATION.DUPLICATE_NAME'
                    : 'AGENT_DETAILS.PUBLISH_CONFIGURATION.ERROR'
              })
              return of(agentDetailsActions.publishConfigurationVersionFailed({ error }))
            })
          )
      })
    )
  )

  loadConfigurationVersions$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.navigatedToDetailsPage),
      concatLatestFrom(() => this.store.select(selectRouteParam('id'))),
      filter(([, id]) => !!id),
      switchMap(([, id]) =>
        this.agentService.getAgentConfigurationVersions(id!).pipe(
          map(({ versions }) => agentDetailsActions.configurationVersionsReceived({ versions: versions ?? [] })),
          catchError((error) => of(agentDetailsActions.configurationVersionsLoadingFailed({ error })))
        )
      )
    )
  })

  reloadConfigurationVersionsAfterPublish$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(
        agentDetailsActions.publishConfigurationVersionSucceeded,
        agentDetailsActions.publishConfigurationVersionFailed,
        agentDetailsActions.activateConfigurationVersionSucceeded
      ),
      concatLatestFrom(() => this.store.select(selectRouteParam('id'))),
      filter(([, id]) => !!id),
      switchMap(([, id]) =>
        this.agentService.getAgentConfigurationVersions(id!).pipe(
          map(({ versions }) => agentDetailsActions.configurationVersionsReceived({ versions: versions ?? [] })),
          catchError((error) => of(agentDetailsActions.configurationVersionsLoadingFailed({ error })))
        )
      )
    )
  })

  activateConfigurationVersion$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.activateConfigurationVersionClicked),
      concatLatestFrom(() => this.store.select(selectRouteParam('id'))),
      filter(([, id]) => !!id),
      switchMap(([action, id]) =>
        this.portalDialogService
          .openDialog<unknown>(
            'AGENT_DETAILS.CONFIGURATION_VERSIONS.ACTIVATE_CONFIRM_HEADER',
            'AGENT_DETAILS.CONFIGURATION_VERSIONS.ACTIVATE_CONFIRM_MESSAGE',
            {
              key: 'AGENT_DETAILS.CONFIGURATION_VERSIONS.ACTIVATE',
              icon: PrimeIcons.CHECK
            },
            {
              key: 'AGENT_DETAILS.CONFIGURATION_VERSIONS.CANCEL',
              icon: PrimeIcons.TIMES
            }
          )
          .pipe(
            switchMap((dialogResult) => {
              if (!dialogResult || dialogResult.button === 'secondary') {
                return of(agentDetailsActions.activateConfigurationVersionCancelled())
              }
              return of(agentDetailsActions.activateConfigurationVersionConfirmed({ versionId: action.versionId }))
            })
          )
      )
    )
  })

  activateConfigurationVersionConfirmed$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.activateConfigurationVersionConfirmed),
      concatLatestFrom(() => this.store.select(selectRouteParam('id'))),
      filter(([, id]) => !!id),
      exhaustMap(([action, id]) =>
        this.agentService.activateAgentConfigurationVersion(id!, action.versionId).pipe(
          map((version: AgentConfigurationVersion) => {
            this.messageService.success({
              summaryKey: 'AGENT_DETAILS.CONFIGURATION_VERSIONS.ACTIVATE_SUCCESS'
            })
            return agentDetailsActions.activateConfigurationVersionSucceeded({ version })
          }),
          catchError((error: unknown) => {
            const errorCode = (error as { error?: { errorCode?: string } })?.error?.errorCode
            this.messageService.error({
              summaryKey:
                errorCode === 'INVALID_AGENT_CONFIGURATION_DEPENDENCIES'
                  ? 'AGENT_DETAILS.CONFIGURATION_VERSIONS.ACTIVATE_ERROR_DEPENDENCIES'
                  : 'AGENT_DETAILS.CONFIGURATION_VERSIONS.ACTIVATE_ERROR'
            })
            return of(agentDetailsActions.activateConfigurationVersionFailed({ error }))
          })
        )
      )
    )
  })

  loadConfigurationVersionDetail$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.configurationVersionDetailRequested),
      concatLatestFrom(() => [
        this.store.select(agentDetailsSelectors.selectConfigurationVersionDetails),
        this.store.select(selectRouteParam('id'))
      ]),
      filter(([action, details, id]) => !!id && !details[action.versionId]),
      groupBy(([action]) => action.versionId),
      mergeMap((versionRequests$) =>
        versionRequests$.pipe(
          exhaustMap(([action, , id]) =>
            this.agentService.getAgentConfigurationVersion(id!, action.versionId).pipe(
              map((configuration: AgentConfiguration) =>
                agentDetailsActions.configurationVersionDetailReceived({
                  versionId: action.versionId,
                  configuration
                })
              ),
              catchError((error) =>
                of(agentDetailsActions.configurationVersionDetailLoadingFailed({ versionId: action.versionId, error }))
              )
            )
          )
        )
      )
    )
  })

  prefetchDefaultConfigurationVersionDetails$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.configurationVersionsReceived),
      mergeMap(({ versions }) =>
        // The compare view selects the two first versions by default.
        from(
          versions
            .slice(0, 2)
            .filter((version) => !!version.id)
            .map((version) => agentDetailsActions.configurationVersionDetailRequested({ versionId: version.id! }))
        )
      )
    )
  })

  deleteButtonClicked$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.deleteButtonClicked),
      concatLatestFrom(() => this.store.select(agentDetailsSelectors.selectDetails)),
      mergeMap(([, itemToDelete]) => {
        return this.portalDialogService
          .openDialog<unknown>(
            'AGENT_DETAILS.DELETE.HEADER',
            'AGENT_DETAILS.DELETE.MESSAGE',
            {
              key: 'AGENT_DETAILS.DELETE.CONFIRM',
              icon: PrimeIcons.CHECK
            },
            {
              key: 'AGENT_DETAILS.DELETE.CANCEL',
              icon: PrimeIcons.TIMES
            }
          )
          .pipe(
            map((state): [DialogState<unknown> | null, Agent | undefined] => {
              return [state, itemToDelete]
            })
          )
      }),
      switchMap(([dialogResult, itemToDelete]) => {
        if (!dialogResult || dialogResult.button == 'secondary') {
          return of(agentDetailsActions.deleteAgentCancelled())
        }
        if (!itemToDelete?.id) {
          throw new Error('Item to delete not found!')
        }

        return this.agentService.deleteAgent(itemToDelete.id).pipe(
          map(() => {
            this.messageService.success({
              summaryKey: 'AGENT_DETAILS.DELETE.SUCCESS'
            })
            return agentDetailsActions.deleteAgentSucceeded()
          }),
          catchError((error) => {
            this.messageService.error({
              summaryKey: 'AGENT_DETAILS.DELETE.ERROR'
            })
            return of(
              agentDetailsActions.deleteAgentFailed({
                error
              })
            )
          })
        )
      })
    )
  })

  deleteAgentSucceeded$ = createEffect(
    () => {
      return this.actions$.pipe(
        ofType(agentDetailsActions.deleteAgentSucceeded),
        concatLatestFrom(() => this.store.select(selectUrl)),
        tap(([, currentUrl]) => {
          const urlTree = this.router.parseUrl(currentUrl)
          urlTree.queryParams = {}
          urlTree.fragment = null

          const targetUrl = urlTree.toString().split('/').slice(0, -2).join('/')
          this.router.navigate([targetUrl]).catch((err) => console.error(err))
        })
      )
    },
    { dispatch: false }
  )

  errorMessages: { action: Action; key: string }[] = [
    {
      action: agentDetailsActions.agentDetailsLoadingFailed,
      key: 'AGENT_DETAILS.ERROR_MESSAGES.DETAILS_LOADING_FAILED'
    },
    {
      action: agentDetailsActions.agentProvidersLoadingFailed,
      key: 'PROVIDER_SEARCH.ERROR_MESSAGES.SEARCH_RESULTS_LOADING_FAILED'
    },
    {
      action: agentDetailsActions.agentModelsLoadingFailed,
      key: 'AGENT_DETAILS.ERROR_MESSAGES.DETAILS_LOADING_FAILED'
    },
    {
      action: agentDetailsActions.agentScaffoldsLoadingFailed,
      key: 'AGENT_DETAILS.ERROR_MESSAGES.DETAILS_LOADING_FAILED'
    },
    {
      action: agentDetailsActions.agentToolsLoadingFailed,
      key: 'AGENT_DETAILS.ERROR_MESSAGES.DETAILS_LOADING_FAILED'
    },
    {
      action: agentDetailsActions.agentGroupsLoadingFailed,
      key: 'AGENT_DETAILS.ERROR_MESSAGES.DETAILS_LOADING_FAILED'
    }
  ]

  displayError$ = createEffect(
    () => {
      return this.actions$.pipe(
        tap((action) => {
          const e = this.errorMessages.find((e) => e.action.type === action.type)
          if (e) {
            this.messageService.error({ summaryKey: e.key })
          }
        })
      )
    },
    { dispatch: false }
  )

  navigateBack$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(agentDetailsActions.navigateBackButtonClicked),
      concatLatestFrom(() => [this.store.select(selectBackNavigationPossible)]),
      switchMap(([, backNavigationPossible]) => {
        if (!backNavigationPossible) {
          return of(agentDetailsActions.backNavigationFailed())
        }
        globalThis.history.back()
        return of(agentDetailsActions.backNavigationStarted())
      })
    )
  })
}
