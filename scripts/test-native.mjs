import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';
const p=spawn('native-engine/stockfish.exe',[],{stdio:['pipe','pipe','pipe'],windowsHide:true});
let stage=0,depth=0;
const timeout=setTimeout(()=>{p.kill();throw Error('Délai moteur dépassé')},30000);
createInterface({input:p.stdout}).on('line',line=>{
 if(line.startsWith('info depth '))depth=Math.max(depth,Number(line.split(' ')[2]));
 if(stage===0&&line==='uciok'){stage=1;p.stdin.write('isready\n')}
 else if(stage===1&&line==='readyok'){stage=2;p.stdin.write('position startpos\ngo depth 8\n')}
 else if(stage===2&&line.startsWith('bestmove ')){assert.match(line,/bestmove [a-h][1-8][a-h][1-8]/);assert.ok(depth>=8);stage=3;p.stdin.write('quit\n');console.log('Stockfish natif : '+line+' · profondeur '+depth)}
});
p.on('exit',code=>{clearTimeout(timeout);if(stage!==3||code!==0)process.exitCode=1});
p.stdin.write('uci\n');
