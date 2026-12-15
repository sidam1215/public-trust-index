export type GovernanceCategoryId = 'ruling' | 'opposition' | 'proportional'
export type GovernanceDomainId = 'alignment' | 'checks' | 'budget' | 'impeachment'

export type GovernanceMetric = {
  key: string
  domain: GovernanceDomainId
  title: string
  numerator: number
  denominator: number
  ratioPercent: number | null
  unit: string
  countLabel: string
  denominatorLabel: string
  measureDesc: string
  limitNote: string
  isProxy: boolean
  tone: 'blue' | 'teal' | 'purple' | 'amber'
}

export type GovernanceCategory = {
  id: GovernanceCategoryId
  label: string
  shortDesc: string
  overlapNote: string
  isOverlapGroup: boolean
  sampleLabel: string
  sampleSize: number
  impeachmentContext: {
    suspendedDays: number
    pendingProcedures: number
    deferredBills: number
    neutralNotice: string
  }
  metrics: GovernanceMetric[]
}

export type GovernanceData = {
  demoLabel: string
  updatedAt: string
  methodologyNote: string
  overlapOverview: string
  neutralityNote: string
  categories: GovernanceCategory[]
}

