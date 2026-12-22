import { Injectable, inject } from '@angular/core'
import { Actions, createEffect } from '@ngrx/effects'
import { Action } from '@ngrx/store'
import { tap } from 'rxjs'

import { PortalMessageService } from '@onecx/angular-integration-interface'

@Injectable()
export class DashboardEffects {
  private readonly actions$ = inject(Actions)
  private readonly messageService = inject(PortalMessageService)

  errorMessages: { action: Action; key: string }[] = []

  successMessages: { action: Action; key: string }[] = []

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

  displaySuccess$ = createEffect(
    () => {
      return this.actions$.pipe(
        tap((action) => {
          const e = this.successMessages.find((e) => e.action.type === action.type)
          if (e) {
            this.messageService.success({ summaryKey: e.key })
          }
        })
      )
    },
    { dispatch: false }
  )
}
