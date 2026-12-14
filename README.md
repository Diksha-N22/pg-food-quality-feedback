# MessPulse — AI-Based PG Food Quality Checker

A complete, working fullstack application for a single Paying-Guest (PG) accommodation: students rate every meal and
upload food photos, a trained NLP model analyses their written feedback, a computer-vision module checks uploaded images,
and the PG owner gets a live analytics console, complaint workflow and downloadable reports.

> **Honesty note (please read):** the AI in this project is real and explainable, but deliberately modest. Sentiment is
> predicted by a Multinomial Naive Bayes model trained on a labelled food-feedback corpus, and image checks measure
> technical quality (brightness, focus, resolution, palette) plus an experimental colour/texture category guess. **No
> image analysis can confirm freshness, contamination, hygiene or food safety.** Flagged photos are routed to a human for
> inspection. Limitations are documented in-app (AI Insights → Known limitations) and below.

---

## 1. Architecture

```
Browser (React 19 + Tailwind + Chart.js)
        │  fetch / form posts (multipart for photos)
        ▼
Next.js App Router server (Node runtime)
  ├── Route handlers  /api/auth/*, /api/reviews, /api/complaints, /api/images/[id],
  │                   /api/reports, /api/admin/sample-data, /api/health
  ├── Server components (role-guarded pages, server-side data access)
  ├── AI layer        src/lib/ai/nlp.ts      → Naive Bayes sentiment + complaint classification
  │                   src/lib/ai/vision.ts   → libvips/sharp image validation & metrics
  ├── Domain layer    src/lib/reviews.ts     → one transaction: review + AI rows + image + complaint
  │                   src/lib/analytics.ts   → KPIs, trends, recurring complaints, summaries
  │                   src/lib/auth.ts        → scrypt hashing, DB sessions, role guards
  └── Data layer      src/db/schema.ts + Drizzle ORM
        ▼
PostgreSQL (single instance, 7 tables)
```

**Request flow for a review**

1. `POST /api/reviews` validates the session (student role) and the multipart payload with Zod.
2. The image is decoded by libvips; format, dimensions and size are validated. It is re-encoded to WebP (EXIF/GPS
   stripped) and a thumbnail is created.
3. `classifySentiment()` tokenises the text (unigrams + bigrams + negation marking) and returns class probabilities from
   the trained Naive Bayes model. If the text is negative or the student reports a problem, `classifyComplaint()` predicts
   the complaint category and a keyword-assisted severity signal.
4. One database transaction inserts the review, the image, the complaint (if any) and every AI output row in
   `ai_analysis` — so every automated decision is traceable.
5. The student sees the sentiment scores, confidence, image metrics and flags immediately. The owner dashboard aggregates
   the same rows.

### Stack mapping (important)

The original brief asked for React + Flask + SQLite + Python/scikit-learn/OpenCV. This sandbox runs Node.js + PostgreSQL,
so the same architecture is implemented in a single deployable Next.js service:

| Brief | Implemented here | Why |
| --- | --- | --- |
| React + HTML/CSS/JS | React 19 (Next.js App Router), Tailwind CSS v4, Chart.js | Same frontend, production build instead of CDN scripts |
| Flask REST API | Next.js Route Handlers (REST, JSON + multipart) | One process, same API boundaries and status codes |
| SQLite | PostgreSQL + Drizzle ORM | Sandbox database; schema is a direct translation |
| scikit-learn NLP | Multinomial Naive Bayes implemented in TypeScript (`src/lib/ai/nlp.ts`) | Same algorithm and metrics, no Python runtime needed |
| OpenCV | libvips via `sharp` (`src/lib/ai/vision.ts`) | Real pixel processing: Laplacian variance, HSV, Hasler–Süsstrunk colourfulness |
| Chart.js | Chart.js 4 via a client component | Exact library requested |

If your college requires Python artefacts, the algorithms are deliberately portable: `nlp.ts` is a drop-in specification
for `sklearn.naive_bayes.MultinomialNB` with a `CountVectorizer` using unigrams/bigrams and negation prefixes, and
`vision.ts` maps 1:1 to `cv2.cvtColor`, `cv2.Laplacian(...).var()` and `cv2.calcHist`.

---

## 2. Project structure

```
pg-food-quality-checker/
├── public/
│   ├── images/hero.jpg              # landing / login artwork
│   └── demo/meal-1..3.jpg           # photographs used by the demonstration seeder
├── src/
│   ├── app/
│   │   ├── page.tsx                 # marketing landing page (live platform stats)
│   │   ├── login/ · register/       # role-based authentication screens
│   │   ├── student/                 # layout + overview + review + reviews + complaints
│   │   ├── admin/                   # layout + overview + reviews + complaints + images + insights + reports
│   │   └── api/
│   │       ├── auth/{register,login,logout,me}
│   │       ├── reviews/             # POST (multipart, runs AI) · GET (role-scoped list)
│   │       ├── complaints/          # POST · GET          complaints/[id] → PATCH/DELETE (admin)
│   │       ├── images/[id]/         # authorised image + thumbnail streaming
│   │       ├── reports/             # CSV / JSON exports (admin)
│   │       ├── admin/sample-data/   # load/clear demo dataset (admin)
│   │       └── health/              # DB healthcheck
│   ├── components/                  # design system, charts, forms, navigation
│   ├── db/                          # index.ts (pool) + schema.ts (7 tables)
│   └── lib/
│       ├── ai/{corpus,nlp,vision}.ts
│       ├── analytics.ts  auth.ts  reviews.ts  seed.ts  validation.ts  csv.ts
├── .env                             # DATABASE_URL (+ optional ADMIN_* / COOKIE_SECURE)
├── drizzle.config.json
└── README.md
```

---

## 3. Database schema

| Table | Key columns | Relationships |
| --- | --- | --- |
| `students` | id, name, email (unique), password_hash, room_no, phone, auth_provider (password / google / gmail_quick), is_demo | 1→many reviews / complaints / images |
| `admins` | id, name, email (unique), password_hash, role | Owner authentication |
| `sessions` | id = sha256(token), user_id, role, expires_at | Polymorphic session (student or admin) |
| `food_reviews` | id, student_id→students, meal_type, review_date, taste/freshness/quantity/cleanliness/overall, comment, suggestions, sentiment, sentiment_confidence, primary_category, complaint_flagged, ai_model_version, is_demo | → student; 1→many images, AI rows, complaints |
| `food_images` | id, review_id→food_reviews, student_id→students, mime_type, bytes, width/height, image_data (WebP base64), thumbnail_data, brightness, sharpness, colorfulness, dominant_colors jsonb, detected_category, category_confidence, quality_score, flagged, flags jsonb, vision_model_version | Cascade delete with review |
| `complaints` | id, student_id→students, review_id→food_reviews (nullable), category, description, severity, status, admin_note, created_at, updated_at | Escalation path for issues |
| `ai_analysis` | id, review_id, image_id, complaint_id, analysis_type (sentiment / complaint_category / complaint_triage / image_quality / image_category), label, confidence, scores jsonb, model_version, summary | Full audit trail of model outputs |

Apply the schema with `npx drizzle-kit push`.

---

## 4. AI/ML methodology

### 4.1 Feedback sentiment (genuine supervised learning)

* **Model:** Multinomial Naive Bayes, Laplace smoothing α = 1, uniform class priors corrected by class document counts.
* **Features:** unigrams + bigrams after lower-casing, punctuation/stop-word removal, elongated-word collapsing
  (`tastyyy` → `tastyy`) and emoji mapping. Negation words are preserved and prefixed to the following content word
  (`not tasty` → `neg_tasty`), so polarity flips are learnable.
* **Training data:** `src/lib/ai/corpus.ts` — 150 labelled food-feedback sentences (50 positive / 50 negative / 50
  neutral) and 80 labelled complaint examples across 8 categories.
* **Evaluation:** stratified 5-fold cross-validation — every labelled sentence is predicted once by a model that never
  saw it. Accuracy, macro-F1, per-class precision/recall and a confusion matrix are computed at runtime and displayed on
  **Admin → AI insights** with the live numbers.
* **Persistence:** the predicted label, confidence, full probability vector and model version are stored per review in
  `food_reviews` and `ai_analysis`.
* **Recurring complaints:** categories are counted across reported complaints *and* negative-review classifications,
  with a "new in the last 7 days" delta. Repeated negative keywords are extracted by term frequency after stop-word
  removal.
* **Declining trends:** last-7-days average vs previous-7-days average, plus an ordinary-least-squares slope over daily
  averages (last 14 days). Alerts trigger on both, and on any meal averaging below 3.2★.
* **Daily/weekly summaries:** deterministic data-to-text templates built from the computed aggregates (no LLM).

### 4.2 Image analysis (real computer vision, limited claims)

* Accepts JPG/JPEG/PNG/WEBP only, ≤ 6 MB, ≥ 200×200 px, ≤ 24 MP; decodes with libvips and rejects unreadable files.
* Re-encodes every upload to WebP at ≤ 1400 px (metadata removed) and stores a 520 px thumbnail — both served only
  through an authorised endpoint.
* Measures: mean brightness, Laplacian-variance sharpness, Hasler–Süsstrunk colourfulness, mean saturation, dominant
  colour palette (quantised histogram), and a nearest-centroid **colour/texture category guess** with confidence capped at
  0.74 and an explicit `unclear` class.
* Flags: `too_dark`, `too_bright`, `blurry`, `low_resolution`, `low_colour_variation`, `low_category_confidence`,
  `possibly_not_food`. Flags mean *"check this photo"*, never *"this food is unsafe"*.

### 4.3 Limitations (also shown in-app)

1. The sentiment model is trained on a small, curated corpus (150 sentences); cross-validated accuracy is a sanity check,
   not a benchmark. Sarcasm, Hinglish/code-switching and multi-topic reviews are common failure modes.
2. Naive Bayes assumes feature independence, so it can be overconfident on long texts.
3. Complaint category prediction is textual; students can override it manually and the owner should always read the text.
4. Image checks are technical quality metrics. They cannot detect spoilage, bacteria, adulteration, undercooking or
   hygiene, and an "acceptable" photo is not a safety certificate.
5. Food category detection is a colour/texture heuristic, not a trained deep-learning food classifier.
6. Summaries are template-generated from statistics; they are not generative AI narratives.

To improve the models: collect real labelled reviews (with consent), extend `corpus.ts`, retrain (happens on restart), and
track accuracy after each dataset change. Replace the centroid heuristic with a validated food-recognition model only if
you can document its accuracy and keep the "no safety claim" rule.

---

## 5. Installation & running

```bash
# 1. Install dependencies (Node 20+)
npm install

# 2. Configure the database (already present in .env for the sandbox)
#    DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
#    Optional: ADMIN_EMAIL, ADMIN_PASSWORD, COOKIE_SECURE=true

# 3. Create the tables
npx drizzle-kit push

# 4. Development
npm run dev            # http://localhost:3000

# 5. Production
npm run build
npm start

# 6. Verification
curl http://localhost:3000/api/health     # {"ok":true}
```

### Accounts

| Role | Email | Password |
| --- | --- | --- |
| PG owner (admin) | `admin@messpulse.pg` | `Admin@12345` |
| Demo student | `student@messpulse.pg` | `Student@12345` |

A step-by-step operating guide (student photo capture, owner dashboard tour, Gmail sign-in) is served in-app at
**`/guide`** and linked from the landing page, sign-in screen and student header.

### Signing in with a Gmail account

**Option A — available now (no Google setup):** on the sign-in page, type your Gmail address into **Continue with your
Gmail address** and press Continue. A student account is created/reused instantly and you land on the feedback dashboard.
This "instant access" mode (`/api/auth/gmail-quick`) only ever creates student accounts, refuses owner addresses,
throttles repeated attempts, and switches itself off automatically when `GOOGLE_CLIENT_ID` is configured (or when
`DEMO_SIGNIN=off`). It is clearly labelled demo mode: it validates the address format, not mailbox ownership. Classic
email + password registration is also available and Gmail addresses work there too.

**Option B — one-tap "Continue with Google":** the integration is already implemented
(`src/lib/google.ts`, `/api/auth/google`, `/api/auth/google/config`, `src/components/google-signin.tsx`) and stays hidden
until credentials exist:

```bash
# .env — add both, then restart the app
GOOGLE_CLIENT_ID=xxxxxxxxxxxx.apps.googleusercontent.com
GOOGLE_OWNER_EMAIL=owner@gmail.com   # optional: this Google address gets owner access
```

1. In Google Cloud Console create/select a project and configure the OAuth consent screen (External; add test users while
   the app is in testing).
2. **Credentials → Create credentials → OAuth client ID → Web application.**
3. Authorised JavaScript origins: `http://localhost:3000` and the deployed preview origin (no redirect URI is needed — the
   flow uses Google Identity Services ID tokens).
4. Paste the client ID into `GOOGLE_CLIENT_ID` and restart. The Google button then renders on `/login` and `/register`.

Server-side verification calls Google's `tokeninfo` endpoint, pins the token audience to `GOOGLE_CLIENT_ID`, requires a
verified email and a valid issuer, then finds or creates the matching student account (or signs in the owner when the email
matches `admins` / `GOOGLE_OWNER_EMAIL`). Google-authenticated accounts are created with an unusable random password hash and
sign in with Google thereafter.

### Taking a food photo as a student

`/student/review` → **Food photograph** offers two controls: **Take a photo** (mobile camera via `capture="environment"`;
allow camera permission when prompted) and **Choose from gallery** (any existing JPG/JPEG/PNG/WEBP up to 6 MB). On a
desktop both open the normal file picker. Uploads are validated, re-encoded without EXIF/GPS metadata, and stored only
behind the authorised `/api/images/[id]` endpoint.

The owner account is created automatically on the first admin login attempt (`ensureDefaultAdmin`). New students can
self-register. Demo student accounts and sample records exist only if the sample dataset has been loaded.

### Loading the demonstration dataset

Open **Owner console → Overview → Demonstration dataset → Load sample data** (or run
`curl -X POST /api/admin/sample-data -d '{"action":"load"}'` while signed in as the owner). The seeder:

* creates the demo students with hashed passwords,
* generates ~19 days of reviews through the **real** `createReview()` pipeline (NLP + CV actually run),
* attaches three real food photographs that go through libvips analysis,
* marks every row `is_demo`, and can be removed with one click ("Remove sample records").

Nothing on the dashboard is hardcoded: with an empty database every page renders a meaningful empty state.

---

## 6. Feature checklist

**Student:** profile + room, meal selection, 5 star ratings (taste/freshness/quantity/cleanliness/overall), text feedback
and suggestions, complaint reporting, JPG/PNG/WEBP photo upload with validation, instant AI result panel, own review
history, own complaint tracking with owner responses, submission confirmation.

**Owner:** total reviews, average quality with week-over-week change, positive/negative/neutral counts and confidence,
per-meal ratings and parameter profile, 14-day rating trend, weekly sentiment mix, complaint hotspots and recurring
themes, flagged photo gallery with CV metrics, review explorer with filters and pagination, complaint workflow
(open → in review → resolved + owner note), date-wise filtering everywhere, CSV/JSON exports, daily/weekly generated
summaries, model card with confusion matrix and limitations.

---

## 7. Security & validation

* scrypt password hashing (`scrypt$salt$hash`) with timing-safe verification.
* Opaque 256-bit session tokens; only their SHA-256 hash is stored (`sessions.id`). httpOnly, sameSite=lax cookie with
  expiry; `secure` enabled by setting `COOKIE_SECURE=true` behind TLS.
* Server-side role guards (`requireStudent`, `requireAdmin`) on pages and explicit 401/403 responses on every route.
* Students can only read their own reviews, complaints and images. Admin APIs are owner-only.
* Zod validation on every mutating endpoint; rating ranges 1–5; text length caps; future dates rejected.
* Upload controls: MIME + magic-bytes decode check, 6 MB cap, minimum dimensions, re-encode through libvips to strip
  EXIF/GPS, unique UUID filenames, private streaming endpoint with `Cache-Control: private`.
* Exports intentionally omit student emails; only name and room are included for follow-up.
* Parameterised SQL through Drizzle (no string-concatenated queries).

---

## 8. Testing guide

1. `curl /api/health` → `{"ok":true}`.
2. Register a student → submit a review with a clear photo → verify the confirmation panel shows sentiment probabilities
   and image metrics.
3. Try a 7 MB file, a PDF renamed to `.jpg`, and a 100×100 image → each is rejected with a specific message.
4. Submit "The dal was stale and there was a hair in the rice" → negative sentiment, hygiene/freshness category, complaint
   opened.
5. Sign in as the owner → the new review appears in Overview, Reviews, Complaints and Insights (audit log).
6. Change a complaint status and add an owner note → the student sees the response in their portal.
7. Date-filter to a range with no records → empty states, no invented numbers.
8. Download all three reports → open the CSVs and verify they match the dashboard.
9. Sign out and call `/api/reports` → 403; call `/api/images/<someone-else-image>` as another student → 403.

---

## 9. Deployment

1. Provision PostgreSQL; set `DATABASE_URL` and optional `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
2. `npx drizzle-kit push` to create/update tables.
3. `npm ci && npm run build && npm start` (or deploy the repository to Vercel with the same environment variables).
4. Put the service behind HTTPS and set `COOKIE_SECURE=true`. Set `DEMO_SIGNIN=off` to disable instant Gmail access
   (recommended once Google OAuth is configured or real student accounts exist).
5. Sign in as owner, verify `/api/health`, then load or clear sample data as appropriate.
6. For a college demonstration, take screenshots of: overview KPIs, review submission confirmation, AI insights model
   card, flagged photo gallery and a downloaded report.

---

## 10. Credits & data notes

* Algorithms implemented from first principles (Naive Bayes, Laplacian variance, Hasler–Süsstrunk colourfulness).
* Sample photographs are AI-generated placeholders for demonstration only.
* No external AI API or API key is required to run this project.
