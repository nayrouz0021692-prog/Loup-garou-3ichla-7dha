
const socket = io();

let myRole = null;
let myAlive = true;
let roomCode = null;
let state = null;

const $ = id => document.getElementById(id);

function msg(t) {
  if ($("msg")) $("msg").textContent = t;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

// اختيار عدد اللاعبين
const playerSelect = document.createElement("select");
playerSelect.id = "targetPlayers";
playerSelect.style.cssText =
  "padding:12px;margin:8px;width:100%;background:#080e19;color:white;border-radius:9px";

playerSelect.innerHTML = Array.from({ length: 13 }, (_, i) =>
  `<option value="${i + 8}">${i + 8} لاعبين</option>`
).join("");

if ($("create")) {
  $("create").before(playerSelect);
}

// الدخول إلى الغرفة
function enter(code) {
  roomCode = code;

  $("entry").classList.add("hidden");
  $("game").classList.remove("hidden");

  $("roomLabel").textContent = "الغرفة: " + code;

  history.replaceState({}, "", "?room=" + code);

  createChat();
}

// إنشاء غرفة
$("create").onclick = () => {
  socket.emit("createRoom", {
    name: $("name").value,
    targetPlayers: Number(playerSelect.value)
  }, r => {
    if (!r.ok) return msg(r.error);

    enter(r.code);
    msg("تم إنشاء الغرفة! ابعث الرابط لأصحابك.");
  });
};

// الانضمام إلى غرفة
$("join").onclick = () => {
  socket.emit("joinRoom", {
    code: $("code").value,
    name: $("name").value
  }, r => {
    if (!r.ok) return msg(r.error);

    enter(r.code);
  });
};

// رابط الغرفة
const params = new URLSearchParams(location.search);

if (params.get("room")) {
  $("code").value = params.get("room");
}

// بداية اللعبة
$("start").onclick = () => {
  socket.emit("startGame", r => {
    if (!r.ok) alert(r.error);
  });
};

// =================================
// دردشة عيش اللحظة
// =================================

function createChat() {
  if ($("chatPanel")) return;

  const panel = document.createElement("section");

  panel.id = "chatPanel";
  panel.className = "panel";
  panel.style.marginTop = "20px";

  panel.innerHTML = `
    <h2>💬 دردشة عيش اللحظة</h2>

    <select id="chatChannel"
      style="width:100%;padding:12px;background:#080e19;color:white;border-radius:9px">

      <option value="room">الدردشة العامة</option>
      <option value="wolves" hidden>
        الدردشة السرية للمستذئبين
      </option>

    </select>

    <div id="chatMessages"
      style="height:220px;overflow-y:auto;background:#080e19;padding:12px;border-radius:10px;margin:12px 0">
    </div>

    <input id="chatInput"
      maxlength="500"
      placeholder="اكتب رسالتك..."
      style="width:100%;padding:12px;box-sizing:border-box">

    <button id="chatSend" style="margin-top:10px">
      إرسال
    </button>
  `;

  $("game").append(panel);

  $("chatSend").onclick = sendChat;

  $("chatInput").addEventListener("keydown", e => {
    if (e.key === "Enter") sendChat();
  });

  updateChat();
}

// إظهار الدردشة المناسبة
function updateChat() {
  const channel = $("chatChannel");

  if (!channel) return;

  const wolfOption =
    channel.querySelector('option[value="wolves"]');

  const allowed =
    myRole === "المستذئب" &&
    myAlive &&
    state?.phase !== "lobby";

  wolfOption.hidden = !allowed;

  if (!allowed && channel.value === "wolves") {
    channel.value = "room";
  }
}

// إرسال رسالة
function sendChat() {
  const input = $("chatInput");
  const channel = $("chatChannel");

  if (!input || !channel) return;

  const text = input.value.trim();

  if (!text) return;

  if (
    channel.value === "wolves" &&
    !(myRole === "المستذئب" && myAlive)
  ) {
    alert("الدردشة السرية للمستذئبين الأحياء فقط.");
    return;
  }

  $("chatSend").disabled = true;

  socket.emit("chat:send", {
    text: text,
    channel: channel.value
  }, result => {

    $("chatSend").disabled = false;

    if (!result || !result.ok) {
      alert(result?.error || "تعذّر إرسال الرسالة.");
      return;
    }

    input.value = "";
  });
}

// استقبال الرسائل
socket.on("chat:message", message => {

  if (
    message.channel === "wolves" &&
    !(myRole === "المستذئب" && myAlive)
  ) {
    return;
  }

  const box = $("chatMessages");

  if (!box) return;

  const line = document.createElement("div");

  line.style.cssText =
    "padding:8px;border-bottom:1px solid #30394a;overflow-wrap:anywhere";

  const name = document.createElement("b");
  name.textContent = message.name + ": ";

  const content = document.createElement("span");
  content.textContent = message.text;

  line.append(name, content);

  box.append(line);

  box.scrollTop = box.scrollHeight;
});

// =================================
// معلومات اللاعب السرية
// =================================

socket.on("private", p => {

  myRole = p.role;
  myAlive = p.alive;
  $("role").textContent =
    p.role || "بانتظار بطاقتك";

  $("privateInfo").textContent = p.alive
    ? "هذه شخصيتك السرّية. ما تكشفها لحتى حد!"
    : "خرجت من اللعبة.";
if (p.role === "المستذئب" && p.wolves?.length) {
  $("privateInfo").textContent +=
    "\n🐺 فريقك: " + p.wolves.map(w => w.name).join("، ");
}
  updateChat();

  renderActions();
});

// =================================
// تحديث حالة اللعبة
// =================================

socket.on("state", s => {

  state = s;
  roomCode = s.code;

  $("roomLabel").textContent =
    `الغرفة: ${s.code} — ${s.players.length}/${s.targetPlayers} لاعبين`;

  $("phase").textContent =
    s.phase === "lobby" ? "قاعة الانتظار" :
    s.phase === "night" ? "🌙 الليل " + s.day :
    s.phase === "day" ? "☀️ النهار " + s.day :
    "🏆 انتهت اللعبة";

  $("start").classList.toggle(
    "hidden",
    !(s.phase === "lobby" && s.hostId === socket.id)
  );

  $("players").innerHTML = s.players.map(p =>
    `<div class="player ${p.alive ? "" : "dead"}">
      ${escapeHtml(p.name)}
      <small>${p.alive ? "في اللعبة" : "خرج"}</small>
    </div>`
  ).join("");

  $("log").innerHTML = s.log.map(x =>
    "<div>• " + escapeHtml(x) + "</div>"
  ).join("");

  updateChat();

  if (s.winner) {
    alert("الفائزون: " + s.winner);
  }

  renderActions();
});

// =================================
// أدوار اللاعبين والحركات
// =================================

function renderActions() {

  if (!state) return;

  const area = $("actionArea");

  area.innerHTML = "";

  if (!myAlive) return;

  const candidates = state.players.filter(p =>
    p.alive && p.id !== socket.id
  );

  function add(label, kind) {

    const wrap = document.createElement("div");
    const select = document.createElement("select");

    select.style.cssText =
      "width:100%;padding:12px;background:#080e19;color:white;border-radius:9px;font:inherit";

    select.innerHTML =
      '<option value="">اختر لاعباً</option>' +
      candidates.map(p =>
        `<option value="${p.id}">${escapeHtml(p.name)}</option>`
      ).join("");

    const b = document.createElement("button");

    b.textContent = label;

    b.onclick = () => {

      if (!select.value) {
        return alert("اختار لاعباً");
      }

      socket.emit("action", {
        target: select.value,
        kind: kind
      }, r => {

        if (r?.secret) {
          alert(r.secret);
        } else if (!r?.ok) {
          alert(r?.error || "تعذّر تنفيذ الحركة");
        }

      });
    };

    wrap.append(select, b);
    area.append(wrap);
  }

  if (state.phase === "night") {

    if (myRole === "المستذئب") {
      add("اختيار ضحية", "wolf");
    }

    if (myRole === "العرّافة") {
      add("كشف الشخصية", "vision");
    }

    if (myRole === "الحارس") {
      add("حماية لاعب", "guard");
    }

    if (myRole === "الساحرة") {
      add("استعمال جرعة الإنقاذ", "heal");
      add("استعمال السمّ", "poison");
    }

    if (myRole === "الفضائي") {
      add("اختيار لاعب", "alien");
    }
  }
if (myRole === "الراعي") {
  add("🐑 إرسال النعجة", "shepherd");
}

if (myRole === "الدب") {
  add("🐻 فحص اللاعب الأول", "bear");
  add("🐻 فحص اللاعب الثاني", "bear");
}
  if (state.phase === "day") {

    const wrap = document.createElement("div");
    const select = document.createElement("select");
    const b = document.createElement("button");

    select.style.cssText =
      "width:100%;padding:12px;background:#080e19;color:white;border-radius:9px";

    select.innerHTML =
      '<option value="">صوّت لإخراج لاعب</option>' +
      candidates.map(p =>
        `<option value="${p.id}">${escapeHtml(p.name)}</option>`
      ).join("");

    b.textContent = "تأكيد التصويت";

    b.onclick = () => {

      if (!select.value) {
        return alert("اختار لاعباً");
      }

      socket.emit("vote", {
        target: select.value
      }, r => {

        if (!r?.ok) {
          alert(r?.error || "تعذّر التصويت");
        }

      });
    };

    wrap.append(select, b);
    area.append(wrap);
  }
// تجربة خاصة بصاحبة اللعبة فقط
const demoPanel = document.getElementById("demoPanel");
const demoContent = document.getElementById("demoContent");
const demoClose = document.getElementById("demoClose");

if (demoPanel && demoContent && demoClose) {
  const password = prompt("كلمة سر تجربة عيش اللحظة:");

  if (password) {
    socket.emit("demo:auth", password, result => {
      if (result?.ok) {
        demoPanel.classList.remove("hidden");

        const names = [
          "3ich la7dha", "ليلى", "سارة", "آدم",
          "نور", "محمد", "ريم", "يوسف"
        ];

        const roles = [
          "المستذئب", "العرّافة", "الحارس", "القروي",
          "الساحرة", "الصياد", "القروي", "القروي"
        ];

        demoContent.innerHTML = `
          <h3>🌙 غرفة تجريبية — 8 لاعبين</h3>
          <p>اكتمل عدد اللاعبين! تم توزيع الكوارط.</p>
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px">
            ${names.map((name, i) => `
              <div style="paddi ng:14px;border:1px solid #c9a44c;border-radius:12px;text-align:center">
                <strong>${name}</strong>
                <p>🃏 ${roles[i]}</p>
              </div>
            `).join("")}
          </div>
          <h3>🐺 بدأت اللعبة!</h3>
          <p>هذا عرض تجريبي خاص بيك.</p>
        `;
      } else {
        alert("كلمة السر غير صحيحة.");
      }
    });
  }
}

demoClose?.addEventListener("click", () => {
  demoPanel.classList.add("hidden");
});}
