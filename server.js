"use strict";
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {WebSocketServer,WebSocket}=require('ws');
const ROOT=__dirname,PORT=Number(process.env.PORT||3000),rooms=new Map(),sessions=new Map();
const MAX=4;
const cues93=new Set(["axe", "bat", "cross", "fuel", "gate", "glass", "hammer", "hurt", "inner", "katana", "knife", "lighter", "lunge", "outer", "paneHit", "pistol", "pry", "shards", "shotgun", "smg", "start", "treeFall", "window", "woodHit"]);
// Todas las acciones llegan a este proceso por el bucle de eventos de Node.
// Se aceptan en orden de recepción del servidor, con condición de valor anterior.
const ALLOWED_PATHS=new Set(['hospital','ds','loot','searched','homes','police','shopLoot','parkingBins','dropped','fires','cars','burned','treeHits','station','parking','shop','throwables']);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function at(root,path){let node=root;for(const key of path){if(!node||typeof node!=='object'||!own(node,key))return undefined;node=node[key]}return node}
function commitPatch(room,patch){
 const path=patch?.path;
 if(!Array.isArray(path)||path.length<1||path.length>9||!ALLOWED_PATHS.has(path[0]))return {ok:false,reason:'Ruta inválida'};
 for(const key of path)if(!(typeof key==='string'&&key.length<=64&&key!=='__proto__'&&key!=='prototype'&&key!=='constructor'||Number.isInteger(key)&&key>=0&&key<100000))return {ok:false,reason:'Ruta inválida'};
 let parent=room.world;
 for(let i=0;i<path.length-1;i++){
  if(!parent||typeof parent!=='object'||!own(parent,path[i]))return {ok:false,reason:'Elemento inexistente'};
  parent=parent[path[i]];
 }
 if(!parent||typeof parent!=='object')return {ok:false,reason:'Elemento inexistente'};
 const last=path[path.length-1],current=own(parent,last)?parent[last]:null;
 if(!eq(current,patch.before))return {ok:false,reason:'Otro jugador modificó este objeto primero',value:current};
 if(JSON.stringify(patch.after).length>180000)return {ok:false,reason:'Acción demasiado grande'};
 if(patch.after===null&&Array.isArray(parent)&&Number.isInteger(last))parent.splice(last,1);
 else parent[last]=patch.after;
 return {ok:true};
}
const send=(ws,m)=>{if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(m))};
const all=(room,msg)=>{for(const p of room.players.values())send(p.ws,msg)};
const publicPlayers=room=>[...room.players.values()].map(p=>({id:p.id,name:p.name,skin:p.skin,vw:p.vw,vh:p.vh,x:p.x,y:p.y,in:p.in,home:p.home,seat:p.seat,car:p.car,facing:p.facing,stride:p.stride,coopItem:p.coopItem??null,weaponAngle:p.weaponAngle??0,flashlightOn:!!p.flashlightOn,hose:p.hose??null,hospitalMode:!!p.hospitalMode}));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.txt':'text/plain; charset=utf-8'};
const httpServer=http.createServer((req,res)=>{
 let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400);return res.end()}
 if(pathname==='/health'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({ok:true,rooms:rooms.size}))}
 if(pathname==='/'||pathname.endsWith('/'))pathname+='index.html';
 const f=path.resolve(ROOT,'.'+pathname);
 if(!f.startsWith(ROOT+path.sep)||/(?:^|\/)(?:node_modules|\.git)(?:\/|$)/.test(f)||['server.js','package.json','package-lock.json'].includes(path.basename(f))){res.writeHead(403);return res.end()}
 fs.stat(f,(err,stat)=>{if(err||!stat.isFile()){res.writeHead(404);return res.end('No encontrado')}
 res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});fs.createReadStream(f).pipe(res)});
});
const wss=new WebSocketServer({server:httpServer,path:'/coop',perMessageDeflate:{threshold:1024,serverNoContextTakeover:true,clientNoContextTakeover:true,zlibDeflateOptions:{level:2}},maxPayload:2*1024*1024});
function newCode(){let c;do{c=crypto.randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(c));return c}
function close(room,why='El anfitrión cerró la partida'){
 all(room,{type:'closed',reason:why});rooms.delete(room.code);
 for(const p of room.players.values()){sessions.delete(p.ws);try{p.ws.close()}catch{}}
}
function notify(room){all(room,{type:'players',hostId:room.host,players:publicPlayers(room)})}
function disconnect(ws){const p=sessions.get(ws);if(!p)return;sessions.delete(ws);const room=rooms.get(p.room);if(!room)return;
 if(room.host===p.id)return close(room,'El anfitrión se desconectó; la sala se cerró');
 room.players.delete(p.id);delete room.seats[p.id];all(room,{type:'seats',seats:room.seats});notify(room)
}
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function join(ws,room,name){const id=crypto.randomUUID();const used=new Set([...room.players.values()].map(q=>q.skin));const skin=[0,1,2,3].find(i=>!used.has(i));const p={id,skin,ws,room:room.code,name:String(name||'Jugador').slice(0,20).replace(/[<>]/g,''),x:0,y:0,in:false,hospitalMode:false,home:0,seat:null,car:null,facing:'S',stride:0,coopItem:null,weaponAngle:0,flashlightOn:false};
 room.players.set(id,p);sessions.set(ws,p);
 send(ws,{type:'joined',id,host:room.host===id||!room.host,hostId:room.host||id,code:room.code,players:publicPlayers(room),world:room.world,seats:room.seats,revision:room.revision});notify(room);return p
}
// Botín con arbitraje único del servidor: primera solicitud válida gana.
// Las pertenencias (inventario) no forman parte del estado compartido.
function lootTarget(world,source){
 if(!world||!source||typeof source!=='object')return null;
 const i=source.index,h=source.home;
 if(!Number.isInteger(i)||i<0||i>500)return null;
 if(source.type==='home'){
  if(!Number.isInteger(h)||h<0||h>500)return null;
  return world.homes?.[h]?.loot?.[i]??null;
 }
 if(source.type==='police'||source.type==='armory')return world.police?.loot?.[i]??null;
 if(source.type==='shop')return world.shopLoot?.[i]??null;
 if(source.type==='bin')return world.parkingBins?.[i]??null;
 if(source.type==='hospital')return world.hospital?.storage?.[i]??null;
 // Prevent two co-op players from extracting the same farm stock twice.
 if(source.type==='farm'&&['barn','storage'].includes(source.kind)&&i<3)
  return world.agricultural?.buildings?.[source.kind]?.loot?.[i]??null;
 return null;
}
function depositFarmItem(room,p,m){
 const source=m.source,id=Number(m.id),qty=Number(m.qty),requestId=String(m.requestId||'').slice(0,64);
 const respond=(ok,reason)=>send(p.ws,{type:'farm-deposit-result',requestId,ok,reason});
 if(!source||source.type!=='farm'||source.kind!=='storage'||![0,1].includes(source.index)||
    !Number.isInteger(id)||id<0||id>100||qty!==1){respond(false,'Solicitud inválida');return;}
 p.farmDepositRequests??=new Set();
 if(p.farmDepositRequests.has(requestId)){respond(false,'Solicitud duplicada');return;}
 p.farmDepositRequests.add(requestId);
 if(p.farmDepositRequests.size>300)p.farmDepositRequests.clear();
 const contents=lootTarget(room.world,source);
 if(!Array.isArray(contents)){respond(false,'Armario no disponible');return;}
 if([27,28].includes(id)){respond(false,'No se admiten llaves');return;}
 const entry=contents.find(e=>e&&e.id===id);
 if(entry)entry.qty=Math.min(9999,(entry.qty||0)+1);
 else contents.push({id,qty:1});
 room.revision++;
 all(room,{type:'loot-updated',source,contents,revision:room.revision});
 respond(true);
}
function takeLoot(room,p,m){
 const source=m.source,contents=lootTarget(room.world,source),index=m.index;
 if(!Array.isArray(contents)||!Number.isInteger(index)||index<0||index>=contents.length){
  send(p.ws,{type:'loot-result',requestId:m.requestId,source,ok:false,reason:'Ya no está disponible'});return;
 }
 const armory=source.type==='armory';
 const entry=armory?{id:contents[index],slot:index}:contents[index];
 if(entry==null||entry.id==null&&armory||!eq(entry,m.expected)){
  send(p.ws,{type:'loot-result',requestId:m.requestId,source,ok:false,reason:'Ya no está disponible'});
  all(room,{type:'loot-updated',source,contents,revision:room.revision});return;
 }
 const id=typeof entry==='number'?entry:entry.id;
 if(!Number.isInteger(id)||id<0||id>100)return;
 if(armory)contents[index]=null;else contents.splice(index,1);
 if(source.type==='home'&&!contents.length){
  const h=room.world.homes[source.home];if(h?.searched)h.searched[source.index]=true;
 }
 room.revision++;
 all(room,{type:'loot-updated',source,contents,revision:room.revision});
 send(p.ws,{type:'loot-result',requestId:m.requestId,source,ok:true,entry,revision:room.revision});
}
function takeAllLoot(room,p,m){
 const source=m.source,contents=lootTarget(room.world,source);
 if(!Array.isArray(contents)||!contents.length){send(p.ws,{type:'loot-result',requestId:m.requestId,source,ok:false,reason:'Ya no está disponible'});return}
 const armory=source.type==='armory';
 const entries=armory?contents.map((id,slot)=>id==null?null:{id,slot}).filter(Boolean):contents.slice();
 if(!entries.length){send(p.ws,{type:'loot-result',requestId:m.requestId,source,ok:false,reason:'Ya no está disponible'});return}
 if(armory)contents.fill(null);else contents.splice(0,contents.length);
 if(source.type==='home'){const h=room.world.homes[source.home];if(h?.searched)h.searched[source.index]=true}
 room.revision++;
 all(room,{type:'loot-updated',source,contents,revision:room.revision});
 send(p.ws,{type:'loot-result',requestId:m.requestId,source,ok:true,entries,revision:room.revision});
}

// Hospital v0.84: botín interior y equipos destructibles compartidos.
// Soltar pilas enteras: una petición atómica por persona y validación por
// orden de recepción. El servidor inserta el objeto una sola vez en el mundo.

function roomDrops(world,inside,home,hospital=false){
 if(!world)return null;
 if(inside&&hospital)return world.hospital?.dropped??null;
 if(inside)return world.homes?.[home]?.dropped??null;
 return world.dropped??(world.dropped=[]);
}
// A host snapshot is not allowed to erase a newly approved dropped item.
function mergeRecentDrops(room,world){
 const now=Date.now();
 for(const [id,entry] of room.recentDrops||[]){
  if(now-entry.at>20000){room.recentDrops.delete(id);continue}
  const items=roomDrops(world,entry.item.in,entry.item.home,entry.item.hospital);
  if(Array.isArray(items)&&!items.some(d=>d.dropId===id))items.push({...entry.item});
 }
}
function claimFloorDrop(room,p,m){
 const id=String(m.dropId||'').slice(0,160);
 if(!id||!room.world)return;
 const list=roomDrops(room.world,p.in,p.home,p.hospitalMode);
 if(!Array.isArray(list))return;
 const index=list.findIndex(d=>d.dropId===id);
 if(index<0)return;
 const item=list[index];
 if(item.in!==p.in||item.in&&!!item.hospital!==!!p.hospitalMode||item.in&&!p.hospitalMode&&item.home!==p.home||Math.hypot(item.x-p.x,item.y-p.y)>110)return;
 list.splice(index,1);room.recentDrops?.delete(id);room.revision++;
 all(room,{type:'floor-drop-claimed',dropId:id,claimant:p.id,item,revision:room.revision});
}
function inventoryStackDrop(room,p,m){
 const requestId=String(m.requestId||'').slice(0,80);
 if(!room.world||!requestId||!Array.isArray(m.drops)||!m.drops.length||m.drops.length>150)return;
 p.stackRequests??=new Set();
 if(p.stackRequests.has(requestId))return;
 const validated=[];
 for(const entry of m.drops){
  const id=Number(entry?.id),qty=Number(entry?.qty);
  if(!Number.isInteger(id)||id<0||id>100||!Number.isInteger(qty)||qty<1||qty>9999)return;
  const item={id,qty,x:p.x,y:p.y,in:p.in,home:p.home,hospital:p.hospitalMode};
  if(typeof entry.keyFor==='string'&&entry.keyFor.length<=80)item.keyFor=entry.keyFor;
  if(Number.isInteger(entry.gateFor)&&entry.gateFor>=0&&entry.gateFor<=300)item.gateFor=entry.gateFor;
  validated.push(item);
 }
 p.stackRequests.add(requestId);
 if(p.stackRequests.size>100)p.stackRequests.delete(p.stackRequests.values().next().value);
 const hospital=p.in&&p.hospitalMode;
 const target=hospital?(room.world.hospital?.dropped??[]):p.in?(room.world.homes?.[p.home]?.dropped??[]):(room.world.dropped??=[]);
 if(hospital&&room.world.hospital)room.world.hospital.dropped=target;
 else if(p.in&&room.world.homes?.[p.home])room.world.homes[p.home].dropped=target;
 if(!Array.isArray(target))return;
 for(const [i,item] of validated.entries()){
  const dropped={...item,dropId:p.id+':'+requestId+':'+i};
  target.push(dropped);validated[i]=dropped;
  room.recentDrops??=new Map();room.recentDrops.set(dropped.dropId,{at:Date.now(),item:dropped});
 }
 room.revision++;
 all(room,{type:'inventory-stack-dropped',from:p.id,requestId,drops:validated,hospital,revision:room.revision});
 send(p.ws,{type:'inventory-stack-drop-result',requestId,ok:true});
}

// Aparatos del hospital: orden único de recepción, dos golpes, un único botín.
const HOSPITAL_APPLIANCES_84=[[477,816],[477,796],[475,856],[477,493],[477,474],[475,533],[1056,493],[1062,474],[1050,532],[1056,816],[1062,796],[1050,856],[1000,224],[1122,234],[745,1174],[803,1175]];
const H85_APPLIANCE_MATERIALS=[[40,42,43],[37,43,44],[40,42,43],[40,42,43],[37,43,44],[40,42,43],[40,42,43],[37,43,44],[40,42,43],[40,42,43],[37,43,44],[40,42,43],[37,42,44],[37,43,44],[37,43,44],[40,42,43]];
const H85_APPLIANCE_DROPS=[[477.0,983],[477.0,983],[475.0,983],[477.0,675],[477.0,675],[475.0,675],[1056.0,676],[1062.0,676],[1049.5,676],[1056.0,985],[1062.0,985],[1049.5,985],[1010,376],[1122.5,376],[944,1276],[944,1276]];

function hospitalApplianceHit(room,p,m){
 const i=Number(m.index),world=room.world,h=world?.hospital;
 if(!h||h.interiorVersion!==86||!p.in||!p.hospitalMode||!Number.isInteger(i)||i<0||i>=h.appliances.length||i>=HOSPITAL_APPLIANCES_84.length)return;
 const [x,y]=HOSPITAL_APPLIANCES_84[i];
 const weapon=Number(m.weapon);
 if(!Number.isInteger(weapon)||![0,1,2,3,4,5,6,22,30].includes(weapon))return;
 const reach=[4,5,6].includes(weapon)?580:190;
 if(Math.hypot(p.x-x,p.y-y)>reach)return;
 const hits=h.appliances[i]||0;
 if(hits>=2)return;
 h.appliances[i]=hits+1;
 const drops=[];
 if(h.appliances[i]===2){
  const ids=H85_APPLIANCE_MATERIALS[i];
  const floor=H85_APPLIANCE_DROPS[i];
  for(let j=0;j<3;j++){
   const item={id:ids[j],qty:1,x:floor[0]+(j-1)*12,y:floor[1]+(j%2)*9,in:true,hospital:true,dropId:'hosp85:'+i+':'+j,salvageId:'hospital-85-'+i+'-'+j};
   drops.push(item);(h.dropped??=[]).push(item);
  }
 }
 room.revision++;
 all(room,{type:'hospital-appliance-update',index:i,hits:h.appliances[i],weapon,by:p.id,ok:true,drops,revision:room.revision});
}

function seatOccupied(room,car){return Object.values(room.seats).filter(x=>x.car===car).map(x=>x.seat)}
function seatChange(room,p,m){
 if(m.car===null){
  const prior=room.seats[p.id];
  if(prior?.seat==='driver'){
   const car=room.world?.cars?.find(c=>String(c.id)===prior.car);
   if(car){car.speed=0;all(room,{type:'vehicle',car:prior.car,state:{x:car.x,y:car.y,angle:car.angle,in:!!car.in,home:car.home??null,speed:0,fuel:car.fuel,condition:car.condition,motor:!!car.motor,unlocked:!!car.unlocked,siren:!!car.siren}})}
  }
  delete room.seats[p.id];p.seat=null;p.car=null;all(room,{type:'seats',seats:room.seats});notify(room);return}
 if(p.seat||p.car)return;
 const car=String(m.car||'').slice(0,80);if(!car)return;
 const carObj=room.world?.cars?.find(c=>String(c.id)===car);
 if(!carObj||!!carObj.in!==!!p.in||(carObj.in&&carObj.home!==p.home)||Math.hypot((carObj.x||0)-p.x,(carObj.y||0)-p.y)>260){send(p.ws,{type:'notice',message:'Acercate al vehículo para subir'});return}
 // El primer conductor puede desbloquearlo con su propia llave; el servidor
 // actualiza el vehículo de TODOS, incluso si quien lo abrió es invitado.
 const existingDriver=Object.values(room.seats).some(entry=>entry.car===car&&entry.seat==='driver');
 if(!existingDriver&&!carObj.unlocked){
  if(!m.hasKey){send(p.ws,{type:'notice',message:'Necesitás la llave de este vehículo'});return}
  carObj.unlocked=true;room.revision++;
  all(room,{type:'vehicle-unlocked',car,revision:room.revision});
  send(p.ws,{type:'car-key-consumed',car});
 }
 const taken=seatOccupied(room,car);const options=['driver','passenger1','passenger2','passenger3'];const seat=options.find(x=>!taken.includes(x));
 if(!seat){send(p.ws,{type:'notice',message:'Todos los asientos están ocupados'});return}
 room.seats[p.id]={car,seat};p.seat=seat;p.car=car;all(room,{type:'seats',seats:room.seats});all(room,{type:'vehicle',car,state:{x:carObj.x,y:carObj.y,angle:carObj.angle,in:!!carObj.in,home:carObj.home??null,speed:carObj.speed||0,fuel:carObj.fuel,condition:carObj.condition,motor:!!carObj.motor,unlocked:!!carObj.unlocked,siren:!!carObj.siren}});notify(room)
}

// Una mochila es un objeto mundial único. Node procesa solicitudes de forma secuencial.
function dropBackpack(room,p,m){
 if(!room.world||!m.inventory||typeof m.inventory!=='object')return;
 const inventory=m.inventory;
 const items={};
 for(const [key,value] of Object.entries(inventory.items||{})){
  const id=Number(key),qty=Number(value);
  if(Number.isInteger(id)&&id>=0&&id<48&&Number.isInteger(qty)&&qty>0)items[id]=Math.min(9999,qty);
 }
 const keys=x=>Array.isArray(x)?x.filter(v=>typeof v==='string'||Number.isInteger(v)).slice(0,200):[];
 const mag={};for(const id of [4,5,6])mag[id]=Math.max(0,Math.min(100,Math.floor(Number(inventory.magazines?.[id])||0)));
 const bag={kind:'backpack',bagId:crypto.randomUUID(),owner:p.name,inventory:{items,magazines:mag,carKeys:keys(inventory.carKeys),gateKeys:keys(inventory.gateKeys),toolWear:Object.fromEntries(Object.entries(inventory.toolWear||{}).filter(([k,v])=>Number.isInteger(Number(k))&&Number(k)>=0&&Number(k)<48&&Number.isFinite(Number(v))).map(([k,v])=>[k,Math.max(0,Math.min(100,Number(v)))]))},x:p.x,y:p.y,in:p.in,home:p.home};
 room.world.deathBags??=[];
 room.world.deathBags.push(bag);
 room.revision++;
 all(room,{type:'bag-added',bag,revision:room.revision});
}
function claimBackpack(room,p,m){
 const arr=room.world?.deathBags;if(!Array.isArray(arr))return;
 const i=arr.findIndex(d=>d.kind==='backpack'&&d.bagId===m.bagId);
 if(i<0)return;
 const bag=arr[i];
 if(!!bag.in!==p.in||(bag.in&&bag.home!==p.home)||Math.hypot(bag.x-p.x,bag.y-p.y)>115)return;
 arr.splice(i,1);
 room.revision++;
 all(room,{type:'bag-claimed',bagId:bag.bagId,bag,claimant:p.id,revision:room.revision});
}
wss.on('connection',ws=>{
 ws.isAlive=true;ws.on('pong',()=>{ws.isAlive=true});
 ws.on('message',raw=>{let m;try{m=JSON.parse(String(raw))}catch{return}
 let p=sessions.get(ws);
 if(!p){
  if(m.type==='create'){const room={code:newCode(),host:null,world:null,players:new Map(),seats:{},lastWorld:0,revision:0};rooms.set(room.code,room);p=join(ws,room,m.name);room.host=p.id;send(ws,{type:'host'});return}
  if(m.type==='join'){const room=rooms.get(String(m.code||'').trim().toUpperCase());if(!room)return send(ws,{type:'error',message:'No se encontró la sala'});if(room.players.size>=MAX)return send(ws,{type:'error',message:'La sala está completa'});if(!room.world)return send(ws,{type:'error',message:'La partida todavía no está lista'});join(ws,room,m.name);return}
  return;
 }
 const room=rooms.get(p.room);if(!room)return;
 if(m.type==='world'&&room.host===p.id){
  if(Date.now()-room.lastWorld<210)return;
  if(!m.world||typeof m.world!=='object')return;
  // No aceptar una imagen anterior a la última transacción aprobada.
  if(Number(m.revision||0)<room.revision){send(p.ws,{type:'resync',revision:room.revision,world:room.world});return}
  room.lastWorld=Date.now();
   if(m.world.hospital){
    const prior=room.world?.hospital;
    // Al entrar por primera vez se acepta la semilla creada por el anfitrión.
    // Después, el servidor mantiene la autoridad sobre botín y equipos para
    // evitar que un snapshot antiguo vuelva a crear objetos retirados.
    if(prior?.interiorVersion===86&&prior.lootSeeded){
     for(const field of ['storage','appliances','dropped','lootSeeded','interiorVersion'])
      if(prior[field]!==undefined)m.world.hospital[field]=structuredClone(prior[field]);
    }
   }
   // Farm furniture pickup is authoritative. Reject stale host snapshots
   // that would restore items claimed by a guest between world updates.
   if(room.world?.agricultural?.buildings&&m.world.agricultural?.buildings){
    for(const kind of ['barn','storage']){
     const prior=room.world.agricultural.buildings[kind];
     const fresh=m.world.agricultural.buildings[kind];
     if(prior&&fresh&&Array.isArray(prior.loot))fresh.loot=structuredClone(prior.loot);
    }
   }
   mergeRecentDrops(room,m.world);
   // Los adelantos al levantarse son autoritativos y nunca se revierten por un snapshot atrasado.
   if(room.world) m.world.sleepNightBonus=Math.max(Number(m.world.sleepNightBonus)||0,Number(room.world.sleepNightBonus)||0);
   if(room.world?.cars&&m.world?.cars){for(const previous of room.world.cars){const fresh=m.world.cars.find(c=>String(c.id)===String(previous.id));if(fresh){
  const guestDriver=[...room.players.values()].find(q=>q.id!==room.host&&room.seats[q.id]?.car===String(previous.id)&&room.seats[q.id]?.seat==='driver');
  if(guestDriver){for(const key of ['x','y','angle','in','home','speed','fuel','condition','motor','siren','unlocked'])fresh[key]=previous[key]}
  fresh.unlocked=!!(fresh.unlocked||previous.unlocked);if(previous.coopRefueledAt&&Date.now()-previous.coopRefueledAt<3000){fresh.fuel=Math.max(Number(fresh.fuel)||0,Number(previous.fuel)||0);fresh.coopRefueledAt=previous.coopRefueledAt;}if(Object.values(room.seats).some(v=>v.car===String(previous.id)&&v.seat==='driver')){Object.assign(fresh,{x:previous.x,y:previous.y,angle:previous.angle,speed:previous.speed,fuel:previous.fuel,condition:previous.condition,motor:!!previous.motor,siren:!!previous.siren});}}}}room.world=m.world;
  for(const q of room.players.values())if(q.id!==p.id&&q.ws.bufferedAmount<65536)send(q.ws,{type:'world',world:m.world});
 }else if(m.type==='sleep-start'){
  // Registrar el inicio en el servidor evita duplicaciones de adelanto por reintentos.
  if(room.world&&p.in&&!p.seat)p.sleepStartedAt=Date.now();
 }else if(m.type==='sleep-finished'){
  if(!room.world||!Number.isFinite(p.sleepStartedAt))return;
  const elapsed=Math.max(0,(Date.now()-p.sleepStartedAt)/1000);
  p.sleepStartedAt=null;
  const requested=Number(m.bonusSeconds);
  if(!Number.isFinite(requested)||requested<=0)return;
  // Sólo se cuenta hasta tres segundos de adelanto por segundo realmente acostado.
  const bonus=clamp(requested,0,Math.min(elapsed*3+0.5,10800));
  if(bonus<=0)return;
  room.world.sleepNightBonus=(Number(room.world.sleepNightBonus)||0)+bonus;
  all(room,{type:'sleep-time',sleepNightBonus:room.world.sleepNightBonus,by:p.id});
 }else if(m.type==='motion'&&room.host===p.id){
  if(!Array.isArray(m.rows)||m.rows.length>8000)return;
  const rows=m.rows.filter(r=>Array.isArray(r)&&r.length===7&&typeof r[0]==='string'&&r[0].length<80&&r.slice(1).every(Number.isFinite));
  const doors=Number(m.revision)===room.revision&&Array.isArray(m.doors)?m.doors.slice(0,60).filter(d=>Array.isArray(d)&&d.length===5&&d.every(Number.isInteger)&&d[0]>=0&&d[1]>=0&&d[1]<12):[];
  if(rows.length||doors.length)for(const guest of room.players.values())if(guest!==p&&guest.ws.bufferedAmount<65536)send(guest.ws,{type:'motion',rows,doors,revision:room.revision});
 }else if(m.type==='zombie-frame'&&room.host===p.id){
  if(!m.hospital||!Array.isArray(m.zombies)||m.zombies.length>150)return;
  const valid=m.zombies.filter(z=>Array.isArray(z)&&z.length===5&&typeof z[0]==='string'&&z.slice(1).every(Number.isFinite));
  const payload={type:'zombie-frame',hospital:true,zombies:valid};
  for(const guest of room.players.values())if(guest.id!==p.id&&guest.in&&guest.hospitalMode)send(guest.ws,payload);
 }else if(m.type==='pose'){
  const x=Number(m.x),y=Number(m.y);if(!Number.isFinite(x)||!Number.isFinite(y))return;
  p.vw=clamp(Number(m.vw)||1800,300,16000);p.vh=clamp(Number(m.vh)||1000,200,9000);p.x=clamp(x,-100000,100000);p.y=clamp(y,-100000,100000);p.in=!!m.in;p.hospitalMode=!!m.hospitalMode;p.home=clamp(Number(m.home)||0,0,300);p.facing=['N','S','E','W'].includes(m.facing)?m.facing:'S';p.stride=Number(m.stride)||0;p.coopItem=Number.isInteger(m.coopItem)&&m.coopItem>=0&&m.coopItem<100?m.coopItem:null;p.weaponAngle=Number.isFinite(Number(m.weaponAngle))?Number(m.weaponAngle):0;p.flashlightOn=!!m.flashlightOn&&!p.seat;
  p.hose=m.hose&&Number.isFinite(Number(m.hose.x))&&Number.isFinite(Number(m.hose.y))?{x:Number(m.hose.x),y:Number(m.hose.y),car:m.hose.car??null}:null;
  for(const q of room.players.values())if(q.id!==p.id)send(q.ws,{type:'pose',player:{id:p.id,name:p.name,skin:p.skin,vw:p.vw,vh:p.vh,x:p.x,y:p.y,in:p.in,hospitalMode:p.hospitalMode,home:p.home,facing:p.facing,stride:p.stride,seat:p.seat,car:p.car,coopItem:p.coopItem,weaponAngle:p.weaponAngle,flashlightOn:p.flashlightOn,hose:p.hose}})
 }else if(m.type==='transaction'&&room.host!==p.id){
  if(!room.world||!Array.isArray(m.patches)||m.patches.length<1||m.patches.length>90||String(JSON.stringify(m)).length>380000)return;
  const result=[];const approved=[];
  // Procesamiento sin await: no pueden entremezclarse dos transacciones.
  for(const patch of m.patches){const r=commitPatch(room,patch);result.push({path:patch.path,ok:r.ok,reason:r.reason,value:r.value});if(r.ok)approved.push({path:patch.path,after:patch.after})}
  if(approved.length){room.revision++;all(room,{type:'transaction-applied',from:p.id,revision:room.revision,patches:approved});}
  send(p.ws,{type:'transaction-result',id:String(m.id).slice(0,60),revision:room.revision,result});
 }else if(m.type==='inventory-stack-drop'){
  inventoryStackDrop(room,p,m);
 }else if(m.type==='floor-drop-claim'){
  claimFloorDrop(room,p,m);
 }else if(m.type==='farm-deposit'){
  depositFarmItem(room,p,m);
 }else if(m.type==='loot-take'){
  takeLoot(room,p,m);
 }else if(m.type==='loot-take-all'){
  takeAllLoot(room,p,m);
 }else if(m.type==='hospital-appliance-hit'){
   hospitalApplianceHit(room,p,m);
  }else if((m.type==='hospital-yard'||m.type==='hospital-activate')&&room.host!==p.id){
  const host=room.players.get(room.host);send(host?.ws,{type:m.type});
 }else if(m.type==='passenger-molotov'&&room.host!==p.id){
  const own=room.seats[p.id];const car=room.world?.cars?.find(c=>String(c.id)===own?.car);
  const x=Number(m.x),y=Number(m.y);
  if(!own||!own.seat.startsWith('passenger')||String(m.car)!==own.car||!car||!Number.isFinite(x)||!Number.isFinite(y))return;
  if(Math.hypot(x-car.x,y-car.y)>1900)return;
  p.lastPassengerThrow??=0;const now=Date.now();if(now-p.lastPassengerThrow<400)return;
  p.lastPassengerThrow=now;
  send(room.players.get(room.host)?.ws,{type:'passenger-molotov',car:own.car,x,y,from:p.id});
 }else if(m.type==='fx93'){
  const a=m.p,now=Date.now();if(!cues93.has(m.name)||!a||!Number.isFinite(a.x)||!Number.isFinite(a.y))return;
  if(now-(p.cueWindow||0)>=1000){p.cueWindow=now;p.cueCount=0}
  if(++p.cueCount>(room.host===p.id?64:18))return;
  const packet={type:'fx93',name:m.name,p:{x:a.x,y:a.y,in:!!a.in,home:clamp(Number(a.home)||0,0,300),hospital:!!a.hospital}};
  for(const other of room.players.values())if(other!==p&&other.ws.bufferedAmount<65536)send(other.ws,packet);
 }else if(m.type==='sound'&&room.host!==p.id){
  const kind=m.kind;
  if(!['run','treeHit','shards','boards','glassBreak','forcedDoor','doorBreak','gun'].includes(kind))return;
  const x=Number(m.x),y=Number(m.y),now=Date.now();
  if(!Number.isFinite(x)||!Number.isFinite(y)||!!m.in!==!!p.in||Math.hypot(x-p.x,y-p.y)>320||now-(p.lastNoise||0)<70)return;
  p.lastNoise=now;send(room.players.get(room.host)?.ws,{type:'sound',kind,x,y,in:p.in,home:p.home,hospital:p.hospitalMode,access:Number.isInteger(m.access)&&m.access>=0&&m.access<12?m.access:-1});
 }else if(m.type==='tree-hit-noise'&&room.host!==p.id){
  const x=Number(m.x),y=Number(m.y);if(!p.in&&Number.isFinite(x)&&Number.isFinite(y)&&Math.hypot(x-p.x,y-p.y)<160)send(room.players.get(room.host)?.ws,{type:'tree-hit-noise',x,y,from:p.id});
 }else if(m.type==='zombie-hit'&&room.host!==p.id){
  const host=room.players.get(room.host);if(!Number.isFinite(Number(m.damage)))return;
  send(host?.ws,{type:'zombie-hit',index:m.index,x:m.x,y:m.y,damage:m.damage,angle:m.angle,split:m.split,in:!!m.in,home:m.home,hospital:!!m.hospital,from:p.id});
 }else if(m.type==='player-damage'&&room.host===p.id){const target=room.players.get(String(m.target));if(target&&target.id!==p.id&&Number.isFinite(Number(m.damage))){send(target.ws,{type:'player-damage',damage:clamp(Number(m.damage),0,20)})}}
 else if(m.type==='bag-drop'){dropBackpack(room,p,m)}
 else if(m.type==='bag-claim'){claimBackpack(room,p,m)}
 else if(m.type==='seat')seatChange(room,p,m);
 else if(m.type==='vehicle'){
  if(room.seats[p.id]?.seat!=='driver'||room.seats[p.id]?.car!==m.car)return;
  const car=m.state;if(!car||!Number.isFinite(car.x)||!Number.isFinite(car.y)||!Number.isFinite(car.angle))return;
  const existing=room.world?.cars?.find(c=>String(c.id)===String(m.car));
  if(existing)Object.assign(existing,{x:car.x,y:car.y,angle:car.angle,in:!!car.in,home:car.home??null,speed:Number(car.speed)||0,fuel:car.fuel,condition:car.condition,motor:!!car.motor,unlocked:!!(existing.unlocked||car.unlocked),siren:!!car.siren});
  for(const q of room.players.values())if(q.id!==p.id)send(q.ws,{type:'vehicle',car:m.car,state:{x:car.x,y:car.y,angle:car.angle,in:!!car.in,home:car.home??null,speed:Number(car.speed)||0,fuel:car.fuel,condition:car.condition,motor:!!car.motor,unlocked:!!(existing?.unlocked||car.unlocked),siren:!!car.siren}})
 }else if(m.type==='refuel'){
  const car=room.world?.cars?.find(c=>String(c.id)===String(m.car));
  const px=Number(m.pump?.x),py=Number(m.pump?.y);
  if(!car||!Number.isFinite(px)||!Number.isFinite(py)||p.in||car.in||p.seat)return;
  if(Math.hypot(p.x-car.x,p.y-car.y)>240||Math.hypot(p.x-px,p.y-py)>680)return;
  if(Math.hypot(car.x-px,car.y-py)>850)return;
  // Cada solicitante puede cargar como máximo 5 unidades por segundo.
  const now=Date.now();p.lastRefuel??=new Map();const previous=p.lastRefuel.get(String(car.id))||0;
  if(now-previous<400)return;
  p.lastRefuel.set(String(car.id),now);
  if(Number(car.fuel)>=100)return;
  car.fuel=Math.min(100,Math.max(0,Number(car.fuel)||0)+2.5);
  car.coopRefueledAt=now;
  all(room,{type:'fuel-update',car:String(car.id),fuel:car.fuel});
 }else if(m.type==='leave'){disconnect(ws);try{ws.close()}catch(e){}}
 else if(m.type==='close'&&p.id===room.host)close(room);
 });
 ws.on('close',()=>disconnect(ws));ws.on('error',()=>disconnect(ws));
});
setInterval(()=>{for(const ws of wss.clients){if(!ws.isAlive){ws.terminate();continue}ws.isAlive=false;ws.ping()}},30000).unref();
httpServer.listen(PORT,'0.0.0.0',()=>console.log('Zombie-nvenidos COOP v0.93 on port',PORT));
