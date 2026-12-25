import {readdir,readFile,writeFile} from 'node:fs/promises';
for(const name of await readdir('assets/pieces-original')){
 let svg=await readFile('assets/pieces-original/'+name,'utf8');
 if(name.startsWith('b')){
  svg=svg.replaceAll('stroke="#000"','stroke="#292822"').replaceAll('fill="#000"','fill="#555249"').replaceAll('#ececec','#827e70');
  svg=svg.replace('<svg ','<svg fill="#555249" ');
 }else{
  svg=svg.replaceAll('stroke="#000"','stroke="#414039"').replaceAll('fill="#fff"','fill="url(#pieceShade)"');
  svg=svg.replace(/(<svg[^>]*>)/,'$1<defs><linearGradient id="pieceShade" x1="0" x2=".8" y1="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#deddd3"/></linearGradient></defs>');
 }
 await writeFile('assets/pieces/'+name,svg);
}
