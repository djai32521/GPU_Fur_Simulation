/* 3D 털 시뮬레이션 — UI, 스타일 저장, Gemini(AI 털 스타일리스트)
 * 서버 없이 브라우저에서 Gemini REST API를 직접 호출합니다. */
import { FurLab, PATTERNS } from "./fur.js";
import { BUILTIN, DEMO_AI, DEFAULTS } from "./presets.js";

const $ = (s) => document.querySelector(s);
const API = "https://generativelanguage.googleapis.com/v1beta/models/";
const Q = new URLSearchParams(location.search);
const DEMO = Q.has("demo");
const SPECIES = ["puff", "fox", "bear", "bunny"], ENVS = ["studio", "nature"];
const SLIDERS = [["length", 0.04, 0.45, 0.01], ["density", 40, 300, 5], ["shells", 8, 128, 4], ["stiffness", 0.3, 3, 0.05], ["gravity", 0, 1.5, 0.05], ["wind", 0, 1.2, 0.05], ["curl", 0, 1, 0.05], ["thick", 0.2, 0.5, 0.01]];
const state = {
  lang: Q.get("lang") || localStorage.getItem("fur.lang") || "ko",
  key: localStorage.getItem("fur.key") || "",
  model: localStorage.getItem("fur.model") || "gemini-2.5-flash",
  custom: JSON.parse(localStorage.getItem("fur.styles") || "[]"),
  styleId: localStorage.getItem("fur.style") || "mochi",
  cur: null,
};
if (DEMO) { state.custom = [...DEMO_AI, ...state.custom.filter((c) => !c.id.startsWith("ai_demo"))]; state.styleId = Q.get("style") || "ai_demo_yeti"; }
const t = (k) => I18N[state.lang][k] ?? k;
const L = (o) => (typeof o === "string" ? o : o?.[state.lang] ?? o?.ko ?? "");
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const all = () => [...BUILTIN, ...state.custom];
const saveCustom = () => localStorage.setItem("fur.styles", JSON.stringify(state.custom.filter((c) => !c.id.startsWith("ai_demo"))));
function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove("on"), 2600); }

/* ---------- Gemini ---------- */
async function gemini(text, schema) {
  if (!state.key) throw new Error(t("needKey"));
  const body = { contents: [{ role: "user", parts: [{ text }] }], generationConfig: { temperature: 1.0, responseMimeType: "application/json", responseSchema: schema } };
  const r = await fetch(API + encodeURIComponent(state.model) + ":generateContent", {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": state.key }, body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || r.statusText);
  return JSON.parse(j.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "{}");
}
const HEX = { type: "STRING", description: "#rrggbb" };
const STYLE_SCHEMA = {
  type: "OBJECT",
  properties: {
    name: { type: "STRING", description: "생물 이름(짧고 귀엽게)" },
    bio: { type: "STRING", description: "도감 설명 2문장: 서식지, 털의 특징과 그 이유" },
    species: { type: "STRING", enum: SPECIES },
    length: { type: "NUMBER", description: "털 길이 0.05~0.4" }, density: { type: "NUMBER", description: "밀도 60~260" },
    stiffness: { type: "NUMBER", description: "뻣뻣함 0.4~2.8 (낮을수록 잘 휨)" }, gravity: { type: "NUMBER", description: "0~1.2" },
    wind: { type: "NUMBER", description: "0~1" }, curl: { type: "NUMBER", description: "곱슬기 0~1" }, thick: { type: "NUMBER", description: "가닥 굵기 0.25~0.5" },
    root: HEX, tip: HEX, accent: HEX,
    pattern: { type: "STRING", enum: PATTERNS }, env: { type: "STRING", enum: ENVS },
  },
  required: ["name", "bio", "species", "length", "density", "stiffness", "gravity", "wind", "curl", "thick", "root", "tip", "accent", "pattern", "env"],
};
const clamp = (v, a, b, d) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d);
const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d);

async function stylize() {
  const out = $("#styleOut"), prompt = $("#styleIn").value.trim();
  if (!state.key) {
    if (!DEMO) { toast(t("needKey")); openKey(); return; }
    const i = (DEMO_AI.findIndex((d) => d.id === state.styleId) + 1) % DEMO_AI.length, d = DEMO_AI[i];
    $("#styleIn").value = L(d.prompt); select(d.id); out.textContent = `✨ ${L(d.name)}`; toast(t("demoStyled")); return;
  }
  const btn = $("#styleBtn"); btn.disabled = true; out.textContent = t("styling");
  try {
    const r = await gemini(`당신은 3D 애니메이션 스튜디오의 털(groom) 아티스트입니다. 아래 요청에 맞는 스타일라이즈드 생물의 털을 디자인하고, ${t("lang")}로 이름과 도감 설명을 쓰세요.
요청: "${prompt || "보는 순간 쓰다듬고 싶어지는 귀여운 생물"}"
가이드: 털 길이 0.05(짧은 벨벳)~0.4(긴 장모), 뻣뻣함이 낮을수록 바람과 중력에 잘 휩니다. 색은 뿌리(어두운 쪽)→끝(밝은 쪽) 그라데이션이며 accent는 무늬 색입니다.
pattern: solid 단색 / spots 점박이 / stripes 줄무늬 / belly 배·얼굴 쪽 밝게 / tips 털끝만 물들임. env: studio(어두운 스튜디오) / nature(초원).`, STYLE_SCHEMA);
    const c = { id: "ai_" + Date.now().toString(36), ai: true, prompt, name: r.name, bio: r.bio,
      species: SPECIES.includes(r.species) ? r.species : "puff", env: ENVS.includes(r.env) ? r.env : "studio", pattern: PATTERNS.includes(r.pattern) ? r.pattern : "solid",
      length: clamp(r.length, 0.04, 0.45, 0.2), density: Math.round(clamp(r.density, 40, 300, 140)), shells: 48, stiffness: clamp(r.stiffness, 0.3, 3, 1.2),
      gravity: clamp(r.gravity, 0, 1.5, 0.5), wind: clamp(r.wind, 0, 1.2, 0.3), curl: clamp(r.curl, 0, 1, 0.1), thick: clamp(r.thick, 0.2, 0.5, 0.4),
      root: hex(r.root, "#3b2a4a"), tip: hex(r.tip, "#f9a8d4"), accent: hex(r.accent, "#ffffff") };
    state.custom.push(c); saveCustom(); select(c.id); out.textContent = `✨ ${c.name}`; toast(t("styled"));
  } catch (e) { out.textContent = `${t("fail")}: ${e.message}`; }
  btn.disabled = false;
}

/* ---------- 렌더링 ---------- */
function renderStyles() {
  $("#styleList").innerHTML = all().map((s) => `<button data-id="${s.id}" class="${s.id === state.styleId ? "on" : ""}"><i class="sw" style="background:radial-gradient(circle at 35% 30%, ${s.tip}, ${s.root} 75%)"></i><span>${esc(L(s.name))}${s.ai ? `<span class="tag">${t("aiTag")}</span>` : ""}</span>${s.ai && !s.id.startsWith("ai_demo") ? `<span class="x" data-del="${s.id}" title="${t("del")}">✕</span>` : ""}</button>`).join("");
}
function renderControls() {
  const c = state.cur;
  $("#speciesSeg").innerHTML = SPECIES.map((k) => `<button data-sp="${k}" class="${c.species === k ? "on" : ""}">${I18N[state.lang].species[k]}</button>`).join("");
  $("#envSeg").innerHTML = ENVS.map((k) => `<button data-env="${k}" class="${c.env === k ? "on" : ""}">${t(k)}</button>`).join("");
  $("#sliders").innerHTML = SLIDERS.map(([k, a, b, st]) => `<label><span>${t(k)}</span><input type="range" data-k="${k}" min="${a}" max="${b}" step="${st}" value="${c[k]}"><output>${c[k]}</output></label>`).join("");
  $("#cRoot").value = c.root; $("#cTip").value = c.tip; $("#cAccent").value = c.accent;
  $("#patternSel").innerHTML = PATTERNS.map((p) => `<option value="${p}" ${c.pattern === p ? "selected" : ""}>${I18N[state.lang].patterns[p]}</option>`).join("");
  $("#hName").textContent = L(c.name);
  const bio = $("#bio"); bio.hidden = !c.bio; if (c.bio) bio.innerHTML = `<b>📖 ${t("bio")} · ${esc(L(c.name))}</b>${esc(L(c.bio))}`;
}
let lastFps = "–", lastStats = null;
function renderHud() { if (lastStats) $("#hStats").textContent = `${t("shells")} ${lastStats.shells} · ~${(lastStats.strands / 1000).toFixed(0)}k ${t("strands")}${lastFps >= 5 ? ` · ${lastFps} ${t("fps")}` : ""}`; } // FPS: 셰이더 컴파일 직후의 낮은 측정값은 숨김
function render() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
  $("#langBtn").textContent = state.lang === "ko" ? "EN" : "한국어";
  $("#styleIn").placeholder = t("stylePh"); $("#demoBar").hidden = !DEMO;
  renderStyles(); renderControls(); renderHud();
}

/* ---------- 연결 ---------- */
const lab = new FurLab($("#view"), { fps: (f) => { lastFps = f; renderHud(); }, stats: (s) => { lastStats = s; renderHud(); } });
window.lab = lab; // 디버그·스크린샷용
function select(id) {
  const s = all().find((x) => x.id === id) || BUILTIN[0];
  state.styleId = s.id; localStorage.setItem("fur.style", s.id);
  state.cur = { ...DEFAULTS, ...s }; lab.apply(state.cur); renderStyles(); renderControls();
}
function update(patch) {
  Object.assign(state.cur, patch); lab.apply(state.cur);
  const b = all().find((x) => x.id === state.styleId);
  if (b && b.ai && !b.id.startsWith("ai_demo")) { Object.assign(b, patch); saveCustom(); }
}

function openKey() { $("#keyIn").value = state.key; $("#modelIn").value = state.model; $("#keyDlg").showModal(); }
$("#keyBtn").onclick = openKey;
$("#keySave").onclick = () => {
  state.key = $("#keyIn").value.trim(); state.model = $("#modelIn").value.trim() || "gemini-2.5-flash";
  localStorage.setItem("fur.key", state.key); localStorage.setItem("fur.model", state.model); toast(t("saved"));
};
$("#langBtn").onclick = () => { state.lang = state.lang === "ko" ? "en" : "ko"; localStorage.setItem("fur.lang", state.lang); render(); };
$("#styleBtn").onclick = stylize;
$("#styleList").addEventListener("click", (e) => {
  const del = e.target.dataset.del;
  if (del) { e.stopPropagation(); state.custom = state.custom.filter((c) => c.id !== del); saveCustom(); if (state.styleId === del) select("mochi"); else renderStyles(); return; }
  const b = e.target.closest("button[data-id]"); if (b) select(b.dataset.id);
});
$("#speciesSeg").addEventListener("click", (e) => { const k = e.target.dataset.sp; if (k) { update({ species: k }); renderControls(); } });
$("#envSeg").addEventListener("click", (e) => { const k = e.target.dataset.env; if (k) { update({ env: k }); renderControls(); } });
$("#sliders").addEventListener("input", (e) => { const k = e.target.dataset.k; if (!k) return; const v = +e.target.value; e.target.nextElementSibling.textContent = v; update({ [k]: v }); });
[["#cRoot", "root"], ["#cTip", "tip"], ["#cAccent", "accent"]].forEach(([sel, k]) => $(sel).addEventListener("input", (e) => update({ [k]: e.target.value })));
$("#patternSel").onchange = (e) => update({ pattern: e.target.value });
$("#hopBtn").onclick = () => lab.hop();
$("#shakeBtn").onclick = () => lab.shake();
$("#gustBtn").onclick = () => lab.gust();
$("#spinChk").onchange = (e) => lab.setSpin(e.target.checked);

if (DEMO) { $("#spinChk").checked = true; lab.setSpin(true); }
select(state.styleId);
render();
