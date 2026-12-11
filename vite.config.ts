import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

function inlineCss(): Plugin {
  return {
    name: 'inline-css',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const htmlAsset = bundle['index.html']
      if (!htmlAsset || htmlAsset.type !== 'asset') return;

      const cssAssets = Object.values(bundle).filter(
        asset => asset.type === 'asset' && asset.fileName.endsWith('.css'),
      );
      if (cssAssets.length === 0) return;

      let html = String(htmlAsset.source);
      for (const cssAsset of cssAssets) {
        if (cssAsset.type !== 'asset') continue;
        const css = String(cssAsset.source);
        html = html.replace(
          /<link rel="stylesheet" crossorigin href="[^"]+">/,
          `<style>${css}</style>`,
        );
        delete bundle[cssAsset.fileName];
      }
      htmlAsset.source = html;
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), inlineCss()],
})
