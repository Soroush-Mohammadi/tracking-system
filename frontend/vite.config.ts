import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, mode }) => {
    if (command === 'build' && process.env.VERCEL === '1') {
        const env = loadEnv(mode, process.cwd());

        for (const name of ['VITE_ORDERS_API_URL', 'VITE_TRACKING_API_URL']) {
            const url = env[name];
            if (url !== '/' && (!url?.startsWith('https://') || !URL.canParse(url))) {
                throw new Error(`${name} must be '/' or an HTTPS API URL for Vercel builds.`);
            }
        }
    }

    return {
        plugins: [react()],
        server: { port: 5173 },
    };
});