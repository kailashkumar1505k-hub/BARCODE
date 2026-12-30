// Sales Analysis: four departments, saved on this phone only
const DEPTS=[['House Hold',/house\s*hold/i],['Plastic',/plastic/i],['DIY & Car',/d[il1]y/i],['Outdoor',/out\s*door/i]];
const FIELDS=['Sales target','Actual (average)','GP target','GP actual'];
let days={},months={};
try{days=JSON.parse(localStorage.getItem('sales-days'))||{};months=JSON.parse(localStorage.getItem('sales-months'))||{}}catch(e){}
const ssay=t=>$('smsg').textContent=t;
const keep=()=>{try{localStorage.setItem('sales-days',JSON.stringify(days));localStorage.setItem('sales-months',JSON.stringify(months));return true}catch(e){ssay('Could not save. Phone storage may be full.');return false}};
const num=v=>Number(String(v).replace(/,/g,''));
const fmt=n=>Math.round(n).toLocaleString('en-US');
const pct=(a,t)=>t>0?Math.round(a/t*100)+'%':'–';
function el(tag,text,parent){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(parent)parent.append(e);return e}

function parse(text){
 return DEPTS.map(([name,re])=>{
  const line=text.split('\n').find(l=>re.test(l));
  if(!line)return{v:['','','',''],warn:true};
  const rest=line.slice(line.search(re)).replace(/(\d),\s+(\d{3})/g,'$1,$2');
  const percents=(rest.match(/\d+\s*%/g)||[]).map(p=>parseInt(p));
  const nums=(rest.replace(/-?\d+\s*%/g,' ').match(/-?\d[\d,]*/g)||[]).map(num);
  const v=[0,1,2,3].map(i=>nums[i]??'');
  // cross-check with the printed "Achieved" percentage
  const off=(a,t,p)=>p===undefined||!(t>0)||Math.abs(a/t*100-p)>1.5;
  return{v,warn:nums.length<4||off(v[1],v[0],percents[0])||off(v[3],v[2],percents[1])};
 });
}
// enlarge, make black and white, and erase table lines so digits read better
async function clean(file){
 const img=await createImageBitmap(file),W=2800,H=Math.round(img.height*W/img.width);
 if(H>9000)throw new Error('shape');
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
 g.imageSmoothingQuality='high';g.drawImage(img,0,0,W,H);
 const d=g.getImageData(0,0,W,H),p=d.data,ink=new Uint8Array(W*H),gone=new Uint8Array(W*H);
 for(let i=0;i<W*H;i++)ink[i]=p[i*4]*.299+p[i*4+1]*.587+p[i*4+2]*.114<165?1:0;
 const erase=(lines,len,step,start,min)=>{for(let l=0;l<lines;l++){let run=0;for(let k=0;k<=len;k++){
  if(k<len&&ink[start(l)+k*step])run++;else{if(run>min)for(let j=k-run;j<k;j++)gone[start(l)+j*step]=1;run=0}}}};
 erase(H,W,1,y=>y*W,120);erase(W,H,W,x=>x,75);
 for(let i=0;i<W*H;i++){const v=ink[i]&&!gone[i]?0:255;p[i*4]=p[i*4+1]=p[i*4+2]=v;p[i*4+3]=255}
 g.putImageData(d,0,0);return c;
}
async function readPhoto(e){
 const file=e.target.files[0];if(!file)return;e.target.value='';
 $('review').hidden=true;ssay('Reading the photo… the first time needs internet.');
 let worker;
 try{
  const canvas=await clean(file);
  worker=await Tesseract.createWorker('eng');
  await worker.setParameters({tessedit_pageseg_mode:'6'});
  const rows=parse((await worker.recognize(canvas)).data.text);
  review(rows);
  ssay(rows.some(r=>r.warn)?'Check the boxes marked ⚠ against your photo, then save.':'Compare the numbers with your photo, then save.');
 }catch(err){review(DEPTS.map(()=>({v:['','','',''],warn:true})));ssay('Could not read the photo. Type the numbers below, or try a clearer photo.')}
 finally{if(worker)worker.terminate()}
}
function review(rows){
 const box=$('rows');box.textContent='';
 rows.forEach((r,i)=>{
  el('strong',(r.warn?'⚠ ':'')+DEPTS[i][0],box);const grid=el('div',null,box);grid.className='grid';
  FIELDS.forEach((f,j)=>{const lab=el('label',f,grid),inp=el('input',null,lab);inp.inputMode='decimal';inp.required=true;inp.value=r.v[j];inp.dataset.i=i;inp.dataset.j=j});
 });
 $('review').hidden=false;
}
function table(rows,head){
 const t=el('table'),tr=el('tr',null,t);head.forEach(h=>el('th',h,tr));
 rows.forEach(r=>{const x=el('tr',null,t);r.forEach(c=>el('td',c,x))});return t;
}
function show(){
 const dates=Object.keys(days).sort().reverse(),out=$('report'),sel=$('pick'),chosen=days[sel.value]?sel.value:dates[0];
 sel.textContent='';dates.forEach(d=>{el('option',d,sel).value=d});sel.hidden=$('del').hidden=!dates.length;out.textContent='';
 if(!chosen){el('p','No sales saved yet.',out);return}
 sel.value=chosen;
 const r=days[chosen],month=chosen.slice(0,7),[y,m]=month.split('-').map(Number),n=new Date(y,m,0).getDate();
 const sum=j=>r.reduce((a,x)=>a+x[j],0),all=[...r,[0,1,2,3].map(sum)],names=[...DEPTS.map(d=>d[0]),'Overall'];
 el('h2','Daily sales',out);out.append(table(all.map((x,i)=>[names[i],fmt(x[0]),fmt(x[1]),pct(x[1],x[0])]),['Dept','Target','Actual','Done']));
 el('h2','Daily GP',out);out.append(table(all.map((x,i)=>[names[i],fmt(x[2]),fmt(x[3]),pct(x[3],x[2])]),['Dept','Target','Actual','Done']));
 const total=all[4],auto=total[0]*n,target=months[month]||auto,pace=total[1]*n;
 el('h2','Month '+month+' ('+n+' days)',out);
 out.append(table([['Target',fmt(target)],['At this average',fmt(pace)],['Expected achieved',pct(pace,target)]],['Overall','Sales']));
 el('p',months[month]?'Using your monthly target.':'Target = daily target × '+n+'.',out);
 out.append(table(all.slice(0,4).map((x,i)=>[names[i],fmt(x[0]*n),fmt(x[1]*n)]),['Dept','Month target','At this average']));
 $('mt').value=months[month]||'';
}
$('simg').onchange=$('sshot').onchange=readPhoto;
$('type').onclick=()=>{review(DEPTS.map(()=>({v:['','','',''],warn:false})));ssay('')};
$('review').onsubmit=e=>{
 e.preventDefault();
 const rows=DEPTS.map(()=>[0,0,0,0]);
 for(const inp of $('rows').querySelectorAll('input')){const v=num(inp.value.trim());if(inp.value.trim()===''||!isFinite(v)){ssay('Fill every box with a number.');inp.focus();return}rows[inp.dataset.i][inp.dataset.j]=v}
 const date=$('sdate').value,old=days[date];days[date]=rows;
 if(!keep()){if(old)days[date]=old;else delete days[date];return}
 $('review').hidden=true;ssay('Saved for '+date+'.');show();$('pick').value=date;show();
};
$('pick').onchange=()=>{$('del').textContent='Delete this day';show()};
$('del').onclick=()=>{const b=$('del');if(b.textContent!=='Sure?'){b.textContent='Sure?';return}b.textContent='Delete this day';delete days[$('pick').value];keep();show()};
$('setmt').onclick=()=>{const d=$('pick').value;if(!d){ssay('Save a day first.');return}const v=num($('mt').value);if(v>0)months[d.slice(0,7)]=v;else delete months[d.slice(0,7)];keep();show()};
const now=new Date();$('sdate').value=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
