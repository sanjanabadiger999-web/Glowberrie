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
  const burgundyLink = /<link\b[^>]*href="[^"]*burgundy-champagne[^"]*\.css"[^>]*>\s*/gi;

  return {
    name: 'glowberrie-burgundy-css-last',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const links = html.match(burgundyLink);
        if (!links) return html;

        return html
          .replace(burgundyLink, '')
          .replace(/<\/head>/i, `${links[0].trim()}\n</head>`);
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
