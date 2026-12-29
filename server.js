import express from "express";
import http from "http";
import { Server } from "socket.io";
import { randomBytes } from "crypto";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD;
const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));
const rooms = new Map();
const MAX_PLAYERS = 20;

const roleSets = {
  8: [
    "المستذئب", "المستذئب",
    "العرّافة", "الساحرة", "الحارس",
    "الصياد", "الراعي", "قروي"
  ],
  9: [
    "المستذئب", "المستذئب",
    "العرّافة", "الساحرة", "الحارس",
    "الصياد", "الراعي", "الدب", "قروي"
  ],
  10: [
    "المستذئب", "المستذئب",
    "العرّافة", "الساحرة", "الحارس",
    "الصياد", "الراعي", "الدب",
    "قروي", "قروي"
  ],
  11: [
    "المستذئب", "المستذئب",
    "العرّافة", "الساحرة", "الحارس",
    "الصياد", "الراعي", "الدب",
    "قروي", "قروي", "قروي"
  ],
  12: [
    "المستذئب", "المستذئب",
    "العرّافة", "الساحرة", "الحارس",
    "الصياد", "الراعي", "الدب", "الفضائي",
    "قروي", "قروي", "قروي"
  ],
  13: [
    "المستذئب", "المستذئب",
    "العرّافة", "الساحرة", "الحارس",
    "الصياد", "الراعي", "الدب", "الفضائي",
    "قروي", "قروي", "قروي", "قروي"
  ],
  14: [
    "المستذئب", "المستذئب", "المستذئب",
    "العرّافة", "الساحرة", "الحارس",
    "الصياد", "الراعي", "الدب", "الفضائي",
    "قروي", "قروي", "قروي", "قروي"
  ],
  15: [
    "المستذئب", "المستذئب", "المستذئب",
    "العرّافة", "الساحرة", "الحارس",
    "الصياد", "الراعي", "الدب", "الفضائي",
    "قروي", "قروي", "قروي", "قروي", "قروي"
  ],
  16: [
    "المستذئب", "المستذئب", "المستذئب", "المستذئب",
    "العرّافة", "الساحرة", "الحارس",
    "الصياد", "الراعي", "الدب", "الفضائي",
    "قروي", "قروي", "قروي", "قروي", "قروي"
  ],
  17: [
    "المستذئب", "المستذئب", "المستذئب", "المستذئب",
    "العرّافة", "الساحرة", "الحارس",
    "الصياد", "الراعي", "الدب", "الفضائي",
    "قروي", "قروي", "قروي", "قروي", "قروي", "قروي"
  ],
  18: [
    "المستذئب", "المستذئب", "المستذئب", "المستذئب",
    "العرّافة", "الساحرة", "الحارس",
    "الصياد", "الراعي", "الدب", "الفضائي",
    "قروي", "قروي", "قروي", "قروي", "قروي", "قروي", "قروي"
  ],
  19: [
    "المستذئب", "المستذئب", "المستذئب", "المستذئب",
    "العرّافة", "الساحرة", "الحارس",
    "الصياد", "الراعي", "الدب", "الفضائي",
    "قروي", "قروي", "قروي", "قروي", "قروي", "قروي", "قروي", "قروي"
  ],
  20: [
    "المستذئب", "المستذئب", "المستذئب", "المستذئب",
    "العرّافة", "الساحرة", "الحارس",
    "الصياد", "الراعي", "الدب", "الفضائي",
    "قروي", "قروي", "قروي", "قروي", "قروي", "قروي", "قروي", "قروي", "قروي"
  ]
};

const shuffle = a => {const x=[...a];for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;};
const newCode=()=>randomBytes(3).toString("hex").toUpperCase();
const alive=r=>[...r.players.values()].filter(p=>p.alive);
function publicState(r){return {code:r.code,phase:r.phase,day:r.day,hostId:r.hostId,targetPlayers:r.targetPlayers,players:[...r.players.values()].map(p=>({id:p.id,name:p.name,alive:p.alive,hasCard:!!p.role,role:r.phase==="ended"?p.role:undefined})),log:r.log.slice(-10),winner:r.winner||null};}
function note(r,s){r.log.push(s);if(r.log.length>30)r.log.shift();}

function sendRoom(r) {
  for (const p of r.players.values()) {
    const wolves = p.role === "المستذئب" && p.alive
      ? alive(r)
          .filter(x => x.role === "المستذئب")
          .map(x => ({ id: x.id, name: x.name }))
      : [];

    io.to(p.id).emit("private", {
      role: p.role,
      alive: p.alive,
      phase: r.phase,
      wolves
    });
  }

  io.to(r.code).emit("state", publicState(r));
}
function deal(r, p) {
  p.role = r.deck.pop();
  p.alive = true;

  p.usedPotion = false;
  p.usedPoison = false;

  p.guardUses = 3;
  p.shepherdUses = 3;
  p.shepherdChecked = [];
  p.seerUses = 3;
  p.bearResult = null;
p.bearUses = 2;
p.bearChecked = [];

  io.to(p.id).emit("private", {
    role: p.role,
    alive: true,
    phase: r.phase
  });
function winner(r){const a=alive(r),w=a.filter(p=>p.role==="المستذئب").length,o=a.length-w;if(!w)r.winner="أهل القرية";else if(w>=o)r.winner="المستذئبون";if(r.winner){r.phase="ended";note(r,`انتهت اللعبة! الفائزون: ${r.winner}`);}return !!r.winner;}

function resolveNight(c) {
  const r = rooms.get(c);
  if (!r || r.phase !== "night") return;

  const wolfVotes = r.actions.wolfVotes || {};
  const counts = {};

  for (const [wolfId, targetId] of Object.entries(wolfVotes)) {
    const wolf = r.players.get(wolfId);
    const target = r.players.get(targetId);

    if (
      wolf?.alive &&
      wolf.role === "المستذئب" &&
      target?.alive &&
      target.role !== "المستذئب"
    ) {
      counts[targetId] = (counts[targetId] || 0) + 1;
  if (!r) return cb?.({ ok: false, error: "الغرفة غير موجودة." });

const p = r.players.get(socket.id);

if (r.phase === "hunter" && r.hunterId === socket.id) {
  const t = r.players.get(target);

  if (!t?.alive || t.id === p.id) {
    return cb?.({ ok: false, error: "اختار لاعباً حياً آخر." });
  }

  t.alive = false;
  note(r, "🏹 الصياد أخذ معه لاعباً إلى خارج اللعبة.");

  const nextPhase = r.hunterReturnPhase;
  r.hunterId = null;
  r.hunterReturnPhase = null;

  if (winner(r)) {
    sendRoom(r);
    return cb?.({ ok: true });
  }

  if (nextPhase === "night") {
    night(r);
  } else {
    r.phase = "day";
    sendRoom(r);
    setTimeout(() => resolveDay(r.code), 90000);
  }

  return cb?.({ ok: true });
}  }
  }

  const sorted = Object.entries(counts)
    .sort((a, b) => b[1] - a[1]);

  let victim = null;

  if (sorted.length && (!sorted[1] || sorted[0][1] > sorted[1][1])) {

function resolveNight(c) {
  const r = rooms.get(c);
  if (!r || r.phase !== "night") return;

  const wolfVotes = r.actions.wolfVotes || {};
  const counts = {};

  for (const [wolfId, targetId] of Object.entries(wolfVotes)) {
    const wolf = r.players.get(wolfId);
    const target = r.players.get(targetId);

    if (
      wolf?.alive &&
      wolf.role === "المستذئب" &&
      target?.alive &&
      target.role !== "المستذئب"
    ) {
      counts[targetId] = (counts[targetId] || 0) + 1;
    }

  const sorted = Object.entries(counts)
    .sort((a, b) => b[1] - a[1]);

  let victim = null;

  if (
    sorted.length &&
    (!sorted[1] || sorted[0][1] > sorted[1][1])
  ) {
    victim = r.players.get(sorted[0][0]);
  } else if (sorted.length) {
    note(r, "تعادل تصويت المستذئبين؛ لم يُقتل أحد.");
  }

  const guard = r.actions.guard;
  let killed = false;

  if (victim?.alive && victim.id === guard) {
    note(r, "الحارس نجح في حماية الضحية.");
  } else if (victim?.alive && r.actions.heal === victim.id) {
    note(r, "الساحرة أنقذت الضحية.");
  } else if (victim?.alive) {
    victim.alive = false;
    killed = true;
    note(r, "تم إخراج لاعب من اللعبة.");
  }

  const poison = r.players.get(r.actions.poison);

  if (poison?.alive) {
    poison.alive = false;
    killed = true;
    note(r, "الساحرة استعملت السمّ.");
  }

  r.actions = {};

  if (winner(r)) {
    sendRoom(r);
    return;
  }

  r.phase = "day";
  note(
    r,
    killed
      ? "طلع النهار واكتشفت القرية ضحية."
      : "طلع النهار ولم يُقتل أحد."
  );

  sendRoom(r);
  setTimeout(() => resolveDay(c), 90000);
}

}


function resolveDay(c) {
  const r = rooms.get(c);
  if (!r || r.phase !== "day") return;

  const counts = {};

  Object.values(r.votes || {}).forEach(id => {
    const target = r.players.get(id);
    if (target?.alive) {
      counts[id] = (counts[id] || 0) + 1;
    }
  });

  const sorted = Object.entries(counts)
    .sort((a, b) => b[1] - a[1]);

  if (
    sorted.length &&
    (!sorted[1] || sorted[0][1] > sorted[1][1])
  ) {
    const p = r.players.get(sorted[0][0]);

    if (p?.alive) {
      p.alive = false;
      note(r, "صوّتت القرية لإخراج لاعب من اللعبة.");

      if (p.role === "الصياد") {
        r.hunterId = p.id;
        r.hunterReturnPhase = "night";
      }
    }
  } else {
    note(r, "التصويت تعادل؛ لم يخرج أحد.");
  }

  if (r.hunterId) {
    r.phase = "hunter";
    sendRoom(r);
    return;
  }

  if (winner(r)) {
    sendRoom(r);
    return;
  }

  night(r);
}

 socket.on("action", ({ target, kind, guessedRole }, cb) => {
  const r = [...rooms.values()].find(x => x.players.has(socket.id));
  if (!r || r.phase !== "night")
    return cb?.({ ok: false, error: "الأدوار الليلية غير متاحة." });

  const p = r.players.get(socket.id);
  const t = r.players.get(target);

  if (!p?.alive || !t?.alive || p.id === t.id)
    return cb?.({ ok: false, error: "اختيار غير صالح." });

  if (kind === "wolf" && p.role === "المستذئب") {
    if (t.role === "المستذئب")
      return cb?.({ ok: false, error: "ما تنجمش تختار ذئب من فريقك." });

    r.actions.wolfVotes ||= {};
    r.actions.wolfVotes[p.id] = target;
  }

  else if (kind === "vision" && p.role === "العرّافة" && p.seerUses > 0) {
    p.seerUses--;
    cb?.({
      ok: true,
      secret: t.role === "المستذئب" ? "هذا اللاعب مؤذٍ 🐺" : "هذا اللاعب غير مؤذٍ 🌿"
    });
    return;
  }

  else if (kind === "shepherd" && p.role === "الراعي" && p.shepherdUses > 0) {
    if (p.shepherdChecked.includes(target))
      return cb?.({ ok: false, error: "سبق واخترت اللاعب هذا." });

    p.shepherdUses--;
    p.shepherdChecked.push(target);

    cb?.({
      ok: true,
      secret: t.role === "المستذئب" ? "🐑 نعجتك لم تعد!" : "🐑 نعجتك عادت!"
    });
    return;
  }
else if (kind === "bear" && p.role === "الدب") {
  if (p.bearUses <= 0) {
    return cb?.({ ok: false, error: "استوفيت اختياراتك." });
  }

  if (p.bearChecked.includes(target)) {
    return cb?.({ ok: false, error: "اختر لاعباً آخر." });
  }

  p.bearUses--;
  p.bearChecked.push(target);

  cb?.({
    ok: true,
    secret: t.role === "المستذئب"
      ? "🐻 هذا اللاعب مستذئب!"
      : "🐻 هذا اللاعب ليس مستذئباً."
  });
  return;
}else if (kind === "alien" && p.role === "الفضائي") {
  if (!guessedRole) {
    return cb?.({ ok: false, error: "اختار الصفة أولاً." });
  }

  if (t.role === guessedRole) {
    return cb?.({
      ok: true,
      secret: "👽 تخمين صحيح! تنجم تواصل اللعب وتختار لاعباً آخر."
    });
  }

  p.alive = false;

  cb?.({
    ok: true,
    secret: "👽 تخمين خاطئ! انتهت رحلتك في اللعبة."
  });

  sendRoom(r);
  return;
}
  else if (kind === "guard" && p.role === "الحارس") {
  if (p.guardUses <= 0) {
    return cb?.({ ok: false, error: "وفاتك محاولات الحماية." });
  }

  p.guardUses--;
  r.actions.guard = target;
  }

  else if (kind === "heal" && p.role === "الساحرة") {
  if (p.usedPotion) {
    return cb?.({ ok: false, error: "استعملت جرعة الإنقاذ من قبل." });
  }

  r.actions.heal = target;
  p.usedPotion = true;
  }

  else if (kind === "poison" && p.role === "الساحرة") {
  if (p.usedPoison) {
    return cb?.({ ok: false, error: "استعملت السمّ من قبل." });
  }

  r.actions.poison = target;
  p.usedPoison = true;
  }

  else {
    return cb?.({ ok: false, error: "هذه الحركة غير متاحة أو انتهت محاولاتك." });
  }

  cb?.({ ok: true });
});
socket.on("vote",({target},cb)=>{const r=[...rooms.values()].find(x=>x.players.has(socket.id)),p=r?.players.get(socket.id),t=r?.players.get(target);if(!r||r.phase!=="day"||!p?.alive||!t?.alive||p.id===t.id)return cb?.({ok:false,error:"تصويت غير صالح."});r.votes[socket.id]=target;cb?.({ok:true});if(Object.keys(r.votes).length>=alive(r).length)resolveDay(r.code);});
    
socket.on("chat:send", ({ text, channel }, cb) => {
  const r = [...rooms.values()].find(x =>
    x.players.has(socket.id)
  );

  if (!r) {
    return cb?.({ ok: false, error: "ماكش داخل في غرفة." });
  }

  const p = r.players.get(socket.id);
  const body = String(text || "").trim().slice(0, 500);

  if (!body) {
    return cb?.({ ok: false, error: "اكتب رسالة أولاً." });
  }

  const isWolves = channel === "wolves";

  if (isWolves) {
    if (
      r.phase === "lobby" ||
      !p.alive ||
      p.role !== "المستذئب"
    ) {
      return cb?.({
        ok: false,
        error: "الدردشة السرية للمستذئبين الأحياء فقط."
      });
    }
  }

  const message = {
    name: p.name,
    text: body,
    channel: isWolves ? "wolves" : "room"
  };

  if (isWolves) {
    for (const player of alive(r)) {
      if (player.role === "المستذئب") {
        io.to(player.id).emit("chat:message", message);
      }
    }
  } else {
    for (const player of r.players.values()) {
      io.to(player.id).emit("chat:message", message);
    }
  }

  cb?.({ ok: true });
});

 socket.on("disconnect",()=>{for(const r of rooms.values())if(r.players.has(socket.id)){const p=r.players.get(socket.id);if(r.phase==="lobby"){r.players.delete(socket.id);if(r.hostId===socket.id)r.hostId=r.players.keys().next().value||null;}else p.alive=false;note(r,`${p.name} غادر اللعبة.`);if(r.phase!=="lobby")winner(r);sendRoom(r);}});
});
server.listen(process.env.PORT||3000,"0.0.0.0",()=>console.log("3ich la7dha server running"));
