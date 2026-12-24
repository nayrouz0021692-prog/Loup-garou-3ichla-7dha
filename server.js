import express from "express";
import http from "http";
import { Server } from "socket.io";
import { randomBytes } from "crypto";

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));

const rooms = new Map();
const MAX_PLAYERS = 20;

const roleSets = {
  8: ["المستذئب","المستذئب","العرّافة","الساحرة","الصياد","الحارس","قروي","قروي"],
  9: ["المستذئب","المستذئب","العرّافة","الساحرة","الصياد","الحارس","قروي","قروي","قروي"],
  10: ["المستذئب","المستذئب","المستذئب","العرّافة","الساحرة","الصياد","الحارس","قروي","قروي","قروي"],
  11: ["المستذئب","المستذئب","المستذئب","العرّافة","الساحرة","الصياد","الحارس","قروي","قروي","قروي","قروي"],
  12: ["المستذئب","المستذئب","المستذئب","العرّافة","الساحرة","الصياد","الحارس","الفضائي","قروي","قروي","قروي","قروي"],
  13: ["المستذئب","المستذئب","المستذئب","العرّافة","الساحرة","الصياد","الحارس","الفضائي","قروي","قروي","قروي","قروي","قروي"],
  14: ["المستذئب","المستذئب","المستذئب","المستذئب","العرّافة","الساحرة","الصياد","الحارس","الفضائي","قروي","قروي","قروي","قروي","قروي"],
  15: ["المستذئب","المستذئب","المستذئب","المستذئب","العرّافة","الساحرة","الصياد","الحارس","الفضائي","قروي","قروي","قروي","قروي","قروي","قروي"],
  16: ["المستذئب","المستذئب","المستذئب","المستذئب","المستذئب","العرّافة","الساحرة","الصياد","الحارس","الفضائي","قروي","قروي","قروي","قروي","قروي","قروي"],
  17: ["المستذئب","المستذئب","المستذئب","المستذئب","المستذئب","العرّافة","الساحرة","الصياد","الحارس","الفضائي","قروي","قروي","قروي","قروي","قروي","قروي","قروي"],
  18: ["المستذئب","المستذئب","المستذئب","المستذئب","المستذئب","العرّافة","الساحرة","الصياد","الحارس","الفضائي","قروي","قروي","قروي","قروي","قروي","قروي","قروي","قروي"],
  19: ["المستذئب","المستذئب","المستذئب","المستذئب","المستذئب","العرّافة","الساحرة","الصياد","الحارس","الفضائي","قروي","قروي","قروي","قروي","قروي","قروي","قروي","قروي","قروي"],
  20: ["المستذئب","المستذئب","المستذئب","المستذئب","المستذئب","المستذئب","العرّافة","الساحرة","الصياد","الحارس","الفضائي","قروي","قروي","قروي","قروي","قروي","قروي","قروي","قروي","قروي"]
};

function shuffle(a) {
  const x = [...a];
  for (let i=x.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [x[i],x[j]]=[x[j],x[i]];
  }
  return x;
}
function roomCode() { return randomBytes(3).toString("hex").toUpperCase(); }
function alive(room) { return [...room.players.values()].filter(p=>p.alive); }
function publicState(room) {
  return {
    code: room.code, phase: room.phase, day: room.day, hostId: room.hostId,
    players: [...room.players.values()].map(p=>({id:p.id,name:p.name,alive:p.alive,role:room.phase==="ended"?p.role:undefined})),
    log: room.log.slice(-8), deadline: room.deadline || null,
    winner: room.winner || null
  };
}
function sendRoom(room) {
  io.to(room.code).emit("state", publicState(room));
  for (const p of room.players.values()) {
    io.to(p.id).emit("private", {role:p.role, alive:p.alive, usedPotion:!!p.usedPotion, usedPoison:!!p.usedPoison});
  }
}
function note(room, msg) { room.log.push(msg); if(room.log.length>30) room.log.shift(); }
function checkWinner(room) {
  const a=alive(room), wolves=a.filter(p=>p.role==="المستذئب").length;
  const others=a.length-wolves;
  if(wolves===0) room.winner="أهل القرية";
  else if(wolves>=others) room.winner="المستذئبون";
  if(room.winner) { room.phase="ended"; note(room,`انتهت اللعبة! الفائزون: ${room.winner}`); }
  return !!room.winner;
}
function beginNight(room) {
  room.phase="night"; room.day++; room.votes={}; room.actions={}; room.deadline=Date.now()+60000;
  note(room,`حلّ الليل رقم ${room.day}...`);
  sendRoom(room);
  setTimeout(()=>resolveNight(room.code),60000);
}
function resolveNight(code) {
  const room=rooms.get(code); if(!room || room.phase!=="night") return;
  const alivePlayers=alive(room);
  const wolves=alivePlayers.filter(p=>p.role==="المستذئب");
  const victimId=room.actions.wolf;
  const guardId=room.actions.guard;
  let killed=null;
  if(victimId && victimId!==guardId) {
    const victim=room.players.get(victimId);
    if(victim?.alive) {
      if(room.actions.heal===victimId) note(room,"الساحرة أنقذت شخصاً هذه الليلة.");
      else { victim.alive=false; killed=victim; note(room,`تم العثور على ${victim.name} خارج اللعبة.`); }
    }
  }
  const poisonId=room.actions.poison;
  if(poisonId) {
    const target=room.players.get(poisonId);
    if(target?.alive) { target.alive=false; note(room,`استُعمل السمّ على أحد اللاعبين.`); }
  }
  room.actions={}; room.votes={};
  if(checkWinner(room)) { sendRoom(room); return; }
  room.phase="day"; room.deadline=Date.now()+90000;
  note(room,killed ? "طلع النهار واكتشفت القرية ضحية." : "طلع النهار ولم يُقتل أحد.");
  sendRoom(room);
  setTimeout(()=>resolveDay(code),90000);
}
function resolveDay(code) {
  const room=rooms.get(code); if(!room || room.phase!=="day") return;
  const counts={};
  for(const id of Object.values(room.votes)) counts[id]=(counts[id]||0)+1;
  const ranked=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
  if(ranked.length && (!ranked[1] || ranked[0][1]>ranked[1][1])) {
    const target=room.players.get(ranked[0][0]);
    if(target?.alive) { target.alive=false; note(room,`صوّتت القرية لإخراج ${target.name}.`); }
  } else note(room,"التصويت تعادل؛ لم يخرج أي لاعب.");
  if(checkWinner(room)) { sendRoom(room); return; }
  beginNight(room);
}
io.on("connection", socket=>{
  socket.on("createRoom", ({name}, cb)=>{
    const code=roomCode();
    const player={id:socket.id,name:String(name||"مضيف").slice(0,18),alive:true,role:null};
    const room={code,hostId:socket.id,players:new Map([[socket.id,player]]),phase:"lobby",day:0,log:["أهلاً بكم في عيش اللحظة!"],votes:{},actions:{}};
    rooms.set(code,room); socket.join(code); cb?.({ok:true,code}); sendRoom(room);
  });
  socket.on("joinRoom", ({code,name}, cb)=>{
    const room=rooms.get(String(code||"").toUpperCase());
    if(!room) return cb?.({ok:false,error:"الغرفة غير موجودة."});
    if(room.phase!=="lobby") return cb?.({ok:false,error:"اللعبة بدأت بالفعل."});
    if(room.players.size>=MAX_PLAYERS) return cb?.({ok:false,error:"الغرفة مكتملة."});
    const player={id:socket.id,name:String(name||"لاعب").slice(0,18),alive:true,role:null};
    room.players.set(socket.id,player); socket.join(room.code);
    cb?.({ok:true,code:room.code}); note(room,`${player.name} انضمّ إلى الغرفة.`); sendRoom(room);
  });
  socket.on("startGame", cb=>{
    const room=[...rooms.values()].find(r=>r.hostId===socket.id);
    if(!room) return cb?.({ok:false,error:"أنت لست مضيف الغرفة."});
    if(room.players.size<8) return cb?.({ok:false,error:"يلزم 8 لاعبين على الأقل."});
    if(room.phase!=="lobby") return cb?.({ok:false,error:"اللعبة بدأت."});
    const roles=roleSets[room.players.size] || roleSets[20];
    const shuffled=shuffle(roles);
    [...room.players.values()].forEach((p,i)=>{p.role=shuffled[i];p.alive=true;p.usedPotion=false;p.usedPoison=false;});
    room.phase="night"; room.day=1; room.actions={}; room.votes={}; room.deadline=Date.now()+60000;
    note(room,"تم توزيع الشخصيات سرّياً. حلّ الليل الأول!");
    cb?.({ok:true}); sendRoom(room); setTimeout(()=>resolveNight(room.code),60000);
  });
  socket.on("action", ({target,kind}, cb)=>{
    const room=[...rooms.values()].find(r=>r.players.has(socket.id));
    if(!room || room.phase!=="night") return cb?.({ok:false,error:"الأدوار الليلية غير متاحة الآن."});
    const p=room.players.get(socket.id), t=room.players.get(target);
    if(!p.alive || !t?.alive || p.id===t.id) return cb?.({ok:false,error:"اختيار غير صالح."});
    if(kind==="wolf" && p.role==="المستذئب") room.actions.wolf=target;
    else if(kind==="vision" && p.role==="العرّافة") {
      cb?.({ok:true,secret:`دور ${t.name}: ${t.role}`}); return;
    } else if(kind==="guard" && p.role==="الحارس") room.actions.guard=target;
    else if(kind==="heal" && p.role==="الساحرة" && !p.usedPotion) {room.actions.heal=target;p.usedPotion=true;}
    else if(kind==="poison" && p.role==="الساحرة" && !p.usedPoison) {room.actions.poison=target;p.usedPoison=true;}
    else if(kind==="alien" && p.role==="الفضائي") { room.actions.alien=target; }
    else return cb?.({ok:false,error:"هذه الحركة ليست متاحة لشخصيتك."});
    cb?.({ok:true}); note(room,`${p.name} اختار حركة ليلية.`); sendRoom(room);
  });
  socket.on("vote", ({target}, cb)=>{
    const room=[...rooms.values()].find(r=>r.players.has(socket.id));
    const p=room?.players.get(socket.id), t=room?.players.get(target);
    if(!room || room.phase!=="day" || !p?.alive || !t?.alive || p.id===t.id) return cb?.({ok:false,error:"تصويت غير صالح."});
    room.votes[socket.id]=target; cb?.({ok:true}); note(room,`${p.name} صوّت.`); sendRoom(room);
    if(Object.keys(room.votes).length>=alive(room).length) resolveDay(room.code);
  });
  socket.on("disconnect",()=>{
    for(const room of rooms.values()) if(room.players.has(socket.id)) {
      const p=room.players.get(socket.id);
      if(room.phase==="lobby") {room.players.delete(socket.id); if(room.hostId===socket.id) room.hostId=room.players.keys().next().value;}
      else p.alive=false;
      note(room,`${p.name} غادر اللعبة.`);
      if(room.phase!=="lobby" && checkWinner(room)) {}
      sendRoom(room);
    }
  });
});
const port=process.env.PORT||3000;
server.listen(port,"0.0.0.0",()=>console.log(`Game running on ${port}`));
