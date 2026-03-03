import {createRouter, createWebHistory} from 'vue-router'
import ScratchCardPage from '../pages/ScratchCardPage.vue'

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes: [
        {
            path: '/',
            redirect: '/1'
        },
        {
            path: '/:id',
            name: 'scratch-card',
            component: ScratchCardPage
        },
        {
            path: '/:pathMatch(.*)*',
            redirect: '/1'
        }
    ]
})

export default router
