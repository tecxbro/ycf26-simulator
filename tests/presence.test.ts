import assert from 'node:assert/strict';
import {once} from 'node:events';
import {AddressInfo} from 'node:net';
import {test} from 'node:test';
import {Group} from 'three';
import {createPresenceClient,isPresenceTeleport,presenceEndpointForProtocol} from '../src/presence-client';
import {isPresencePlayer,type PresencePlayer,type PresenceVenue} from '../src/presence-contract';
import {animateRemotePlayers,remotePlayerName,syncRemotePlayers,type RemotePlayerVisual} from '../src/remote-players';
import {createPresenceServer} from '../scripts/presence-server.ts';

const firstId='11111111-1111-4111-8111-111111111111';
const secondId='22222222-2222-4222-8222-222222222222';
const thirdId='33333333-3333-4333-8333-333333333333';

test('standalone file URLs disable presence requests',()=>{
  assert.equal(presenceEndpointForProtocol('/__devin/port/4182/api/presence','file:'),undefined);
  assert.equal(presenceEndpointForProtocol('/__devin/port/4182/api/presence','https:'),'/__devin/port/4182/api/presence');
});

function player(id:string,venueId:PresenceVenue,x:number,z:number,heading=0):PresencePlayer{
  return {id,venueId,x,z,heading};
}

async function startPresenceServer(options:Parameters<typeof createPresenceServer>[0]={}){
  const server=createPresenceServer(options);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const {port}=server.address() as AddressInfo;
  return {server,endpoint:`http://127.0.0.1:${port}/api/presence`};
}

async function closeServer(server:ReturnType<typeof createPresenceServer>){
  if(!server.listening)return;
  server.closeAllConnections();
  await new Promise<void>(resolve=>server.close(()=>resolve()));
}

async function heartbeat(endpoint:string,presence:unknown){
  return fetch(`${endpoint}/heartbeat`,{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(presence),
  });
}

async function flushClient(){
  for(let i=0;i<4;i++)await new Promise(resolve=>setTimeout(resolve,0));
}

test('presence snapshots are anonymous, venue-scoped, and removed on leave',async()=>{
  const {server,endpoint}=await startPresenceServer();
  try{
    const first=await heartbeat(endpoint,{...player(firstId,'iron-works',4,6),displayName:'private name',profile:{company:'private company'},chat:'private message'});
    assert.equal(first.status,200);
    assert.deepEqual(await first.json(),{players:[]});

    const second=await heartbeat(endpoint,player(secondId,'iron-works',10,12,.5));
    const sameVenue=await second.json() as {players:PresencePlayer[]};
    assert.deepEqual(sameVenue.players,[player(firstId,'iron-works',4,6)]);
    assert.deepEqual(Object.keys(sameVenue.players[0]).sort(),['heading','id','venueId','x','z']);

    const street=await heartbeat(endpoint,player(thirdId,'street',4,6));
    assert.deepEqual(await street.json(),{players:[]});

    const leave=await fetch(`${endpoint}/leave`,{
      method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:firstId}),
    });
    assert.equal(leave.status,204);
    const afterLeave=await heartbeat(endpoint,player(secondId,'iron-works',10,12,.5));
    assert.deepEqual(await afterLeave.json(),{players:[]});
  }finally{await closeServer(server);}
});

test('stale visitors expire and malformed presence requests are rejected',async()=>{
  let currentTime=1000;
  const {server,endpoint}=await startPresenceServer({now:()=>currentTime,ttlMs:12000});
  try{
    await heartbeat(endpoint,player(firstId,'yc-560',0,3));
    currentTime+=12001;
    const active=await heartbeat(endpoint,player(secondId,'yc-560',1,3));
    assert.deepEqual(await active.json(),{players:[]});

    const invalid=await heartbeat(endpoint,{...player(thirdId,'yc-560',2,3),x:Number.NaN});
    assert.equal(invalid.status,400);
    const wrongType=await fetch(`${endpoint}/heartbeat`,{method:'POST',headers:{'content-type':'text/plain'},body:'{}'});
    assert.equal(wrongType.status,415);
    const wrongMethod=await fetch(`${endpoint}/heartbeat`);
    assert.equal(wrongMethod.status,405);
  }finally{await closeServer(server);}
});

test('clients use unique ephemeral IDs and publish teleports while filtering snapshots to their venue',async()=>{
  const requests:{url:string;init?:RequestInit}[]=[];
  const snapshots:PresencePlayer[][]=[];
  const client=createPresenceClient({
    endpoint:'/api/presence',playerId:firstId,intervalMs:60000,
    fetcher:async(input,init)=>{
      const url=String(input);requests.push({url,init});
      if(url.endsWith('/leave'))return new Response(null,{status:204});
      return Response.json({players:[
        player(secondId,'yc-580',20,30),
        player(firstId,'yc-580',40,50),
        player(thirdId,'street',3,5),
      ]});
    },
    onPlayers:players=>snapshots.push(players),
  });
  try{
    const initial={venueId:'yc-580' as const,x:1,z:2,heading:0};
    client.update(initial);
    await flushClient();
    assert.equal(requests.length,1);
    assert.deepEqual(snapshots.at(-1),[player(secondId,'yc-580',20,30)]);

    client.update({...initial,x:2});
    await flushClient();
    assert.equal(requests.length,1);
    client.update({...initial,x:20});
    await flushClient();
    assert.equal(requests.length,2);
    assert.equal(isPresenceTeleport(initial,{...initial,x:20}),true);
    assert.equal(isPresenceTeleport(initial,{...initial,x:3}),false);
  }finally{
    client.stop();
    await flushClient();
  }
  assert.equal(requests.at(-1)?.url,'/api/presence/leave');
  assert.equal(requests.at(-1)?.init?.keepalive,true);
});

test('each presence client creates a distinct ephemeral UUID without tab storage',async()=>{
  const ids:string[]=[];
  const createClient=()=>createPresenceClient({
    endpoint:'/api/presence',intervalMs:60000,
    fetcher:async(input,init)=>{
      if(String(input).endsWith('/leave'))return new Response(null,{status:204});
      const body=JSON.parse(String(init?.body)) as {id?:unknown};
      ids.push(String(body.id));
      return Response.json({players:[]});
    },
    onPlayers:()=>{},
  });
  const clients=[createClient(),createClient()];
  try{
    clients.forEach(client=>client.update({venueId:'street',x:0,z:0,heading:0}));
    await flushClient();
    assert.equal(ids.length,2);
    assert.notEqual(ids[0],ids[1]);
    assert.ok(isPresencePlayer({id:ids[0],venueId:'street',x:0,z:0,heading:0}));
    assert.ok(isPresencePlayer({id:ids[1],venueId:'street',x:0,z:0,heading:0}));
    clients[0].update({venueId:'street',x:20,z:0,heading:0});
    await flushClient();
    assert.equal(ids.length,3);
    assert.equal(ids[0],ids[2]);
  }finally{
    clients.forEach(client=>client.stop());
    await flushClient();
  }
});

test('client times out stalled heartbeats, clears stale peers after sustained failure, recovers, and clears on stop',async()=>{
  const snapshots:PresencePlayer[][]=[];
  let mode:'online'|'offline'='online';
  let heartbeatRequests=0;
  let timedOutRequests=0;
  const client=createPresenceClient({
    endpoint:'/api/presence',playerId:firstId,intervalMs:60000,requestTimeoutMs:20,failureClearThreshold:2,
    fetcher:(input,init)=>{
      const url=String(input);
      if(url.endsWith('/leave'))return Promise.resolve(new Response(null,{status:204}));
      heartbeatRequests++;
      if(mode==='offline')return new Promise<Response>((_,reject)=>{
        const signal=init?.signal;
        const abort=()=>{timedOutRequests++;reject(new Error('aborted'));};
        if(signal?.aborted)abort();
        else signal?.addEventListener('abort',abort,{once:true});
      });
      return Promise.resolve(Response.json({players:[player(secondId,'street',4,5)]}));
    },
    onPlayers:players=>snapshots.push(players),
  });
  const waitFor=async(predicate:()=>boolean)=>{
    const deadline=Date.now()+1000;
    while(!predicate()&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,1));
    assert.equal(predicate(),true);
  };
  try{
    client.update({venueId:'street',x:0,z:0,heading:0});
    await waitFor(()=>snapshots.length===1);
    assert.deepEqual(snapshots.at(-1),[player(secondId,'street',4,5)]);

    mode='offline';
    client.update({venueId:'street',x:20,z:0,heading:0});
    await waitFor(()=>timedOutRequests===1);
    assert.equal(heartbeatRequests,2);
    assert.deepEqual(snapshots.at(-1),[player(secondId,'street',4,5)]);

    client.update({venueId:'street',x:40,z:0,heading:0});
    await waitFor(()=>timedOutRequests===2&&snapshots.at(-1)?.length===0);

    mode='online';
    client.update({venueId:'street',x:60,z:0,heading:0});
    await waitFor(()=>snapshots.at(-1)?.length===1);
  }finally{
    client.stop();
    await flushClient();
  }
  assert.deepEqual(snapshots.at(-1),[]);
});

test('remote avatar snapshots snap to positions and remain hidden outside their venue',()=>{
  const root=new Group();
  const visuals=new Map<string,RemotePlayerVisual>();
  const createAvatar=()=>new Group();
  const floor=(visitor:PresencePlayer)=>visitor.venueId==='yc-560'?3:0;
  const ironWorks=player(firstId,'iron-works',12,8,.25);
  const yc560=player(secondId,'yc-560',1,777,1.25);

  syncRemotePlayers(root,visuals,[ironWorks,yc560],'iron-works',createAvatar,floor);
  assert.equal(root.children.length,2);
  assert.equal(visuals.get(firstId)?.object.visible,true);
  assert.equal(visuals.get(secondId)?.object.visible,false);

  const teleported=player(firstId,'iron-works',96,-8,-.5);
  syncRemotePlayers(root,visuals,[teleported,yc560],'iron-works',createAvatar,floor);
  const avatar=visuals.get(firstId)!.object;
  assert.equal(avatar.position.x,96);
  assert.equal(avatar.position.y,0);
  assert.equal(avatar.rotation.y,-.5);

  syncRemotePlayers(root,visuals,[teleported,yc560],'yc-560',createAvatar,floor);
  assert.equal(avatar.visible,false);
  const otherVenue=visuals.get(secondId)!.object;
  assert.equal(otherVenue.visible,true);
  assert.equal(otherVenue.position.y,3);

  syncRemotePlayers(root,visuals,[yc560],'yc-560',createAvatar,floor);
  assert.equal(visuals.has(firstId),false);
  assert.equal(root.children.length,1);
});

test('remote players keep a name and animate short movements between updates',()=>{
  const root=new Group();
  const visuals=new Map<string,RemotePlayerVisual>();
  const names:string[]=[];
  const createAvatar=(name:string)=>{
    names.push(name);
    const avatar=new Group();
    avatar.userData.legs=[new Group(),new Group()];
    return avatar;
  };
  const floor=()=>0;
  syncRemotePlayers(root,visuals,[player(firstId,'street',0,0)],'street',createAvatar,floor);
  syncRemotePlayers(root,visuals,[player(firstId,'street',2,0)],'street',createAvatar,floor);
  const avatar=visuals.get(firstId)!.object;
  assert.deepEqual(names,[remotePlayerName(firstId)]);
  assert.equal(avatar.position.x,0);
  animateRemotePlayers(visuals,.1,.1,floor,false);
  assert.ok(avatar.position.x>0&&avatar.position.x<2);
  assert.notEqual(avatar.userData.legs[0].rotation.x,0);
});
