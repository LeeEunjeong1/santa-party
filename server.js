const {randomInt}=require('node:crypto')
const ids=[0,1,2,3],pool=[]
function permutations(p=[]){
 if(p.length===4)pool.push(p)
 else for(const i of ids)if(i!==p.length&&!p.includes(i))permutations([...p,i])
}
permutations()
const phrase='흰 눈 사이로 썰매를 타고 달리는 기분'
function room(){
 let players=[],gifts=[],points=[0,0,0,0],r=-1,phase='lobby',start,end,signal,held,prev,out=[],scores=[],order=[],opened=0,version=0,finished=[]
 function bomb(now){
  const live=ids.filter(i=>!out.includes(i))
  held=live[randomInt(live.length)];prev=-1;end=now+randomInt(5000,9500)
 }
 function play(now){
  phase='play';start=now+3000;end=start+[45000,0,10000,10000][r]
  signal=start+randomInt(1800,5500);scores=ids.map(()=>0);out=[];finished=[];opened=0;order=[]
  if(r===1)bomb(start)
 }
 function tick(now){
  if(phase!=='play'||now<start)return
  if(r===1&&now>=end){
   out.push(held)
   if(out.length<3){start=now+1700;bomb(start);return}
   out.push(ids.find(i=>!out.includes(i)))
  }
  if(now<end&&finished.length<4)return
  const tie=ids.slice();for(let i=3;i>0;i--){const j=randomInt(i+1);[tie[i],tie[j]]=[tie[j],tie[i]]}
  order=r===1?out.slice().reverse():ids.slice().sort((a,b)=>scores[b]-scores[a]||finished.indexOf(a)-finished.indexOf(b)||tie[a]-tie[b])
  order.forEach((i,k)=>points[i]+=100-25*k)
  phase='choose';version++
 }
 return function act({key,cmd,v,ver},host=false,now=Date.now()){
  tick(now)
  let me=players.findIndex(p=>p.key===key),error=''
  if(cmd==='join'&&phase==='lobby'&&me<0&&players.length<4){
   const name=String(v||'').trim()
   if(!/^[가-힣a-zA-Z0-9_]{1,8}$/.test(name)||players.some(p=>p.name===name))error='중복 없이 한글, 영문, 숫자, 밑줄로 1~8자 입력해 줘.'
   else if(typeof key==='string'&&key.length>=16)me=players.push({name,key})-1
  }
  if(phase==='choose'&&cmd==='pick'&&ver===version&&me===order[0]&&ids.includes(v)&&v!==me){
   const valid=pool.filter(a=>a[me]===v)
   gifts[r]=valid[randomInt(valid.length)]
   opened=1;phase='reveal';version++
  }
  if(host&&phase!=='choose'&&cmd==='next'&&ver===version&&players.length===4){
   version++
   if(phase==='lobby'){gifts=ids.map(()=>ids.map(()=>null));r=0;phase='ready'}
   else if(phase==='ready')play(now)
   else if(phase==='reveal'){
    if(opened<4)opened++
    else if(r===3)phase='final'
    else{r++;phase='ready';opened=0;order=[]}
   }
  }
  if(me>=0&&phase==='play'&&now>=start&&ver===version&&cmd==='input'&&!finished.includes(me)){
   if(r===0&&typeof v==='string'){
    let n=0;while(n<phrase.length&&phrase[n]===v[n])n++
    scores[me]=n;if(n===phrase.length)finished.push(me)
   }
   if(r===1&&me===held&&ids.includes(v)&&v!==prev&&v!==held&&!out.includes(v)){
    prev=out.length===2?-1:held;held=v
   }
   if(r===2){scores[me]=now<signal||v!==true?-1:10001-(now-signal);finished.push(me)}
   if(r===3)scores[me]++
   tick(now)
  }
  return {me,host,error,phase,r,phrase,version,names:players.map(p=>p.name),points,scores,order,opened,held,prev,out,
   countdown:Math.max(0,Math.ceil((start-now)/1000))||0,go:now>=signal,
   seconds:r===1||r===2?null:Math.max(0,Math.ceil((end-now)/1000)),
   gifts:gifts.map((a,j)=>a.map((x,i)=>j<r||phase==='final'||(j===r&&order.slice(0,opened).includes(i))?x:null))}
 }
}
module.exports={room,pool}
if(require.main===module){
 const act=room(),port=2525,code=randomInt(100000,1000000),path='/'+code
 const ips=Object.values(require('os').networkInterfaces()).flat().filter(i=>i.family==='IPv4'&&!i.internal).map(i=>i.address)
 const urls=ips.map(ip=>'http://'+ip+':'+port+path)
 const html=require('fs').readFileSync(__dirname+'/party.html')
 const QR=require('qrcode-terminal/vendor/QRCode')
 const images=urls.map(url=>{
  const q=new QR(4,1);q.addData(url);q.make()
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 41 41"><rect x="-4" y="-4" width="41" height="41" fill="white"/>'+q.modules.map((row,y)=>row.map((dark,x)=>dark?'<rect x="'+x+'" y="'+y+'" width="1" height="1"/>':'').join('')).join('')+'</svg>'
 })
 require('http').createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  const host=req.socket.remoteAddress==='127.0.0.1'&&req.headers.host==='127.0.0.1:'+port&&req.url==='/'
  if(host===false&&req.url!==path){
   if(req.url.startsWith('/qr/')&&req.socket.remoteAddress==='127.0.0.1'){
    res.setHeader('Content-Type','image/svg+xml');return res.end(images[Number(req.url.slice(4))]||'')
   }
   res.statusCode=404;return res.end()
  }
  if(req.method==='GET'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html)}
  try{
   if(req.headers.origin!=='http://'+req.headers.host||req.headers['content-type']!=='application/json')throw Error()
   let body='';req.setEncoding('utf8')
   for await(const part of req){body+=part;if(body.length>2048)throw Error()}
   const data=act(JSON.parse(body),host)
   if(host)data.urls=urls
   res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))
  }catch{res.statusCode=400;res.end()}
 }).listen(port,'0.0.0.0',()=>console.log('TV http://127.0.0.1:2525/  📱',urls))
}
