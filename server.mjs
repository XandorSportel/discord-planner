import http from 'node:http'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
const dir=process.env.DATA_DIR || 'data'
fs.mkdirSync(dir,{recursive:true})
const file=dir+'/board.json'
let board=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')):{
 version:randomUUID(),
 people:[
 ['Xandor',[['#112 · US-65 · !138','Playlists',0,2,'Reviewuitwerking controleren']]],
 ['Koert',[['#124 · US-31 · !135','Video and playlist tabs',1,7],['Chore','Update OpenMAUI',3,0],['#132 · US-77 · !139','Open video editor from upload wizard',1,7]]],
 ['Milan',[['#102 · US-55 · !140','Channel statistics',2,7]]],
 ['Sander',[['#84 · US-40 · !121','Edit own comments',4,0,'Mergeconflicten oplossen + mergen'],['#50 · US-20 · !137','DRAFT · Video search filters and sorting',0,7],['#71 · US-54 · !142','Live chat moderation',1,7],['#91 · US-72 · !143','Stream thumbnail',1,7]]],
 ['Max',[]],['Fedde',[['#48 · US-18 · !132','Search by title',1,7]]]
 ]}
const string=(s,n)=>typeof s==='string' && s.length<=n && !/[\r\n]/.test(s)
function valid(people){
 return Array.isArray(people)&&people.every(([name,tasks])=>string(name,50)&&name.trim()&&Array.isArray(tasks)&&tasks.every(([ref,title,status,mask,note=''])=>
 string(ref,100)&&string(title,160)&&title.trim()&&[0,1,2,3,4,5].includes(status)&&Number.isInteger(mask)&&mask>=0&&mask<=7&&string(note,120)))
}
http.createServer(async(req,res)=>{
 const send=(code,data='')=>{res.writeHead(code,{'Cache-Control':'no-store','Content-Type':typeof data==='string'?'text/html; charset=utf-8':'application/json'});res.end(typeof data==='string'?data:JSON.stringify(data))}
 try{
 if(req.url==='/'&&req.method==='GET')return send(200,fs.readFileSync('index.html','utf8'))
 if(req.url!=='/board')return send(404)
 if(req.method==='GET')return send(200,board)
 if(req.method!=='PUT'||req.headers['content-type']!=='application/json'||req.headers['sec-fetch-site']==='cross-site')return send(403)
 req.setEncoding('utf8')
 let body=''
 for await(const part of req){body+=part;if(body.length>500000)return send(413)}
 const {version,people}=JSON.parse(body)
 if(version!==board.version)return send(409)
 if(!valid(people))return send(400)
 const next={version:randomUUID(),people}
 fs.writeFileSync(file+'.tmp',JSON.stringify(next))
 fs.renameSync(file+'.tmp',file)
 board=next
 send(200,board)
 }catch(e){console.error(e);send(500)}
}).listen(Number(process.env.PORT||8080),process.env.HOST||'127.0.0.1')
