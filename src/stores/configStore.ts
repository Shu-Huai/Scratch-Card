import {defineStore} from 'pinia'
import type {ScratchConfigMap} from '../types/scratch'

interface ConfigState {
    configs: ScratchConfigMap
    loading: boolean
    loaded: boolean
    error: string | null
}

const isObjectRecord = (value: unknown): value is Record<string, unknown> => {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export const useConfigStore = defineStore('config', {
    state: (): ConfigState => ({
        configs: {},
        loading: false,
        loaded: false,
        error: null
    }),

    getters: {
        getConfigById: (state) => {
            return (id: string) => state.configs[id] ?? null
        }
    },

    actions: {
        async loadConfigs(force = false) {
            if (this.loading) {
                return
            }

            if (this.loaded && !force) {
                return
            }

            this.loading = true
            this.error = null

            try {
                const configUrl = `${import.meta.env.BASE_URL}config.json`
                const response = await fetch(configUrl, {cache: 'no-store'})
                if (!response.ok) {
                    throw new Error(`配置读取失败（HTTP ${response.status}）`)
                }

                const payload: unknown = await response.json()
                if (!isObjectRecord(payload)) {
                    throw new Error('配置文件格式错误，应为 id -> 配置对象 的 JSON 映射')
                }

                this.configs = payload as ScratchConfigMap
                this.loaded = true
            } catch (error) {
                const message = error instanceof Error ? error.message : '未知错误'
                this.error = message
                this.configs = {}
                this.loaded = false
            } finally {
                this.loading = false
            }
        }
    }
})
