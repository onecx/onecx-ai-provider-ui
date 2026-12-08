import { provideHttpClient } from '@angular/common/http'
import { TestBed } from '@angular/core/testing'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { TranslateService } from '@ngx-translate/core'
import { of, Subject, throwError } from 'rxjs'

import { provideTranslateTestingService } from '@onecx/angular-testing'

import {
  AgentService,
  AgentMcpToolRule,
  DangerLevel,
  DiscoveredToolInfo,
  ToolPermission,
  ToolService
} from 'src/app/shared/generated'
import { AgentToolRulesComponent } from './tool-rules.component'

describe('AgentToolRulesComponent', () => {
  let component: AgentToolRulesComponent
  let toolService: jest.Mocked<ToolService>
  let agentService: jest.Mocked<AgentService>
  let messageService: { error: jest.Mock; success: jest.Mock }
  let confirmationService: { confirm: jest.Mock }

  beforeEach(async () => {
    toolService = {
      getDiscoveredTools: jest.fn()
    } as unknown as jest.Mocked<ToolService>
    agentService = {
      createAgentMcpToolRule: jest.fn(),
      updateAgentMcpToolRule: jest.fn(),
      deleteAgentMcpToolRule: jest.fn()
    } as unknown as jest.Mocked<AgentService>
    await TestBed.configureTestingModule({
      imports: [AgentToolRulesComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ToolService, useValue: toolService },
        { provide: AgentService, useValue: agentService },
        provideTranslateTestingService({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        })
      ]
    }).compileComponents()

    const translate = TestBed.inject(TranslateService)
    translate.setFallbackLang('en')
    component = TestBed.createComponent(AgentToolRulesComponent).componentInstance
    Object.assign(component as object, { toolService, agentService })
    messageService = {
      error: jest.fn(),
      success: jest.fn()
    }
    confirmationService = {
      confirm: jest.fn((options: { accept?: () => void }) => {
        // Auto-accept by default so the delete proceeds in tests.
        options.accept?.()
      })
    }
    Object.assign(component as object, { messageService, confirmationService })
  })

  describe('ngOnChanges', () => {
    it('calls refresh when both agentId and toolId are set', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      toolService.getDiscoveredTools.mockReturnValue(of({ tools: [] }) as any)
      const spy = jest.spyOn(component, 'refresh')

      component.ngOnChanges()

      expect(spy).toHaveBeenCalled()
    })

    it('does not call refresh when agentId is missing', () => {
      component.toolId = 'tool-1'
      const spy = jest.spyOn(component, 'refresh')

      component.ngOnChanges()

      expect(spy).not.toHaveBeenCalled()
    })

    it('does not call refresh when toolId is missing', () => {
      component.agentId = 'agent-1'
      const spy = jest.spyOn(component, 'refresh')

      component.ngOnChanges()

      expect(spy).not.toHaveBeenCalled()
    })
  })

  describe('refresh', () => {
    it('does nothing when agentId is missing', () => {
      component.toolId = 'tool-1'
      component.refresh()
      expect(toolService.getDiscoveredTools).not.toHaveBeenCalled()
    })

    it('does nothing when toolId is missing', () => {
      component.agentId = 'agent-1'
      component.refresh()
      expect(toolService.getDiscoveredTools).not.toHaveBeenCalled()
    })

    it('populates rows from discovered tools', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      const tools: DiscoveredToolInfo[] = [
        {
          name: 'search_docs',
          description: 'Search docs',
          annotations: { readOnlyHint: true },
          autoDangerLevel: DangerLevel.Safe,
          existingRule: { id: 'rule-1', modificationCount: 0, allowed: ToolPermission.Allow },
          orphaned: false,
          requiredPermission: 'onecx:search#mcp-read'
        },
        {
          name: 'delete_all',
          description: 'Delete everything',
          autoDangerLevel: DangerLevel.Dangerous,
          orphaned: true
        }
      ]
      toolService.getDiscoveredTools.mockReturnValue(of({ tools }) as any)

      component.refresh()

      expect(component.rows).toHaveLength(2)
      expect(component.rows[0]).toEqual({
        name: 'search_docs',
        description: 'Search docs',
        annotations: { readOnlyHint: true },
        autoDangerLevel: DangerLevel.Safe,
        allowed: ToolPermission.Allow,
        existingRule: { id: 'rule-1', modificationCount: 0, allowed: ToolPermission.Allow },
        orphaned: false,
        requiredPermission: 'onecx:search#mcp-read',
        dirty: false,
        saving: false
      })
      expect(component.rows[1].allowed).toBe(ToolPermission.Deny)
      expect(component.rows[1].orphaned).toBe(true)
      expect(component.rows[1].requiredPermission).toBeUndefined()
      expect(component.discoveryError).toBe(false)
    })

    it('handles null tools array', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      toolService.getDiscoveredTools.mockReturnValue(of({ tools: null }) as any)

      component.refresh()

      expect(component.rows).toHaveLength(0)
    })

    it('defaults tool name to empty string when null', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      const tools: DiscoveredToolInfo[] = [
        {
          name: null as any,
          description: 'No name',
          autoDangerLevel: DangerLevel.Safe,
          orphaned: false
        }
      ]
      toolService.getDiscoveredTools.mockReturnValue(of({ tools }) as any)

      component.refresh()

      expect(component.rows[0].name).toBe('')
    })

    it('defaults orphaned to false when undefined', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      const tools: DiscoveredToolInfo[] = [
        {
          name: 'tool',
          description: 'desc',
          autoDangerLevel: DangerLevel.Safe,
          orphaned: undefined as any
        }
      ]
      toolService.getDiscoveredTools.mockReturnValue(of({ tools }) as any)

      component.refresh()

      expect(component.rows[0].orphaned).toBe(false)
    })

    it('defaults allowed to Deny when existingRule has null allowed', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      const tools: DiscoveredToolInfo[] = [
        {
          name: 'tool',
          description: 'desc',
          autoDangerLevel: DangerLevel.Safe,
          existingRule: { id: 'rule-1', modificationCount: 0, allowed: null as any },
          orphaned: false
        }
      ]
      toolService.getDiscoveredTools.mockReturnValue(of({ tools }) as any)

      component.refresh()

      expect(component.rows[0].allowed).toBe(ToolPermission.Deny)
    })

    it('sets discoveryError on error', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      toolService.getDiscoveredTools.mockReturnValue(throwError(() => new Error('network')) as any)

      component.refresh()

      expect(component.discoveryError).toBe(true)
      expect(component.rows).toHaveLength(0)
    })

    it('sets loading to false after success', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      toolService.getDiscoveredTools.mockReturnValue(of({ tools: [] }) as any)

      component.refresh()

      expect(component.loading).toBe(false)
    })

    it('sets loading to false after error', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      toolService.getDiscoveredTools.mockReturnValue(throwError(() => new Error('network')) as any)

      component.refresh()

      expect(component.loading).toBe(false)
    })

    it('discards a stale response when toolId changed while request was in flight', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      const subject = new Subject<unknown>()
      toolService.getDiscoveredTools.mockReturnValue(subject.asObservable() as any)

      component.refresh()
      // Simulate toolId changing while the request is still pending.
      component.toolId = 'tool-2'
      subject.next({ tools: [{ name: 'stale_tool', autoDangerLevel: DangerLevel.Safe, orphaned: false }] })

      expect(component.rows).toHaveLength(0)
    })

    it('ignores a stale error when toolId changed while request was in flight', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      const subject = new Subject<unknown>()
      toolService.getDiscoveredTools.mockReturnValue(subject.asObservable() as any)

      component.refresh()
      component.toolId = 'tool-2'
      subject.error(new Error('network'))

      expect(component.discoveryError).toBe(false)
    })

    it('discards a stale response when agentId changed while request was in flight', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      const subject = new Subject<unknown>()
      toolService.getDiscoveredTools.mockReturnValue(subject.asObservable() as any)

      component.refresh()
      component.agentId = 'agent-2'
      subject.next({ tools: [{ name: 'stale_tool', autoDangerLevel: DangerLevel.Safe, orphaned: false }] })

      expect(component.rows).toHaveLength(0)
    })

    it('discards the response of a superseded refresh and keeps loading until the latest one completes', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      const first = new Subject<unknown>()
      const second = new Subject<unknown>()
      toolService.getDiscoveredTools
        .mockReturnValueOnce(first.asObservable() as any)
        .mockReturnValueOnce(second.asObservable() as any)

      component.refresh()
      component.refresh()
      first.next({ tools: [{ name: 'old_tool', autoDangerLevel: DangerLevel.Safe, orphaned: false }] })
      first.complete()

      expect(component.rows).toHaveLength(0)
      expect(component.loading).toBe(true)

      second.next({ tools: [{ name: 'new_tool', autoDangerLevel: DangerLevel.Safe, orphaned: false }] })
      second.complete()

      expect(component.rows.map((r) => r.name)).toEqual(['new_tool'])
      expect(component.loading).toBe(false)
    })
  })

  describe('onPermissionChange', () => {
    it('sets dirty flag on the row', () => {
      const row = { name: 'test', allowed: ToolPermission.Allow, orphaned: false, dirty: false, saving: false }
      component.onPermissionChange(row)
      expect(row.dirty).toBe(true)
    })
  })

  describe('selection', () => {
    it('selects and deselects rows and supports select all', () => {
      const firstRow = { name: 'first', allowed: ToolPermission.Deny, orphaned: false, dirty: false, saving: false }
      const secondRow = { name: 'second', allowed: ToolPermission.Deny, orphaned: false, dirty: false, saving: false }
      component.rows = [firstRow, secondRow]

      component.toggleRowSelection(firstRow, true)
      expect(component.selectedRows).toEqual([firstRow])
      expect(component.allRowsSelected).toBe(false)

      component.toggleRowSelection(firstRow, true)
      expect(component.selectedRows).toEqual([firstRow])

      component.toggleSelectAll(true)
      expect(component.selectedRows).toEqual([firstRow, secondRow])
      expect(component.allRowsSelected).toBe(true)

      component.toggleRowSelection(firstRow, false)
      expect(component.selectedRows).toEqual([secondRow])
      expect(component.allRowsSelected).toBe(false)

      component.toggleSelectAll(false)
      expect(component.selectedRows).toEqual([])
    })
  })

  describe('applyBulkPermission', () => {
    it('updates existing rules and creates missing rules', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      agentService.updateAgentMcpToolRule.mockReturnValue(of({}) as any)
      agentService.createAgentMcpToolRule.mockReturnValue(of({}) as any)
      toolService.getDiscoveredTools.mockReturnValue(of({ tools: [] }) as any)
      const existingRow = {
        name: 'existing',
        allowed: ToolPermission.Deny,
        existingRule: { id: 'rule-1', modificationCount: 2 },
        orphaned: false,
        dirty: false,
        saving: false
      }
      const newRow = {
        name: 'new-tool',
        description: 'New tool',
        allowed: ToolPermission.Deny,
        orphaned: false,
        dirty: false,
        saving: false
      }
      component.rows = [existingRow, newRow]
      component.selectedRows = [existingRow, newRow]
      component.bulkPermission = ToolPermission.AlwaysAsk

      component.applyBulkPermission()

      expect(agentService.updateAgentMcpToolRule).toHaveBeenCalledWith('agent-1', 'tool-1', [
        { id: 'rule-1', modificationCount: 2, allowed: ToolPermission.AlwaysAsk }
      ])
      expect(agentService.createAgentMcpToolRule).toHaveBeenCalledWith('agent-1', 'tool-1', [
        { toolName: 'new-tool', toolDescription: 'New tool', allowed: ToolPermission.AlwaysAsk }
      ])
      expect(component.selectedRows).toEqual([])
      expect(component.bulkPermission).toBeNull()
      expect(component.bulkSaving).toBe(false)
    })

    it('does nothing without a permission or selected rows', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'

      component.applyBulkPermission()

      expect(agentService.createAgentMcpToolRule).not.toHaveBeenCalled()
      expect(agentService.updateAgentMcpToolRule).not.toHaveBeenCalled()
    })

    it('clears row saving state when a bulk save fails and shows a message', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      toolService.getDiscoveredTools.mockReturnValue(of({ tools: [] }) as any)
      agentService.updateAgentMcpToolRule.mockReturnValue(throwError(() => new Error('fail')) as any)
      const row = {
        name: 'existing',
        allowed: ToolPermission.Deny,
        existingRule: { id: 'rule-1', modificationCount: 0 },
        orphaned: false,
        dirty: false,
        saving: false
      }
      component.selectedRows = [row]
      component.bulkPermission = ToolPermission.AlwaysAllow

      component.applyBulkPermission()

      expect(row.saving).toBe(false)
      expect(row.dirty).toBe(false)
      expect(row.allowed).toBe(ToolPermission.Deny)
      expect(component.bulkSaving).toBe(false)
      expect(messageService.error).toHaveBeenCalledWith({ summaryKey: 'TOOL_RULES.ERROR.BULK' })
    })

    it('reverts each row to its previous allowed value on bulk failure', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      toolService.getDiscoveredTools.mockReturnValue(of({ tools: [] }) as any)
      agentService.updateAgentMcpToolRule.mockReturnValue(throwError(() => new Error('fail')) as any)
      agentService.createAgentMcpToolRule.mockReturnValue(throwError(() => new Error('fail')) as any)
      const existingRow = {
        name: 'existing',
        allowed: ToolPermission.Allow,
        existingRule: { id: 'rule-1', modificationCount: 0, allowed: ToolPermission.Allow },
        orphaned: false,
        dirty: false,
        saving: false
      }
      const newRow = {
        name: 'new-tool',
        allowed: ToolPermission.Deny,
        orphaned: false,
        dirty: false,
        saving: false
      }
      component.selectedRows = [existingRow, newRow]
      component.bulkPermission = ToolPermission.AlwaysAsk

      component.applyBulkPermission()

      expect(existingRow.allowed).toBe(ToolPermission.Allow)
      expect(newRow.allowed).toBe(ToolPermission.Deny)
      expect(existingRow.dirty).toBe(false)
      expect(newRow.dirty).toBe(false)
    })

    it('resyncs from the server after a bulk failure', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      toolService.getDiscoveredTools.mockReturnValue(of({ tools: [] }) as any)
      agentService.updateAgentMcpToolRule.mockReturnValue(throwError(() => new Error('fail')) as any)
      const row = {
        name: 'existing',
        allowed: ToolPermission.Allow,
        existingRule: { id: 'rule-1', modificationCount: 0, allowed: ToolPermission.Allow },
        orphaned: false,
        dirty: false,
        saving: false
      }
      component.selectedRows = [row]
      component.bulkPermission = ToolPermission.AlwaysAsk

      component.applyBulkPermission()

      expect(toolService.getDiscoveredTools).toHaveBeenCalledWith('tool-1', 'agent-1')
    })

    it('fails closed without any request when an existing rule has no id', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      toolService.getDiscoveredTools.mockReturnValue(of({ tools: [] }) as any)
      const row = {
        name: 'orphan-rule',
        allowed: ToolPermission.Allow,
        existingRule: { id: undefined, modificationCount: 0, allowed: ToolPermission.Allow },
        orphaned: false,
        dirty: false,
        saving: false
      }
      component.selectedRows = [row]
      component.bulkPermission = ToolPermission.AlwaysAsk

      component.applyBulkPermission()

      expect(agentService.createAgentMcpToolRule).not.toHaveBeenCalled()
      expect(agentService.updateAgentMcpToolRule).not.toHaveBeenCalled()
      expect(row.saving).toBe(false)
      expect(row.allowed).toBe(ToolPermission.Allow)
      expect(messageService.error).toHaveBeenCalledWith({ summaryKey: 'TOOL_RULES.ERROR.BULK' })
    })
  })

  describe('save', () => {
    it('returns an empty result when saveRows has no identifiers', () => {
      let result: unknown[] | undefined

      ;(component as any).saveRows([]).subscribe((value: unknown[]) => (result = value))

      expect(result).toEqual([])
      expect(agentService.createAgentMcpToolRule).not.toHaveBeenCalled()
      expect(agentService.updateAgentMcpToolRule).not.toHaveBeenCalled()
    })

    it('does nothing when agentId is missing', () => {
      component.toolId = 'tool-1'
      const row = { name: 'test', allowed: ToolPermission.Allow, orphaned: false, dirty: true, saving: false }
      component.save(row)
      expect(agentService.createAgentMcpToolRule).not.toHaveBeenCalled()
    })

    it('does nothing when toolId is missing', () => {
      component.agentId = 'agent-1'
      const row = { name: 'test', allowed: ToolPermission.Allow, orphaned: false, dirty: true, saving: false }
      component.save(row)
      expect(agentService.createAgentMcpToolRule).not.toHaveBeenCalled()
    })

    it('creates rule when no existingRule', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      agentService.createAgentMcpToolRule.mockReturnValue(of({}) as any)
      toolService.getDiscoveredTools.mockReturnValue(of({ tools: [] }) as any)
      const row = {
        name: 'search_docs',
        description: 'Search',
        allowed: ToolPermission.Allow,
        orphaned: false,
        dirty: true,
        saving: false
      }

      component.save(row)

      expect(agentService.createAgentMcpToolRule).toHaveBeenCalledWith('agent-1', 'tool-1', [
        { toolName: 'search_docs', toolDescription: 'Search', allowed: ToolPermission.Allow }
      ])
      expect(row.dirty).toBe(false)
      expect(row.saving).toBe(false)
    })

    it('updates rule when existingRule is present', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      agentService.updateAgentMcpToolRule.mockReturnValue(of({}) as any)
      toolService.getDiscoveredTools.mockReturnValue(of({ tools: [] }) as any)
      const existingRule: AgentMcpToolRule = { id: 'rule-1', modificationCount: 2, allowed: ToolPermission.Deny }
      const row = {
        name: 'search_docs',
        description: 'Search',
        allowed: ToolPermission.Allow,
        existingRule,
        orphaned: false,
        dirty: true,
        saving: false
      }

      component.save(row)

      expect(agentService.updateAgentMcpToolRule).toHaveBeenCalledWith('agent-1', 'tool-1', [
        { id: 'rule-1', modificationCount: 2, allowed: ToolPermission.Allow }
      ])
      expect(row.dirty).toBe(false)
      expect(row.saving).toBe(false)
    })

    it('skips update when existingRule id is undefined', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      agentService.updateAgentMcpToolRule.mockReturnValue(of({}) as any)
      toolService.getDiscoveredTools.mockReturnValue(of({ tools: [] }) as any)
      const existingRule: AgentMcpToolRule = { id: undefined, modificationCount: 1, allowed: ToolPermission.Deny }
      const row = {
        name: 'search_docs',
        description: 'Search',
        allowed: ToolPermission.Allow,
        existingRule,
        orphaned: false,
        dirty: true,
        saving: false
      }

      component.save(row)

      expect(agentService.updateAgentMcpToolRule).not.toHaveBeenCalled()
    })

    it('updates rule with 0 when modificationCount is undefined', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      agentService.updateAgentMcpToolRule.mockReturnValue(of({}) as any)
      toolService.getDiscoveredTools.mockReturnValue(of({ tools: [] }) as any)
      const existingRule: AgentMcpToolRule = {
        id: 'rule-1',
        modificationCount: undefined,
        allowed: ToolPermission.Deny
      }
      const row = {
        name: 'search_docs',
        description: 'Search',
        allowed: ToolPermission.Allow,
        existingRule,
        orphaned: false,
        dirty: true,
        saving: false
      }

      component.save(row)

      expect(agentService.updateAgentMcpToolRule).toHaveBeenCalledWith('agent-1', 'tool-1', [
        { id: 'rule-1', modificationCount: 0, allowed: ToolPermission.Allow }
      ])
    })

    it('sets saving to false on error and shows a message', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      agentService.createAgentMcpToolRule.mockReturnValue(throwError(() => new Error('fail')) as any)
      const row = {
        name: 'search_docs',
        allowed: ToolPermission.Allow,
        orphaned: false,
        dirty: true,
        saving: false
      }

      component.save(row)

      expect(row.saving).toBe(false)
      expect(messageService.error).toHaveBeenCalledWith({ summaryKey: 'TOOL_RULES.ERROR.SAVE' })
    })
  })

  describe('deleteRule', () => {
    it('does nothing when agentId is missing', () => {
      component.toolId = 'tool-1'
      const row = {
        name: 'test',
        allowed: ToolPermission.Deny,
        existingRule: { id: 'rule-1' },
        orphaned: false,
        dirty: false,
        saving: false
      }
      component.deleteRule(row)
      expect(agentService.deleteAgentMcpToolRule).not.toHaveBeenCalled()
    })

    it('does nothing when existingRule has no id', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      const row = {
        name: 'test',
        allowed: ToolPermission.Deny,
        existingRule: { id: undefined },
        orphaned: false,
        dirty: false,
        saving: false
      }
      component.deleteRule(row)
      expect(agentService.deleteAgentMcpToolRule).not.toHaveBeenCalled()
    })

    it('does nothing when toolId is missing', () => {
      component.agentId = 'agent-1'
      const row = {
        name: 'test',
        allowed: ToolPermission.Deny,
        existingRule: { id: 'rule-1' },
        orphaned: false,
        dirty: false,
        saving: false
      }
      component.deleteRule(row)
      expect(agentService.deleteAgentMcpToolRule).not.toHaveBeenCalled()
    })

    it('does nothing when existingRule is undefined', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      const row = {
        name: 'test',
        allowed: ToolPermission.Deny,
        orphaned: false,
        dirty: false,
        saving: false
      }
      component.deleteRule(row)
      expect(agentService.deleteAgentMcpToolRule).not.toHaveBeenCalled()
    })

    it('calls deleteAgentMcpToolRule and refreshes on success', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      agentService.deleteAgentMcpToolRule.mockReturnValue(of(undefined) as any)
      toolService.getDiscoveredTools.mockReturnValue(of({ tools: [] }) as any)
      const row = {
        name: 'test',
        allowed: ToolPermission.Deny,
        existingRule: { id: 'rule-1' },
        orphaned: false,
        dirty: false,
        saving: false
      }

      component.deleteRule(row)

      expect(confirmationService.confirm).toHaveBeenCalled()
      expect(agentService.deleteAgentMcpToolRule).toHaveBeenCalledWith('agent-1', 'tool-1', 'rule-1')
      expect(row.saving).toBe(false)
    })

    it('sets saving to false on error and shows a message', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      agentService.deleteAgentMcpToolRule.mockReturnValue(throwError(() => new Error('fail')) as any)
      const row = {
        name: 'test',
        allowed: ToolPermission.Deny,
        existingRule: { id: 'rule-1' },
        orphaned: false,
        dirty: false,
        saving: false
      }

      component.deleteRule(row)

      expect(row.saving).toBe(false)
      expect(messageService.error).toHaveBeenCalledWith({ summaryKey: 'TOOL_RULES.ERROR.DELETE' })
    })

    it('does not delete when confirmation is rejected', () => {
      component.agentId = 'agent-1'
      component.toolId = 'tool-1'
      confirmationService.confirm = jest.fn((options: { accept?: () => void; reject?: () => void }) => {
        options.reject?.()
      })
      agentService.deleteAgentMcpToolRule.mockReturnValue(of(undefined) as any)
      const row = {
        name: 'test',
        allowed: ToolPermission.Deny,
        existingRule: { id: 'rule-1' },
        orphaned: false,
        dirty: false,
        saving: false
      }

      component.deleteRule(row)

      expect(agentService.deleteAgentMcpToolRule).not.toHaveBeenCalled()
      expect(row.saving).toBe(false)
    })
  })

  describe('dangerSeverity', () => {
    it('returns success for Safe', () => {
      expect(component.dangerSeverity(DangerLevel.Safe)).toBe('success')
    })

    it('returns warn for Warning', () => {
      expect(component.dangerSeverity(DangerLevel.Warning)).toBe('warn')
    })

    it('returns danger for Dangerous', () => {
      expect(component.dangerSeverity(DangerLevel.Dangerous)).toBe('danger')
    })

    it('returns secondary for undefined', () => {
      expect(component.dangerSeverity(undefined)).toBe('secondary')
    })
  })

  describe('annotationBadges', () => {
    it('returns empty array for no annotations', () => {
      expect(
        component.annotationBadges({
          name: 'test',
          allowed: ToolPermission.Deny,
          orphaned: false,
          dirty: false,
          saving: false
        })
      ).toEqual([])
    })

    it('returns read-only badge', () => {
      expect(
        component.annotationBadges({
          name: 'test',
          allowed: ToolPermission.Deny,
          annotations: { readOnlyHint: true },
          orphaned: false,
          dirty: false,
          saving: false
        })
      ).toEqual(['TOOL_RULES.ANNOTATIONS.READ_ONLY'])
    })

    it('returns destructive badge', () => {
      expect(
        component.annotationBadges({
          name: 'test',
          allowed: ToolPermission.Deny,
          annotations: { destructiveHint: true },
          orphaned: false,
          dirty: false,
          saving: false
        })
      ).toEqual(['TOOL_RULES.ANNOTATIONS.DESTRUCTIVE'])
    })

    it('returns idempotent badge', () => {
      expect(
        component.annotationBadges({
          name: 'test',
          allowed: ToolPermission.Deny,
          annotations: { idempotentHint: true },
          orphaned: false,
          dirty: false,
          saving: false
        })
      ).toEqual(['TOOL_RULES.ANNOTATIONS.IDEMPOTENT'])
    })

    it('returns open-world badge', () => {
      expect(
        component.annotationBadges({
          name: 'test',
          allowed: ToolPermission.Deny,
          annotations: { openWorldHint: true },
          orphaned: false,
          dirty: false,
          saving: false
        })
      ).toEqual(['TOOL_RULES.ANNOTATIONS.OPEN_WORLD'])
    })

    it('returns all badges when all hints are true', () => {
      expect(
        component.annotationBadges({
          name: 'test',
          allowed: ToolPermission.Deny,
          annotations: { readOnlyHint: true, destructiveHint: true, idempotentHint: true, openWorldHint: true },
          orphaned: false,
          dirty: false,
          saving: false
        })
      ).toEqual([
        'TOOL_RULES.ANNOTATIONS.READ_ONLY',
        'TOOL_RULES.ANNOTATIONS.DESTRUCTIVE',
        'TOOL_RULES.ANNOTATIONS.IDEMPOTENT',
        'TOOL_RULES.ANNOTATIONS.OPEN_WORLD'
      ])
    })

    it('does not return badges for false hints', () => {
      expect(
        component.annotationBadges({
          name: 'test',
          allowed: ToolPermission.Deny,
          annotations: { readOnlyHint: false, destructiveHint: false },
          orphaned: false,
          dirty: false,
          saving: false
        })
      ).toEqual([])
    })
  })

  describe('permissionOptions', () => {
    it('has three options', () => {
      expect(component.permissionOptions).toHaveLength(3)
    })

    it('includes Deny, AlwaysAsk, and AlwaysAllow', () => {
      const values = component.permissionOptions.map((o) => o.value)
      expect(values).toContain(ToolPermission.Deny)
      expect(values).toContain(ToolPermission.AlwaysAsk)
      expect(values).toContain(ToolPermission.AlwaysAllow)
    })
  })
})
