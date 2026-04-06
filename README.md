# DataPilot

涓€涓寮忕粨鏋勭殑鈥滄暟鎹垎鏋愪富棰樷€?AI Web 椤圭洰锛屽寘鍚細

- 楂樼骇鎰熻惤鍦伴椤?- 鐧诲綍涓庝釜浜烘ā鍨嬭缃?- 宸﹀彸鍙屾爮 AI 鏁版嵁鍒嗘瀽宸ヤ綔鍙?- Mini-Agent 椋庢牸鍚庣鏋舵瀯
- Skills 鑷姩鎵弿
- Tools 鎵ц閾捐矾
- Trace / Code / Charts / Tables / Report 鑱斿姩

## 鎶€鏈爤

- Frontend: Next.js 15 + TypeScript + Tailwind CSS + shadcn 椋庢牸缁勪欢
- Backend: FastAPI + SQLModel
- Database: SQLite
- Charts: ECharts
- Auth: JWT Cookie
- Streaming: SSE

## 榛樿绠＄悊鍛?
- 鐢ㄦ埛鍚嶏細`admin`
- 瀵嗙爜锛歚crj`

## 鐩綍缁撴瀯

```text
didata/
  frontend/
  backend/
    app/
      api/
      core/
      agent/
        agent.py
        llm.py
        memory.py
        context_manager.py
        tracer.py
        tool_registry.py
        skill_loader.py
        schemas.py
        prompts/
        skills/
        tools/
      models/
      services/
      db/
      schemas/
  docs/
  sample-data/
  docker-compose.yml
```

## 鏈湴鍚姩

### 鏂瑰紡涓€锛氬垎鍒惎鍔ㄥ墠鍚庣

1. 鍚庣

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
# windows 锛?.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
# python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

2. 鍓嶇

```bash
cd frontend
npm install
npm run dev
```

3. 璁块棶鍦板潃

- 鍓嶇锛歔http://localhost:3000](http://localhost:3000)
- 鍚庣 API锛歔http://localhost:8000](http://localhost:8000)

### 鏂瑰紡浜岋細Docker Compose

```bash
docker compose up --build
```

## 鐜鍙橀噺

鍏堝鍒剁ず渚嬫枃浠讹細

- 鏍圭洰褰曪細`.env.example -> .env`
- 鍓嶇锛歚frontend/.env.example -> frontend/.env.local`
- 鍚庣锛歚backend/.env.example -> backend/.env`锛堝彲閫夛級

鍏抽敭鍙橀噺锛?
- `SECRET_KEY`
- `FERNET_KEY`
- `CORS_ORIGINS`
- `NEXT_PUBLIC_API_URL`
- `BACKEND_INTERNAL_ORIGIN`
- `CORS_ORIGIN_REGEX`

## 鏈満 + 鍙︿竴鍙拌澶囪闂?
鎺ㄨ崘浣跨敤鈥滃墠绔粺涓€鍏ュ彛 + 鍚屾簮 `/api` 浠ｇ悊鍚庣鈥濈殑鏂瑰紡璁块棶绯荤粺銆傛祻瑙堝櫒濮嬬粓璁块棶鍓嶇 `3000` 绔彛锛屼笉瑕佸湪娴忚鍣ㄩ噷鐩存帴鎶婂悗绔?`8000` 褰撴垚椤甸潰鍏ュ彛銆?
### 鍚姩椤哄簭

1. 鍦ㄤ富鏈轰笂鍚姩鍚庣锛?
```bash
cd backend
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

2. 鍦ㄤ富鏈轰笂鍚姩鍓嶇锛?
```bash
cd frontend
npm run dev
```

### 鍓嶇鐜鍙橀噺

鍓嶇寤鸿淇濇寔浠ヤ笅閰嶇疆锛?
```bash
# frontend/.env.local
NEXT_PUBLIC_API_URL=/api
BACKEND_INTERNAL_ORIGIN=http://127.0.0.1:8000
```

鍚箟濡備笅锛?
- `NEXT_PUBLIC_API_URL=/api`
  娴忚鍣ㄥ彧璇锋眰褰撳墠鍓嶇绔欑偣涓嬬殑 `/api`銆?- `BACKEND_INTERNAL_ORIGIN=http://127.0.0.1:8000`
  鐢?Next.js 鏈嶅姟鍣ㄦ妸 `/api/*` 浠ｇ悊鍒颁富鏈烘湰鍦板悗绔€?
### 璁块棶鍦板潃

- 鏈満娴忚鍣ㄨ闂細[http://localhost:3000](http://localhost:3000)
- 鍚屼竴灞€鍩熺綉鍐呯殑鍙︿竴鍙拌澶囪闂細`http://<涓绘満灞€鍩熺綉IP>:3000`

渚嬪涓绘満 IP 鏄?`192.168.1.25`锛屽彟涓€鍙拌澶囧氨璁块棶 `http://192.168.1.25:3000`銆?
### 涓轰粈涔堣繖鏍烽厤缃?
杩欐牱鍙互鍚屾椂瑙ｅ喅涓嬮潰鍑犱釜闂锛?
- 鍙︿竴鍙拌澶囦笉浼氭妸 `localhost` 瑙ｆ瀽鎴愬畠鑷繁锛岄伩鍏嶁€滆姹備笉鍒版纭悗绔€?- 娴忚鍣ㄤ笉浼氱洿鎺ヨ法鍩熻姹傚悗绔紝閬垮厤琚?CORS 鎷︽埅
- 娴忚鍣ㄧ粺涓€璧板墠绔唬鐞嗭紝鍚庣涓嶅彲杈炬垨瓒呮椂鏃跺彲浠ヨ繑鍥炴洿鏄庣‘鐨勯敊璇紝鑰屼笉鏄８ `Failed to fetch`

### 鑱旂綉涓庨槻鐏瑕佹眰

濡傛灉瑕佽鍙︿竴鍙拌澶囪兘璁块棶锛岃纭锛?
- 涓ゅ彴璁惧鍦ㄥ悓涓€灞€鍩熺綉
- 涓绘満闃茬伀澧欐病鏈夋嫤鎴?`3000` 鍜?`8000` 绔彛
- 鍚庣宸茬粡姝ｅ父鍚姩锛屼富鏈轰笂鍙厛璁块棶 [http://localhost:8000/health](http://localhost:8000/health) 鑷

### 鍚岃处鍙峰绔櫥褰?
褰撳墠绛栫暐鏄€滄柊鐧诲綍韪㈡帀鏃х櫥褰曗€濓細

- 鍚屼竴涓处鍙峰彲浠ュ湪鍙︿竴鍙拌澶囬噸鏂扮櫥褰?- 鏂扮櫥褰曟垚鍔熷悗锛屾棫璁惧涓婄殑浼氳瘽浼氬湪涓嬩竴娆¤姹傛椂澶辨晥
- 鏃ц澶囦細鏀跺埌鈥滆处鍙峰凡鍦ㄥ叾浠栬澶囩櫥褰曪紝璇烽噸鏂扮櫥褰曗€濈殑鎻愮ず

### 鍗囩骇鐜版湁鏁版嵁搴撴椂鐨勬敞鎰忎簨椤?
濡傛灉浣犳槸浠庢棫鐗堟湰鍗囩骇杩囨潵锛岃鍏堝仠姝㈡棫鐨勫悗绔繘绋嬶紝鍐嶅惎鍔ㄦ柊鐗堝悗绔竴娆°€傚惎鍔ㄦ椂浼氳嚜鍔ㄤ负 `users` 琛ㄨˉ鍏?`session_version` 瀛楁锛岀敤浜庡绔櫥褰曟帶鍒躲€?
## 椤甸潰璇存槑

### 棣栭〉

- 椤堕儴瀵艰埅锛歀ogo銆侀椤点€佷骇鍝佺壒鎬с€佺櫥褰?- Hero锛氬搧鐗屽寲澶ф爣棰樸€佺鎶€鎰熻儗鏅€佷富 CTA 鈥滃紑濮嬪璇濃€?- 鐗规€у尯锛氳嚜鐒惰瑷€鍒嗘瀽鏁版嵁銆佽嚜鍔ㄥ浘琛ㄣ€佷唬鐮佷笌鎶ュ憡銆佽繃绋嬪彲杩借釜

### 宸ヤ綔鍙?
- 椤堕儴锛歀ogo銆佸綋鍓嶄細璇濄€佺敤鎴疯彍鍗?- 涓讳綋宸﹀彸鍒嗘爮锛?  - 宸︿晶锛氫細璇濆巻鍙?+ 鑱婂ぉ鍖?+ 杈撳叆妗?  - 鍙充晶锛歍race / Code / Charts / Tables / Report
- 鍙充晶涓嶆槸鏅€氭棩蹇楀垪琛紝鑰屾槸鎸?`step_index` 缁勭粐鐨勫彲瑙嗗寲姝ラ娴?
## 宸插疄鐜?API

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/me`
- `GET /api/settings`
- `PUT /api/settings`
- `POST /api/settings/test-connection`
- `GET /api/conversations`
- `POST /api/conversations`
- `GET /api/conversations/{id}`
- `POST /api/conversations/{id}/messages`
- `POST /api/uploads/csv`
- `GET /api/artifacts/{id}`
- `GET /api/traces/{conversation_id}`

## 鏁版嵁妯″瀷

- `users`
- `user_settings`
- `conversations`
- `messages`
- `trace_events`
- `artifacts`

## Happy Path

1. 鎵撳紑棣栭〉锛岀偣鍑烩€滃紑濮嬪璇濃€?2. 浣跨敤 `admin / crj` 鐧诲綍
3. 杩涘叆鈥滀釜浜鸿处鍙?/ 璁剧疆鈥?4. 閰嶇疆锛?   - LLM API Key
   - Base URL
   - Model
5. 鐐瑰嚮 `Test Connection`
6. 杩涘叆宸ヤ綔鍙?7. 涓婁紶 `sample-data/sales_demo.csv`
8. 鍙戦€侊細`甯垜鍒嗘瀽閿€鍞秼鍔垮苟缁欏嚭鍏抽敭娲炲療`
9. 瑙傚療锛?   - 宸︿晶 Assistant 鎸佺画娴佸紡鏇存柊
   - 鍙充晶 Trace 灞曠ず姝ラ娴?   - Code 灞曠ず Python / SQL
   - Charts 灞曠ず ECharts 鍥?   - Tables 灞曠ず鎵ц缁撴灉琛?   - Report 灞曠ず鏈€缁?Markdown 鎶ュ憡

## 濡備綍鏂板涓€涓?Skill

1. 鏂板缓鐩綍锛?
```text
backend/app/agent/skills/my-new-skill/
```

2. 鏂板缓 `SKILL.md`

绀轰緥锛?
```md
---
name: anomaly-detection
summary: 璇嗗埆鏃堕棿搴忓垪鎴栨寚鏍囦腑鐨勫紓甯哥偣骞剁粰鍑鸿В閲婂缓璁€?tags: [anomaly, outlier]
triggers: [寮傚父, 娉㈠姩, outlier]
version: 1.0.0
---

# Anomaly Detection

鐢ㄤ簬鍦ㄧ粨鏋滆〃鎴栧師濮嬫寚鏍囦腑鍙戠幇寮傚父宄板€笺€佸紓甯镐笅闄嶅拰绂荤兢鐐广€?```

3. 閲嶅惎鍚庣

涓嶉渶瑕佹敼涓氬姟浠ｇ爜锛宍SkillLoader` 浼氳嚜鍔ㄦ壂鎻忓苟鍔犲叆 registry銆?
## 涓轰粈涔堣繖涓?Skill 鏈哄埗绗﹀悎 Mini-Agent 椋庢牸

- Skills 涓庝富涓氬姟閫昏緫瑙ｈ€?- 閫氳繃鐩綍鎵弿鑷姩鍙戠幇
- 閫氳繃 registry 缁熶竴绠＄悊
- Agent 鎵ц寰幆涓寜鎰忓浘妫€绱㈠拰閫夋嫨
- 鍓嶇鍙睍绀?skill 鍚嶇О涓庢憳瑕侊紝涓嶆毚闇?SKILL 鍘熸枃
- 鑳藉钩婊戞墿灞曞埌鏇村 skill銆乼ool 鍜屽閮ㄦ帴鍙?
璇︾粏璇存槑瑙?[docs/architecture.md](docs/architecture.md)銆?
