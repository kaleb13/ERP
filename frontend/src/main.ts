import { createApp } from 'vue';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import './style.css';
import App from './App.vue';
import router from './router';
import AppButton from './components/AppButton.vue';
import BaseButton from './components/BaseButton.vue';

const app = createApp(App);
app.component('AppButton', AppButton);
app.component('BaseButton', BaseButton);
app.use(router).mount('#app');
