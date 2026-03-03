<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {RouterLink, useRoute} from 'vue-router'
import {NButton, NCard, NEmpty, NModal, NProgress, NResult, NSpin, NTag} from 'naive-ui'
import ScratchLayer from '../components/ScratchLayer.vue'
import {useConfigStore} from '../stores/configStore'

interface DisplayCell {
    index: number
    isPrize: boolean
    label: string
    value: string
}

const route = useRoute()
const configStore = useConfigStore()

const scratchProgress = ref(0)
const mostlyOpened = ref(false)
const overlayVersion = ref(0)
const resultModalVisible = ref(false)
const stageScale = ref(1)
const stageRef = ref<HTMLDivElement | null>(null)

let resizeFrame: number | null = null

const routeId = computed(() => String(route.params.id ?? ''))
const config = computed(() => configStore.getConfigById(routeId.value))

const isLoading = computed(() => configStore.loading && !configStore.loaded)
const loadError = computed(() => configStore.error)

const fallbackTheme = {
    bgColor: '#f8fafc',
    cardColor: '#ffffff',
    accentColor: '#0f766e'
}

const hexToRgb = (hexColor: string) => {
    const normalized = hexColor.replace('#', '')
    const short = normalized.length === 3
    const source = short
        ? normalized
            .split('')
            .map((char) => char + char)
            .join('')
        : normalized

    if (!/^[\da-fA-F]{6}$/.test(source)) {
        return {r: 15, g: 118, b: 110}
    }

    const r = Number.parseInt(source.slice(0, 2), 16)
    const g = Number.parseInt(source.slice(2, 4), 16)
    const b = Number.parseInt(source.slice(4, 6), 16)
    return {r, g, b}
}

const withAlpha = (hexColor: string, alpha: number) => {
    const rgb = hexToRgb(hexColor)
    return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`
}

const theme = computed(() => config.value?.theme ?? fallbackTheme)
const themeVars = computed(() => ({
    '--accent': theme.value.accentColor,
    '--accent-soft': withAlpha(theme.value.accentColor, 0.12),
    '--accent-soft-2': withAlpha(theme.value.accentColor, 0.2),
    '--accent-glow': withAlpha(theme.value.accentColor, 0.34)
}))
const pageBackground = computed(
    () =>
        `radial-gradient(900px 380px at 12% -10%, ${withAlpha(theme.value.accentColor, 0.18)}, transparent 55%),
     radial-gradient(760px 420px at 108% 26%, ${withAlpha(theme.value.accentColor, 0.16)}, transparent 60%),
     linear-gradient(145deg, #fffcf7 0%, ${theme.value.bgColor} 48%, #f9f6f0 100%)`
)

const progressPercentage = computed(() => Math.round(scratchProgress.value * 100))
const threshold = computed(() => config.value?.scratchThreshold ?? 0.68)
const thresholdLabel = computed(() => `${Math.round(threshold.value * 100)}%`)
const scaledLayoutStyle = computed(() => ({
    transform: `translate(-50%, -50%) scale(${stageScale.value})`,
    transformOrigin: 'center center'
}))
const resultMessage = computed(() => {
    if (!config.value) {
        return ''
    }

    if (config.value.isWinning) {
        return `恭喜中奖${config.value.prize.name}，请联系殊怀领取`
    }

    return '很遗憾本次未中奖'
})

const ticketStatus = computed(() => {
    if (!config.value) {
        return '配置缺失'
    }

    if (mostlyOpened.value) {
        return '已基本刮开'
    }

    return config.value.isWinning ? '视觉中奖演示' : '视觉未中奖演示'
})

const gridStyle = computed(() => {
    const cols = Math.max(1, config.value?.cols ?? 3)
    return {
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`
    }
})

const cells = computed<DisplayCell[]>(() => {
    const current = config.value
    if (!current) {
        return []
    }

    const total = current.rows * current.cols
    const prizePositions = new Set(current.prize.positions)
    const seed = routeId.value.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
    const amounts = [20, 40, 60, 80, 100, 120]

    return Array.from({length: total}, (_, index) => {
        const isPrize = current.isWinning && prizePositions.has(index)

        if (isPrize) {
            return {
                index,
                isPrize: true,
                label: current.prize.icon,
                value: current.prize.name
            }
        }

        const numberText = String(((seed + index * 7) % 89) + 10).padStart(2, '0')
        const amountText = `￥${amounts[(seed + index * 3) % amounts.length]}`

        return {
            index,
            isPrize: false,
            label: numberText,
            value: amountText
        }
    })
})

const onProgress = (ratio: number) => {
    scratchProgress.value = ratio
}

const onComplete = () => {
    if (mostlyOpened.value) {
        return
    }

    mostlyOpened.value = true
    resultModalVisible.value = true
}

const updateStageScale = () => {
    const stage = stageRef.value
    if (!stage) {
        return
    }

    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    const contentWidth = stage.offsetWidth
    const contentHeight = stage.offsetHeight

    if (contentWidth <= 0 || contentHeight <= 0) {
        stageScale.value = 1
        return
    }

    const fitScale = Math.min(viewportWidth / contentWidth, viewportHeight / contentHeight)
    stageScale.value = Number.isFinite(fitScale) && fitScale > 0 ? fitScale : 1
}

const scheduleScaleUpdate = () => {
    if (resizeFrame !== null) {
        cancelAnimationFrame(resizeFrame)
    }

    resizeFrame = requestAnimationFrame(() => {
        updateStageScale()
        resizeFrame = null
    })
}

const resetOverlay = () => {
    overlayVersion.value += 1
    scratchProgress.value = 0
    mostlyOpened.value = false
    resultModalVisible.value = false
}

watch(routeId, async () => {
    resetOverlay()
    await nextTick()
    scheduleScaleUpdate()
})

watch([config, isLoading, loadError], async () => {
    await nextTick()
    scheduleScaleUpdate()
})

onMounted(async () => {
    await configStore.loadConfigs()
    await nextTick()
    scheduleScaleUpdate()
    window.addEventListener('resize', scheduleScaleUpdate)
})

onBeforeUnmount(() => {
    window.removeEventListener('resize', scheduleScaleUpdate)
    if (resizeFrame !== null) {
        cancelAnimationFrame(resizeFrame)
    }
})
</script>

<template>
    <div class="page-shell fixed inset-0 overflow-hidden" :style="{ ...themeVars, background: pageBackground }">
        <div class="page-aura aura-left"/>
        <div class="page-aura aura-right"/>

        <div
            ref="stageRef"
            class="absolute left-1/2 top-1/2 w-[430px] min-h-[860px] md:w-[560px] md:min-h-[780px]"
            :style="scaledLayoutStyle"
        >
            <div class="relative w-full px-4 py-6">
                <n-spin :show="isLoading" description="配置加载中...">
                    <div v-if="loadError" class="state-wrap">
                        <div class="state-card">
                            <n-result status="error" title="配置加载失败" :description="loadError">
                                <template #footer>
                                    <n-button type="primary" @click="configStore.loadConfigs(true)">重试加载</n-button>
                                </template>
                            </n-result>
                        </div>
                    </div>

                    <div v-else-if="!config" class="state-wrap">
                        <div class="state-card">
                            <n-empty size="large" description="该刮刮乐配置不存在">
                                <template #extra>
                                    <div class="flex items-center justify-center gap-3">
                                        <RouterLink to="/1">
                                            <n-button type="primary">查看 /1</n-button>
                                        </RouterLink>
                                        <RouterLink to="/2">
                                            <n-button secondary>查看 /2</n-button>
                                        </RouterLink>
                                    </div>
                                </template>
                            </n-empty>
                        </div>
                    </div>

                    <div v-else class="main-layout">
                        <div class="main-stack">
                            <n-card size="large" :bordered="false" class="hero-card card-enter">
                                <div class="flex items-center justify-between gap-4">
                                    <div>
                                        <p class="text-xs tracking-[0.2em] text-slate-500">Scratch Demo · ID {{
                                                routeId
                                            }}</p>
                                        <h1 class="mt-1 text-3xl font-extrabold leading-tight"
                                            :style="{ color: theme.accentColor }">
                                            {{ config.title }}
                                        </h1>
                                    </div>
                                    <div class="amount-badge"
                                         :style="{ backgroundColor: withAlpha(theme.accentColor, 0.13) }">
                                        <p class="text-xs text-slate-500">面额</p>
                                        <p class="text-3xl font-black" :style="{ color: theme.accentColor }">
                                            {{ config.amount }}</p>
                                    </div>
                                </div>
                            </n-card>

                            <n-card size="small" :bordered="false" class="prize-card card-enter">
                                <div class="flex items-center justify-between">
                                    <p class="text-sm font-semibold text-slate-600">本次奖品</p>
                                    <n-tag
                                        :color="{ color: withAlpha(theme.accentColor, 0.14), textColor: theme.accentColor }">
                                        {{ config.isWinning ? '当前为中奖演示' : '当前为未中奖演示' }}
                                    </n-tag>
                                </div>
                                <div class="mt-3 flex items-center gap-3">
                                    <div class="prize-icon"
                                         :style="{ backgroundColor: withAlpha(theme.accentColor, 0.14) }">
                                        {{ config.prize.icon }}
                                    </div>
                                    <div>
                                        <p class="text-base font-bold" :style="{ color: theme.accentColor }">
                                            {{ config.prize.name }}
                                        </p>
                                        <p class="text-xs text-slate-500">
                                            {{
                                                config.isWinning ? '刮开后将展示该奖项视觉结果' : '本轮为演示未中奖，仅作视觉模拟'
                                            }}
                                        </p>
                                    </div>
                                </div>
                            </n-card>

                            <div
                                class="ticket-card card-enter"
                                :style="{
                  borderColor: theme.accentColor,
                  backgroundColor: theme.cardColor
                }"
                            >
                                <div class="mb-3 flex items-center justify-between">
                                    <n-tag
                                        :color="{ color: withAlpha(theme.accentColor, 0.14), textColor: theme.accentColor }">
                                        {{ ticketStatus }}
                                    </n-tag>
                                    <p class="text-sm text-slate-500">{{ config.rows }} × {{ config.cols }}</p>
                                </div>

                                <div class="ticket-grid" :style="gridStyle">
                                    <div v-for="cell in cells" :key="cell.index" class="ticket-cell">
                                        <template v-if="cell.isPrize">
                                            <p class="text-2xl md:text-3xl">{{ cell.label }}</p>
                                            <p class="mt-1 text-sm font-semibold" :style="{ color: theme.accentColor }">
                                                {{ cell.value }}
                                            </p>
                                        </template>
                                        <template v-else>
                                            <p class="text-2xl font-black leading-none text-slate-800 md:text-3xl">
                                                {{ cell.label }}
                                            </p>
                                            <p class="mt-1 text-sm font-semibold text-slate-500 md:text-base">
                                                {{ cell.value }}</p>
                                        </template>
                                    </div>
                                </div>

                                <ScratchLayer
                                    :key="`${routeId}-${overlayVersion}`"
                                    :text="config.cover.text"
                                    :color="config.cover.color"
                                    :threshold="threshold"
                                    @progress="onProgress"
                                    @complete="onComplete"
                                />
                            </div>
                        </div>

                        <div class="progress-charm card-enter hidden md:flex"
                             :style="{ borderColor: withAlpha(theme.accentColor, 0.2) }">
                            <p class="text-[11px] text-slate-500">刮开进度</p>
                            <p class="text-2xl font-black" :style="{ color: theme.accentColor }">{{
                                    progressPercentage
                                }}%</p>

                            <div class="progress-track">
                                <div
                                    class="progress-fill"
                                    :style="{
                    height: `${progressPercentage}%`,
                    backgroundColor: theme.accentColor,
                    boxShadow: `0 0 18px ${withAlpha(theme.accentColor, 0.35)}`
                  }"
                                />
                            </div>

                            <p class="text-center text-[11px]"
                               :style="{ color: mostlyOpened ? theme.accentColor : '#64748b' }">
                                <template v-if="mostlyOpened">已达阈值</template>
                                <template v-else>目标 {{ thresholdLabel }}</template>
                            </p>

                            <n-button size="tiny" secondary strong @click="resetOverlay">重来</n-button>
                        </div>

                        <div class="md:hidden">
                            <n-card size="small" :bordered="false" class="mobile-progress-card">
                                <div class="space-y-3">
                                    <div class="flex items-center justify-between text-sm text-slate-500">
                                        <span>刮开进度</span>
                                        <span class="font-semibold"
                                              :style="{ color: theme.accentColor }">{{ progressPercentage }}%</span>
                                    </div>

                                    <n-progress
                                        type="line"
                                        :percentage="progressPercentage"
                                        :height="14"
                                        :show-indicator="false"
                                        :color="theme.accentColor"
                                        rail-color="#e2e8f0"
                                    />

                                    <p class="text-sm" :style="{ color: mostlyOpened ? theme.accentColor : '#64748b' }">
                                        <template v-if="mostlyOpened">
                                            已达到 {{ thresholdLabel }} 阈值，已基本刮开。
                                        </template>
                                        <template v-else>拖动覆盖层进行刮开，达到 {{ thresholdLabel }} 自动判定。
                                        </template>
                                    </p>

                                    <n-button secondary strong @click="resetOverlay">重新体验</n-button>
                                </div>
                            </n-card>
                        </div>
                    </div>
                </n-spin>
            </div>
        </div>
    </div>

    <n-modal
        v-model:show="resultModalVisible"
        preset="dialog"
        :title="config?.isWinning ? '刮奖结果' : '刮奖提示'"
        positive-text="我知道了"
        @positive-click="resultModalVisible = false"
    >
        <p class="text-base leading-7" :style="{ color: config?.isWinning ? theme.accentColor : '#334155' }">
            {{ resultMessage }}
        </p>
    </n-modal>
</template>

<style scoped>
.page-shell {
    isolation: isolate;
}

.page-aura {
    position: absolute;
    border-radius: 9999px;
    filter: blur(60px);
    opacity: 0.6;
    pointer-events: none;
}

.aura-left {
    width: 280px;
    height: 280px;
    left: -90px;
    top: -70px;
    background: radial-gradient(circle at center, var(--accent-soft-2), transparent 72%);
}

.aura-right {
    width: 320px;
    height: 320px;
    right: -120px;
    top: 120px;
    background: radial-gradient(circle at center, var(--accent-soft), transparent 72%);
}

.state-wrap {
    margin-top: 80px;
}

.state-card {
    border-radius: 22px;
    border: 1px solid var(--accent-soft-2);
    background: linear-gradient(165deg, rgba(255, 255, 255, 0.92), rgba(255, 255, 255, 0.76));
    box-shadow: 0 20px 45px rgba(15, 23, 42, 0.08);
    padding: 20px 12px;
    backdrop-filter: blur(10px);
}

.main-layout {
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.main-stack {
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.hero-card,
.prize-card,
.mobile-progress-card {
    border-radius: 22px;
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.1);
}

.hero-card :deep(.n-card__content) {
    padding: 18px 20px;
    border: 1px solid var(--accent-soft-2);
    border-radius: 22px;
    background: linear-gradient(165deg, rgba(255, 255, 255, 0.94), rgba(255, 255, 255, 0.8));
}

.prize-card :deep(.n-card__content),
.mobile-progress-card :deep(.n-card__content) {
    padding: 14px 16px;
    border: 1px solid rgba(148, 163, 184, 0.22);
    border-radius: 22px;
    background: linear-gradient(175deg, rgba(255, 255, 255, 0.94), rgba(255, 255, 255, 0.8));
}

.amount-badge {
    border-radius: 14px;
    padding: 8px 12px;
    min-width: 88px;
    text-align: right;
    border: 1px solid var(--accent-soft-2);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.75), 0 6px 15px rgba(15, 23, 42, 0.08);
}

.prize-icon {
    width: 44px;
    height: 44px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 24px;
    border: 1px solid var(--accent-soft-2);
}

.ticket-card {
    position: relative;
    overflow: hidden;
    border-radius: 25px;
    border-width: 6px;
    padding: 12px;
    box-shadow: 0 18px 34px rgba(15, 23, 42, 0.15), 0 0 0 4px rgba(255, 255, 255, 0.48) inset;
}

.ticket-grid {
    display: grid;
    gap: 8px;
    border-radius: 14px;
    padding: 8px;
    background: linear-gradient(180deg, rgba(15, 23, 42, 0.05), rgba(15, 23, 42, 0.09));
}

.ticket-cell {
    display: flex;
    height: 96px;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.88);
    background: linear-gradient(170deg, rgba(255, 255, 255, 0.98), rgba(248, 250, 252, 0.92));
    text-align: center;
    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
}

.progress-charm {
    width: 76px;
    height: 328px;
    border-radius: 22px;
    border: 1px solid;
    background: linear-gradient(175deg, rgba(255, 255, 255, 0.92), rgba(255, 255, 255, 0.78));
    box-shadow: 0 14px 30px rgba(15, 23, 42, 0.14);
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    padding: 10px 8px;
    backdrop-filter: blur(8px);
}

.progress-track {
    position: relative;
    width: 12px;
    height: 170px;
    overflow: hidden;
    border-radius: 9999px;
    background: #dce3ed;
    box-shadow: inset 0 1px 4px rgba(15, 23, 42, 0.12);
}

.progress-fill {
    position: absolute;
    inset-inline: 0;
    bottom: 0;
    border-radius: 9999px;
    transition: height 0.28s ease-out;
}

.card-enter {
    animation: rise-up 0.5s ease-out both;
}

@keyframes rise-up {
    0% {
        opacity: 0;
        transform: translateY(10px);
    }
    100% {
        opacity: 1;
        transform: translateY(0);
    }
}

@media (min-width: 768px) {
    .main-layout {
        flex-direction: row;
        align-items: center;
        justify-content: center;
        gap: 10px;
    }

    .main-stack {
        width: 438px;
        flex: none;
    }

    .ticket-cell {
        height: 112px;
    }
}
</style>
