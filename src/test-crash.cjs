// Processus sacrifié par les tests : s'arrête brutalement à une étape précise. argv : dossier, destination, action, étape
const B=require('../native/backup.cjs');const [,,dir,dest,action,at]=process.argv;const step=s=>{if(s===at)process.kill(process.pid,'SIGKILL')};
(async()=>{const s=B.openStore(dir);if(action==='sauvegarde')await B.backupTo(s,dir,dest,{version:'test',step});else{const p=await B.prepareRestore(dest,dir);s.close();B.swapIn(dir,p.fresh,'avant-restauration',step)}process.exit(0)})();
