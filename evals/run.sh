#!/usr/bin/env bash
# Los evals del repo — un chequeo por criterio de aceptación de cada spec. Se corre: `evals/run.sh`
set -u

passed=0
failed=0
ok() { printf 'PASS %s\n' "$1"; passed=$((passed + 1)); }
ko() { printf 'FAIL %s\n' "$1"; failed=$((failed + 1)); }
ev() { printf '     | %s\n' "$1"; }

# Cada spec suma acá sus chequeos, una función por criterio, y los llama abajo.

# --- Spec 001 · base del proyecto y motor de cuentas ---------------------------------------------
cd "$(dirname "$0")/.." || exit 1

# Las pruebas de datos corren contra el emulador de Firebase (spec 004). Si no está prendido, este mismo
# script se relanza adentro: `emulators:exec` lo levanta, corre todo, lo apaga y devuelve el resultado.
if [ -z "${FIRESTORE_EMULATOR_HOST:-}" ]; then
  if ! command -v java > /dev/null && [ -n "${JAVA_HOME:-}" ]; then
    export PATH="$(cygpath -u "$JAVA_HOME" 2>/dev/null || printf '%s' "$JAVA_HOME")/bin:$PATH"
  fi
  command -v java > /dev/null || { echo "FAIL falta Java 21 o más nuevo: lo necesita el emulador de Firebase"; exit 1; }
  npx firebase emulators:exec --project demo-lagranja "bash evals/run.sh"
  exit $?
fi

c1() { # El proyecto compila
  local out; out=$(npm run build 2>&1); local rc=$?
  [ $rc -eq 0 ] && ok "C1 el proyecto compila" || { ko "C1 el proyecto compila"; ev "$(printf '%s' "$out" | tail -5)"; }
}
c2() { # Los tipos no tienen errores
  local out; out=$(npx tsc --noEmit -p tsconfig.app.json 2>&1); local rc=$?
  [ $rc -eq 0 ] && ok "C2 los tipos no tienen errores" || { ko "C2 los tipos no tienen errores"; ev "$(printf '%s' "$out" | tail -5)"; }
}
c3() { # Todas las pruebas pasan
  local out; out=$(npx vitest run 2>&1); local rc=$?
  [ $rc -eq 0 ] && ok "C3 todas las pruebas pasan" || { ko "C3 todas las pruebas pasan"; ev "$(printf '%s' "$out" | tail -5)"; }
}
c4() { # Están los 22 casos de aceptación y pasan (E1)
  local out
  out=$(npx vitest run --reporter=json --outputFile=evals/vitest.json 2>&1 >/dev/null; node -e "const r=require('./evals/vitest.json');const t=r.testResults.flatMap(f=>f.assertionResults);const ids=Array.from({length:22},(_,i)=>'A'+String(i+1).padStart(2,'0'));const miss=ids.filter(id=>!t.some(x=>x.title.startsWith(id+' ')&&x.status==='passed'));if(miss.length){console.error('Faltan o fallan:',miss.join(', '));process.exit(1)}console.log('22/22')" 2>&1); local rc=$?
  rm -f evals/vitest.json
  [ $rc -eq 0 ] && ok "C4 los 22 casos de aceptación pasan ($out)" || { ko "C4 los 22 casos de aceptación"; ev "$out"; }
}
c5() { # El motor no depende de Firebase, React ni la red
  local out; out=$(grep -nE "from ['\"](firebase|@firebase|react)|fetch\(" src/lib/ledger.ts)
  [ -z "$out" ] && ok "C5 el motor no depende de Firebase, React ni la red" || { ko "C5 el motor no depende de Firebase, React ni la red"; ev "$out"; }
}
c6() { # El motor no usa punto flotante
  local out; out=$(grep -nE "Math\.(round|floor|ceil)|parseFloat|toFixed|Number\(" src/lib/ledger.ts)
  [ -z "$out" ] && ok "C6 el motor no usa punto flotante" || { ko "C6 el motor no usa punto flotante"; ev "$out"; }
}
c7() { # El contrato está completo (E2)
  local n missing=""
  for n in MoneyString MilliQty PantryCategory ItemUnit MealType GeneralEntryType SplitMode Group Participant PurchaseItem Purchase MenuConsumption Menu LeftoverResolution SplitAllocation GeneralExpense; do
    grep -qE "export (type|interface) $n\b" src/types/domain.ts || missing="$missing $n"
  done
  [ -z "$missing" ] && ok "C7 el contrato está completo" || { ko "C7 el contrato está completo"; ev "falta:$missing"; }
}
c8() { # CLAUDE.md tiene las reglas
  local count w missing=""
  count=$(grep -c -iE "BigInt|deletedAt|ledger\.ts|Math\.round" CLAUDE.md)
  for w in BigInt deletedAt ledger.ts Math.round; do grep -qF "$w" CLAUDE.md || missing="$missing $w"; done
  { [ "$count" -ge 4 ] && [ -z "$missing" ]; } && ok "C8 CLAUDE.md tiene las reglas ($count líneas)" || { ko "C8 CLAUDE.md tiene las reglas"; ev "líneas=$count falta:$missing"; }
}
c9() { # npm test existe
  grep -q '"test": "vitest' package.json && ok "C9 npm test existe" || ko "C9 npm test existe"
}
c10() { # Las claves locales no se suben
  git check-ignore -q .env.local && ok "C10 .env.local está ignorado" || ko "C10 .env.local está ignorado"
}

c1; c2; c3; c4; c5; c6; c7; c8; c9; c10

# --- Spec 002 · pantallas: inicio, compras, menús, balances y papelera ---------------------------

c11() { # Siguen en verde los chequeos de la spec 001
  [ "$failed" -eq 0 ] && ok "C11 siguen en verde los chequeos de la spec 001 (C1-C10 sin FAIL)" || ko "C11 siguen en verde los chequeos de la spec 001"
}
c12() { # Pasan las 14 pruebas unitarias nuevas (E3)
  local out
  out=$(npx vitest run --reporter=json --outputFile=evals/vitest.json 2>&1 >/dev/null; node -e "const r=require('./evals/vitest.json');const t=r.testResults.flatMap(f=>f.assertionResults);const ids=Array.from({length:14},(_,i)=>'U'+String(i+1).padStart(2,'0'));const miss=ids.filter(id=>!t.some(x=>x.title.startsWith(id+' ')&&x.status==='passed'));if(miss.length){console.error('Faltan o fallan:',miss.join(', '));process.exit(1)}console.log('14/14')" 2>&1); local rc=$?
  rm -f evals/vitest.json
  [ $rc -eq 0 ] && ok "C12 pasan las 14 pruebas unitarias nuevas ($out)" || { ko "C12 pasan las 14 pruebas unitarias nuevas"; ev "$out"; }
}
# Playwright corre una sola vez (todos los proyectos) y su resultado lo leen todos los chequeos de flujos.
pw_ran=0
pw_json() {
  if [ $pw_ran -eq 0 ]; then npx playwright test --reporter=json > evals/playwright.json 2>/dev/null; pw_ran=1; fi
}
# pw_ids <prefijo-de-título>...: falla si alguno no está, no pasó o quedó salteado (Playwright da `ok` a un salteado, y
# una falla saltea a las que siguen en su archivo). Llamar antes a pw_json fuera de
# un $(...): la marca pw_ran no sobrevive a una subshell.
pw_ids() {
  node -e "const r=require('./evals/playwright.json');const all=[];const walk=s=>{(s.specs||[]).forEach(x=>all.push(x));(s.suites||[]).forEach(walk)};r.suites.forEach(walk);const ids=process.argv.slice(1);const miss=ids.filter(id=>!all.some(x=>x.title.startsWith(id+' ')&&x.ok&&x.tests.every(t=>t.status!=='skipped')));if(miss.length){console.error('Faltan o fallan:',miss.join(', '));process.exit(1)}console.log(ids.length+'/'+ids.length)" "$@" 2>&1
}
c13() { # Pasan los 24 flujos en pantalla de celular (E4)
  local out
  pw_json
  out=$(pw_ids $(printf 'F%02d ' $(seq 1 24)) G01); local rc=$?
  [ $rc -eq 0 ] && ok "C13 pasan los 24 flujos en pantalla de celular (24/24 + G01)" || { ko "C13 pasan los 24 flujos en pantalla de celular"; ev "$out"; }
}
c14() { # Solo src/data/ toca el almacenamiento del navegador
  local out; out=$(grep -rlE "localStorage|indexedDB|sessionStorage" src --include=*.ts --include=*.tsx | grep -v "^src/data/")
  [ -z "$out" ] && ok "C14 solo src/data/ toca el almacenamiento del navegador" || { ko "C14 solo src/data/ toca el almacenamiento del navegador"; ev "$out"; }
}
c15() { # Las pantallas no hacen cuentas de plata
  local out; out=$(grep -rnE "BigInt|Math\.(round|floor|ceil)|parseFloat|toFixed" src/screens src/components)
  [ -z "$out" ] && ok "C15 las pantallas no hacen cuentas de plata" || { ko "C15 las pantallas no hacen cuentas de plata"; ev "$out"; }
}
c16() { # La plata no usa punto flotante
  local out; out=$(grep -nE "Math\.(round|floor|ceil)|parseFloat|toFixed" src/lib/money.ts src/lib/ledger.ts)
  [ -z "$out" ] && ok "C16 la plata no usa punto flotante" || { ko "C16 la plata no usa punto flotante"; ev "$out"; }
}
c17() { # El contrato cambió solo en la línea de D8, en `adminId` (spec 007), en `avatar`, `devices` y `letIn` (spec 009) en `photo` (2026-12-25) en `allDay` y `until` (2026-12-28) y en `deletedAt` de una persona y `yields` (2026-12-29); la 006 suma tipos al final
  local cur old stat added extra
  cur=$(mktemp); old=$(mktemp)
  # Lo de antes de la marca de la spec 006, sin los renglones vacíos del final, contra el contrato de 31acb49.
  tr -d '\r' < src/types/domain.ts | awk '/^\/\/ --- Spec 006/{exit} {a[NR]=$0} END{n=NR; while(n>0 && a[n]=="") n--; for(i=1;i<=n;i++) print a[i]}' > "$cur"
  git show 31acb49:src/types/domain.ts | tr -d '\r' > "$old"
  stat=$(git diff --no-index --numstat "$old" "$cur" 2>/dev/null | cut -f1,2 | tr '\t' ' ')
  added=$(git diff --no-index "$old" "$cur" 2>/dev/null | grep -E "^\+ ")
  extra=$(tr -d '\r' < src/types/domain.ts | awk '/^\/\/ --- Spec 006/{f=1} f' | grep -oE "export (type|interface) [A-Za-z]+" | awk '{print $3}' | tr '\n' ' ')
  rm -f "$cur" "$old"
  added=$(printf '%s\n' "$added" | sed -E 's#^(\+  (adminId\?: string|avatar\?: string \| null|devices\?: string\[\]|letIn\?: boolean|allDay\?: boolean|until\?: string|yields\?: string|photo\?: string \| null|deletedAt\?: number \| null);) //.*#\1#')
  { [ "$stat" = "10 0" ] && [ "$added" = "$(printf '+  adminId?: string;\n+  deletedAt?: number | null;\n+  avatar?: string | null;\n+  devices?: string[];\n+  letIn?: boolean;\n+  allDay?: boolean;\n+  until?: string;\n+  yields?: string;\n+  photo?: string | null;\n+  deletedAt?: number | null;')" ] && [ "$extra" = "ActivityAction ActivitySubject ActivityEntry " ]; } && ok "C17 el contrato cambió solo en las líneas de D8, de adminId, avatar, devices, letIn, photo, allDay, until, yields y deletedAt de una persona (y la spec 006 suma ActivityEntry al final)" || { ko "C17 el contrato cambió solo en las líneas de D8, de adminId, avatar, devices, letIn, photo, allDay, until, yields y deletedAt de una persona"; ev "numstat=$stat líneas=$added al final=$extra"; }
}
c20() { # Ningún campo usa texto de ejemplo adentro
  local out; out=$(grep -rn "placeholder" src/screens src/components --exclude-dir=ui)
  [ -z "$out" ] && ok "C20 ningún campo usa texto de ejemplo adentro" || { ko "C20 ningún campo usa texto de ejemplo adentro"; ev "$out"; }
}
c18() { # ARCHITECTURE.md describe lo nuevo
  { grep -q "src/data" ARCHITECTURE.md && grep -q "GroupStore" ARCHITECTURE.md && grep -qi "playwright" ARCHITECTURE.md; } && ok "C18 ARCHITECTURE.md describe lo nuevo" || ko "C18 ARCHITECTURE.md describe lo nuevo"
}

c11; c12; c13; c14; c15; c16; c17; c18; c20

# --- Spec 003 · diseño visual, tema oscuro y versión de computadora -----------------------------

c21() { # Siguen en verde los chequeos de las specs 001 y 002
  [ "$failed" -eq 0 ] && ok "C21 siguen en verde los chequeos de las specs 001 y 002 (C1-C18 y C20 sin FAIL)" || ko "C21 siguen en verde los chequeos de las specs 001 y 002"
}
c22() { # Pasan los flujos de computadora K01-K10
  local out; pw_json; out=$(pw_ids K01 K02 K03 K04 K05 K06 K07 K08 K09 K10 G20); local rc=$?
  [ $rc -eq 0 ] && ok "C22 pasan los flujos de computadora ($out)" || { ko "C22 pasan los flujos de computadora"; ev "$out"; }
}
c23() { # Sin problemas de accesibilidad serios (axe, 6 pantallas x 2 tamaños x 2 esquemas)
  local out
  pw_json
  out=$(node -e "const r=require('./evals/playwright.json');const all=[];const walk=s=>{(s.specs||[]).forEach(x=>all.push(x));(s.suites||[]).forEach(walk)};r.suites.forEach(walk);const t=all.filter(x=>x.title.startsWith('G03 '));const bad=t.filter(x=>!x.ok);if(t.length!==4||bad.length){console.error('G03: '+t.length+' corridas, fallan: '+bad.map(x=>x.title).join(' | '));process.exit(1)}console.log(t.length+' corridas de 6 pantallas, '+(t.length*6)+' combinaciones')" 2>&1); local rc=$?
  [ $rc -eq 0 ] && ok "C23 sin violaciones serias de accesibilidad ($out)" || { ko "C23 sin violaciones serias de accesibilidad"; ev "$out"; }
}
c24() { # Los colores salen de un solo lugar
  local out; out=$(grep -rInE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|oklch\(|-\[#|-\[rgb|-\[oklch" src | grep -v "^src/index.css:")
  [ -z "$out" ] && ok "C24 los colores salen de un solo lugar (src/index.css)" || { ko "C24 los colores salen de un solo lugar"; ev "$out"; }
}
c25() { # Cada color tiene su versión oscura
  local out; out=$(node evals/theme-pairs.mjs 2>&1); local rc=$?
  [ $rc -eq 0 ] && ok "C25 cada color tiene su versión oscura ($out)" || { ko "C25 cada color tiene su versión oscura"; ev "$out"; }
}
c26() { # La app no pide nada fuera de ella y de Firebase (cambia en la spec 004)
  local out dist
  pw_json
  out=$(pw_ids G02); local rc=$?
  dist=$(grep -rlE "fonts\.googleapis|fonts\.gstatic|apis\.google\.com" dist 2>/dev/null)
  { [ $rc -eq 0 ] && [ -z "$dist" ] && [ -d dist ]; } && ok "C26 la app no pide nada fuera de ella y de Firebase (G02 y dist/ sin Google Fonts ni apis.google.com)" || { ko "C26 la app no pide nada fuera de ella y de Firebase"; ev "$out $dist"; }
}
c27() { # Quedó la evidencia de la elección
  local page pngs entry
  page=$(ls docs/design/*-propuestas/index.html 2>/dev/null | head -1)
  pngs=$( [ -n "$page" ] && ls "$(dirname "$page")"/*.png 2>/dev/null | wc -l | tr -d ' ' || echo 0)
  entry=$(grep -E "^## 20[0-9]{2}-[0-9]{2}-[0-9]{2} · \[diseño\] .*(Talonario|Chacra|Fogón)" decisions.md)
  { [ -n "$page" ] && [ "$pngs" = "36" ] && [ -n "$entry" ]; } && ok "C27 quedó la evidencia de la elección ($page, $pngs capturas)" || { ko "C27 quedó la evidencia de la elección"; ev "página=${page:-falta} capturas=$pngs entrada en decisions.md=${entry:-falta}"; }
}
c28() { # Solo queda la dirección elegida
  # Desde la spec 007 la letra es Figtree (D1): la que sobra es Archivo.
  local out; out=$(grep -rnE "estilo=|data-estilo|dataset\.estilo|IBM Plex|Bricolage|Archivo Variable|fontsource-variable/archivo" src package.json)
  [ -z "$out" ] && ok "C28 solo queda la dirección elegida" || { ko "C28 solo queda la dirección elegida"; ev "$(printf '%s' "$out" | head -5)"; }
}
c29() { # Hay ícono: el sol con la hoja, vectorial (D12)
  { [ -f public/icon.svg ] && grep -q '<path' public/icon.svg && ! grep -qE '<image|data:image|<text' public/icon.svg && grep -qE '<link[^>]*rel="icon"[^>]*href="/icon\.svg"|<link[^>]*href="/icon\.svg"[^>]*rel="icon"' index.html; } && ok "C29 hay ícono (public/icon.svg enlazado en index.html)" || ko "C29 hay ícono (public/icon.svg enlazado en index.html)"
}
c30() { # Las pruebas ignoran las copias de trabajo
  grep -qF "'.worktrees/**'" vite.config.ts && ok "C30 Vitest ignora .worktrees/" || ko "C30 Vitest ignora .worktrees/"
}
c31() { # ARCHITECTURE.md describe lo nuevo
  { grep -q "src/index.css" ARCHITECTURE.md && grep -qi "oscuro" ARCHITECTURE.md && grep -q "1024" ARCHITECTURE.md && grep -qi "barra lateral" ARCHITECTURE.md; } && ok "C31 ARCHITECTURE.md describe lo nuevo" || ko "C31 ARCHITECTURE.md describe lo nuevo (tema, claro y oscuro, 1024 px, barra lateral)"
}
c32() { # El nombre que se ve es «La Granja»
  local out; out=$(grep -rni "thefarm" src index.html | grep -v "^src/data/")
  { grep -q "<title>La Granja</title>" index.html && [ -z "$out" ]; } && ok "C32 el nombre que se ve es «La Granja»" || { ko "C32 el nombre que se ve es «La Granja»"; ev "$out"; }
}
c33() { # El logo está y es el que corresponde a cada fondo
  local out; pw_json; out=$(pw_ids K09 K10); local rc=$?
  [ $rc -eq 0 ] && ok "C33 el logo corresponde a cada fondo (K09 y K10)" || { ko "C33 el logo corresponde a cada fondo"; ev "$out"; }
}
c34() { # Lo que se toca se distingue del fondo
  local out; out=$(node evals/theme-contrast.mjs 2>&1); local rc=$?
  [ $rc -eq 0 ] && ok "C34 lo que se toca se distingue del fondo ($out)" || { ko "C34 lo que se toca se distingue del fondo"; ev "$out"; }
}

c21; c22; c23; c24; c25; c26; c27; c28; c29; c30; c31; c32; c33; c34

# --- Spec 004 · datos compartidos con Firebase, parte A -----------------------------------------

c35() { # Siguen en verde los chequeos anteriores, contra el emulador
  [ "$failed" -eq 0 ] && ok "C35 siguen en verde los chequeos de las specs 001, 002 y 003 (C1-C18 y C20-C34 sin FAIL, contra el emulador)" || ko "C35 siguen en verde los chequeos de las specs 001, 002 y 003"
}
c36() { # Los datos se comparten
  local out; pw_json; out=$(pw_ids $(printf 'S%02d ' $(seq 1 9)) G13 G14 G15 G16); local rc=$?
  [ $rc -eq 0 ] && ok "C36 pasan los flujos entre dos equipos (9/9 + G13-G16)" || { ko "C36 pasan los flujos entre dos equipos"; ev "$out"; }
}
c37() { # Las reglas protegen los datos
  local out
  out=$(npx vitest run rules-test --reporter=json --outputFile=evals/vitest.json 2>&1 >/dev/null; node -e "const r=require('./evals/vitest.json');const t=r.testResults.flatMap(f=>f.assertionResults);const ids=Array.from({length:8},(_,i)=>'X'+String(i+1).padStart(2,'0'));const miss=ids.filter(id=>!t.some(x=>x.title.startsWith(id+' ')&&x.status==='passed'));if(miss.length){console.error('Faltan o fallan:',miss.join(', '));process.exit(1)}console.log('8/8')" 2>&1); local rc=$?
  rm -f evals/vitest.json
  [ $rc -eq 0 ] && ok "C37 las reglas protegen los datos ($out)" || { ko "C37 las reglas protegen los datos"; ev "$out"; }
}
c38() { # Firebase vive en un solo lugar
  local out; out=$(grep -rl "firebase" src | grep -v "^src/data/")
  [ -z "$out" ] && ok "C38 Firebase se usa solo en src/data/" || { ko "C38 Firebase se usa solo en src/data/"; ev "$out"; }
}
c39() { # Las pruebas no tocan el proyecto real, y lo publicable no nombra al emulador
  local fijo proyectos dist falso
  pw_json
  fijo=$(grep -c "projectId: 'demo-" src/data/firebase.ts)
  proyectos=$(grep -rhoE -- "--project[= ][A-Za-z0-9-]+|projectId: '[A-Za-z0-9-]+'" package.json evals/run.sh playwright.config.ts e2e rules-test | grep -vE "(--project[= ]|projectId: ')demo-")
  dist=$(grep -rlF -e "127.0.0.1" -e "localhost:8080" dist 2>/dev/null)
  # playwright.config.ts compila con un proyecto real de mentira en el entorno: no puede haber entrado.
  falso=$(grep -rl "real-de-mentira" dist-emulator 2>/dev/null)
  { [ "$fijo" = "1" ] && [ -z "$proyectos" ] && [ -d dist ] && [ -z "$dist" ] && [ -d dist-emulator ] && [ -z "$falso" ]; } && ok "C39 las pruebas usan un proyecto demo- y dist/ no nombra al emulador" || { ko "C39 las pruebas no tocan el proyecto real"; ev "fijo=$fijo proyectos=$proyectos dist=$dist dist-emulator=$falso"; }
}
c40() { # No se sube configuración
  local out; out=$(git grep -nE "AIza[0-9A-Za-z_-]{30,}")
  { [ -z "$out" ] && git check-ignore -q .env.local; } && ok "C40 no se sube configuración" || { ko "C40 no se sube configuración"; ev "$(printf '%s' "$out" | cut -d: -f1,2)"; }
}
c41() { # Nada de lo viejo se toca
  local out; pw_json; out=$(pw_ids G12); local rc=$?
  [ $rc -eq 0 ] && ok "C41 lo guardado con las claves viejas no se toca (G12)" || { ko "C41 lo guardado con las claves viejas no se toca"; ev "$out"; }
}
c42() { # ARCHITECTURE.md describe lo nuevo
  local w missing=""
  for w in "Firestore" "emulador" "Estados del grupo" "Sin subir" "choque"; do grep -qF "$w" ARCHITECTURE.md || missing="$missing «$w»"; done
  [ -z "$missing" ] && ok "C42 ARCHITECTURE.md describe lo nuevo" || { ko "C42 ARCHITECTURE.md describe lo nuevo"; ev "falta:$missing"; }
}

c35; c36; c37; c38; c39; c40; c41; c42

# --- Spec 005 · la entrada con las Sierras y la frase del logo -----------------------------------

c47() { # Siguen en verde todos los chequeos anteriores
  [ "$failed" -eq 0 ] && ok "C47 siguen en verde todos los chequeos anteriores (sin FAIL)" || ko "C47 siguen en verde todos los chequeos anteriores"
}
c48() { # La entrada aparece cuando corresponde y deja pasar
  local out; pw_json; out=$(pw_ids $(printf 'W%02d ' $(seq 1 11))); local rc=$?
  [ $rc -eq 0 ] && ok "C48 la entrada aparece cuando corresponde y deja pasar (W01-W11: $out)" || { ko "C48 la entrada aparece cuando corresponde y deja pasar"; ev "$out"; }
}
c49() { # El logo lleva la frase
  local out; pw_json; out=$(pw_ids G17); local rc=$?
  [ $rc -eq 0 ] && ok "C49 el logo lleva la frase (G17: proporción 996 × 728 y texto alternativo)" || { ko "C49 el logo lleva la frase"; ev "$out"; }
}
c50() { # El logo no salta del video a la bienvenida
  local out; pw_json; out=$(pw_ids G18); local rc=$?
  [ $rc -eq 0 ] && ok "C50 el logo no salta del video a la bienvenida (G18 a 360 × 640, 375 × 812 y 412 × 915)" || { ko "C50 el logo no salta del video a la bienvenida"; ev "$out"; }
}
video_check() { # video_check <c51|c52|c53> <texto>: corre ese chequeo de evals/entrada-video.mjs
  local id="$1" out rc; out=$(node evals/entrada-video.mjs "$id" 2>&1); rc=$?
  local upper; upper=$(printf '%s' "$id" | tr 'a-z' 'A-Z')
  if [ $rc -eq 0 ]; then ok "$upper $2 ($(printf '%s' "$out" | head -1 | cut -d' ' -f3-))"; else ko "$upper $2"; ev "$out"; fi
}
c51() { video_check c51 "el video es liviano y tiene el formato pactado"; }
c52() { video_check c52 "el video no pasa el límite de destellos"; }
c53() { video_check c53 "no hay rojo en el video"; }
c54() { # Está escrito cómo se cambian las fotos
  local w missing=""
  [ -f docs/entrada.md ] || { ko "C54 está escrito cómo se cambian las fotos (falta docs/entrada.md)"; return; }
  for w in "src/assets/entrada.mp4" "C50" "C51" "C52" "C53" "node evals/entrada-video.mjs"; do grep -qF -- "$w" docs/entrada.md || missing="$missing «$w»"; done
  [ -z "$missing" ] && ok "C54 está escrito cómo se cambian las fotos (docs/entrada.md)" || { ko "C54 está escrito cómo se cambian las fotos"; ev "falta:$missing"; }
}
c55() { # ARCHITECTURE.md describe lo nuevo
  local w missing="" viejo
  for w in "La entrada" "bienvenida" "lagranja/entrada" "new year weekend" "spec 006"; do grep -qF "$w" ARCHITECTURE.md || missing="$missing «$w»"; done
  viejo=$(grep -n "spec 005" ARCHITECTURE.md)
  { [ -z "$missing" ] && [ -z "$viejo" ]; } && ok "C55 ARCHITECTURE.md describe lo nuevo" || { ko "C55 ARCHITECTURE.md describe lo nuevo"; ev "falta:$missing ${viejo:+todavía dice spec 005: $viejo}"; }
}

c47; c48; c49; c50; c51; c52; c53; c54; c55

# --- Spec 006 · Actividad y exportar (parte A) ----------------------------------------------------
# C71 corre acá contra el emulador. Contra el proyecto real lo corre Leo con `npm.cmd run check:rules`, después de pegar
# las reglas (docs/publicacion.md, «Las reglas de Firebase»). R15-R17 las marca Leo con dos celulares: no tienen chequeo.

# vt_ids <carpeta> <id>...: corre Vitest en esa carpeta y falla si alguna prueba con esos ids no está o no pasó.
vt_ids() {
  local dir="$1"; shift
  npx vitest run "$dir" --reporter=json --outputFile=evals/vitest.json > /dev/null 2>&1
  node -e "const r=require('./evals/vitest.json');const t=r.testResults.flatMap(f=>f.assertionResults);const ids=process.argv.slice(1);const miss=ids.filter(id=>!t.some(x=>x.title.startsWith(id+' ')&&x.status==='passed'));if(miss.length){console.error('Faltan o fallan:',miss.join(', '));process.exit(1)}console.log(ids.length+'/'+ids.length)" "$@" 2>&1
  local rc=$?
  rm -f evals/vitest.json
  return $rc
}
c63() { # Cada cambio deja su línea
  local out; pw_json; out=$(pw_ids N01 N02 N03 N04 N05); local rc=$?
  [ $rc -eq 0 ] && ok "C63 cada cambio deja su línea, con quién, qué y monto (N01-N05: $out)" || { ko "C63 cada cambio deja su línea"; ev "$out"; }
}
c64() { # El registro viaja con el cambio
  local out; pw_json; out=$(pw_ids N06 N07 N08); local rc=$?
  [ $rc -eq 0 ] && ok "C64 el registro viaja con el cambio: choque, sin señal y reglas viejas (N06-N08: $out)" || { ko "C64 el registro viaja con el cambio"; ev "$out"; }
}
c65() { # Las reglas cuidan el registro
  local out; out=$(vt_ids rules-test X09 X10 X11 X12); local rc=$?
  [ $rc -eq 0 ] && ok "C65 las reglas cuidan el registro (X09-X12: $out)" || { ko "C65 las reglas cuidan el registro"; ev "$out"; }
}
c66() { # Actividad lee poco
  local out; pw_json; out=$(pw_ids N09); local rc=$?
  [ $rc -eq 0 ] && ok "C66 Actividad lee el registro solo abierta, de a 50 (N09)" || { ko "C66 Actividad lee poco"; ev "$out"; }
}
c67() { # Cinco secciones que entran
  local out; pw_json; out=$(pw_ids N10 G19 G03 G06 G07 G15); local rc=$?
  [ $rc -eq 0 ] && ok "C67 seis secciones que entran a 360 px, Actividad en la barra lateral y axe en verde (N10, G19 y los de siempre)" || { ko "C67 seis secciones que entran"; ev "$out"; }
}
c68() { # El archivo está bien armado
  local out; out=$(vt_ids src/lib H01 H02 H03 H04 H05 H06); local rc=$?
  [ $rc -eq 0 ] && ok "C68 el archivo está bien armado (H01-H06: $out)" || { ko "C68 el archivo está bien armado"; ev "$out"; }
}
c69() { # El archivo cuadra con la app
  local out; out=$(vt_ids src/lib H07 H08); local rc=$?
  [ $rc -eq 0 ] && ok "C69 la suma de lo pagado es el «Total del grupo» (H07-H08: $out)" || { ko "C69 el archivo cuadra con la app"; ev "$out"; }
}
c70() { # El archivo se baja
  local out; pw_json; out=$(pw_ids N11); local rc=$?
  [ $rc -eq 0 ] && ok "C70 «Exportar movimientos» baja la-granja-<grupo>-<aaaa-mm-dd>.csv (N11)" || { ko "C70 el archivo se baja"; ev "$out"; }
}
c71() { # Las reglas cuidan el registro, con la misma prueba que se corre contra el proyecto real
  local out; out=$(node evals/published-rules.mjs --emulator 2>&1)
  printf '%s' "$out" | grep -q "^PASS C71" && ok "C71 leer el registro sin sesión, editar una línea y borrarla se rechazan (emulador; el proyecto real lo corre Leo)" || { ko "C71 las reglas cuidan el registro"; ev "$out"; }
}
c73() { # La documentación dice lo nuevo
  local w missing="" n
  for w in "activity_log" "Actividad" "Exportar movimientos" "watchActivity" "src/lib/export.ts"; do grep -qF "$w" ARCHITECTURE.md || missing="$missing «$w»"; done
  n=$(grep -cE "^## 20[0-9]{2}-[0-9]{2}-[0-9]{2} · \[(actividad|exportar)\]" decisions.md)
  { [ -z "$missing" ] && [ "$n" -ge 5 ]; } && ok "C73 ARCHITECTURE.md describe lo nuevo y decisions.md tiene $n decisiones de la spec 006" || { ko "C73 la documentación dice lo nuevo"; ev "falta en ARCHITECTURE.md:$missing · decisiones de la spec 006: $n"; }
}

c63; c64; c65; c66; c67; c68; c69; c70; c71; c73

# --- Spec 006 · instalarla y abrir sin señal (parte B) --------------------------------------------
# C75 y C76 se repiten contra lo publicado con `node evals/published-app.mjs <dirección>`, y C77 con
# `node evals/published.mjs <dirección>` (docs/publicacion.md). R18-R21 las marca Leo con dos celulares: no tienen chequeo.

c74() { # Tiene manifiesto e íconos
  local out rc colores
  out=$(node evals/pwa-dist.mjs 2>&1); rc=$?
  # C24 mira src/. Lo de afuera de src/ que lleva colores del tema los lee de src/index.css: ninguno escrito a mano.
  colores=$(grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|oklch\(" index.html pwa/* scripts/icons.mjs)
  { [ $rc -eq 0 ] && [ -z "$colores" ]; } && ok "C74 dist/ tiene manifiesto e íconos ($out)" || { ko "C74 dist/ tiene manifiesto e íconos"; ev "$out $colores"; }
}
c75() { # Abre sin señal
  local out; pw_json; out=$(pw_ids P01 P02); local rc=$?
  [ $rc -eq 0 ] && ok "C75 abre sin señal en la dirección sola y en el grupo, y guarda solo la app (P01-P02: $out)" || { ko "C75 abre sin señal"; ev "$out"; }
}
c76() { # Las versiones nuevas llegan sin interrumpir
  local out rc pub
  pw_json; out=$(pw_ids P03 P04 P05 P06 P07 P15); rc=$?
  # El chequeo que se corre contra lo publicado, con dos de las versiones que compilaron los flujos P.
  pub=$(node evals/published-app.mjs --local node_modules/.tmp/instalar/v1 node_modules/.tmp/instalar/v2 2>&1)
  { [ $rc -eq 0 ] && [ "$(printf '%s' "$pub" | grep -cE "^PASS C7[56]|^PENDIENTE C76")" = "3" ]; } && ok "C76 las versiones nuevas llegan sin interrumpir (P03-P07 y P15: $out; published-app.mjs con dos versiones)" || { ko "C76 las versiones nuevas llegan sin interrumpir"; ev "$out $pub"; }
}
c78() { # Se abre un grupo con su enlace
  local out u rc; pw_json; out=$(pw_ids P10); rc=$?
  u=$(vt_ids src/lib I02 I03) || rc=1
  [ $rc -eq 0 ] && ok "C78 «Entrá a tu grupo» abre el grupo con el enlace, el mensaje o el token (P10, I02-I03)" || { ko "C78 se abre un grupo con su enlace"; ev "$out $u"; }
}
c79() { # Ajustes ofrece instalarla
  local out u rc; pw_json; out=$(pw_ids P11 P12); rc=$?
  u=$(vt_ids src/lib I01) || rc=1
  [ $rc -eq 0 ] && ok "C79 Ajustes ofrece instalarla: botón, pasos en iPhone y iPad, y nada si ya está (P11-P12, I01)" || { ko "C79 Ajustes ofrece instalarla"; ev "$out $u"; }
}
c80() { # La entrada sigue igual
  local out; pw_json; out=$(pw_ids $(printf 'W%02d ' $(seq 1 11)) G17 G18 P13 P14); local rc=$?
  [ $rc -eq 0 ] && ok "C80 la entrada sigue igual con la app guardada, y sin señal llega a la bienvenida en 3 s (W01-W11, G17-G18, P13-P14: $out)" || { ko "C80 la entrada sigue igual"; ev "$out"; }
}
c81() { # La salida de emergencia está escrita, y anda
  local out rc seccion w missing=""
  pw_json; out=$(pw_ids P08 P09); rc=$?
  seccion=$(tr -d '\r' < docs/publicacion.md | awk '/^## /{f=($0=="## La salida de emergencia")} f')
  for w in "SALIDA_DE_EMERGENCIA" "Redeploy" "[Vercel][v-redeploy]" "[Vercel][v-env]" "No borra datos"; do printf '%s' "$seccion" | grep -qF -- "$w" || missing="$missing «$w»"; done
  { [ $rc -eq 0 ] && [ -z "$missing" ]; } && ok "C81 la salida de emergencia está escrita con su fuente, y anda (P08-P09: $out)" || { ko "C81 la salida de emergencia está escrita"; ev "$out falta en docs/publicacion.md:$missing"; }
}

c74; c75; c76; c78; c79; c80; c81

# --- Spec 004 · publicación, partes B y C ---------------------------------------------------------
# C43, C44 (sin el caché) y C58 corren acá contra evals/vercel-local.mjs, que sirve dist/ con vercel.json. Contra lo
# publicado, `node evals/published.mjs <dirección>`: docs/publicacion.md. C45 corre contra el emulador.
# C46 son las preguntas R5-R8 que marca Leo con dos celulares: no tiene chequeo.

published=""
c43() { # La app responde, también con el enlace de un grupo
  published=$(node evals/vercel-local.mjs 2>&1)
  printf '%s' "$published" | grep -q "^PASS C43" && ok "C43 la app responde en la raíz y en un grupo (servida con vercel.json en esta máquina)" || { ko "C43 la app responde en la raíz y en un grupo"; ev "$published"; }
}
c44() { # Los encabezados están
  printf '%s' "$published" | grep -q "^PASS C44" && ok "C44 los encabezados están en la raíz y en un grupo (el caché se mira contra lo publicado)" || { ko "C44 los encabezados están"; ev "$published"; }
}
c58() { # Lo que falta da 404
  printf '%s' "$published" | grep -q "^PASS C58" && ok "C58 un archivo de /assets/ que no existe da 404 y no la app" || { ko "C58 un archivo de /assets/ que no existe da 404"; ev "$published"; }
}
c45() { # Las reglas puestas rechazan lo que tienen que rechazar
  local out; out=$(node evals/published-rules.mjs --emulator 2>&1); local rc=$?
  [ $rc -eq 0 ] && ok "C45 las reglas rechazan leer sin sesión, listar y borrar (emulador)" || { ko "C45 las reglas rechazan leer sin sesión, listar y borrar"; ev "$out"; }
}
c56() { # No queda nada de Cloudflare
  local out lock
  # El patrón va partido para que este archivo no se encuentre a sí mismo.
  out=$(git grep --untracked -nE "wrangle[r]|WORKERS_C[I]|workers\.de[v]" -- . ':!specs/' ':!decisions.md' ':!docs/research/')
  lock=$(grep -c "wrangle[r]" package.json)
  { [ -z "$out" ] && [ "$lock" = "0" ]; } && ok "C56 no queda nada de Cloudflare" || { ko "C56 no queda nada de Cloudflare"; ev "$(printf '%s' "$out" | head -5) package.json=$lock"; }
}
c57() { # vercel.json dice lo que tiene que decir
  local out; out=$(node evals/vercel-config.mjs 2>&1); local rc=$?
  [ $rc -eq 0 ] && ok "C57 vercel.json: $out" || { ko "C57 vercel.json dice lo que tiene que decir"; ev "$out"; }
}
# Valores inventados para las pruebas de la puerta. Nunca son de Firebase.
FB="VITE_FIREBASE_API_KEY=clave-inventada VITE_FIREBASE_AUTH_DOMAIN=dominio-inventado VITE_FIREBASE_PROJECT_ID=proyecto-inventado VITE_FIREBASE_APP_ID=app-inventada"
PROD="VERCEL=1 VERCEL_ENV=production VERCEL_GIT_COMMIT_REF=main"
c59() { # La puerta rechaza lo que no se publica
  local tmp=node_modules/.tmp/publicable out name problems=""
  rm -rf "$tmp"
  out=$(env $PROD $FB npx vite build --outDir "$tmp" 2>&1) || problems="$problems; no compila una app completa en Vercel: $(printf '%s' "$out" | tail -3)"
  out=$(env $PROD $FB node scripts/check-publishable.mjs "$tmp" 2>&1) || problems="$problems; rechaza el caso correcto: $(printf '%s' "$out" | tail -3)"
  gate() { # gate <texto que tiene que nombrar> <variables>...: tiene que rechazar y nombrarlo, sin mostrar valores
    local want="$1"; shift
    local res; res=$(env -u VERCEL -u VERCEL_ENV -u VERCEL_GIT_COMMIT_REF "$@" node scripts/check-publishable.mjs "$tmp" 2>&1) && { problems="$problems; publica con $*"; return; }
    printf '%s' "$res" | grep -qF -- "$want" || problems="$problems; con $* no nombra «$want»"
    printf '%s' "$res" | grep -q "inventad" && problems="$problems; con $* muestra un valor"
  }
  gate "falta VERCEL=1" $FB VERCEL_ENV=production VERCEL_GIT_COMMIT_REF=main
  gate "VERCEL_ENV no es production" $FB VERCEL=1 VERCEL_ENV=preview VERCEL_GIT_COMMIT_REF=main
  gate "VERCEL_GIT_COMMIT_REF no es main" $FB VERCEL=1 VERCEL_ENV=production VERCEL_GIT_COMMIT_REF=otra
  for name in VITE_FIREBASE_API_KEY VITE_FIREBASE_AUTH_DOMAIN VITE_FIREBASE_PROJECT_ID VITE_FIREBASE_APP_ID; do
    gate "falta la variable de compilación $name" $PROD $FB "$name="
  done
  out=$(env $PROD $FB node scripts/check-publishable.mjs dist-emulator 2>&1) && problems="$problems; publica dist-emulator/"
  printf '%s' "$out" | grep -qF "compilación de pruebas" || problems="$problems; no reconoce la versión de pruebas"
  rm -rf "$tmp"
  [ -z "$problems" ] && ok "C59 la puerta rechaza fuera de Vercel, otra versión, otra rama, la de pruebas y cada variable que falta" || { ko "C59 la puerta rechaza lo que no se publica"; ev "${problems#; }"; }
}
c60() { # La compilación de Vercel corta sola
  local tmp=node_modules/.tmp/publicable out problems=""
  out=$(env -u VERCEL -u VERCEL_ENV -u VERCEL_GIT_COMMIT_REF npm run build:vercel 2>&1) && problems="$problems; npm run build:vercel termina bien sin Vercel"
  printf '%s' "$out" | grep -qF "falta VERCEL=1" || problems="$problems; no nombra que falta VERCEL"
  out=$(env $PROD $FB VITE_FIREBASE_AUTH_DOMAIN= VITE_FIREBASE_APP_ID= npx vite build --outDir "$tmp" 2>&1) && problems="$problems; en Vercel compila con dos variables vacías"
  printf '%s' "$out" | grep -qF "Faltan variables de compilación: VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_APP_ID." || problems="$problems; no nombra las que faltan"
  printf '%s' "$out" | grep -q "inventad" && problems="$problems; muestra un valor"
  env $PROD $FB npx vite build --mode emulator --outDir "$tmp" > /dev/null 2>&1 && problems="$problems; en Vercel compila la versión de pruebas"
  rm -rf "$tmp"
  [ -z "$problems" ] && ok "C60 la compilación de Vercel corta sola y nombra qué falta" || { ko "C60 la compilación de Vercel corta sola"; ev "${problems#; }"; }
}
c62() { # La guía es la de Vercel
  local out; out=$(node evals/publicacion-doc.mjs 2>&1); local rc=$?
  [ $rc -eq 0 ] && ok "C62 la guía es la de Vercel ($out)" || { ko "C62 la guía es la de Vercel"; ev "$out"; }
}
c77() { # Se puede publicar lo que se guarda en los equipos
  local tmp=node_modules/.tmp/publicable out problems=""
  printf '%s' "$published" | grep -q "^PASS C77" || problems="$problems; servida: $(printf '%s' "$published" | grep -A5 "^FAIL C77")"
  closed() { # closed <texto que tiene que nombrar> <variables>...: la puerta tiene que rechazar y nombrarlo
    local want="$1"; shift
    local res; res=$(env $PROD $FB "$@" node scripts/check-publishable.mjs "$tmp" 2>&1) && { problems="$problems; publica igual: $want"; return; }
    printf '%s' "$res" | grep -qF -- "$want" || problems="$problems; no nombra «$want»: $res"
  }
  rm -rf "$tmp"
  env $PROD $FB npx vite build --outDir "$tmp" > /dev/null 2>&1
  out=$(env $PROD $FB node scripts/check-publishable.mjs "$tmp" 2>&1) || problems="$problems; rechaza el caso correcto: $out"
  closed "sw.js no es la salida" SALIDA_DE_EMERGENCIA=1
  mv "$tmp/manifest.webmanifest" "$tmp/aparte"; closed "falta manifest.webmanifest"; mv "$tmp/aparte" "$tmp/manifest.webmanifest"
  mv "$tmp/icon-192.png" "$tmp/aparte"; closed "falta el ícono /icon-192.png"; mv "$tmp/aparte" "$tmp/icon-192.png"
  mv "$tmp/sw.js" "$tmp/aparte"; closed "falta sw.js"; mv "$tmp/aparte" "$tmp/sw.js"
  mv "$tmp/icon.svg" "$tmp/aparte"; closed "sw.js guarda /icon.svg y no está"; mv "$tmp/aparte" "$tmp/icon.svg"
  touch "$tmp/assets/otro.js"; closed "sw.js no guarda /assets/otro.js"; rm "$tmp/assets/otro.js"
  echo >> "$tmp/index.html"; closed "sw.js espera otro contenido en /:"
  env $PROD $FB SALIDA_DE_EMERGENCIA=1 npx vite build --outDir "$tmp" > /dev/null 2>&1
  out=$(env $PROD $FB SALIDA_DE_EMERGENCIA=1 node scripts/check-publishable.mjs "$tmp" 2>&1) || problems="$problems; no deja publicar la salida de emergencia: $out"
  closed "SALIDA_DE_EMERGENCIA no es 1"
  rm -rf "$tmp"
  [ -z "$problems" ] && ok "C77 la puerta exige el manifiesto y lo que se guarda, y lo servido llega bien (el caché se mira contra lo publicado)" || { ko "C77 se puede publicar"; ev "${problems#; }"; }
}
c61() { # Sigue todo en verde
  [ "$failed" -eq 0 ] && ok "C61 sigue todo en verde (ningún FAIL antes de este)" || ko "C61 sigue todo en verde"
}

c43; c44; c58; c45; c56; c57; c59; c60; c62; c77; c61

c72() { # Sigue todo en verde
  [ "$failed" -eq 0 ] && ok "C72 sigue todo en verde (ningún FAIL antes de este)" || ko "C72 sigue todo en verde"
}
c72
c82() { # Sigue todo en verde, con la parte B
  [ "$failed" -eq 0 ] && ok "C82 sigue todo en verde (ningún FAIL antes de este)" || ko "C82 sigue todo en verde"
}
c82

# --- Spec 007 · el tablero, invitar por WhatsApp y un solo grupo ---------------------------------
# C93 se repite contra lo publicado con `node evals/published.mjs <dirección>`. R22-R26 las marca Leo: no tienen chequeo.

# t007 <id> <texto> <ids de Playwright>...: el criterio pasa si todos esos flujos pasaron.
t007() {
  local id="$1" text="$2" out rc; shift 2
  pw_json; out=$(pw_ids "$@"); rc=$?
  [ $rc -eq 0 ] && ok "$id $text ($*: $out)" || { ko "$id $text"; ev "$out"; }
}
c83() { # La letra es Figtree y nada se estira
  local out rc viejo
  viejo=$(grep -rnE "\bArchivo\b|fontsource-variable/archivo|font-stretch|fontStretch|display-stretch" src package.json)
  pw_json; out=$(pw_ids T11); rc=$?
  { [ $rc -eq 0 ] && [ -z "$viejo" ] && grep -q '@fontsource-variable/figtree' package.json; } && ok "C83 la letra es Figtree, nada se estira y no se pide afuera (T11: $out)" || { ko "C83 la letra es Figtree"; ev "$out $viejo"; }
}
c84() { t007 C84 "las listas son compactas y sin sombra, a 375 y 1280" T12; }
c85() { t007 C85 "Balances va primero y a 360 px entran las seis secciones" T13 N10 G19; }
c86() { t007 C86 "a 1280 × 800 el tablero entra sin desplazar" T14; }
c87() { # El tablero dice la verdad
  local out u rc; pw_json; out=$(pw_ids T15 T22 T23); rc=$?
  u=$(vt_ids src/lib Q01 Q02 Q03 Q04 Q07) || rc=1
  [ $rc -eq 0 ] && ok "C87 el tablero dice la verdad, y «Sin asignar» no lo tapa (T15, T22, T23, Q01-Q04, Q07)" || { ko "C87 el tablero dice la verdad"; ev "$out $u"; }
}
c88() { # Quien crea es administrador e invita
  local out u rc; pw_json; out=$(pw_ids T16); rc=$?
  u=$(vt_ids src/lib Q05) || rc=1
  [ $rc -eq 0 ] && ok "C88 quien crea es administrador e invita por WhatsApp con un solo enlace (T16, Q05)" || { ko "C88 quien crea es administrador e invita"; ev "$out $u"; }
}
c89() { t007 C89 "solo el administrador maneja el grupo; todos cargan, editan y borran" T17; }
c90() { # Un grupo de antes se puede administrar
  local out u rc; pw_json; out=$(pw_ids T18); rc=$?
  u=$(vt_ids src/lib Q06) || rc=1
  [ $rc -eq 0 ] && ok "C90 un grupo de antes se puede tomar y pasar (T18, Q06)" || { ko "C90 un grupo de antes se puede administrar"; ev "$out $u"; }
}
c91() { t007 C91 "en un equipo hay un solo grupo" T20; }
c92() { # Las reglas no cambiaron y aceptan adminId
  local diff out rc
  diff=$(git diff --stat 82ae389 -- firestore.rules)
  out=$(vt_ids rules-test X13); rc=$?
  { [ $rc -eq 0 ] && [ -z "$diff" ]; } && ok "C92 firestore.rules es la de 82ae389 y acepta adminId y su línea (X13: $out)" || { ko "C92 las reglas no cambiaron y aceptan adminId"; ev "$out $diff"; }
}
c93() { # El enlace tiene vista previa
  local out; out=$(node evals/link-preview.mjs 2>&1); local rc=$?
  [ $rc -eq 0 ] && ok "C93 el enlace tiene vista previa ($out)" || { ko "C93 el enlace tiene vista previa"; ev "$out"; }
}
c94() { # Accesibilidad de las pantallas de la spec 007
  local out
  pw_json
  out=$(node -e "const r=require('./evals/playwright.json');const all=[];const walk=s=>{(s.specs||[]).forEach(x=>all.push(x));(s.suites||[]).forEach(walk)};r.suites.forEach(walk);const t=all.filter(x=>x.title.startsWith('T21 '));const bad=t.filter(x=>!x.ok);if(t.length!==4||bad.length){console.error('T21: '+t.length+' corridas, fallan: '+bad.map(x=>x.title).join(' | '));process.exit(1)}console.log(t.length+' corridas')" 2>&1); local rc=$?
  [ $rc -eq 0 ] && ok "C94 axe sin problemas serios en las pantallas nuevas (T21: $out)" || { ko "C94 accesibilidad"; ev "$out"; }
}
c95() { # Sin señal sigue andando, con lo de C75, C76 y C80
  t007 C95 "sin señal, la dirección sola muestra el tablero, y siguen C75, C76 y C80" T19 $(printf 'P%02d ' 1 2 3 4 5 6 7 13 14 15) $(printf 'W%02d ' $(seq 1 11)) G17 G18
}
c97() { # La documentación dice lo nuevo
  local w missing="" n
  for w in "tablero" "administrador" "/crear" "vista previa"; do grep -qiF "$w" ARCHITECTURE.md || missing="$missing «$w»"; done
  n=$(grep -cE "^## 20[0-9]{2}-[0-9]{2}-[0-9]{2} · \[(tablero|administrador)\]" decisions.md)
  { [ -z "$missing" ] && [ "$n" -ge 4 ]; } && ok "C97 ARCHITECTURE.md dice lo nuevo y decisions.md tiene $n decisiones de la spec 007" || { ko "C97 la documentación dice lo nuevo"; ev "falta en ARCHITECTURE.md:$missing · decisiones de la spec 007: $n"; }
}

c83; c84; c85; c86; c87; c88; c89; c90; c91; c92; c93; c94; c95; c97

# --- Spec 008 · instalarla en pocos toques -------------------------------------------------------
# R27 y R28 las marca Leo con la app publicada: no tienen chequeo.

c98() { # Se ofrece sola, una vez
  local out u rc; pw_json; out=$(pw_ids P16 P17 P18); rc=$?
  u=$(vt_ids src/lib I04) || rc=1
  [ $rc -eq 0 ] && ok "C98 en el celular se ofrece sola una vez, y no en la computadora, instalada ni sin instalador (P16-P18, I04)" || { ko "C98 se ofrece sola, una vez"; ev "$out $u"; }
}
c99() { t007 C99 "en Android es un botón, y con Chrome de verdad la página sigue siendo instalable" P18 P19; }
c100() { t007 C100 "en iPhone son tres pasos con su dibujo, sin copiar ni pegar" P20; }
c101() { t007 C101 "el ícono del iPhone abre en el grupo con tu nombre: sin manifiesto, y en un equipo vacío no pregunta nada" P21; }
c102() { t007 C102 "\`soy\` no hace pasar por otro" P22; }
c103() { t007 C103 "axe sin problemas serios en la pantalla de instalar y en Ajustes, claro y oscuro a 375" P23; }
c105() { # La documentación dice lo nuevo
  local w missing="" n
  for w in "/g/<token>/instalar" "soy" "useInstallEntry" "lagranja/instalar" "isIOS"; do grep -qF -- "$w" ARCHITECTURE.md || missing="$missing «$w»"; done
  n=$(grep -cE "^## 2026-12-22 · \[instalar\]" decisions.md)
  { [ -z "$missing" ] && [ "$n" -ge 4 ]; } && ok "C105 ARCHITECTURE.md dice lo nuevo y decisions.md tiene $n decisiones de la spec 008" || { ko "C105 la documentación dice lo nuevo"; ev "falta en ARCHITECTURE.md:$missing · decisiones de la spec 008: $n"; }
}

c98; c99; c100; c101; c102; c103; c105

# --- Spec 009 · la foto de cada persona y el aviso de «nombre en uso» -----------------------------
# Después de publicar: `node evals/published.mjs <dirección>` y `node evals/published-app.mjs <dirección>`. R29-R31 las
# marca Leo: no tienen chequeo.

c106() { t007 C106 "la foto o la inicial en las dos listas de «¿Quién sos?», con el botón llamado como la persona" J02; }
c107() { t007 C107 "la foto se carga desde Ajustes, con vista previa, llega al otro equipo y se puede sacar" J01 J04; }
c108() { t007 C108 "solo la carga quien puede renombrar" J03; }
c109() { # Queda liviana y sin datos de más
  local out u rc; pw_json; out=$(pw_ids J05); rc=$?
  u=$(vt_ids src/lib L03) || rc=1
  [ $rc -eq 0 ] && ok "C109 una foto de 4000 × 3000 girada y con ubicación queda de 192 × 192, derecha, en menos de 20 KB y sin esos datos (J05, L03)" || { ko "C109 queda liviana y sin datos de más"; ev "$out $u"; }
}
c110() { t007 C110 "un archivo que no es imagen avisa en castellano y no guarda" J06; }
c111() { # No se llama afuera
  local out u rc; pw_json; out=$(pw_ids J07); rc=$?
  u=$(vt_ids src/lib L01) || rc=1
  [ $rc -eq 0 ] && ok "C111 con una dirección de internet en la foto se ve la inicial y no se pide nada (L01, J07)" || { ko "C111 no se llama afuera"; ev "$out $u"; }
}
c112() { # Los permisos no cambian
  local diff out u rc
  diff=$(git diff --stat a856d1d -- firestore.rules)
  out=$(vt_ids rules-test X14); rc=$?
  pw_json; u=$(pw_ids J03) || rc=1
  { [ $rc -eq 0 ] && [ -z "$diff" ]; } && ok "C112 firestore.rules es la de a856d1d, acepta la foto, y renombrar o desactivar no la borra (X14, J03)" || { ko "C112 los permisos no cambian"; ev "$out $u $diff"; }
}
c113() { t007 C113 "axe sin problemas serios, claro y oscuro, a 375 y 1280, y 8 personas entran en 375 × 812" J11; }
c115() { # La documentación dice lo nuevo
  local w missing="" n
  for w in "avatar" "devices" "en uso" "src/lib/avatar.ts" "lagranja/device" "letIn"; do grep -qF "$w" ARCHITECTURE.md || missing="$missing «$w»"; done
  n=$(grep -cE "^## 20[0-9]{2}-[0-9]{2}-[0-9]{2} · \[(fotos|en uso)\]" decisions.md)
  { [ -z "$missing" ] && [ "$n" -ge 4 ]; } && ok "C115 ARCHITECTURE.md dice lo nuevo y decisions.md tiene $n decisiones de la spec 009" || { ko "C115 la documentación dice lo nuevo"; ev "falta en ARCHITECTURE.md:$missing · decisiones de la spec 009: $n"; }
}
c116() { t007 C116 "un nombre en uso no se puede elegir, tampoco quien administra; uno libre entra" J08; }
c119() { t007 C119 "quien administra habilita un equipo más: entra uno solo y el nombre se vuelve a cerrar" J12; }
c117() { # La marca dice la verdad
  local out u rc; pw_json; out=$(pw_ids J09); rc=$?
  u=$(vt_ids src/lib L02 L04 L06 L07) || rc=1
  [ $rc -eq 0 ] && ok "C117 la marca se suelta al cambiar, se pone sola al abrir y anda sin señal (J09, L04, L06, L07)" || { ko "C117 la marca dice la verdad"; ev "$out $u"; }
}
c118() { # La marca no dice nada de la persona
  local diff out u v rc
  diff=$(git diff --stat a856d1d -- firestore.rules)
  pw_json; out=$(pw_ids J10); rc=$?
  u=$(vt_ids src/data L05) || rc=1
  v=$(vt_ids rules-test X15) || rc=1
  { [ $rc -eq 0 ] && [ -z "$diff" ]; } && ok "C118 se guarda solo un código al azar, con las reglas de antes y sin líneas de Actividad (L05, X15, J10)" || { ko "C118 la marca no dice nada de la persona"; ev "$out $u $v $diff"; }
}

c120() { # Lo que se come, arriba de Balances (2026-12-25)
  local out u rc diff
  diff=$(git diff --stat a856d1d -- firestore.rules)
  pw_json; out=$(pw_ids T14 T15 T21 T23 T24 T25 T26); rc=$?
  u=$(vt_ids src/lib Q03 Q08 Q09 Q10) || rc=1
  { [ $rc -eq 0 ] && [ -z "$diff" ]; } && ok "C120 arriba de Balances va el almuerzo o la cena según la hora, con su foto, y las reglas son las de antes (T14, T15, T21, T23-T26, Q03, Q08-Q10)" || { ko "C120 lo que se come, arriba de Balances"; ev "$out $u $diff"; }
}
c121() { # Las fotos de los menús pesan poco: se guardan en cada celular para andar sin señal
  local n pesadas falta="" f
  n=$(ls src/assets/menus/*.webp | wc -l)
  pesadas=$(find src/assets/menus -size +120k)
  for f in src/assets/menus/*.webp; do grep -qF "$(basename "$f")" docs/fotos-menus.md || falta="$falta $(basename "$f")"; done
  { [ "$n" -eq 10 ] && [ -z "$pesadas$falta" ]; } && ok "C121 las diez fotos de menús pesan menos de 120 KB y tienen su origen anotado" || { ko "C121 las fotos de menús"; ev "hay $n · pesan de más: $pesadas · sin origen:$falta"; }
}

c122() { t007 C122 "lo que queda a medio cargar no se pierde y no pisa lo de otra persona" T27 T28 T29; }
c123() { t007 C123 "«Marcar pagado» se puede deshacer y un doble toque marca una sola deuda" T30 F09 N04; }
c124() { t007 C124 "al guardar se avisa qué se guardó y el aviso se va solo" T31 S04; }
c125() { # Tu deuda, primero
  local out u rc; pw_json; out=$(pw_ids T32 T15); rc=$?
  u=$(vt_ids src/lib Q11) || rc=1
  [ $rc -eq 0 ] && ok "C125 en «Quién le paga a quién» las deudas propias van primero (T32, T15, Q11)" || { ko "C125 las deudas propias van primero"; ev "$out $u"; }
}
c127() { # Lo que está todo el día: budín, salame, pan
  local out u rc; pw_json; out=$(pw_ids T33); rc=$?
  u=$(vt_ids src/lib Q12 Q13) || rc=1
  [ $rc -eq 0 ] && ok "C127 lo que está todo el día se carga con lo que lleva, dura varios días y es para todos (T33, Q12, Q13)" || { ko "C127 lo que está todo el día"; ev "$out $u"; }
}
c128() { # Si lo guardado en el equipo quedó a medias, se rehace solo y sin perder lo que no subió
  t007 C128 "si a lo guardado en el equipo le falta algo, la app lo baja de nuevo sola, y no toca los cambios sin subir" T34 T35 T36 T37
}
c129() { # Eliminar a quien ya se desactivó
  local out u rc; pw_json; out=$(pw_ids T38); rc=$?
  u=$(vt_ids src/lib Q14) || rc=1
  [ $rc -eq 0 ] && ok "C129 eliminar a quien está desactivado lo saca de los menús y de la vista, sin romper las cuentas (T38, Q14)" || { ko "C129 eliminar a alguien del grupo"; ev "$out $u"; }
}
c130() { # Los detalles de la revisión de diseño del 2026-12-25 que quedaban (F5 a F11)
  t007 C130 "la cabecera no se encima con el plato, los saldos arrancan plegados en el celular y los títulos y rótulos se leen" T39 T40 T24
}
c131() { # Lo de todo el día acompaña a las comidas, no compite
  t007 C131 "en Menús lo de todo el día va después de las comidas, en menos lugar y con letra más liviana" T41 T33
}
c132() { # «Resumen»: lo que le toca a cada uno por día
  local out u rc; pw_json; out=$(pw_ids T42 N10); rc=$?
  u=$(vt_ids src/lib Q15) || rc=1
  [ $rc -eq 0 ] && ok "C132 «Resumen» dice lo que le toca a cada uno por día y cierra con «Tu gasto» (T42, N10, Q15)" || { ko "C132 «Resumen» por día"; ev "$out $u"; }
}
c133() { # La franja de abajo del iPhone: esquinas redondeadas y raya de inicio
  t007 C133 "en un iPhone la barra de abajo, el final de la pantalla y los paneles no quedan en la curva" T43
}
c126() { # Ninguna prueba de pantalla queda afuera del resumen, aunque ningún chequeo la nombre
  local out rc; pw_json
  out=$(node -e "const {stats:t,errors}=require('./evals/playwright.json');const mal=t.unexpected+t.flaky+t.skipped+(errors||[]).length;console.log(t.expected+' pasan, '+t.unexpected+' fallan, '+t.flaky+' dudosas, '+t.skipped+' salteadas');process.exit(t.expected>0&&mal===0?0:1)" 2>&1); rc=$?
  [ $rc -eq 0 ] && ok "C126 pasan todas las pruebas de pantalla, sin salteadas ($out)" || { ko "C126 hay pruebas de pantalla que fallan o se saltean"; ev "$out"; }
}

c106; c107; c108; c109; c110; c111; c112; c113; c115; c116; c117; c118; c119; c120; c121; c122; c123; c124; c125; c127; c128; c129; c130; c131; c132; c133; c126
rm -f evals/playwright.json

c96() { # Sigue todo en verde
  [ "$failed" -eq 0 ] && ok "C96 sigue todo en verde (ningún FAIL antes de este)" || ko "C96 sigue todo en verde"
}
c96
c104() { # Sigue todo en verde con la spec 008, C74-C80 incluidos
  [ "$failed" -eq 0 ] && ok "C104 sigue todo en verde, con C74-C80 (ningún FAIL antes de este)" || ko "C104 sigue todo en verde"
}
c104

c114() { # Sigue todo en verde
  [ "$failed" -eq 0 ] && ok "C114 sigue todo en verde (ningún FAIL antes de este)" || ko "C114 sigue todo en verde"
}
c114

printf '%s pasan · %s fallan\n' "$passed" "$failed"
[ "$failed" = "0" ]
