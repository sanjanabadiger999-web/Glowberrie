import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

function adminLoginRoute() {
  const rewriteAdmin = (req, _res, next) => {
    const path = (req.url || '').split('?')[0];
    if (path === '/admin' || path === '/admin/') {
      req.url = req.url.replace(/^\/admin\/?/, '/admin/index.html');
    }
    next();
  };

  return {
    name: 'glowberrie-admin-login-route',
    configureServer(server) {
      server.middlewares.use(rewriteAdmin);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewriteAdmin);
    },
  };
}

function burgundyCssLastInBuild() {
  const literalBurgundyLink = /<link\b[^>]*href="[^"]*burgundy-champagne[^"]*\.css"[^>]*>\s*/gi;

  return {
    name: 'glowberrie-burgundy-css-last',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        let linkPattern = literalBurgundyLink;

        // Vite rewrites the <link> to a hashed /assets/... file during the
        // build. Find that generated stylesheet by its burgundy theme tokens
        // and keep it last, exactly as the original design intended.
        const bundle = ctx && ctx.bundle;
        if (bundle) {
          const burgundyCss = Object.values(bundle).find((item) => {
            if (!item || item.type !== 'asset' || !/\.css$/i.test(item.fileName || '')) {
              return false;
            }
            const source = typeof item.source === 'string'
              ? item.source
              : Buffer.from(item.source || []).toString('utf8');
            return /--gb-burgundy\s*:/.test(source);
          });

          if (burgundyCss) {
            const href = '/' + burgundyCss.fileName.replace(/^\/+/, '');
            const escaped = href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            linkPattern = new RegExp('<link\\b[^>]*href="' + escaped + '"[^>]*>\\s*', 'gi');
          }
        }

        const links = html.match(linkPattern);
        if (!links) return html;

        return html
          .replace(linkPattern, '')
          .replace(/<\/head>/i, `${links[links.length - 1].trim()}\n</head>`);
      },
    },
  };
}

export default defineConfig({
  plugins: [adminLoginRoute(), burgundyCssLastInBuild()],
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
        login: fileURLToPath(new URL('./login.html', import.meta.url)),
        adminLogin: fileURLToPath(new URL('./admin/index.html', import.meta.url)),
        signup: fileURLToPath(new URL('./signup.html', import.meta.url)),
        home: fileURLToPath(new URL('./home.html', import.meta.url)),
        product: fileURLToPath(new URL('./product.html', import.meta.url)),
        cart: fileURLToPath(new URL('./cart.html', import.meta.url)),
        orders: fileURLToPath(new URL('./orders.html', import.meta.url)),
        profile: fileURLToPath(new URL('./profile.html', import.meta.url)),
        admin: fileURLToPath(new URL('./admin.html', import.meta.url)),
        privacy: fileURLToPath(new URL('./privacy-policy.html', import.meta.url)),
        terms: fileURLToPath(new URL('./terms-and-conditions.html', import.meta.url)),
      },
    },
  },
});
