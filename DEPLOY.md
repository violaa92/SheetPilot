SheetPilot: Neon (database) + Vercel (web, API, analyzer)
==========================================================

Ab database Neon (Postgres) hai. MongoDB ki zaroorat nahi. Docker mein sirf analyzer chalega.
Excel files bhi Neon ke andar rakhi jati hain (Vercel par disk nahi hota). Neon ki free storage ki hadd dashboard mein dekhte rahein.

Secrets (Neon URL, JWT_SECRET, ANALYZER_TOKEN) ke usool
  - Inhein sirf api\.env (apne computer par) aur Vercel ke Environment Variables mein daalein.
  - Kabhi chat mein, GitHub mein, ya screenshot mein na dikhayein.
  - Agar galti se dikh jayein: Neon > Roles > Reset password, aur naya JWT_SECRET banayein.
  - Check ke .env GitHub par nahi jati:
        git check-ignore -v api/.env           (ek line aani chahiye, jis mein .gitignore likha ho)
        git ls-files | Select-String "\.env"   (sirf ".env.production.example" wali lines aani chahiye)
    Agar api/.env ya web/.env.local is list mein aaye:
        git rm --cached api/.env
        git commit -m "Remove env from git"
    aur phir sab secrets badal dein (upar wala rasta).

STEP 1: Update lagayein
  cd $HOME\Documents\sheetpilot
  Expand-Archive -Path "$HOME\Downloads\sheetpilot-neon-1.zip" -DestinationPath . -Force
  cd api
  npm install pg

STEP 2: Neon ka URL lekar api\.env mein daalein
  Neon dashboard > apna project > Connect > connection string copy karein.
  (Pooling on ya off, dono chalte hain. Hum har function se sirf 1 connection kholte hain.)
  Us mein ?sslmode=require hona chahiye.
  VS Code mein api\.env kholein:   code api\.env
  Nayi line jorein (apni asli string ke saath), aur save karein:
      DATABASE_URL=postgresql://...
  (MONGODB_URI wali line ab bekaar hai, hata sakte hain.)

STEP 3: Tables banayein (ek hi baar) aur local test
  cd $HOME\Documents\sheetpilot\api
  node scripts\migrate.js            ->  "Database ready: 9 tables checked."
  npm run dev                        ->  "API running on http://localhost:4100"
  (Docker mein analyzer chalta ho: docker compose up -d --build analyzer)
  Naye terminal mein:
  cd $HOME\Documents\sheetpilot\api
  node scripts\workbook-test.js      ->  aakhir mein "0 failed"
  Purana MongoDB ka data Neon mein copy nahi hota. Register dobara karein aur files dobara upload karein.

STEP 4: GitHub par bhejein
  cd $HOME\Documents\sheetpilot
  git status
  git remote -v
  git add .
  git commit -m "Move database to Neon"
  git push
  (Agar remote khali ho: github.com/new par Private repo banayein, phir
   git remote add origin https://github.com/USERNAME/REPO.git ; git branch -M main ; git push -u origin main)

STEP 5: Do random keys (PowerShell, do baar)
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  Pehli = JWT_SECRET, doosri = ANALYZER_TOKEN. (Apne local api\.env ka JWT_SECRET production ke liye dobara istemal na karein.)

STEP 6: Vercel par analyzer
  vercel.com > Add New > Project > repo > Import
    Project Name: sheetpilot-analyzer      Root Directory: analyzer
    Environment Variable: ANALYZER_TOKEN = (doosri key)
  Deploy, phir address/health kholein: {"status":"ok","service":"analyzer"}
  (Vercel ka login page aaye to Settings > Deployment Protection > Vercel Authentication > Disabled.)

STEP 7: Vercel par API
  Add New > Project > wahi repo > Import
    Project Name: sheetpilot-api           Root Directory: api
    Environment Variables:
      DATABASE_URL    = (Neon ki string)
      JWT_SECRET      = (pehli key)
      JWT_EXPIRES_IN  = 7d
      COOKIE_SECURE   = true
      ANALYZER_URL    = (analyzer ka address, aakhir mein / nahi)
      ANALYZER_TOKEN  = (doosri key, analyzer wali ke barabar)
      MAX_UPLOAD_MB   = 4
  Deploy, phir address/health kholein: {"status":"ok","database":"up","analyzer":"up"}
  (Tables Step 3 mein ban chuke hain. Agar local aur live ke liye alag Neon branch/database hai to migrate.js us URL ke saath dobara chalayein.)

STEP 8: Web ko API ka address batayein
  cd $HOME\Documents\sheetpilot
  (Get-Content web\vercel.json) -replace 'API-URL-YAHAN','sheetpilot-api.vercel.app' | Set-Content web\vercel.json -Encoding ascii
  (sheetpilot-api.vercel.app ki jagah apni API ka asli address, https:// ke baghair)
  git add .
  git commit -m "Point web to live API"
  git push

STEP 9: Vercel par web
  Add New > Project > wahi repo > Import
    Project Name: sheetpilot-web           Root Directory: web
    Environment Variables:  NEXT_PUBLIC_API_URL = /backend     NEXT_PUBLIC_MAX_UPLOAD_MB = 4
  Deploy. Jo address mile wo kholein, Register karein, file upload karein.

Roz ka kaam
  git add .   git commit -m "kya badla"   git push     (teeno project khud naya code live karte hain)

Hadein
  - Upload ki hadd 4 MB (Vercel functions ki hadd).
  - Vercel Hobby sirf personal / non-commercial use ke liye hai.
  - Neon free plan so jata hai, pehli request par thora intezar ho sakta hai.
