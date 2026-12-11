import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

test('login, board access, logout and failed attempts',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'planner-'))
 Object.assign(process.env,{PORT:'0',HOST:'127.0.0.1',DATA_DIR:dir,PLANNER_PASSWORD:'test-only',COOKIE_SECURE:'true'})
 const listen=http.Server.prototype.listen
 let server
 t.mock.method(http.Server.prototype,'listen',function(...args){server=this;return listen.apply(this,args)})
 await import('./server.mjs')
 t.after(()=>{server.close();rmSync(dir,{recursive:true})})
 if(!server.address())await once(server,'listening')
 const request=(path,method='GET',body,cookie='')=>fetch('http://127.0.0.1:'+server.address().port+path,{method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)})
 assert.match(await (await request('/')).text(),/type="password"/)
 assert.equal((await request('/board')).status,401)
 assert.equal((await request('/board','PUT',{})).status,401)
 const login=await request('/login','POST',{password:'test-only'})
 assert.equal(login.status,204)
 const header=login.headers.get('set-cookie')
 assert.match(header,/HttpOnly; SameSite=Lax; Secure/)
 const cookie=header.split(';')[0]
 assert.match(await (await request('/','GET',undefined,cookie)).text(),/Uitloggen/)
 const board=await (await request('/board','GET',undefined,cookie)).json()
 const put=data=>request('/board','PUT',data,cookie)
 const draft=board.people[3][1][1]
 assert.equal(draft[5],true)
 assert.equal(draft[1],'Video search filters and sorting')
 for(const [key,value] of [[2,3],[3,0],[4,'Nieuwe actie']]){
  const changed=structuredClone(board)
  changed.people[3][1][1][key]=value
  assert.equal((await put(changed)).status,422)
  changed.people[3][1][1][5]=false
  assert.equal((await put(changed)).status,422)
 }
 draft[5]=false
 const unlocked=await (await put(board)).json()
 unlocked.people[3][1][1][3]=0
 assert.equal((await put(unlocked)).status,200)
 assert.equal((await request('/logout','POST',{},cookie)).status,204)
 assert.equal((await request('/board','GET',undefined,cookie)).status,401)
 for(let n=0;n<6;n++)assert.equal((await request('/login','POST',{password:'wrong'})).status,n<5?401:429)
})
