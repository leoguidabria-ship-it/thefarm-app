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
  adminId?: string; // participantId de quien invita y maneja el grupo; un grupo de antes no lo tiene (spec 007, D8)
}

export interface Participant {
  id: string;
  name: string;
  defaultWeight: number; // 1 por defecto
  active: boolean; // false = desactivado sin borrar historial
  deletedAt?: number | null; // Eliminado del grupo: no se muestra más ni figura en ningún menú
  lastSeenAt?: number;
  avatar?: string | null; // La foto, adentro del grupo (spec 009, D4)
  devices?: string[]; // Códigos al azar de los equipos que usan este nombre (spec 009, D9)
  letIn?: boolean; // true = puede entrar un equipo más con este nombre; vuelve a false cuando entra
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
  allDay?: boolean; // Budín, salame, pan: está todo el día, desde `date` hasta `until`, y es para todos. Su `mealType` no se mira
  until?: string; // YYYY-MM-DD, el último día de lo que está todo el día
  yields?: string; // Cuánto salió de lo que está todo el día, como lo escriban: `24 muffins`
  title?: string;
  photo?: string | null; // La foto propia, adentro del grupo; sin ella va la de la app para ese título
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
  deletedAt?: number | null;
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

// --- Spec 006 · Actividad: una línea por cada cambio guardado, en `groups/{token}/activity_log/{id}` ---------------

export type ActivityAction = 'create' | 'edit' | 'delete' | 'restore' | 'rename' | 'deactivate' | 'reactivate' | 'mark_paid'
export type ActivitySubject = 'purchase' | 'menu' | 'expense' | 'transfer' | 'income' | 'leftover' | 'participant' | 'group'

export interface ActivityEntry {
  id: string
  at: number; // Cuándo, en el reloj del equipo que hizo el cambio
  actorId: string | null; // La persona elegida en ese equipo, o null si no se sabía
  action: ActivityAction
  subject: ActivitySubject
  subjectId: string
  label: string; // El título o nombre tal como quedó
  amount: MoneyString | null
}
