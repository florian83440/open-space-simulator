@echo off
rem Lance le jeu en local sous Windows : serveur de partie (port 2567) + client Vite (port 5173).
rem Double-clic, ou dans un terminal :  dev.bat           (mot de passe enseignant : prof)
rem                                     dev.bat secret    (autre mot de passe)
rem Chacun tourne dans sa fenetre : la fermer (ou Ctrl+C) l'arrete.
setlocal
set "ROOT=%~dp0"
set "OSS_PROF_PASSWORD=%~1"
if "%OSS_PROF_PASSWORD%"=="" set "OSS_PROF_PASSWORD=prof"

if not exist "%ROOT%server\node_modules" (
  echo Installation des dependances du serveur...
  pushd "%ROOT%server" & call npm install & popd
)
if not exist "%ROOT%client\node_modules" (
  echo Installation des dependances du client...
  pushd "%ROOT%client" & call npm install & popd
)

start "OSS - Serveur de partie (2567)" /D "%ROOT%server" cmd /k npm run dev
start "OSS - Client (5173)" /D "%ROOT%client" cmd /k npx vite

echo ----------------------------------------------
echo  Jeu               : http://localhost:5173
echo  Solo              : http://localhost:5173/?solo
echo  Espace enseignant : mot de passe "%OSS_PROF_PASSWORD%"
echo  Ferme les deux fenetres pour tout arreter.
echo ----------------------------------------------
timeout /t 5 /nobreak >nul
start "" http://localhost:5173
