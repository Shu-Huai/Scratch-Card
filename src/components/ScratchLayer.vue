<script setup lang="ts">
import {nextTick, onBeforeUnmount, onMounted, ref, watch} from 'vue'

interface Point {
    x: number
    y: number
}

const props = withDefaults(
    defineProps<{
        text: string
        color: string
        threshold?: number
    }>(),
    {
        threshold: 0.58
    }
)

const emit = defineEmits<{
    progress: [ratio: number]
    complete: []
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const completed = ref(false)

let pointerDown = false
let context: CanvasRenderingContext2D | null = null
let lastPoint: Point | null = null
let moveCount = 0
let resizeTimer: ReturnType<typeof setTimeout> | null = null
let canvasDpr = 1

const brushRadius = 18
const sampleBaseStep = 8
const fullOpenRatio = 0.95

const drawCover = (width: number, height: number) => {
    if (!context) {
        return
    }

    context.clearRect(0, 0, width, height)

    context.fillStyle = props.color
    context.fillRect(0, 0, width, height)

    context.fillStyle = 'rgba(255, 255, 255, 0.14)'
    for (let x = -height; x < width + height; x += 26) {
        context.fillRect(x, 0, 12, height)
    }

    context.fillStyle = 'rgba(255, 255, 255, 0.92)'
    const fontSize = Math.max(16, Math.min(width * 0.085, 34))
    context.font = `700 ${fontSize}px "Noto Sans SC", "Segoe UI", sans-serif`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(props.text, width / 2, height / 2)
}

const updateProgress = () => {
    const canvas = canvasRef.value
    if (!canvas || !context || completed.value) {
        return
    }

    const {width, height} = canvas
    const imageData = context.getImageData(0, 0, width, height)
    const pixels = imageData.data

    const step = Math.max(1, Math.floor(canvasDpr * sampleBaseStep))
    let transparent = 0
    let sampled = 0

    for (let y = 0; y < height; y += step) {
        for (let x = 0; x < width; x += step) {
            const alpha = pixels[(y * width + x) * 4 + 3] ?? 0
            if (alpha < 45) {
                transparent += 1
            }
            sampled += 1
        }
    }

    const ratio = sampled === 0 ? 0 : transparent / sampled

    if (ratio >= props.threshold || ratio >= fullOpenRatio) {
        completed.value = true
        pointerDown = false
        emit('progress', 1)
        emit('complete')
        return
    }

    emit('progress', ratio)
}

const eraseAt = (x: number, y: number) => {
    if (!context) {
        return
    }

    context.save()
    context.globalCompositeOperation = 'destination-out'

    if (lastPoint) {
        context.lineWidth = brushRadius * 2
        context.lineCap = 'round'
        context.lineJoin = 'round'
        context.beginPath()
        context.moveTo(lastPoint.x, lastPoint.y)
        context.lineTo(x, y)
        context.stroke()
    }

    context.beginPath()
    context.arc(x, y, brushRadius, 0, Math.PI * 2)
    context.fill()

    context.restore()
    lastPoint = {x, y}
}

const pointerToLocal = (event: PointerEvent): Point | null => {
    const canvas = canvasRef.value
    if (!canvas) {
        return null
    }

    const rect = canvas.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top

    if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
        return null
    }

    const internalWidth = canvas.width / canvasDpr
    const internalHeight = canvas.height / canvasDpr
    const scaleX = rect.width > 0 ? internalWidth / rect.width : 1
    const scaleY = rect.height > 0 ? internalHeight / rect.height : 1

    return {x: x * scaleX, y: y * scaleY}
}

const handlePointerDown = (event: PointerEvent) => {
    if (completed.value) {
        return
    }

    const canvas = canvasRef.value
    const point = pointerToLocal(event)
    if (!canvas || !point) {
        return
    }

    pointerDown = true
    moveCount = 0
    lastPoint = null
    canvas.setPointerCapture(event.pointerId)
    eraseAt(point.x, point.y)
    updateProgress()
}

const handlePointerMove = (event: PointerEvent) => {
    if (!pointerDown || completed.value) {
        return
    }

    const point = pointerToLocal(event)
    if (!point) {
        return
    }

    eraseAt(point.x, point.y)
    moveCount += 1

    if (moveCount % 7 === 0) {
        updateProgress()
    }
}

const handlePointerEnd = (event: PointerEvent) => {
    const canvas = canvasRef.value

    if (canvas?.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId)
    }

    pointerDown = false
    lastPoint = null
    updateProgress()
}

const setupCanvas = () => {
    const canvas = canvasRef.value
    if (!canvas) {
        return
    }

    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) {
        return
    }

    canvasDpr = Math.max(1, window.devicePixelRatio || 1)
    canvas.width = Math.floor(rect.width * canvasDpr)
    canvas.height = Math.floor(rect.height * canvasDpr)

    context = canvas.getContext('2d')
    if (!context) {
        return
    }

    context.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0)
    drawCover(rect.width, rect.height)

    completed.value = false
    pointerDown = false
    lastPoint = null
    moveCount = 0
    emit('progress', 0)
}

const handleResize = () => {
    if (resizeTimer) {
        clearTimeout(resizeTimer)
    }

    resizeTimer = setTimeout(() => {
        setupCanvas()
    }, 180)
}

watch(
    () => [props.text, props.color, props.threshold] as const,
    async () => {
        await nextTick()
        setupCanvas()
    }
)

onMounted(async () => {
    await nextTick()
    setupCanvas()
    window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
    window.removeEventListener('resize', handleResize)
    if (resizeTimer) {
        clearTimeout(resizeTimer)
    }
})
</script>

<template>
    <canvas
        ref="canvasRef"
        class="absolute inset-0 h-full w-full touch-none rounded-xl transition-opacity duration-500"
        :class="completed ? 'pointer-events-none opacity-0' : 'opacity-100'"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="handlePointerEnd"
        @pointercancel="handlePointerEnd"
        @pointerleave="handlePointerEnd"
    />
</template>

