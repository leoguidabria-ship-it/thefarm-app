# Plan de Desarrollo y Especificación Técnica — App de Gastos Compartidos con Despensa y Menús

> **Instrucción para el agente (Claude Code):** Este documento contiene la especificación completa y el plan paso a paso del MVP. Ejecutá las fases en orden, respetando estrictamente las **Reglas Innegociables de Ingeniería** y el **Contrato de Datos**. Antes de avanzar con la interfaz, asegurate de que el motor contable puro (`src/lib/ledger.ts`) tenga el 100% de los tests pasando en Vitest.

---

## 1. Resumen del Proyecto

Web app móvil-primero (PWA) de gastos compartidos inspirada en las mejores prácticas de Tricount, Spliit, Peanut Split, Kittysplit, Settle Up y CoBudget, con un diferencial clave para viajes y estadías grupales: **separación entre Compras de Despensa y Consumo por Menús diarios**.

* **Acceso sin fricción:** Sin registro obligatorio. Cada grupo vive en un enlace portador de alta entropía (`/g/:groupToken`) con un modal inicial «¿Quién eres?».
* **Offline-first y tiempo real:** Persistencia local en IndexedDB y sincronización automática vía Firestore.
* **Costo $0 en MVP:** Diseñada para correr íntegramente en los planes gratuitos de **Cloudflare Pages**, **Firebase Spark** y **GitHub Free**.

---

## 2. Stack Técnico

* **Frontend:** React + TypeScript + Vite (SPA/PWA móvil-primero).
* **Estilos y UI:** Tailwind CSS + shadcn/UI (componentes accesibles, drawers para móvil).
* **Base de Datos y Auth:** Firebase Web SDK (Firestore con persistencia offline en IndexedDB + Firebase Anonymous Auth). *No usar `firebase-admin` ni Cloud Functions.*
* **Hosting y CI/CD:** Cloudflare Pages (o Workers Static Assets) + GitHub Actions.
* **Testing:** Vitest (obligatorio para el motor contable) + Playwright (flujos críticos).
* **Skills recomendadas para instalar:**
  * `vercel-composition-patterns` (`vercel-labs/agent-skills`)
  * `web-design-guidelines` (`vercel-labs/agent-skills`)
  * `frontend-design` (`anthropics/skills`) *o* `ui-ux-pro-max` *(solo una de las dos)*

---

## 3. Reglas de Negocio (Dominio)

El sistema opera con **dos carriles de carga** y una **bandeja de sobrantes**:

1. **Compras de Despensa (`comida`, `bebida`, `supermercado`):**
   * **Comida:** carne, pastas, verduras, frutas, etc.
   * **Bebida:** cerveza, gaseosas, vinos, aperitivos, champagne, etc.
   * **Supermercado:** aderezos, condimentos, hielo, carbón, panificados, postres, etc.
   * Se cargan como un ticket desglosado por ítem (`nombre`, `categoría`, `unidad`, `cantidad` × `precio unitario`).
   * Al guardarse, acreditan el monto total a quien pagó (`paidBy`), pero **todavía no imputan consumo a nadie**.
2. **Menús por Día (`almuerzo` / `cena`):**
   * Cada menú se asocia a una fecha (`YYYY-MM-DD`) y tipo de comida (`almuerzo` o `cena`).
   * Permite incorporar ítems previamente cargados en las compras indicando qué cantidad se consumió de cada uno (validando que la suma consumida + resuelta nunca supere `qtyPurchased`).
   * Se seleccionan los participantes concretos que comieron (`dinerIds[]`) y el costo total del menú se divide **en partes iguales** entre ellos.
3. **Bandeja «Sin asignar» (Stock sobrante):**
   * Todo ítem comprado con stock remanente mayor a 0 queda en estado «Sin asignar».
   * En la pantalla de Balances se debe mostrar un aviso visible con el monto total pendiente de asignar y 3 acciones rápidas por ítem sobrante:
     1. Asignar a un menú existente o nuevo.
     2. Repartir entre participantes elegidos (`split_participants`).
     3. Adjudicar a quien lo compró (`kept_by_buyer`, anulando su efecto sobre el resto del grupo).
4. **Gastos Generales (`generales`):**
   * Carril clásico tipo Tricount para gastos fuera de los menús (alojamiento, nafta, peajes, etc.), más **Transferencias** (reembolsos en 1 clic) e **Ingresos**.
   * Soporta 4 modos de reparto: `equal` (Igual), `shares` (Partes), `percentage` (Porcentaje) y `exact` (Exacto).

---

## 4. Reglas Innegociables de Ingeniería

1. **Cero punto flotante para dinero y cantidades:**
   * Todos los montos se persisten como `MoneyString` (entero en centavos/unidad mínima serializado como string) y se operan exclusivamente con `BigInt` en `src/lib/ledger.ts`.
   * `Number` solo se usa para formatear texto en la interfaz.
   * Las cantidades de ítems usan enteros en milésimas (`MilliQty`: `1000` = 1 unidad/kg/l; `1500` = 1,5 kg).
2. **Invariante de suma cero:**
   * Jamás redondear cuotas individuales con `Math.round()`.
   * Usar división entera con reparto determinístico del residuo (resto mayor desempatado alfabéticamente por `participantId`) para que la suma de cuotas iguale siempre al total exacto (ej. dividir 100 centavos entre 3 = 34, 33, 33).
3. **Motor contable puro (`src/lib/ledger.ts`):**
   * Sin imports de Firebase, React ni red. 100% funciones puras testeadas con Vitest.
   * Los balances siempre se derivan al vuelo desde `purchases`, `menus`, `leftover_resolutions` y `general_expenses` (fuente única de verdad).
   * Fórmula neta por participante: `Crédito (compras pagadas + gastos generales pagados + transferencias enviadas) - Débito (cuotas en menús + cuotas en gastos generales + transferencias recibidas + sobrantes adjudicados/repartidos)`.
4. **Integridad histórica:**
   * Prohibido hacer borrados físicos (`deleteDoc`) en gastos, compras, menús ni participantes. Usar `deletedAt` (papelera lógica con restauración) y `active: false` para desactivar participantes sin alterar balances históricos.

---

## 5. Arquitectura de Datos en Firestore

Para minimizar lecturas en el plan gratuito y asegurar atomicidad offline, las compras embeben sus `items[]` y los menús embeben sus `consumptions[]`.

```text
/groups/{groupToken}
  ├── (doc)           -> name, currency, centlessMode, createdAt
  ├── /participants/{participantId}
  ├── /purchases/{purchaseId}        (embebe items[])
  ├── /menus/{menuId}                (embebe dinerIds[] y consumptions[])
  ├── /general_expenses/{expenseId}  (gastos fuera de menú, transferencias, ingresos)
  ├── /leftover_resolutions/{resId}  (resolución de sobrantes)
  └── /activity_log/{logId}          (solo se lee al abrir la pestaña Actividad)
```

### Contrato TypeScript (`src/types/domain.ts`)

```ts
export type MoneyString = string; // Entero en unidad mínima serializado para BigInt (ej. "1250000" = $12.500,00)
export type MilliQty = number;    // Entero en milésimas (ej. 1000 = 1, 1500 = 1.5, 250 = 0.25)

export type PantryCategory = 'comida' | 'bebida' | 'supermercado';
export type ItemUnit = 'u' | 'kg' | 'l';
export type MealType = 'almuerzo' | 'cena';
export type GeneralEntryType = 'expense' | 'transfer' | 'income';
export type SplitMode = 'equal' | 'shares' | 'percentage' | 'exact';

export interface Group {
  id: string; // Token criptográfico de 16 bytes en base64url
  name: string;
  currency: string; // ej. "ARS"
  centlessMode: boolean; // true por defecto para ARS
  createdAt: number;
}

export interface Participant {
  id: string;
  name: string;
  defaultWeight: number; // 1 por defecto
  active: boolean; // false = desactivado sin borrar historial
  lastSeenAt?: number;
}

export interface PurchaseItem {
  id: string;
  name: string;
  category: PantryCategory;
  unit: ItemUnit;
  qtyPurchased: MilliQty;
  unitPrice: MoneyString; // Precio por 1 unidad (1000 milésimas)
  totalPrice: MoneyString;
}

export interface Purchase {
  id: string;
  title: string;
  paidBy: string; // participantId
  date: string; // YYYY-MM-DD
  items: PurchaseItem[];
  totalAmount: MoneyString; // Suma exacta de items[].totalPrice
  deletedAt?: number | null;
  createdAt: number;
}

export interface MenuConsumption {
  purchaseId: string;
  purchaseItemId: string;
  qtyUsed: MilliQty;
  allocatedCost: MoneyString; // Derivado de (qtyUsed * unitPrice) / 1000
}

export interface Menu {
  id: string;
  date: string; // YYYY-MM-DD
  mealType: MealType;
  title?: string;
  dinerIds: string[];
  consumptions: MenuConsumption[];
  deletedAt?: number | null;
  createdAt: number;
}

export interface LeftoverResolution {
  id: string;
  purchaseId: string;
  purchaseItemId: string;
  qtyResolved: MilliQty;
  allocatedCost: MoneyString;
  mode: 'split_participants' | 'kept_by_buyer';
  participantIds: string[];
  createdAt: number;
}

export interface SplitAllocation {
  participantId: string;
  value: number;
  exactAmount?: MoneyString;
}

export interface GeneralExpense {
  id: string;
  type: GeneralEntryType;
  category: string; // "generales" en MVP
  title: string;
  amount: MoneyString;
  paidBy: string;
  splitMode: SplitMode;
  splits: SplitAllocation[];
  date: string; // YYYY-MM-DD
  deletedAt?: number | null;
  createdAt: number;
}
```

### Reglas de Seguridad (`firestore.rules`)

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }

    match /groups/{groupToken} {
      allow list: if false; // Impide listar salas ajenas
      allow get, create, update: if isSignedIn();
      allow delete: if false; // Solo borrado lógico

      match /{subcollection}/{docId} {
        allow read, create, update: if isSignedIn()
          && subcollection in [
            'participants',
            'purchases',
            'menus',
            'general_expenses',
            'leftover_resolutions',
            'activity_log'
          ];
        allow delete: if false;
      }
    }
  }
}
```

---

## 6. Patrones UX/UI Obligatorios

* **Navegación inferior móvil:** 4 pestañas principales: **Menús**, **Compras**, **Balances**, **Actividad** (+ acceso a Ajustes/Papelera y exportación CSV).
* **Modal «¿Quién eres?»:** Al abrir `/g/:groupToken` por primera vez, el usuario elige su nombre de la lista (guardado en `localStorage`) sin crear cuenta.
* **Formularios rápidos:** Calculadora integrada en campos de monto, selector «Todos / Ninguno» y contador de remanente en vivo en reparto exacto.
* **Vista de Balances:**
  * Cabecera con *Tu gasto*, *Total del grupo* y *Tu saldo neto*.
  * Indicador **«Quién paga ahora»** destacando al miembro con mayor saldo negativo.
  * Alerta de ítems **Sin asignar** con resolución rápida.
  * Control visible de **Simplificar deudas** (algoritmo *greedy* con desglose auditable) y botón **«Marcar como pagado»** en 1 clic.
* **Feedback Offline:** Distintivo visual ámbar en tarjetas con `metadata.hasPendingWrites === true` de Firestore.

---

## 7. Checklist de Ejecución Paso a Paso

### Fase 1: Base del Proyecto
- [ ] Inicializar proyecto Vite + React + TypeScript (`npm create vite@latest . -- --template react-ts`) y verificar `npm run dev`.
- [ ] Configurar Tailwind CSS + shadcn/UI + React Router (`react-router-dom`) + Lucide Icons.
- [ ] Configurar Vitest (`vitest`, `@testing-library/react`) y agregar script `"test": "vitest"` en `package.json`.
- [ ] Crear `CLAUDE.md` en la raíz con las reglas innegociables de este documento.
- [ ] Subir commit inicial al repositorio de GitHub.

### Fase 2: Firebase y Cloudflare
- [ ] Crear proyecto en Firebase Console (plan gratuito Spark).
- [ ] Habilitar **Firestore Database** y **Authentication > Anonymous**.
- [ ] Desplegar `firestore.rules` desde la consola o Firebase CLI.
- [ ] Configurar cliente en `src/lib/firebase.ts` con `initializeFirestore` + `persistentLocalCache` (IndexedDB) y login anónimo automático.
- [ ] Cargar variables `VITE_FIREBASE_*` en `.env.local` (ignorado en Git) y en **Cloudflare Pages**.
- [ ] Conectar el repo de GitHub a Cloudflare Pages (build command: `npm run build`, output: `dist`, agregar `_redirects` con `/* /index.html 200` para SPA).

### Fase 3: Motor Contable Puro (TDD)
- [ ] Crear `src/types/domain.ts` con el contrato exacto.
- [ ] Implementar `src/lib/ledger.ts` con:
  - Cálculo de costo proporcional de `MenuConsumption` en `BigInt`.
  - Cálculo de stock disponible / remanente por `PurchaseItem`.
  - Reparto en partes iguales y los 4 modos de `GeneralExpense` con invariante suma cero.
  - Cálculo de balances netos por participante, «Quién paga ahora» y algoritmo *greedy* de simplificación de deudas.
- [ ] Escribir suite completa en `src/lib/ledger.test.ts` (incluyendo división de 100 centavos entre 3, consumo parcial en milésimas, sobrantes y papelera lógica) y verificar 100% en verde.

### Fase 4: Interfaz Móvil y Lanzamiento
- [ ] Crear pantalla de inicio (crear nuevo grupo con token de 16 bytes `base64url` y lista de grupos recientes).
- [ ] Crear vista de **Compras** (alta de ticket desglosado por ítem con `comida` / `bebida` / `supermercado`, y gastos generales / transferencias / ingresos).
- [ ] Crear vista de **Menús** (agrupados por fecha `almuerzo` / `cena`, selector de ítems con stock disponible y comensales).
- [ ] Crear vista de **Balances** (cabecera, «Quién paga ahora», bandeja «Sin asignar», deudas simplificadas y botón «Marcar como pagado» en 1 clic).
- [ ] Crear vista de **Actividad**, papelera lógica (restaurar ítems) y exportación a CSV.
- [ ] Agregar soporte PWA (`vite-plugin-pwa`, manifiesto e íconos) y validar carga offline en modo avión en un teléfono real.