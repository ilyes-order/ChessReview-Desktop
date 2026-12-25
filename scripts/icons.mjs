import {deflateSync} from 'node:zlib';
import {writeFile} from 'node:fs/promises';
const crc=b=>{let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0};
const chunk=(name,data)=>{const n=Buffer.from(name),len=Buffer.alloc(4),sum=Buffer.alloc(4);len.writeUInt32BE(data.length);sum.writeUInt32BE(crc(Buffer.concat([n,data])));return Buffer.concat([len,n,data,sum])};
const poly=[[56,145],[136,145],[136,158],[56,158],[64,131],[72,93],[56,75],[73,47],[98,35],[124,47],[114,61],[134,85],[124,100],[102,91],[89,121],[122,131],[64,131]];
function inside(x,y){let v=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])v=!v}return v}
for(const size of [192,256,512]){
 const raw=Buffer.alloc((size*4+1)*size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const xx=x*192/size,yy=y*192/size;const knight=inside(xx,yy)&&Math.hypot(xx-94,yy-56)>4;const rgb=knight?[119,213,177]:[25,37,48];const i=y*(size*4+1)+1+x*4;raw.set([...rgb,255],i)}
 const ih=Buffer.alloc(13);ih.writeUInt32BE(size,0);ih.writeUInt32BE(size,4);ih[8]=8;ih[9]=6;
 await writeFile('public/icon-'+size+'.png',Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));
}
