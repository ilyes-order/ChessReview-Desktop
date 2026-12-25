// Répertoire d'ouvertures local, écrit pour ChessReview. Reconnaissance par position : les transpositions sont donc acceptées.
import {Chess} from 'chess.js';
const LINES=`
e4|Ouverture du pion roi
d4|Ouverture du pion dame
c4|Ouverture anglaise
Nf3|Ouverture Réti
g3|Ouverture hongroise
b3|Ouverture Larsen
f4|Ouverture Bird
Nc3|Ouverture Van Geet
b4|Ouverture polonaise
e3|Ouverture Van't Kruijs
d3|Ouverture Mieses
e4 e5|Partie ouverte
e4 e5 Nf3|Partie ouverte
e4 e5 Nf3 Nc6|Partie des cavaliers du roi
e4 e5 Nf3 Nc6 Bc4|Partie italienne
e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O|Partie italienne, Giuoco Pianissimo
e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+|Partie italienne, attaque du centre
e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5|Gambit Evans
e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3|Partie italienne
e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5|Défense des deux cavaliers
e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6|Défense des deux cavaliers, attaque du cavalier
e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O|Défense des deux cavaliers, attaque moderne
e4 e5 Nf3 Nc6 Bc4 d6|Partie italienne, défense semi-italienne
e4 e5 Nf3 Nc6 Bc4 Be7|Défense hongroise
e4 e5 Nf3 Nc6 Bb5|Partie espagnole
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O|Partie espagnole, variante fermée
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 d4 b5 Bb3 d5|Partie espagnole, variante ouverte
e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O|Partie espagnole, variante d'échange
e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6|Partie espagnole, défense berlinoise
e4 e5 Nf3 Nc6 Bb5 Nf6 d3|Partie espagnole, défense berlinoise
e4 e5 Nf3 Nc6 Bb5 d6|Partie espagnole, défense Steinitz
e4 e5 Nf3 Nc6 Bb5 f5|Partie espagnole, gambit Jaenisch
e4 e5 Nf3 Nc6 Bb5 Bc5|Partie espagnole, défense classique
e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5|Partie écossaise, variante Mieses
e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3|Partie écossaise, variante classique
e4 e5 Nf3 Nc6 d4 exd4 Bc4|Gambit écossais
e4 e5 Nf3 Nc6 d4 exd4 c3|Gambit Göring
e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4|Partie des quatre cavaliers, variante espagnole
e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4|Partie des quatre cavaliers, variante écossaise
e4 e5 Nf3 Nc6 Nc3 Nf6 Bc4|Partie des quatre cavaliers, variante italienne
e4 e5 Nf3 Nc6 Nc3 Bc5|Partie des trois cavaliers
e4 e5 Nf3 Nc6 c3|Ouverture Ponziani
e4 e5 Nf3 d6|Défense Philidor
e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3|Défense Philidor, variante d'échange
e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7|Défense Philidor, variante Hanham
e4 e5 Nf3 d6 Bc4|Défense Philidor
e4 e5 Nf3 Nf6|Défense russe
e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5|Défense russe, variante classique
e4 e5 Nf3 Nf6 d4|Défense russe, attaque Steinitz
e4 e5 Nf3 Nf6 Nc3|Défense russe, variante des trois cavaliers
e4 e5 Nf3 f5|Gambit letton
e4 e5 Nf3 d5|Gambit éléphant
e4 e5 Nf3 f6|Défense Damiano
e4 e5 Bc4 Nf6 d3|Partie du fou
e4 e5 Bc4 Bc5|Partie du fou
e4 e5 Bc4 Nc6|Partie du fou
e4 e5 Nc3 Nf6 f4 d5|Partie viennoise, gambit viennois
e4 e5 Nc3 Nc6 Bc4|Partie viennoise
e4 e5 Nc3 Nf6 Bc4|Partie viennoise
e4 e5 Nc3 Bc5|Partie viennoise
e4 e5 f4 exf4 Nf3 g5|Gambit du roi accepté
e4 e5 f4 exf4 Nf3 d6|Gambit du roi accepté, défense Fischer
e4 e5 f4 exf4 Bc4|Gambit du roi accepté, gambit du fou
e4 e5 f4 d5 exd5 e4|Contre-gambit Falkbeer
e4 e5 f4 Bc5|Gambit du roi refusé
e4 e5 d4 exd4 Qxd4 Nc6|Partie du centre
e4 e5 d4 exd4 c3|Gambit danois
e4 e5 Qh5 Nc6|Attaque Danvers
e4 e5 d3|Partie ouverte, attaque Léonard
e4 e5 c3|Partie ouverte, ouverture Lopez
e4 c5|Défense sicilienne
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6|Défense sicilienne, variante Najdorf
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5|Défense sicilienne, Najdorf, attaque anglaise
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6|Défense sicilienne, variante Najdorf
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3|Défense sicilienne, variante du Dragon
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bg5 e6|Défense sicilienne, attaque Richter-Rauzer
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6|Défense sicilienne, variante Scheveningue
e4 c5 Nf3 d6 d4 cxd4 Qxd4|Défense sicilienne, variante Tchékhover
e4 c5 Nf3 d6 Bb5+|Défense sicilienne, attaque de Moscou
e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6|Défense sicilienne, variante Svechnikov
e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6|Défense sicilienne, Dragon accéléré
e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 e5|Défense sicilienne, variante Kalachnikov
e4 c5 Nf3 Nc6 Bb5|Défense sicilienne, attaque Rossolimo
e4 c5 Nf3 Nc6 Bc4|Défense sicilienne, variante du fou
e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6|Défense sicilienne, variante Kan
e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6|Défense sicilienne, variante Taïmanov
e4 c5 Nf3 e6 c3|Défense sicilienne, variante Alapine
e4 c5 c3 d5 exd5 Qxd5 d4|Défense sicilienne, variante Alapine
e4 c5 c3 Nf6 e5 Nd5|Défense sicilienne, variante Alapine
e4 c5 Nc3 Nc6 g3 g6|Défense sicilienne, variante fermée
e4 c5 Nc3 Nc6 f4|Défense sicilienne, attaque Grand Prix
e4 c5 d4 cxd4 c3|Défense sicilienne, gambit Smith-Morra
e4 c5 Bc4 e6|Défense sicilienne, attaque du fou
e4 c5 Bc4 Nc6|Défense sicilienne, attaque du fou
e4 c5 f4|Défense sicilienne, attaque McDonnell
e4 c5 b4|Défense sicilienne, gambit de l'aile
e4 e6 d4 d5|Défense française
e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7|Défense française, variante classique
e4 e6 d4 d5 Nc3 Bb4 e5 c5|Défense française, variante Winawer
e4 e6 d4 d5 Nc3 dxe4 Nxe4|Défense française, variante Rubinstein
e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7|Défense française, variante Tarrasch
e4 e6 d4 d5 Nd2 c5|Défense française, variante Tarrasch
e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3|Défense française, variante d'avance
e4 e6 d4 d5 exd5 exd5|Défense française, variante d'échange
e4 e6 Nf3 d5|Défense française, variante des cavaliers
e4 e6 d3|Défense française, attaque est-indienne
e4 c6 d4 d5|Défense Caro-Kann
e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6|Défense Caro-Kann, variante classique
e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7|Défense Caro-Kann, variante Karpov
e4 c6 d4 d5 e5 Bf5|Défense Caro-Kann, variante d'avance
e4 c6 d4 d5 e5 c5|Défense Caro-Kann, variante d'avance
e4 c6 d4 d5 exd5 cxd5 Bd3|Défense Caro-Kann, variante d'échange
e4 c6 d4 d5 exd5 cxd5 c4 Nf6|Défense Caro-Kann, attaque Panov
e4 c6 Nc3 d5 Nf3|Défense Caro-Kann, attaque des deux cavaliers
e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6|Défense scandinave, variante principale
e4 d5 exd5 Qxd5 Nc3 Qd8|Défense scandinave
e4 d5 exd5 Qxd5 Nc3 Qd6|Défense scandinave, variante Gubinsky-Melts
e4 d5 exd5 Nf6|Défense scandinave, variante moderne
e4 d5 e5|Défense scandinave
e4 d6 d4 Nf6 Nc3 g6|Défense Pirc
e4 d6 d4 Nf6 Nc3 g6 f4 Bg7|Défense Pirc, attaque autrichienne
e4 d6 d4 Nf6 Nc3 e5|Défense Philidor
e4 g6 d4 Bg7 Nc3 d6|Défense moderne
e4 Nf6 e5 Nd5 d4 d6 Nf3|Défense Alekhine, variante moderne
e4 Nf6 e5 Nd5 d4 d6 c4 Nb6|Défense Alekhine
e4 Nf6 Nc3|Défense Alekhine, variante scandinave
e4 Nc6 d4 d5|Défense Nimzowitsch
e4 Nc6 Nf3|Défense Nimzowitsch
e4 b6 d4 Bb7|Défense Owen
e4 a6|Défense Saint-Georges
d4 d5|Partie fermée
d4 d5 c4|Gambit dame
d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O|Gambit dame refusé
d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5|Gambit dame refusé, variante d'échange
d4 d5 c4 e6 Nc3 Nf6 Nf3 Be7 Bf4|Gambit dame refusé
d4 d5 c4 e6 Nc3 c5|Défense Tarrasch
d4 d5 c4 e6 Nf3 Nf6 g3|Ouverture catalane
d4 d5 c4 e6 Nf3 c5|Défense semi-Tarrasch
d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5|Gambit dame accepté
d4 d5 c4 dxc4 e4|Gambit dame accepté, variante du centre
d4 d5 c4 dxc4 e3|Gambit dame accepté
d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5|Défense slave
d4 d5 c4 c6 Nf3 Nf6 Nc3 e6|Défense semi-slave
d4 d5 c4 c6 cxd5 cxd5|Défense slave, variante d'échange
d4 d5 c4 e5|Contre-gambit Albin
d4 d5 c4 Nc6|Défense Tchigorine
d4 d5 c4 Nf6|Gambit dame, défense Marshall
d4 d5 Bf4 Nf6 e3 e6 Nf3 c5|Système de Londres
d4 d5 Bf4 Nf6 Nf3|Système de Londres
d4 d5 Bf4 c5 e3 Nc6|Système de Londres
d4 d5 Nf3 Nf6 Bf4|Système de Londres
d4 d5 Nf3 Nf6 e3 e6 Bd3 c5|Système Colle
d4 d5 Nf3 Nf6 c4|Gambit dame
d4 d5 Nf3 Nc6|Partie du pion dame
d4 d5 Nf3 c5|Partie du pion dame, variante Krause
d4 d5 Nf3 c5 e3 Nc6|Partie du pion dame, variante Krause
d4 d5 e3 Nf6|Partie du pion dame
d4 d5 Nc3 Nf6 Bg5|Attaque Richter-Veresov
d4 d5 Nc3 Nf6 Bf4|Attaque Jobava-Londres
d4 d5 e4 dxe4 Nc3|Gambit Blackmar-Diemer
d4 d5 Bg5|Attaque Levitsky
d4 Nf6|Défense indienne
d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O|Défense nimzo-indienne
d4 Nf6 c4 e6 Nc3 Bb4 Qc2|Défense nimzo-indienne, variante classique
d4 Nf6 c4 e6 Nf3 b6 g3 Bb7|Défense ouest-indienne
d4 Nf6 c4 e6 Nf3 Bb4+|Défense bogo-indienne
d4 Nf6 c4 e6 g3 d5 Bg2|Ouverture catalane
d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5|Défense est-indienne, variante classique
d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O|Défense est-indienne, variante Sämisch
d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7|Défense Grünfeld, variante d'échange
d4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7|Défense Grünfeld
d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6|Défense Benoni
d4 Nf6 c4 c5 d5 b5|Gambit Benko
d4 Nf6 c4 e5 dxe5 Ng4|Gambit de Budapest
d4 Nf6 Nf3 g6 Bf4 Bg7 e3|Système de Londres
d4 Nf6 Nf3 e6 Bf4|Système de Londres
d4 Nf6 Bf4|Système de Londres
d4 Nf6 Bg5|Attaque Trompowsky
d4 Nf6 Nf3 e6 Bg5|Attaque Torre
d4 f5 c4 Nf6 g3|Défense hollandaise
d4 f5 g3 Nf6 Bg2 g6|Défense hollandaise, variante Leningrad
d4 e6 c4|Défense Horwitz
d4 e5 dxe5 Nc6 Nf3 Qe7|Gambit Englund
d4 c5 d5|Défense Benoni
d4 g6 c4 Bg7|Défense moderne
d4 d6|Défense vieille-indienne
d4 b6|Défense anglaise
c4 e5 Nc3 Nf6 Nf3 Nc6|Ouverture anglaise, quatre cavaliers
c4 e5 g3 Nf6 Bg2|Ouverture anglaise
c4 c5 Nc3 Nc6|Ouverture anglaise, variante symétrique
c4 c5 Nf3 Nf6|Ouverture anglaise, variante symétrique
c4 Nf6 Nc3 e6|Ouverture anglaise
c4 Nf6 g3|Ouverture anglaise
c4 e6|Ouverture anglaise, défense Agincourt
c4 c6|Ouverture anglaise, défense Caro-Kann
Nf3 d5 g3 Nf6 Bg2|Attaque est-indienne
Nf3 d5 c4|Ouverture Réti
Nf3 Nf6 g3 g6|Ouverture Réti
Nf3 Nf6 c4|Ouverture Réti
Nf3 c5|Ouverture Réti, invitation à la sicilienne
Nf3 Nc6|Ouverture Réti
b3 e5 Bb2 Nc6|Ouverture Larsen
b3 d5 Bb2|Ouverture Larsen
f4 d5 Nf3|Ouverture Bird
f4 e5|Ouverture Bird, gambit From
g3 d5 Bg2|Ouverture hongroise
b4 e5 Bb2|Ouverture polonaise
g4 d5|Ouverture Grob
e4 e5 Nf3 Nc6 d4 d6|Partie écossaise
e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4|Partie écossaise, variante Schmidt
e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4|Partie écossaise, attaque Steinitz
e4 e5 Nf3 Nc6 d4 Nxd4 Nxd4 exd4 Qxd4|Partie écossaise, variante Lolli
e4 e5 Nf3 Nc6 Bb5 Nge7|Partie espagnole, défense Cozio
e4 e5 Nf3 Nc6 Bb5 Nd4|Partie espagnole, défense Bird
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6|Partie espagnole, défense Steinitz différée
e4 e5 Nf3 Nc6 Bc4 Nd4|Partie italienne, gambit Blackburne-Shilling
e4 e5 Bc4 d6|Partie du fou
e4 e5 Nc3 d6|Partie viennoise
e4 e5 d4 exd4 Nf3|Partie du centre
e4 c5 Nf3 g6|Défense sicilienne, Dragon hyper-accéléré
e4 c5 Nf3 Nf6|Défense sicilienne, variante Nimzowitsch
e4 c5 Nf3 a6|Défense sicilienne, variante O'Kelly
e4 c5 Bc4 d6|Défense sicilienne, attaque du fou
e4 c5 Nc3 e6|Défense sicilienne, variante fermée
e4 c5 Nc3 d6|Défense sicilienne, variante fermée
e4 c6 Nf3 d5|Défense Caro-Kann
e4 c6 d4 d5 f3|Défense Caro-Kann, variante Fantaisie
e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 f4|Défense française, variante Steinitz
e4 e6 Nc3 d5|Défense française
e4 d5 exd5 Qxd5 Nf3|Défense scandinave
e4 d6 d4 e5|Défense Pirc
e4 g6 d4 Bg7 Nf3 d6|Défense moderne
d4 d5 Bf4 e6|Système de Londres
d4 d5 Bf4 Bf5|Système de Londres
d4 d5 c4 Bf5|Gambit dame, défense balte
d4 Nf6 Nf3 d5|Partie du pion dame
d4 Nf6 Nc3 d5|Partie du pion dame
d4 Nf6 Nf3 g6 g3 Bg7 Bg2|Défense est-indienne, variante du fianchetto
d4 g6 e4 Bg7|Défense moderne
c4 g6|Ouverture anglaise
c4 f5|Ouverture anglaise, défense anglo-hollandaise
Nf3 d5 b3|Attaque Nimzo-Larsen
Nf3 g6|Ouverture Réti
Nf3 d6|Ouverture Réti
Nf3 f5|Ouverture Réti
f4 Nf6|Ouverture Bird
b4 d5|Ouverture polonaise
Nc3 d5|Ouverture Van Geet
Nc3 e5|Ouverture Van Geet
a3|Ouverture Anderssen
c3|Ouverture Saragosse
Nh3|Ouverture Amar
`;
const key=(fen:string)=>{const f=fen.split(' ');return f[0]+' '+f[1]+' '+f[2]};
let book:Map<string,{name:string;depth:number;own:boolean}>|undefined;
export const openingLines=()=>LINES.trim().split('\n').map(l=>{const [moves,name]=l.split('|');return {moves:moves.split(' '),name}});
function positions(){
 if(book)return book;book=new Map();
 for(const {moves,name} of openingLines()){const c=new Chess();moves.forEach((m,i)=>{c.move(m);const k=key(c.fen()),last=i===moves.length-1,old=book!.get(k);
  // Une position nommée explicitement l'emporte sur une position seulement traversée.
  if(!old||(last&&!old.own))book!.set(k,{name:last||!old?name:old.name,depth:i+1,own:last});});}
 return book;
}
/** Dernière position du répertoire atteinte : tous les coups jusque-là suivent la théorie. */
export function openingOf(game:{initial:string;plies:{fen:string}[]}):{plies:number;name?:string}{
 if(game.initial!==new Chess().fen())return {plies:0};
 const b=positions();let plies=0,name:string|undefined;
 game.plies.slice(0,24).forEach((p,i)=>{const hit=b.get(key(p.fen));if(hit){plies=i+1;if(hit.own||!name)name=hit.own?hit.name:name}});
 return {plies,name};
}
