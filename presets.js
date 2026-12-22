// 기본 스타일 + ?demo 용 "미리 생성된 AI 스타일"(Gemini 응답 예시)
export const DEFAULTS = { species: "puff", length: 0.22, density: 140, shells: 48, stiffness: 1.2, gravity: 0.5, wind: 0.25, curl: 0.1, thick: 0.42, root: "#3b2a4a", tip: "#f9a8d4", accent: "#ffffff", pattern: "tips", env: "studio" };

export const BUILTIN = [
  { id: "mochi", name: { ko: "솜사탕 모찌", en: "Cotton Mochi" }, ...DEFAULTS },
  { id: "fox", name: { ko: "노을 여우", en: "Sunset Fox" }, species: "fox", length: 0.16, density: 170, shells: 48, stiffness: 1.6, gravity: 0.35, wind: 0.3, curl: 0.05, thick: 0.38, root: "#5a1f06", tip: "#f97316", accent: "#fff7ed", pattern: "belly", env: "nature" },
  { id: "bear", name: { ko: "코코아 곰", en: "Cocoa Bear" }, species: "bear", length: 0.14, density: 120, shells: 40, stiffness: 2.2, gravity: 0.3, wind: 0.15, curl: 0.35, thick: 0.5, root: "#1c0f08", tip: "#7c4a2d", accent: "#c08457", pattern: "belly", env: "studio" },
  { id: "bunny", name: { ko: "점박이 토끼", en: "Spotted Bunny" }, species: "bunny", length: 0.18, density: 160, shells: 48, stiffness: 1.0, gravity: 0.45, wind: 0.3, curl: 0.15, thick: 0.4, root: "#9ca3af", tip: "#f8fafc", accent: "#3f3f46", pattern: "spots", env: "nature" },
];

export const DEMO_AI = [
  {
    id: "ai_demo_yeti", ai: true,
    prompt: { ko: "눈 덮인 산에 사는 아기 설인, 털끝이 은은한 하늘색이고 바람에 잘 날리는 긴 털", en: "A baby yeti from snowy peaks, long wind-swept fur with pale sky-blue tips" },
    name: { ko: "눈꽃 설인", en: "Snowflake Yeti" },
    bio: { ko: "해발 4,000m 눈밭에서만 발견되는 아기 설인. 길고 가벼운 털이 바람을 머금어 실제 몸집보다 두 배는 커 보이며, 햇빛을 받으면 털끝이 하늘색으로 반짝여 눈 속에서 완벽하게 숨는다.", en: "Found only on snowfields above 4,000 m. Its long, airy coat traps the wind so it looks twice its size, and the pale blue tips sparkle in the sun — perfect camouflage in fresh snow." },
    species: "bear", length: 0.34, density: 150, shells: 64, stiffness: 0.7, gravity: 0.55, wind: 0.7, curl: 0.2, thick: 0.36, root: "#94a3b8", tip: "#f8fafc", accent: "#7dd3fc", pattern: "tips", env: "nature",
  },
  {
    id: "ai_demo_moss", ai: true,
    prompt: { ko: "숲속 이끼 위에 사는 작은 정령, 초록 줄무늬가 있는 짧고 곱슬한 털", en: "A tiny forest spirit living on moss, short curly fur with green stripes" },
    name: { ko: "이끼 정령 포포", en: "Popo the Moss Sprite" },
    bio: { ko: "비 온 다음 날 이끼 낀 바위 위에서 뒹구는 손바닥만 한 정령. 짧고 곱슬한 털 사이에 이슬을 모아 두었다가 목마른 새싹에게 나눠 준다고 전해진다.", en: "A palm-sized sprite that rolls on mossy rocks the day after rain. Legend says it stores dew in its short curly coat and shares it with thirsty sprouts." },
    species: "puff", length: 0.12, density: 190, shells: 40, stiffness: 2.0, gravity: 0.2, wind: 0.2, curl: 0.7, thick: 0.46, root: "#14532d", tip: "#86efac", accent: "#166534", pattern: "stripes", env: "nature",
  },
];
