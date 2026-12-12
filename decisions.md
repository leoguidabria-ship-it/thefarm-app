# thefarm-app — Decisiones

> Append-only: acá no se corrige nada. Cuatro campos por decisión — el formato está en
> `CLAUDE.md`.
>
> Nace sin entradas.

## 2026-12-12 · [ledger] Un gasto general inválido se ignora entero y se avisa

**Qué se decide**: en `computeBalances`, un gasto, transferencia o ingreso con monto o reparto inválido no suma ni resta a nadie y deja el aviso `invalid_entry`; no lanza.
**Por qué**: un solo registro corrupto no puede dejar sin saldos a toda la pantalla de Balances, y ignorar el registro completo (crédito y débito juntos) mantiene la suma de saldos en cero. La validación estricta, con error, ocurre al guardar mediante `splitAmount`.
**La invalidaría**: que la interfaz necesite distinguir un registro inválido de uno inexistente más allá del aviso.

## 2026-12-12 · [ledger] El costo de consumos y sobrantes se calcula con una sola secuencia por ítem

**Qué se decide**: consumos de menú y sobrantes resueltos de un mismo ítem comparten una secuencia ordenada por `createdAt` e `id`; el costo de cada uno es la diferencia de costo acumulado redondeado.
**Por qué**: la spec 001 (D4) fija el orden de creación y exige que lo cobrado nunca pase el total y cierre exacto; los sobrantes consumen el mismo stock que los menús, así que tienen que estar en la misma secuencia.
**La invalidaría**: que los sobrantes dejen de consumir stock del ítem.
