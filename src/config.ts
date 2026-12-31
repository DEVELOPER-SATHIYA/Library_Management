/**
 * Web app address of the Google Sheet backend (Apps Script > Deploy > Web app).
 * It ends in /exec. Safe to publish: it only gives out the public book list, everything else needs the admin login.
 */
export const SHEET_API_URL = "https://script.google.com/macros/s/AKfycbzwcou6vMDM_3C05cfqJRz0inapk6jUlKwxj1qM-d7_96ElNNWvr_GmWEirC3b3RtIT/exec";

/** College logo shown on every page. To keep a copy in the project, save it as public/pacc-logo.png and use `${import.meta.env.BASE_URL}pacc-logo.png`. */
export const LOGO_URL = "https://www.pacc.in/assets/images/pacc-logo.png";
