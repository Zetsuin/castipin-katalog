import { defineConfig } from 'vite';
import { resolve } from 'path';

function adminTrailingSlashPlugin() {
  const redirectAdmin = (req, res, next) => {
    const url = req.url || '';
    const [pathname, search] = url.split('?');
    if (pathname === '/admin') {
      res.statusCode = 302;
      res.setHeader('Location', search ? `/admin/?${search}` : '/admin/');
      res.end();
      return;
    }
    next();
  };

  return {
    name: 'admin-trailing-slash',
    configureServer(server) {
      server.middlewares.use(redirectAdmin);
    },
    configurePreviewServer(server) {
      server.middlewares.use(redirectAdmin);
    }
  };
}

export default defineConfig({
  plugins: [adminTrailingSlashPlugin()],
  server: {
    port: 5173,
    host: true,
    open: true
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        admin: resolve(__dirname, 'admin/index.html')
      }
    }
  }
});
