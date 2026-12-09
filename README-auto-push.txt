AUTO-PUSH LibraryData.xlsx TO THE PUBLIC SITE
=============================================

What it does
------------
auto-push.ps1 checks public\LibraryData.xlsx. If it changed, it commits
and pushes only that file to GitHub. Your GitHub workflow then rebuilds
the site, and students see the new data in 1-2 minutes.
Each push is written to auto-push.log in this folder.

Before you start
----------------
1. In the app, click "Open Excel file" and choose
   D:\Library_Management\public\LibraryData.xlsx
   (so your changes are saved into the public folder's file).
2. Make sure a normal "git push" already works on this computer
   without asking for a password.

Test it once by hand
--------------------
Open PowerShell and run:

  powershell -ExecutionPolicy Bypass -File "D:\Library_Management\auto-push.ps1"

Then check auto-push.log (it only writes a line when something was pushed).

Run it automatically every 30 minutes
-------------------------------------
Open Command Prompt and paste this one line:

  schtasks /Create /TN "Library Auto Push" /SC MINUTE /MO 30 /TR "powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File D:\Library_Management\auto-push.ps1" /F

To change the timing, replace 30 with another number of minutes.

To stop it:

  schtasks /Delete /TN "Library Auto Push" /F

Notes
-----
- The computer must be on and connected to the internet for a push to happen.
- Only LibraryData.xlsx is pushed. Your other code changes are left alone.
- If auto-push.log shows "ERROR", run "git push" by hand once to see why
  (usually a login problem or new changes on GitHub that need "git pull").
