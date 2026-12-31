// Daily sale report: Qty Sold and Value for the four departments
let daily={};
try{daily=JSON.parse(localStorage.getItem('sales-daily'))||{}}catch(e){}
const dsay=t=>$('dmsg').textContent=t;
const keepDaily=()=>{try{localStorage.setItem('sales-daily',JSON.stringify(daily));return true}catch(e){dsay('Could not save. Phone storage may be full.');return false}};
const money=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
function parseDaily(text){
 return DEPTS.map(([,re])=>{
  const line=text.split('\n').find(l=>re.test(l))||'';
  // the reader can see the thousands comma as a dot or a space: the last two digits are always the decimals
  const text2=line.replace(/(\d)\s*([.,])\s*(\d)/g,'$1$2$3').replace(/(^|[^\d.,])(\d{1,2}) (\d{3}[.,]\d\d)(?!\d)/g,'$1$2$3');
  const n=(text2.match(/\d[\d.,]*[.,]\d\d(?!\d)/g)||[]).map(t=>Number(t.replace(/\D/g,''))/100);
  return n.length>=2?n.slice(-2):['',''];
 });
}
function dailyReview(rows){
 const box=$('drows');box.textContent='';
 rows.forEach((r,i)=>{
  el('strong',(r.includes('')?'⚠ ':'')+DEPTS[i][0],box);const grid=el('div',null,box);grid.className='grid';
  ['Qty sold','Sales value'].forEach((f,j)=>{const inp=el('input',null,el('label',f,grid));inp.inputMode='decimal';inp.value=r[j]});
 });
 $('dform').hidden=false;
}
async function readDaily(e){
 const file=e.target.files[0];if(!file)return;e.target.value='';
 $('dform').hidden=true;dsay('Reading the report… the first time needs internet.');
 let worker;
 try{
  worker=await Tesseract.createWorker('eng');
  await worker.setParameters({tessedit_pageseg_mode:'6'});
  dailyReview(parseDaily((await worker.recognize(await clean(file))).data.text));
  dsay('Check every number against your report, then save.');
 }catch(err){dailyReview(DEPTS.map(()=>['','']));dsay('Could not read the report. Type the numbers below.')}
 finally{if(worker)worker.terminate()}
}
// targets come from the newest target sheet on or before the date, else the newest one
function targetsFor(date){
 const all=Object.keys(days).sort(),key=all.filter(d=>d<=date).pop()||all.pop();
 return key?{key,t:days[key].map(r=>r[0])}:null;
}
function showDaily(){
 const dates=Object.keys(daily).sort().reverse(),sel=$('dpick'),out=$('dreport'),chosen=daily[sel.value]?sel.value:dates[0];
 sel.textContent='';dates.forEach(d=>{el('option',d,sel).value=d});sel.hidden=$('ddel').hidden=!dates.length;out.textContent='';
 if(!chosen){el('p','No daily reports saved yet.',out);return}
 sel.value=chosen;
 const add=a=>a.reduce((x,y)=>x+y,0),tg=targetsFor(chosen),names=DEPTS.map(d=>d[0]);
 const block=(title,qty,val,target)=>{
  el('h2',title,out);
  const rows=names.map((n,i)=>[n,String(Math.round(qty[i]*100)/100),money(val[i]),target?fmt(target[i]):'–',target?pct(val[i],target[i]):'–']);
  rows.push(['Overall',String(Math.round(add(qty)*100)/100),money(add(val)),target?fmt(add(target)):'–',target?pct(add(val),add(target)):'–']);
  out.append(table(rows,['Dept','Qty','Value','Target','Achieved']));
 };
 const r=daily[chosen];
 block('Day '+chosen,r.map(x=>x[0]),r.map(x=>x[1]),tg&&tg.t);
 const month=chosen.slice(0,7),[y,m]=month.split('-').map(Number),n=new Date(y,m,0).getDate();
 const list=Object.keys(daily).filter(d=>d.startsWith(month));
 const total=j=>names.map((_,i)=>add(list.map(d=>daily[d][i][j])));
 const mine=tg&&tg.key.startsWith(month)?tg:null;
 block('Month so far ('+list.length+' of '+n+' days saved)',total(0),total(1),mine&&mine.t.map(t=>t*n));
 if(months[month])el('p','Official monthly target: '+fmt(months[month])+' · Achieved '+pct(add(total(1)),months[month]),out);
 el('p',tg?'Daily target from the '+tg.key+' target sheet.'+(mine?'':' Save a target sheet for '+month+' to see the month target.'):'Save a target sheet above to see achieved %.',out);
}
$('dimg').onchange=$('dshot').onchange=readDaily;
$('dtype').onclick=()=>{dailyReview(DEPTS.map(()=>['','']));dsay('')};
$('dform').onsubmit=e=>{
 e.preventDefault();
 const v=[...$('drows').querySelectorAll('input')].map(i=>i.value.trim()===''?NaN:num(i.value));
 if(!v.every(Number.isFinite)){dsay('Fill every box with a number.');return}
 const date=$('ddate').value,old=daily[date];
 if(old&&$('dform').dataset.ok!==date){$('dform').dataset.ok=date;dsay(date+' is already saved. Tap Save again to replace it.');return}
 daily[date]=DEPTS.map((_,i)=>[v[i*2],v[i*2+1]]);
 if(!keepDaily()){if(old)daily[date]=old;else delete daily[date];return}
 $('dform').hidden=true;$('dform').dataset.ok='';dsay('Saved for '+date+'.');showDaily();$('dpick').value=date;showDaily();
};
$('dpick').onchange=()=>{$('ddel').textContent='Delete this report';showDaily()};
$('ddel').onclick=()=>{const b=$('ddel');if(b.textContent!=='Sure?'){b.textContent='Sure?';return}b.textContent='Delete this report';delete daily[$('dpick').value];keepDaily();showDaily()};
$('tabS').addEventListener('click',showDaily);
$('ddate').value=$('sdate').value;
