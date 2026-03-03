export interface ScratchPrizeConfig {
    name: string
    icon: string
    positions: number[]
}

export interface ScratchCoverConfig {
    text: string
    color: string
}

export interface ScratchThemeConfig {
    bgColor: string
    cardColor: string
    accentColor: string
}

export interface ScratchCardConfig {
    title: string
    amount: string
    rows: number
    cols: number
    isWinning: boolean
    prize: ScratchPrizeConfig
    cover: ScratchCoverConfig
    theme: ScratchThemeConfig
    scratchThreshold?: number
}

export type ScratchConfigMap = Record<string, ScratchCardConfig>
