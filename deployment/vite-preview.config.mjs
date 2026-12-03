import {readFileSync} from 'node:fs';

const routeManifest = JSON.parse(readFileSync(new URL('./company-routes.json', import.meta.url), 'utf8'));
if (routeManifest.schemaVersion !== 1 || !Array.isArray(routeManifest.routes) || routeManifest.routes.length !== 238) {
  throw new Error('Private company route allowlist must contain exactly 238 routes.');
}

const companyPaths = new Set();
for (const route of routeManifest.routes) {
  if (
    typeof route.companyId !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(route.companyId) ||
    route.path !== `/${route.companyId}` || typeof route.companyName !== 'string' || !route.companyName.trim() ||
    companyPaths.has(route.path)
  ) {
    throw new Error('Private company route allowlist contains an invalid or duplicate route.');
  }
  companyPaths.add(route.path);
}

export default {
  appType: 'mpa',
  plugins: [{
    name: 'private-known-company-route-fallback',
    configurePreviewServer(server) {
      server.middlewares.use((request, _response, next) => {
        if (request.method !== 'GET' && request.method !== 'HEAD') return next();
        let requestedUrl;
        try {
          requestedUrl = new URL(request.url ?? '/', 'http://preview.invalid');
        } catch {
          return next();
        }
        if (!companyPaths.has(requestedUrl.pathname)) return next();
        request.url = `/index.html${requestedUrl.search}`;
        next();
      });
    },
  }],
};
