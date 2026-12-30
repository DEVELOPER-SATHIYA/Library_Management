# Connect the Google Sheet

Do this once, signed in to Google with the library's account. Nothing changes on the live website until step 7.

## 1. Create the Sheet
1. Open https://sheets.new and name it **Library Data**.
2. Don't share it with anyone. It will hold borrower names and phone numbers.

## 2. Add the script
1. In the Sheet, open **Extensions > Apps Script**.
2. Delete everything in `Code.gs`, paste the whole of `google-sheet/Code.gs` from this project, and save.

## 3. Set the admin login
1. In Apps Script, open **Project Settings** (gear icon) and find **Script Properties**.
2. Add these two properties and save:

| Property | Value |
| --- | --- |
| `ADMIN_EMAIL` | the email you will type on the Admin Login page |
| `ADMIN_PASSWORD` | a **new** password, at least 10 characters |

Don't reuse the old admin password (it was visible in the website's code) or the Google account's own password.

## 4. Approve it
1. Back in the **Editor**, choose `setup` in the function list at the top and click **Run**.
2. Google asks for permission. Choose the library's account. If it says the app isn't verified, that is because you wrote it yourself: click **Advanced**, then **Go to ... (unsafe)**, then **Allow**. It only gets access to this one Sheet.
3. The log should say "All set".

## 5. Publish the script
1. Click **Deploy > New deployment**, then the gear icon > **Web app**.
2. Set **Execute as: Me** and **Who has access: Anyone**.
3. Click **Deploy** and copy the **Web app URL**. It ends in `/exec`.

"Anyone" lets students see the book list without a Google login. Borrower details and all changes still need the admin login.

## 6. Connect the website and try it
1. Paste the URL between the quotes in `src/config.ts`.
2. Run `npm run dev`, open the site and log in with the login from step 3.
3. Click **Upload Excel** and choose your latest `LibraryData.xlsx`.
4. Issue and return one book, and check the change shows up in the Google Sheet.

## 7. Go live
Stop the old auto-push (if you set it up), and move the Excel file out of the public website. In Command Prompt:

```
schtasks /Delete /TN "Library Auto Push" /F
cd /d D:\Library_Management
move public\LibraryData.xlsx "%USERPROFILE%\Documents\LibraryData-old.xlsx"
del auto-push.ps1 README-auto-push.txt
del src\components\common\ConfirmOpenFile.tsx src\services\fileStore.service.ts src\types\fs-access.d.ts
if exist src\pages\Catalogue\studentTheme.ts del src\pages\Catalogue\studentTheme.ts
npm run build
git add -A
git status
git commit -m "Use Google Sheet as the shared library data"
git push origin main
```

Look at the `git status` list before you commit. If the build shows an error, stop there and don't push.

Older versions of `LibraryData.xlsx` stay in the GitHub history. If the repository is public, make it private (GitHub Pages may then need a paid plan) or have the file removed from the history.

## Good to know
- **Changing the script later:** paste the new code, then **Deploy > Manage deployments > edit (pencil) > Version: New version > Deploy**. This keeps the same URL.
- **Changing the password:** edit `ADMIN_PASSWORD` in Script Properties. Everyone is signed out straight away.
- **Editing the Sheet by hand:** fine for fixing a cell. Don't rename the tabs, or change the first row or the column order. Students may see hand edits up to 5 minutes later.
- **Backups:** every upload first copies the data to hidden tabs named `backup ...` (the last 10 are kept). See them with **View > Hidden sheets**.
