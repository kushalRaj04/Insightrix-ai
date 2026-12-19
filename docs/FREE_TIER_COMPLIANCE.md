# Zero-Budget (₹0) & Free-Tier Compliance Report

This document verifies that **Insightrix AI** can be developed, tested, demonstrated, and optionally deployed at **₹0 cost**, without entering credit card details or enabling paid billing.

| Component / Service | License / Tier | Payment Method Required? | Free-Tier Limits & Conditions | Potential Charges | Local Demo Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Hindsight (Local Open-Source)** | Open-Source (`ghcr.io/vectorize-io/hindsight:latest`, Apache/MIT components) | **No** | Runs locally via Docker on ports `8888`/`9999` using your free LLM key (Groq or local Ollama). | **₹0** | **Recommended for ₹0 local demo** |
| **Hindsight Cloud (Optional)** | Free Hackathon Credits (`MEMHACK1218`) | Check Billing UI at signup | Promo code `MEMHACK1218` grants $50 hackathon credits after registration. Do not enable paid upgrades. | **₹0** if kept within credits | Not required for local demo |
| **Groq API** | Free Tier (`console.groq.com`) | **No** | Organization-wide rate limits (~10–30 RPM, ~8,000 TPM, 100–1,000 RPD, 200,000 TPD depending on model). Hard-caps with HTTP `429`; **no auto-billing**. | **₹0** | Used for `openai/gpt-oss-120b` |
| **Ollama (LLM Fallback)** | Open-Source (Local) | **No** | Runs locally on CPU/GPU (`http://localhost:11434/v1`). Zero cloud rate limits. | **₹0** | Built-in fallback (`LLM_PROVIDER=ollama`) |
| **Python / FastAPI / Pandas / Uvicorn** | Open-Source | **No** | Local runtime packages (`backend/requirements.txt`). | **₹0** | Runs locally at `127.0.0.1:8000` |
| **SQLite** | Public Domain / Built-in | **No** | Embedded local database (`echomind.db`). | **₹0** | Runs locally |
| **React / Vite / Tailwind / Recharts / Lucide** | Open-Source (MIT) | **No** | Standard open-source frontend packages (`frontend/package.json`). | **₹0** | Runs locally at `127.0.0.1:5173` |
| **GitHub** | Free Plan | **No** | Unlimited public/private repos for personal accounts. | **₹0** | Free repo hosting |
| **Vercel (Frontend Hosting)** | Hobby Free Tier | **No** | Non-commercial personal use; 100 GB/mo bandwidth; hard-stops if exceeded rather than charging overages. | **₹0** | Optional public frontend |
| **Render (Backend Hosting)** | Free Web Service | **No** | 750 free instance hours/mo, 512 MB RAM / 0.1 CPU; spins down after 15 min inactivity (~50s wake). No auto-billing on free plan. | **₹0** | Optional public backend |
| **Band AI Desktop** | Free-to-start desktop app (`band.ai`) | Verify at `band.ai` | Do not purchase paid plans. If any required feature is gated behind payment, notify organizers rather than paying. | **₹0** | Manual user download |
| **OBS Studio** | Open-Source (GPL) | **No** | Free local screen recording for demo video. | **₹0** | Local video capture |

## Confirmation

**Confirmed:** No paid API, paid database, paid hosting, or credit card is required to run the full **Insightrix AI** application and CloudDesk demonstration locally at `http://127.0.0.1:5173` + `http://127.0.0.1:8000` + `http://127.0.0.1:8888`.
