import {readFileSync} from 'node:fs';

const publicRoster = JSON.parse(readFileSync(new URL('../src/public-data/exhibition-roster.json', import.meta.url), 'utf8'));
if (publicRoster.schemaVersion !== 1 || !Array.isArray(publicRoster.records)) {
  throw new Error('Public exhibition roster must use schema version 1 and contain a records array.');
}

const companyPaths = new Set();
for (const record of publicRoster.records) {
  if (
    typeof record?.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.id)
  ) {
    throw new Error('Public exhibition roster contains an invalid company route.');
  }
  const companyPath = `/${record.id}`;
  if (companyPaths.has(companyPath)) {
    throw new Error('Public exhibition roster contains a duplicate company route.');
  }
  companyPaths.add(companyPath);
}

export default {
  appType: 'mpa',
  plugins: [{
    name: 'known-company-route-fallback',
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
