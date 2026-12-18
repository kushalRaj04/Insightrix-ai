# EchoMind AI — Free-Tier Deployment Guide (₹0)

This guide deploys **EchoMind AI** publicly without adding a credit card or paying for any service:
- **Frontend:** Vercel Hobby (Free, ₹0, no credit card required)
- **Backend:** Render Free Web Service (Free, ₹0, no credit card required; sleeps after 15m inactivity)
- **Memory:** Hindsight Cloud (`https://api.hindsight.vectorize.io`) using hackathon promo code `MEMHACK1218` ($50 free credits) OR local open-source Hindsight Docker for local demos
- **LLM:** Groq Free Tier (`https://console.groq.com`, no credit card required)

---

## Step 1: Push Repository to GitHub (Free)

1. Create a free GitHub repository named `echomind-ai`.
2. Ensure `.env` and `*.db` are ignored (already configured in `.gitignore`).
3. Push the code:
   ```powershell
   git init
   git add .
   git commit -m "Initial commit: EchoMind AI"
   git branch -M main
   git remote add origin https://github.com/<YOUR_USERNAME>/echomind-ai.git
   git push -u origin main
   ```

---

## Step 2: Claim Hindsight Cloud Hackathon Credits (Optional for Cloud Deployment)

1. Register at [https://ui.hindsight.vectorize.io](https://ui.hindsight.vectorize.io).
2. Open **Billing** and apply promo code **`MEMHACK1218`** to claim **$50 in free credits**.
3. Create an API key in the Hindsight Cloud console and copy it securely.
*(Do not enable paid upgrades beyond the hackathon credits.)*

---

## Step 3: Deploy FastAPI Backend on Render (Free Tier)

1. Sign up at [https://render.com](https://render.com) with GitHub (no credit card required for free Web Services).
2. Click **New +** &rarr; **Blueprint** (or **Web Service**) and connect your `echomind-ai` repository.
3. Render automatically detects `render.yaml` (`plan: free`, Docker runtime using `backend/Dockerfile`).
4. Set the secret environment variables in Render's dashboard:
   - `HINDSIGHT_BASE_URL` = `https://api.hindsight.vectorize.io`
   - `HINDSIGHT_API_KEY` = `<your-hindsight-cloud-key>`
   - `HINDSIGHT_BANK_ID` = `clouddesk-feedback-intelligence`
   - `LLM_PROVIDER` = `groq`
   - `GROQ_API_KEY` = `<your-groq-free-key>`
   - `GROQ_MODEL` = `openai/gpt-oss-120b`
   - `CORS_ORIGINS` = `https://<your-vercel-app>.vercel.app`
5. Wait for deployment and test `https://<your-render-service>.onrender.com/api/health`.

> **Render Free Tier Note:** Free Render instances spin down after 15 minutes of inactivity (~50s cold-start on first wake) and use ephemeral local disk (SQLite resets on redeploy/restart; Hindsight Cloud retains long-term memories persistently across backend restarts!).

---

## Step 4: Deploy React Frontend on Vercel (Hobby Free Tier)

1. Sign up at [https://vercel.com](https://vercel.com) with GitHub (Hobby plan, ₹0, no credit card).
2. Click **Add New Project** and import `echomind-ai`.
3. Configure:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com`
5. Deploy, open the public Vercel URL, go to **Settings & Status** inside the app, and verify that both **Hindsight** and **Groq LLM** show green **Connected** badges!
