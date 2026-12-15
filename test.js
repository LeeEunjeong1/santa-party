const {room,pool}=require('./server'),assert=require('node:assert/strict')
assert.equal(new Set(pool.map(String)).size,9)
for(const a of pool)assert(new Set(a).size===4&&a.every((x,i)=>x!==i))
for(let j=0;j<100;j++){
 const act=room(),ids=[0,1,2,3],key=i=>'player-token-000'+i
 let now=100,s=act({},true,now)
 function call(i,cmd,v){s=act({key:key(i),cmd,v,ver:s.version},i===4,now)}
 function next(){call(4,'next')}
 ids.forEach(i=>call(i,'join','산타'+i))
 call(0,'next');assert.equal(s.phase,'lobby');next()
 for(let r=0;r<4;r++){
  assert.equal(s.phase,'ready');next();now+=3001
  if(!r)ids.forEach(i=>call(i,'input',s.phrase))
  if(r===1)for(let k=0;k<3;k++){
   if(k)now+=1800
   const target=ids.find(i=>i!==s.held&&!s.out.includes(i))
   call(s.held,'input',target);assert.equal(s.held,target)
   now+=12000;call(4)
  }
  if(r===2){call(0,'input',false);assert.equal(s.scores[0],-1);now+=6000;[1,2,3].forEach(i=>call(i,'input',true))}
  if(r===3){ids.forEach(i=>call(i,'input'));now+=11000;call(4)}
  assert.equal(s.phase,'choose');assert(s.gifts[r].every(x=>x===null))
  const winner=s.order[0],target=(winner+1+j%3)%4
  if(r===1)assert.equal(winner,s.out.at(-1))
  call(winner,'pick',winner);call(target,'pick',winner);next()
  assert.equal(s.phase,'choose')
  call(winner,'pick',target);call(winner,'pick',(target+1)%4)
  assert.equal(s.phase,'reveal');assert.equal(s.gifts[r][winner],target)
  assert.equal(s.gifts[r].filter(x=>x!==null).length,1)
  ids.slice(1).forEach(next);assert(pool.some(a=>String(a)===String(s.gifts[r])));next()
 }
 assert.equal(s.phase,'final');assert.equal(s.points.reduce((a,b)=>a+b),1000)
}
console.log('100 games passed')
