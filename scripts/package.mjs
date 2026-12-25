// Empaquette l'application Windows (réglages : electron-builder.yml).
// Usage : node scripts/package.mjs [dossier de sortie]
// Fonctionne aussi avec Electron en mode Node (ELECTRON_RUN_AS_NODE=1), sans installer Node.js.
import path from 'node:path';
process.noAsar=true; // Sous Electron, fs traiterait sinon les .asar comme des dossiers.
const {build,Platform}=await import('electron-builder');
const projectDir=path.resolve(import.meta.dirname,'..');
const output=path.resolve(process.argv[2]||path.join(projectDir,'release'));
const files=await build({projectDir,targets:Platform.WINDOWS.createTarget(),publish:'never',config:{directories:{output},
 // Tout le code est déjà regroupé dans dist : aucune dépendance à installer ni à copier, donc pnpm est inutile ici.
 beforeBuild:async()=>false}});
console.log(files.join('\n'));
