# Building the Windows installer
1. Copy ../app/* into ./app/
2. npm i -D electron@33 electron-builder@25 resedit@2
3. npx electron-builder --win --x64 --dir
4. node seticon.mjs "dist/win-unpacked/Cut Calc.exe" build/icon.ico
5. makensis installer.nsi   (apt install nsis)  -> dist/Cut Calc Setup <version>.exe
6. Bump "version" in package.json and installer.nsi, copy the exe to releases/Cut-Calc-Setup.exe and update releases/latest.json. The program reads latest.json to find updates.
