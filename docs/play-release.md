# ShirAmiram — שחרור ל־Play: חמשת הצעדים של אבירן

האפליקציה היא PWA ‏(‏`manifest.json` + ‏`sw.js`) על GitHub Pages ב־`swissystem7.github.io/ShirAmiram/`. לא הייתה בריפו שום אריזת Android; האריזה ל־Play היא TWA, והמניפסט שלה מוכן ב־`twa-manifest.json` בשורש הריפו.

**שם החבילה במניפסט — `com.swissystem.shiramiram` — הוא מוצע, לא מאושר.** הוא נגזר מהמוסכמה שאבירן אישר (‏`com.swissystem.*`, כמו `com.swissystem.melodymath`), אבל לשירעמירם עוד אין רשומה ב־Play; אבירן מאשר את השם כשהוא יוצר את האפליקציה ב־Console, ואם יבחר שם אחר — מעדכנים את `twa-manifest.json` ואת רשומת השורש לפני כל בנייה.

בנייה (מחוץ לריפו, על המחשב של אבירן, כמו ב־TrainerHub): מעתיקים את `twa-manifest.json` לתיקיית עבודה ומריצים `bubblewrap build` — הפלט `app-release-bundle.aab`. **לא** מריצים `bubblewrap init --manifest=./twa-manifest.json`: בגרסה הנוכחית של ה־CLI הוא מקבל רק URL של web manifest ונכשל על קובץ מקומי (נבדק בחזרת בנייה, 2026-12-31; ההסבר המלא ב־TrainerHub). ה־keystore נוצר מקומית (`keytool -genkeypair`) ולא נכנס לריפו. ההוראות המלאות לפקודות נמצאות ב־TrainerHub, ‏`scripts/build-twa.md` — אותו נוהל בדיוק.

## חמשת הצעדים (כל אחד עושה אבירן בעצמו ב־Play Console)

1. **אימות זהות** — ב־Play Console, עם מסמך מזהה אישי. אין מה להעתיק מהקוד. **שאלה:** האם כבר בוצע לחשבון הזה? (אותו חשבון מפתח כמו שאר האפליקציות — אם בוצע שם, זה מכסה גם את האפליקציה הזו.)
2. **אימות מכשיר** — אימות טלפון/Android לפי מה שה־Console מבקש. אין מה להעתיק מהקוד. **שאלה:** האם כבר בוצע?
3. **הפעלת Play App Signing** — בהעלאת ה־AAB הראשונה; אחרי ההפעלה מעתיקים את טביעת ה־SHA-256 מ־Release ← Setup ← App integrity ← Play app signing, ומדביקים אותה **בריפו השורש** (Swissystem7.github.io), ב־`apps/assetlinks.config.json`, ברשומה של shiramiram, בשדה `sha256Fingerprint`. עד אז הרשומה pending ובדיקת ה־GATE שם אדומה — בכוונה.
4. **12 בודקים ל־Closed test** — ‏Testing ← Closed testing: רשימת בודקים עם כתובות האימייל שאבירן מספק. **שאלה:** מהי רשימת האימיילים? (לא קיימת בקוד; צריך 12 לפחות.)
5. **העלאת ה־AAB** — ‏Release ← Production (או Closed testing קודם): מעלים את `app-release-bundle.aab` מהבנייה. תנאי מקדים: שם החבילה אושר (ראה למעלה) והמניפסט תואם אותו.

## למה צריך את רשומת השורש

ה־TWA נפתח במסך מלא רק אם `https://swissystem7.github.io/.well-known/assetlinks.json` מכיל רשומה עם שם החבילה של שירעמירם והטביעה מצעד 3. הקובץ נבנה בריפו השורש מהקונפיג `apps/assetlinks.config.json` — הרשומה של שירעמירם כבר שם (שלישית), עם טביעה ריקה עד שתהיה אמיתית.
