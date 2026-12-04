import { z } from 'zod'
import { SkillSearchCriteria as GeneratedSkillSearchCriteria } from 'src/app/shared/generated'

export const skillSearchCriteriasSchema = z.object({
  name: z.string().optional()
} satisfies Partial<Record<keyof GeneratedSkillSearchCriteria, z.ZodType>>)

export type SkillSearchCriteria = z.infer<typeof skillSearchCriteriasSchema>
