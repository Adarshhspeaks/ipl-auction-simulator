# IPL Auction Simulator ko Public Link par Deploy Karna 🏏

Shivam, ye guide tumhe step-by-step batayegi ki is website ko ek **public internet link** par kaise live karna hai, taaki dost kahin se bhi join karke **full real multiplayer** khel saken.

> ⚠️ Ek sach baat pehle: abhi website **public deploy nahi hui hai**. Public link tabhi milega jab tum ek hosting account (Render ya Railway) connect karke deploy karoge. Is guide ke steps follow karte hi tumhe apna link mil jayega, jaise `https://ipl-auction-simulator.onrender.com`.

**Total time:** pehli baar ~20–30 minute. **Cost:** shuru mein ₹0 (free tier).

---

## Step 0 — Tumhe kya chahiye

1. Ek **GitHub account** (free) — github.com par banao agar nahi hai.
2. Ye project ki **zip file** (`ipl-auction-simulator-public.zip`) — jo tumhe mili hai.
3. Ek **Render account** (free, recommended) — render.com, GitHub se hi sign up ho jata hai.

Koi password ya card detail kisi ko mat dena. Sab kuch tumhare apne accounts mein hoga.

---

## Step 1 — Code GitHub par daalo

1. Zip file ko apne computer/phone par **extract (unzip)** karo. Ek folder milega jisme `package.json`, `src`, `public` wagera honge.
2. GitHub par jao → upar right mein **+** → **New repository**.
3. Repository name rakho: `ipl-auction-simulator` → **Public** ya **Private** (dono chalega) → **Create repository**.
4. Nayi repo page par **"uploading an existing file"** link par click karo.
5. Extract kiye hue folder ke **andar ki saari files/folders** drag karke upload karo.
   - Dhyaan do: `package.json` repo ke root mein hona chahiye (kisi extra folder ke andar nahi).
   - `node_modules` folder upload **mat** karo (agar hai toh) — woh zaroori nahi hai.
6. Neeche **Commit changes** dabao.

✅ Ho gaya toh repo mein `package.json`, `render.yaml`, `src`, `public` dikhne chahiye.

---

## Step 2 — Render par deploy karo (Recommended)

1. **render.com** par jao → **Get Started** → **GitHub se sign in** karo.
2. Dashboard mein **New +** → **Web Service**.
3. **Connect a repository** mein apni `ipl-auction-simulator` repo chuno → **Connect**.
4. Settings aise rakho:
   | Setting | Value |
   |---|---|
   | Name | `ipl-auction-simulator` |
   | Region | **Singapore** (India ke sabse paas, kam lag) |
   | Branch | `main` |
   | Runtime | **Node** |
   | Build Command | `npm ci --omit=dev` |
   | Start Command | `npm start` |
   | Instance Type | **Free** |
5. **Environment Variables** section mein ye add karo:
   - `NODE_ENV` = `production`
   - `NODE_VERSION` = `22`
   - (`DATABASE_URL` abhi khaali chhod sakte ho — Step 4 mein bataya hai)
6. **Create Web Service** dabao aur 2–5 minute wait karo. Logs mein jab ye dikhe:
   ```
   IPL Auction Simulator listening on :10000 (354 players)
   ```
   toh samjho deploy ho gaya! 🎉
7. Upar tumhe apna **public link** milega, jaise:
   `https://ipl-auction-simulator.onrender.com`
   Yehi link doston ko bhejna hai.

> Note: Port Render khud set karta hai. Tumhe `PORT` set karne ki zaroorat nahi hai.

---

## Step 3 — Pehla test dost ke saath karo

1. Apna public link kholo → **Room banao**, apni team chuno.
2. Lobby mein **Copy invite link** dabao aur WhatsApp par ek dost ko bhejo.
3. Dost link kholega → room code pehle se bhara milega → naam daal kar apni team claim kare.
4. Ek aur dost ko **Spectate link** bhej kar dekho — woh bina team liye live dekh payega.
5. Trading window start karke ek chhota test karo: trade, retention, ek-do bids, SOLD celebration sound.

Sab sahi chale toh 10 doston wali full auction ke liye ready ho! 🔥

---

## Step 4 — (Recommended) Database jodo, taaki room restart par na ude

Bina database ke bhi game chalega, lekin agar server restart ho jaye (free tier par hota hai), toh chal raha room kho sakta hai. Database jodne se room state save ho jata hai aur restart ke baad wapas aa jata hai.

**Sabse asaan free option — Neon Postgres:**

1. **neon.tech** par free account banao → **Create project**.
2. Project banne par **Connection string** milegi, kuch aisi:
   `postgresql://user:password@ep-xxxx.aws.neon.tech/dbname?sslmode=require`
3. Render dashboard → apni service → **Environment** → **Add Environment Variable**:
   - Key: `DATABASE_URL`
   - Value: woh connection string paste karo.
4. **Save Changes** — Render khud dobara deploy kar dega.
5. Logs mein `PostgreSQL connected` dikha toh ho gaya.

> Connection string password jaisi hoti hai — kisi ke saath share mat karo, GitHub par mat daalo. Sirf Render ke Environment section mein rakho.

---

## Step 5 — Free tier ki limits (sach jaan lo)

- **Sleep:** Render free service ~15 minute bina use ke **so jati hai**. Agla dost link kholega toh pehli baar **30–60 second** lag sakta hai jaagne mein. Auction se 5 minute pehle link khol kar jaga lena.
- **Ek hi instance:** Ye app ek server instance ke liye bana hai (20 log/room ke liye kaafi hai). Multiple instances mat chalana, warna rooms alag-alag server par bant jayenge.
- **Paid kab lena hai?** Jab dost roz khelne lagein aur sleep/cold-start pareshan kare, toh Render ka sabse chhota paid instance (~$7/month ke aas-paas) le lena — phir service hamesha jaagi rahegi. Prices badal sakte hain, Render ki site par current price check kar lena.
- **Database:** Neon free tier chhote use ke liye kaafi hai. Render ka apna free Postgres time-limited hota hai, isliye Neon zyada sahi hai.

---

## Alternative — Railway par deploy

Agar Render pasand na aaye toh **railway.app** bhi chalega:

1. Railway par GitHub se sign in karo → **New Project** → **Deploy from GitHub repo** → apni repo chuno.
2. Railway khud Node app pehchan lega. Start command `npm start` rakho (project mein `railway.json` pehle se hai).
3. **Variables** mein `NODE_ENV=production` add karo. Database chahiye toh Railway mein **New → Database → PostgreSQL** add karo, `DATABASE_URL` khud mil jayega — use service ke variables mein reference kar do.
4. **Settings → Networking → Generate Domain** dabao — public link mil jayega.
5. Note: Railway free trial credits ke baad paid plan (Hobby, ~$5/month se shuru) lag sakta hai. Current pricing site par check kar lena.

---

## Optional — Apna custom domain

Agar tumhare paas domain hai (jaise `shivamauction.in`):

1. Render service → **Settings → Custom Domains → Add Custom Domain**.
2. Render jo DNS record bataye (CNAME), woh apne domain provider (GoDaddy/Namecheap/Cloudflare) ke DNS mein add karo.
3. Kuch der mein HTTPS certificate khud ban jayega aur tumhara domain live ho jayega.

---

## Kuch atke toh — common problems

| Problem | Hal |
|---|---|
| Build fail ho gaya | Logs dekho. Aksar `package.json` root mein nahi hota — Step 1 dobara check karo. |
| Page khul raha hai, par room join nahi ho raha | Page refresh karo. Internet slow ho toh Socket.IO polling par gir jata hai, phir bhi chalna chahiye. |
| Pehli baar link bahut slow khula | Free tier so raha tha — 30–60 second wait karo, phir tez chalega. |
| Auction beech mein room gayab | Server restart hua hoga. Step 4 wala database jod do, phir room restart ke baad bhi wapas aayega. |
| Sound nahi aa raha | Phone silent mode se hatao, aur page par ek baar tap karo (browser bina tap ke sound nahi bajata). Header mein 🔊 button bhi check karo. |
| Dost ko invite link se code nahi bhara | Link poora copy hua hai ya nahi dekho — usme `?room=XXXXXX` hona chahiye. Code haath se bhi daal sakte ho. |

---

## Local computer par chalana ho toh

```bash
npm install
npm start
# phir browser mein http://localhost:3000 kholo
npm test   # end-to-end smoke test
```

---

**Summary:** GitHub par code → Render par Web Service → public link ready. Database jod doge toh rooms restart-proof bhi ho jayenge. All the best, Shivam — pehli public auction mein kaunsi team loge? 🏏
