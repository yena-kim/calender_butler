import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { copyFileSync, existsSync, mkdirSync } from 'fs';

// 커스텀 플러그인: 아이콘 파일들을 dist 폴더로 복사
function copyIconsPlugin() {
  return {
    name: 'copy-icons',
    writeBundle() {
      const iconsDir = 'dist/icons';
      if (!existsSync(iconsDir)) {
        mkdirSync(iconsDir, { recursive: true });
      }
      
      // 아이콘 파일들 복사
      const iconFiles = ['16.png', '48.png', '128.png'];
      iconFiles.forEach(file => {
        const src = `public/icons/${file}`;
        const dest = `dist/icons/${file}`;
        if (existsSync(src)) {
          copyFileSync(src, dest);
          console.log(`✅ Copied ${src} to ${dest}`);
        } else {
          console.warn(`⚠️  Icon file not found: ${src}`);
        }
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), copyIconsPlugin()],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'popup.html'),
        options: resolve(__dirname, 'options.html'),
        'content-script': resolve(__dirname, 'src/content/index.ts'),
        'service-worker': resolve(__dirname, 'src/background/index.ts'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: '[name].js',
        assetFileNames: '[name].[ext]',
        manualChunks: {
          react: ['react', 'react-dom'],
          chrono: ['chrono-node'],
          luxon: ['luxon']
        }
      },
    },
    minify: false, // 디버깅을 위해 minify 비활성화
    sourcemap: true // 소스맵 활성화
  },
}); 