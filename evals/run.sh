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
c13() { # Pasan los 24 flujos en pantalla de celular (E4)
  local out
  out=$(npx playwright test --reporter=json > evals/playwright.json 2>/dev/null; node -e "const r=require('./evals/playwright.json');const all=[];const walk=s=>{(s.specs||[]).forEach(x=>all.push(x));(s.suites||[]).forEach(walk)};r.suites.forEach(walk);const ids=Array.from({length:24},(_,i)=>'F'+String(i+1).padStart(2,'0')).concat(['G01']);const miss=ids.filter(id=>!all.some(x=>x.title.startsWith(id+' ')&&x.ok));if(miss.length){console.error('Faltan o fallan:',miss.join(', '));process.exit(1)}console.log('24/24 + G01')" 2>&1); local rc=$?
  rm -f evals/playwright.json
  [ $rc -eq 0 ] && ok "C13 pasan los 24 flujos en pantalla de celular ($out)" || { ko "C13 pasan los 24 flujos en pantalla de celular"; ev "$out"; }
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
c17() { # El contrato cambió solo en la línea de D8
  local stat added
  stat=$(git diff --numstat 31acb49 -- src/types/domain.ts | cut -f1,2 | tr '\t' ' ')
  added=$(git diff 31acb49 -- src/types/domain.ts | grep -E "^\+ ")
  { [ "$stat" = "1 0" ] && [ "$added" = "+  deletedAt?: number | null;" ]; } && ok "C17 el contrato cambió solo en la línea de D8" || { ko "C17 el contrato cambió solo en la línea de D8"; ev "numstat=$stat línea=$added"; }
}
c20() { # Ningún campo usa texto de ejemplo adentro
  local out; out=$(grep -rn "placeholder" src/screens src/components --exclude-dir=ui)
  [ -z "$out" ] && ok "C20 ningún campo usa texto de ejemplo adentro" || { ko "C20 ningún campo usa texto de ejemplo adentro"; ev "$out"; }
}
c18() { # ARCHITECTURE.md describe lo nuevo
  { grep -q "src/data" ARCHITECTURE.md && grep -q "GroupStore" ARCHITECTURE.md && grep -qi "playwright" ARCHITECTURE.md; } && ok "C18 ARCHITECTURE.md describe lo nuevo" || ko "C18 ARCHITECTURE.md describe lo nuevo"
}

c11; c12; c13; c14; c15; c16; c17; c18; c20


printf '%s pasan · %s fallan\n' "$passed" "$failed"
[ "$failed" = "0" ]
