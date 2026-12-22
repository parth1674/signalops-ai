# SignalOps AI setup guide

## 1. Windows par locally chalao

Yeh guide **Command Prompt (CMD)** ke liye hai. `Copy-Item` PowerShell ka command hai. CMD mein `copy` use karo. Command ke end mein `\` mat lagao.

1. Node.js 22 ya newer install karo from [nodejs.org](https://nodejs.org/). Naya CMD window kholo.
2. Neeche ke commands ek-ek karke chalao.

```bat
cd /d "C:\Users\parth\OneDrive\Documents\New project\signalops-ai"
node --version
npm --version
if not exist .env.local copy .env.example .env.local
npm ci
npm run dev
```

3. Browser mein [http://localhost:3000](http://localhost:3000) kholo. Agar 3000 busy ho, terminal mein jo URL aaye use kholo.
4. Copilot mein koi suggested question bhejo. Demo mode bina paid key ke chalega. Metrics sample data se update hoti hain.
5. Server rokne ke liye CMD mein `Ctrl+C` dabao. `.env.local` badalne ke baad `npm run dev` dobara chalao.

`npm ci` dependency install karta hai. Agar lockfile mismatch aaye, error check karo aur `npm install` chala kar dobara try karo. Agar PowerShell use kar rahe ho, tab `Copy-Item .env.example .env.local` chal sakta hai. Existing `.env.local` ko overwrite mat karo.

## 2. Supabase setup

Supabase Postgres database aur Realtime subscription ke liye hai. Is project mein yeh optional hai. Free plan se shuru kar sakte ho. Free plan ki usage limits aur inactivity pausing check karo on [Supabase pricing](https://supabase.com/pricing). Pro paid hai aur usage charges lag sakte hain. Sirf key copy karne se charge nahi lagta.

1. [supabase.com/dashboard](https://supabase.com/dashboard) par sign in karo aur **New project** chuno. Free organization/plan select karo, project name aur database password set karo. Database password ko API key samajh kar app mein mat daalna.
2. Project ready hone par **SQL Editor → New query** kholo. Apne editor mein `supabase/schema.sql` kholo, poori SQL copy karo aur **Run** dabao. Table aur demo read policy banegi. Sirf synthetic demo data use karo.
3. Project ke **Connect** ya **Settings → API Keys** mein Project URL aur **Publishable key** dhoondo. **Secret keys** mein server secret key copy karo. Naye keys aam taur par `sb_publishable_` aur `sb_secret_` se shuru hote hain. [Official key guide](https://supabase.com/docs/guides/getting-started/api-keys) mein details hain.
4. CMD mein project folder se `notepad .env.local` chalao. Values apne dashboard se bharo. Neeche ke placeholders ko actual values se replace karo.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY=YOUR_SERVER_SECRET_KEY
INGEST_WEBHOOK_SECRET=YOUR_RANDOM_TOKEN
```

5. Webhook token khud generate karo. CMD mein yeh command chalao aur output ko `INGEST_WEBHOOK_SECRET` mein paste karo.

```bat
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

6. File save karo, dev server restart karo. Dashboard par Realtime connection check karo. Timeline ka test signal action webhook token maange to wahi generated token do. Event database mein save hoga aur connected dashboards ko insert notification milegi.

### Sign in aur create account

Supabase Dashboard mein **Authentication → Providers → Email** enabled rakho. **Authentication → URL Configuration** mein local Site URL `http://localhost:3000` aur redirect URL `http://localhost:3000` configure karo. Production deploy ke baad apna Vercel URL bhi allowed redirects mein add karo. Dashboard par **Create account** se email aur password submit karo. Email confirmation enabled hai toh inbox ka confirmation link kholo, phir **Sign in** karo. Live AI ke liye signed-in session chahiye jab Supabase configured ho. Supabase ke default email delivery limits apply ho sakte hain.

Supabase keys ke bina dashboard guest demo ke roop mein khulta hai. Account dialog setup ka message dikhata hai aur account creation disabled rehti hai. Maya aur Northstar sample incident data hain, signed-in users nahi.

`SUPABASE_SECRET_KEY` aur webhook token private hain. Inhe GitHub, screenshots, chat ya `NEXT_PUBLIC_` variables mein mat daalna. Publishable key browser ke liye hai, isliye SQL ki RLS policy zaroor run karo. Yeh demo policy public sample rows ko read karne deti hai.

## 3. Actual Gen AI enable karna

OpenAI API key alag service ki hai. ChatGPT subscription API usage cover nahi karti. [API keys](https://platform.openai.com/api-keys) par key banao aur [API billing](https://platform.openai.com/settings/organization/billing) check karo. Model calls usage ke hisaab se charge ho sakti hain. [Billing guide](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform) dekho. Budget alerts aur available spending controls set karo. Prepaid billing ho to auto-recharge settings bhi check karo.

`.env.local` mein add karo aur server restart karo.

```dotenv
OPENAI_API_KEY=YOUR_OPENAI_API_KEY
OPENAI_MODEL=gpt-4.1-mini
```

Account par model available hona chahiye. Agar key nahi hai ya kharcha avoid karna hai, values blank rakho aur demo mode use karo. Live agent sample metrics, deploy aur runbooks ko read-only tools se inspect karta hai. Production changes execute nahi karta.

`credit_balance_exhausted` ya quota error par [OpenAI API billing](https://platform.openai.com/settings/organization/billing) check karo. API credits purchase karna tumhara decision hai. Provider unavailable ho toh dashboard local sample response dikhata hai. Investigation lab mein hypothesis select karke checks mark karo aur Ask copilot dabao.

## 4. Upstash rate limiting

Production mein live AI aur webhook routes ko distributed rate limiter chahiye. [Upstash console](https://console.upstash.com/) mein Redis database banao. REST API section se REST URL aur token lo. Free tier ki limits [pricing](https://upstash.com/pricing/redis) par check karo.

```dotenv
UPSTASH_REDIS_REST_URL=YOUR_REST_URL
UPSTASH_REDIS_REST_TOKEN=YOUR_REST_TOKEN
```

Token server-only rakho. Local development mein Upstash ki zaroorat nahi hai. Production mein limiter missing ya unavailable ho to protected routes request reject karte hain.

## 5. GitHub aur Vercel par deploy

1. GitHub par `signalops-ai` repository banao. Repo ka root isi folder ke contents hone chahiye. `.env.local`, `node_modules`, `.next` aur secrets upload mat karo. `.env.example` blank template hai aur commit karna theek hai. `package-lock.json` commit karo.
2. [Vercel](https://vercel.com/) par sign in karo aur **Add New → Project** mein GitHub repo import karo. Framework Next.js aur root directory repo root rakho.
3. **Environment Variables** mein production ke liye upar wale values add karo. Demo-only deploy ke liye keys optional hain. Live AI ke liye `OPENAI_API_KEY`, `OPENAI_MODEL` aur dono Upstash variables chahiye. Realtime ke liye Supabase URL, publishable key, secret key aur webhook token add karo aur SQL pehle run karo.
4. **Deploy** dabao. Deployment URL kholo aur copilot, timeline aur connection status test karo. Env values badalne ke baad redeploy karo. `NEXT_PUBLIC_` values build ke waqt browser bundle mein aati hain.
5. [Vercel pricing](https://vercel.com/pricing) check karo. Hobby personal/non-commercial use ke liye free tier deta hai, limits apply hoti hain. Commercial use aur higher usage ke liye plan terms check karo.

### Phone se email confirmation

1. Vercel deployment ka HTTPS URL copy karo, jaise `https://your-project.vercel.app`.
2. Vercel Environment Variables mein `NEXT_PUBLIC_SITE_URL` ko isi origin par set karo aur redeploy karo.
3. Supabase → Authentication → URL Configuration mein **Site URL** isi HTTPS origin par set karo. **Redirect URLs** mein bhi exact origin add karo. Local testing ke liye `http://localhost:3000` alag entry mein rakh sakte ho.
4. Ab deployed website se create account karke naya confirmation email check karo. Purane email ka link purane redirect par ja sakta hai. Phone par `localhost` phone ko hi refer karta hai.

[Supabase redirect guide](https://supabase.com/docs/guides/auth/redirect-urls) mein URL configuration ki details hain.

Public live AI endpoint se API costs aa sakti hain. Rate limiting ke saath provider budgets monitor karo. Real customer incidents ke liye authentication, workspace authorization aur private data policies add karni hongi. Sample public feed mein private data mat bhejo.

## 6. Common errors

- `Copy-Item is not recognized` — CMD mein `copy .env.example .env.local` use karo.
- `node` ya `npm` not recognized — Node.js install karke naya CMD kholo.
- `ENOENT package.json` — `cd /d` se `signalops-ai` folder mein jao.
- `LIVE MODEL` nahi dikh raha — `.env.local` ki key aur model check karo, phir server restart karo.
- Realtime offline — URL aur publishable key check karo, SQL publication aur RLS setup verify karo.
- Production mein `503` — Upstash variables aur service availability check karo. Webhook ke liye Supabase secret aur token bhi chahiye.
- `401` on webhook — configured `INGEST_WEBHOOK_SECRET` aur bheja gaya bearer token match karo.
