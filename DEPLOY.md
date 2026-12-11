SheetPilot ko Vercel par live karna (GitHub + Vercel + database ka URL, bas)
============================================================================

Vercel par 3 project banenge (ek hi GitHub repo se):
  1. sheetpilot-analyzer  (Python, folder: analyzer)
  2. sheetpilot-api       (Express, folder: api)
  3. sheetpilot-web       (Next.js, folder: web)
Database: MongoDB (free Atlas) ka sirf ek URL chahiye. Excel files bhi isi database mein rakhi jati hain.

Hadein (jaan lein)
  - Upload ki hadd 4 MB hai (Vercel functions ki hadd). Bari files ke liye baad mein alag intezam hoga.
  - Vercel Hobby sirf personal / non-commercial use ke liye hai.
  - Atlas free 512 MB hai.

STEP 0: Update lagayein aur local par test karein
  cd $HOME\Documents\sheetpilot
  Expand-Archive -Path "$HOME\Downloads\sheetpilot-vercel-1.zip" -DestinationPath . -Force
  API wale terminal mein Ctrl+C, phir:  cd api ; npm run dev
  Naye terminal mein:                   cd $HOME\Documents\sheetpilot\api ; node scripts\workbook-test.js
  (0 failed aana chahiye.)

STEP 1: GitHub par bhejein
  cd $HOME\Documents\sheetpilot
  github.com/new par nayi PRIVATE repo banayein (README mat banayein), naam: sheetpilot-app
  git remote add origin https://github.com/USERNAME/sheetpilot-app.git
  git add .
  git ls-files | Select-String "\.env"      (sirf do ".env.production.example" wali lines aani chahiye)
  git commit -m "SheetPilot for Vercel"
  git branch -M main
  git push -u origin main

STEP 2: MongoDB Atlas (free database)
  mongodb.com/atlas > free account > Create > Free (M0) cluster.
  Database Access > Add user (username, mazboot password sirf harf aur number).
  Network Access > Add IP > Allow access from anywhere (0.0.0.0/0).
  Connect > Drivers > connection string copy karein aur aakhir mein /sheetpilot lagayein:
  mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/sheetpilot?retryWrites=true&w=majority

STEP 3: Do random keys (PowerShell, do baar)
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  Pehli = JWT_SECRET, doosri = ANALYZER_TOKEN.

STEP 4: Vercel par analyzer
  vercel.com > Add New > Project > repo chunein > Import
    Project Name:     sheetpilot-analyzer
    Root Directory:   analyzer
    Environment:      ANALYZER_TOKEN = (doosri key)
  Deploy. Address copy karein (jaise https://sheetpilot-analyzer.vercel.app)
  Browser mein address/health kholein: {"status":"ok","service":"analyzer"}
  Agar Vercel ka login page aaye: project > Settings > Deployment Protection > Vercel Authentication > Disabled > Save.

STEP 5: Vercel par API
  Add New > Project > wahi repo > Import
    Project Name:     sheetpilot-api
    Root Directory:   api
    Environment Variables:
      MONGODB_URI     = (Atlas ka URL)
      JWT_SECRET      = (pehli key)
      JWT_EXPIRES_IN  = 7d
      COOKIE_SECURE   = true
      ANALYZER_URL    = (analyzer ka address, aakhir mein / ke baghair)
      ANALYZER_TOKEN  = (doosri key, analyzer wali ke bilkul barabar)
      MAX_UPLOAD_MB   = 4
  Deploy. address/health kholein: {"status":"ok","mongo":"up","analyzer":"up"}
  (Login page aaye to upar wali Deployment Protection wali setting karein.)

STEP 6: Web ko API ka address batayein
  cd $HOME\Documents\sheetpilot
  (Get-Content web\vercel.json) -replace 'API-URL-YAHAN','API-ka-address-bina-https' | Set-Content web\vercel.json -Encoding ascii
  Misal: sheetpilot-api.vercel.app  (https:// ke baghair)
  git add .
  git commit -m "Point web to live API"
  git push

STEP 7: Vercel par web
  Add New > Project > wahi repo > Import
    Project Name:     sheetpilot-web
    Root Directory:   web
    Environment Variables:
      NEXT_PUBLIC_API_URL        = /backend
      NEXT_PUBLIC_MAX_UPLOAD_MB  = 4
  Deploy. Jo address mile (jaise https://sheetpilot-web.vercel.app) kholein, Register karein, file upload karein.

Roz ka kaam
  Badlav local par karein, test karein, phir:
      git add .
      git commit -m "kya badla"
      git push
  Teeno Vercel project khud naya code live kar dete hain.
  Naya feature alag branch par: git checkout -b feature/naam ; git push -u origin feature/naam
  Vercel us branch ka alag Preview address deta hai (wo live API aur live data hi istemal karta hai).

Agar kuch na chale
  - "Cannot reach the server": web ki vercel.json mein API ka address galat hai, ya API project band hai.
  - API /health par "analyzer":"down": ANALYZER_URL ya ANALYZER_TOKEN dono taraf barabar nahi.
  - API /health par mongo down ya 503: Atlas ka Network Access 0.0.0.0/0 nahi, ya URL/password galat.
  - Upload par "too large": file 4 MB se bari hai.
  - NEXT_PUBLIC_* badalne ke baad web project mein Redeploy zaroori hai.
