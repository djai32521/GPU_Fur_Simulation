# 🧶 3D 털 시뮬레이션 (GPU Fur Simulation)

> **Google AI Studio · Gemini API**와 **Three.js 셰이더**로 만든 무료 실시간 털 실험실
> 셸 텍스처링(shell texturing)으로 수만~수십만 가닥의 털을 브라우저에서 실시간 렌더링합니다. 중력·바람·관성·쓰다듬기에 반응하고, **Gemini AI 털 스타일리스트**가 말 한마디로 생물과 털을 디자인합니다.

**🔗 바로 사용하기:** https://djai32521.github.io/GPU_Fur_Simulation/
**🧪 API 키 없이 데모(미리 생성된 AI 스타일):** https://djai32521.github.io/GPU_Fur_Simulation/?demo

![3D 털 시뮬레이션 화면](docs/demo_ko.png)

## 주요 기능

| 기능 | 설명 |
|---|---|
| 🧶 GPU 털 렌더링 | 메시를 최대 128겹(셸)으로 인스턴싱, 프래그먼트 셰이더가 가닥마다 길이·굵기·색을 해시로 생성 |
| 🌬️ 털 물리 | 중력, 돌풍이 섞인 바람, 점프·흔들기 관성(스프링-댐퍼), 마우스로 쓰다듬으면 털이 눌림 |
| 🐾 생물 4종 | 모찌(솜뭉치) · 여우 · 곰 · 토끼 — 타원체 파트 조합, 머리 끄덕임·꼬리 흔들기 애니메이션 |
| 🎨 스타일 편집 | 길이·밀도·셸 수·뻣뻣함·중력·바람·곱슬기·굵기 슬라이더, 뿌리/끝/무늬 색, 무늬 5종 |
| 🌄 환경 2종 | 어두운 스튜디오(림 라이트) · 자연(하늘 + 같은 셰이더로 만든 바람에 흔들리는 잔디) |
| ✨ AI 털 스타일리스트 | "눈 덮인 산의 아기 설인, 끝이 하늘색인 긴 털" → Gemini 구조화 출력(JSON)으로 전체 스타일 + 도감 설명 생성 |
| 🌐 한국어 / English | 기본 한국어, 상단 버튼으로 전환 (`?lang=en`) |
| 🔒 개인정보 | 서버 없음. API 키·스타일은 브라우저 localStorage에만 저장 |

## 사용 방법

1. 키 없이 바로 생물을 고르고 슬라이더로 털을 바꿔 볼 수 있습니다. 화면을 드래그하면 회전, 털 위로 커서를 움직이면 쓰다듬기.
2. AI 기능을 쓰려면 [Google AI Studio](https://aistudio.google.com/apikey)에서 **Get API key** → 무료 키를 발급합니다.
3. 오른쪽 위 **API 키** 버튼에 붙여넣고 저장합니다. (기본 모델: `gemini-2.5-flash`)
4. **AI 털 스타일리스트**에 원하는 생물과 털을 설명하고 **스타일 생성**을 누르면 새 스타일이 목록에 추가됩니다.

## 핵심 코드 — 셸 텍스처링 셰이더

```glsl
// vertex: 인스턴스 번호 = 셸 높이 h(0~1). 법선 방향으로 밀고, 힘은 h²에 비례해 끝으로 갈수록 크게 휨
float h = (float(gl_InstanceID) + 1.0) / uShells;
vec3 f = (uForce + uWind * gust) / uStiff;          // 중력 + 관성 + 바람
vec3 p = wp + wn * L * h + f * L * h * h + curl;

// fragment: UV 격자 한 칸 = 털 한 가닥. 해시로 길이를 정하고, 위로 갈수록 가늘게 잘라냄
vec2 cell = floor(vUv * uAspect * uDensity), f = fract(vUv * uAspect * uDensity) - 0.5;
float len = mix(0.5, 1.0, hash(cell));
if (vH > len) discard;
if (length(f - jitter) > uThick * (1.0 - t * 0.7)) discard;
```

`THREE.InstancedMesh` 하나로 모든 셸을 한 번의 드로우 콜로 그립니다. 유니폼 객체를 모든 털 재질이 공유하므로 슬라이더를 움직이면 즉시 반영됩니다.

## 로컬 실행

빌드 과정이 없는 순수 HTML/CSS/JS(ES 모듈) 앱입니다. 모듈을 쓰므로 `file://`이 아니라 로컬 서버로 여세요.

```bash
git clone https://github.com/djai32521/GPU_Fur_Simulation.git
cd GPU_Fur_Simulation
npx serve .        # 또는 python -m http.server 8080
```

## 파일 구조

```
index.html   화면 구조 + SEO 메타태그 + JSON-LD + importmap(three@0.170.0)
fur.js       털 엔진: 셸 셰이더(GLSL), 생물 체형, 환경, 관성 스프링, 쓰다듬기 레이캐스트
presets.js   기본 스타일 4종 + 데모용 AI 스타일
app.js       UI, 스타일 저장, Gemini 호출(AI 털 스타일리스트)
i18n.js      한국어/영어 문구
styles.css   스타일 (반응형)
```

## 시리즈: Google AI Studio로 만드는 AI 앱 17선

6. 데스크 레이서
7. **3D 털 시뮬레이션** ← 지금 보는 앱
8. AI 아케이드 게임 생성기

## 라이선스

MIT

---

### English

**GPU Fur Simulation** — a real-time fur lab built with Three.js shaders and Google AI Studio (Gemini API). Shell texturing renders tens to hundreds of thousands of strands in the browser; the fur reacts to gravity, gusty wind, hop/shake inertia and petting with your cursor. Pick a creature (puffball, fox, bear, bunny), tweak length, density, stiffness, curl and colors, and switch between a studio and a meadow whose grass uses the same shader. Describe a creature in plain words and Gemini designs the whole groom as structured JSON plus a field-guide entry. `?demo` works without an API key. Korean by default, English via the top-right toggle.
