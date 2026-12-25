// Traduit toute erreur technique en message français compréhensible. Le détail d'origine reste disponible pour le diagnostic.
const coded=(code,message)=>Object.assign(Error(message),{chess:code});
const TEXT={
 BASE_ENDOMMAGEE:'Le fichier de ta bibliothèque est endommagé.',
 BASE_ABSENTE:'Le fichier de ta bibliothèque est introuvable.',
 BASE_OCCUPEE:'Ta bibliothèque est utilisée par un autre programme. Ferme-le, puis réessaie.',
 ACCES_REFUSE:'Windows refuse l’accès à ce fichier ou à ce dossier. Vérifie qu’il n’est pas en lecture seule ou bloqué par un antivirus.',
 DISQUE_PLEIN:'Le disque est plein. Libère de l’espace, puis réessaie.',
 LECTURE_DISQUE:'Le disque a renvoyé une erreur de lecture ou d’écriture.',
 INTROUVABLE:'Ce fichier ou ce dossier est introuvable.',
 INATTENDUE:'Une erreur inattendue s’est produite. Tes données n’ont pas été supprimées.'};
const SQLITE={5:'BASE_OCCUPEE',6:'BASE_OCCUPEE',8:'ACCES_REFUSE',10:'LECTURE_DISQUE',11:'BASE_ENDOMMAGEE',13:'DISQUE_PLEIN',14:'ACCES_REFUSE',23:'ACCES_REFUSE',26:'BASE_ENDOMMAGEE'};
const SYSTEM={EACCES:'ACCES_REFUSE',EPERM:'ACCES_REFUSE',EROFS:'ACCES_REFUSE',EISDIR:'ACCES_REFUSE',EBUSY:'BASE_OCCUPEE',ENOSPC:'DISQUE_PLEIN',EIO:'LECTURE_DISQUE',ENOENT:'INTROUVABLE',ENOTDIR:'INTROUVABLE'};
function describe(e){
 const detail=String(e?.message??e);if(e?.chess)return {code:e.chess,message:detail,detail:e.detail??''};
 const code=(typeof e?.errcode==='number'&&SQLITE[e.errcode&255])||SYSTEM[e?.code]||'INATTENDUE';return {code,message:TEXT[code],detail};
}
module.exports={describe,coded,TEXT};
