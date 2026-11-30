# Nova · Autonom 3D-karakter

En sanntids 3D-karakterprototype der Gemini fungerer som karakterens autonome hjerne, mens en lokal Three.js-animasjonsmotor utfører myke, kontinuerlige bevegelser og autonomt liv.

## Funksjoner
- **Ekte 3D-hodemodell (`public/models/facecap.glb`)** med 52 ARKit-kompatible ansikts-blendshapes, separate øyeepler og hode-pivot.
- **Modulær rigg-arkitektur (`src/engine/RigController.ts`)** designet for fremtidig utvidelse til overkropp, armer og hender.
- **Lokal 3D-animasjonsmotor (`src/engine/`)**:
  - Andreordens fjær-demper (`SpringDynamics.ts`) per anatomisk kanal.
  - Kontinuerlig autonomt liv (`AutonomicSystem.ts`): naturlig blunking, dobbeltblunk, mikro-sakkader, pustebevegelse og vedvarende emosjonell hvilestilling.
- **Personlighet, vedvarende emosjoner & Gemini-hjerne (`src/brain/`)**:
  - Strukturert JSON-respons fra Gemini (`gemini-2.5-flash` / `gemini-2.5-pro`) som komponerer flerfase-reaksjoner på individuelle ansiktskomponenter (øyne, øyelokk, øyebryn, kinn, lepper/kjeve og hode).
  - Enkel lokal demo-fallback når ingen Gemini API-nøkkel er lagt inn.
- **Hendelsessimulator og Inspektør (`src/components/`)**:
  - Naturlig språk-input, hurtighendelser og valgfri autonom bakgrunnspuls.
  - Live overvåking av emosjonell tilstand, korttidsminne, anatomikanaler (med manuell test-overstyring) og rå Gemini-JSON.

## Kom i gang

```bash
npm install
npm run dev
```

Åpne `http://localhost:5173/` i nettleseren. Legg inn din Gemini API-nøkkel i **Inspektør → Gemini** (eller som `VITE_GEMINI_API_KEY` i `.env`).
