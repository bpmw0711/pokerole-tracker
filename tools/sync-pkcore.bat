@echo off
chcp 65001 >nul
rem 把規則站的共用程式複製到這個工具。規則站 site\assets 那份是正本：
rem pkcore.js（寶可夢規則、產生器、pokepast 文字）、card-format.js（角色卡格式）、card-png.js（角色卡圖片的資料區塊）
copy /Y "%~dp0..\..\site\assets\pkcore.js" "%~dp0..\js\pkcore.js"
copy /Y "%~dp0..\..\site\assets\card-format.js" "%~dp0..\js\card-format.js"
copy /Y "%~dp0..\..\site\assets\card-png.js" "%~dp0..\js\card-png.js"
rem 資料（招式、圖鑑、特性）由對戰網頁的 db.json 產生：
node "%~dp0build-db.mjs"
pause
