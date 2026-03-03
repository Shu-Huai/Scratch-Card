<script setup lang="ts">
import {NConfigProvider, NGlobalStyle, dateZhCN, zhCN} from 'naive-ui'
</script>

<template>
    <n-config-provider :locale="zhCN" :date-locale="dateZhCN">
        <n-global-style/>
        <router-view/>
    </n-config-provider>
</template>
