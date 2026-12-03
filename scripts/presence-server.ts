import {createServer, type IncomingMessage, type ServerResponse} from 'node:http';
import {pathToFileURL} from 'node:url';
import {isPresencePlayer, type PresencePlayer} from '../src/presence-contract.ts';

const HEARTBEAT_PATH = '/api/presence/heartbeat';
const LEAVE_PATH = '/api/presence/leave';
const DEFAULT_TTL_MS = 12000;
const MAX_BODY_BYTES = 2048;

type PresenceServerOptions = {now?: () => number; ttlMs?: number};
type StoredPresence = PresencePlayer & {lastSeen: number};
export type PresenceRequestHandler = (req: IncomingMessage, res: ServerResponse) => Promise<boolean>;

function respond(res: ServerResponse, status: number, payload?: unknown) {
  res.statusCode = status;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (payload === undefined) {
    res.end();
    return;
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const declaredSize = Number(req.headers['content-length'] ?? 0);
  if (declaredSize > MAX_BODY_BYTES) throw new RangeError('body too large');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += bytes.length;
    if (size > MAX_BODY_BYTES) throw new RangeError('body too large');
    chunks.push(bytes);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function createPresenceHandler({now=Date.now,ttlMs=DEFAULT_TTL_MS}:PresenceServerOptions={}):PresenceRequestHandler {
  const visitors = new Map<string, StoredPresence>();

  function prune(currentTime: number) {
    for (const [id, visitor] of visitors) {
      if (currentTime - visitor.lastSeen > ttlMs) visitors.delete(id);
    }
  }

  return async (req, res) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (path === '/healthz' && req.method === 'GET') {
      respond(res, 200, {status: 'ok'});
      return true;
    }
    if (path !== HEARTBEAT_PATH && path !== LEAVE_PATH) {
      return false;
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      respond(res, 405, {error: 'method not allowed'});
      return true;
    }
    if (req.headers['content-type']?.split(';', 1)[0] !== 'application/json') {
      respond(res, 415, {error: 'expected application/json'});
      return true;
    }

    let body: unknown;
    try {
      body = await readBody(req);
    } catch (error) {
      respond(res, error instanceof RangeError ? 413 : 400, {error: 'invalid request body'});
      return true;
    }

    if (path === LEAVE_PATH) {
      const id = typeof body === 'object' && body !== null ? (body as {id?: unknown}).id : undefined;
      const presence={id,venueId:'street',x:0,z:0,heading:0};
      if (!isPresencePlayer(presence)) {
        respond(res, 400, {error: 'invalid player id'});
        return true;
      }
      visitors.delete(presence.id);
      respond(res, 204);
      return true;
    }

    if (!isPresencePlayer(body)) {
      respond(res, 400, {error: 'invalid presence'});
      return true;
    }
    const player: PresencePlayer = {
      id: body.id,
      venueId: body.venueId,
      x: body.x,
      z: body.z,
      heading: body.heading,
    };
    const currentTime = now();
    prune(currentTime);
    visitors.set(player.id, {...player,lastSeen:currentTime});
    const players = [...visitors.values()]
      .filter(visitor => visitor.id !== player.id && visitor.venueId === player.venueId)
      .map(({id,venueId,x,z,heading}) => ({id,venueId,x,z,heading}));
    respond(res, 200, {players});
    return true;
  };
}

export function createPresenceServer(options:PresenceServerOptions={}) {
  const presenceHandler=createPresenceHandler(options);
  return createServer((req,res)=>{
    void presenceHandler(req,res).then(handled=>{
      if(!handled)respond(res,404,{error:'not found'});
    }).catch(()=>respond(res,500,{error:'presence service failed'}));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 4182);
  const host = process.env.HOST ?? '0.0.0.0';
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('PORT must be between 0 and 65535');
  const server = createPresenceServer();
  server.listen(port, host, () => console.log(`Presence service listening on ${host}:${port}`));
}
