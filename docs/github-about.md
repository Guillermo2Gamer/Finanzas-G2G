# GitHub About de FINORA (pegar en ⚙️ del repo)

**Description:**
FINORA IA — Tu dinero, claro antes de que venza. Finanzas personales con tarjetas, MSI, presupuestos, metas, avisos y temas sorpresa. Web/PWA y Android.

**Website:**
https://guillermo2gamer.github.io/Finanzas-G2G/

**Topics:**
finanzas-personales, presupuesto, tarjetas-de-credito, meses-sin-intereses, pwa, android, javascript, firebase, finanzas, ahorro, gastos, mexico

## Activar Releases automáticas (una sola vez)

La app de Muse no tiene permiso para crear workflows. Para que cada versión
publique su Release con el APK sola:

1. En GitHub, entra a **Actions → New workflow → set up a workflow yourself**.
2. Nombre del archivo: `finora-release.yml`
3. Pega todo el contenido de `docs/finora-release.workflow.yml`.
4. Commit. El workflow crea la Release de la versión actual (v2.5.0) con su
   APK y publica las capturas del README; en futuras versiones se dispara
   solo al cambiar `version.json`.
