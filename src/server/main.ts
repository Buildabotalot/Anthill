// Serve the built game and WebSocket room connections on the same port.
import { createServer } from 'node:http'
import { createReadStream, stat } from 'node:fs'
import { extname } from 'node:path'
import { WebSocketServer, WebSocket } from 'ws'
import { probe } from './reactions.ts'
import { peer, Rooms } from './rooms.ts'

const hub=new Rooms()
// Let the live two-browser check use the same opening as the in-memory test.
if(process.env.TEST_SEED!==undefined)hub.seed=()=>Number(process.env.TEST_SEED)>>>0
const types:Record<string,string>={'.js':'text/javascript','.html':'text/html','.css':'text/css','.wasm':'application/wasm','.jpg':'image/jpeg','.woff':'font/woff','.woff2':'font/woff2','.hdr':'application/octet-stream'}
const server=createServer((req,res)=>{
  const path=req.url?.split('?')[0]??''
  if(!/^\/(?:index\.html|ants\.html|assets\/[\w.-]+|light\/garden\.hdr|textures\/[a-z]+\/[a-z]+\.jpg)?$/.test(path)){
    res.writeHead(404).end();return
  }
  const file='dist'+(path==='/'?'/index.html':path)
  stat(file,(err,info)=>{
    if(err||!info.isFile()){res.writeHead(404).end('Run npm run build first');return}
    res.setHeader('Content-Type',types[extname(file)]??'application/octet-stream')
    createReadStream(file).on('error',()=>res.destroy()).pipe(res)
  })
})
const ws=new WebSocketServer({server,path:'/rooms',maxPayload:2048,perMessageDeflate:false})
ws.on('connection',(socket,request)=>{
  if(ws.clients.size>hub.limit*5){socket.close();return}
  const origin=request.headers.origin
  if(origin&&origin!==('http://'+request.headers.host)&&origin!==('https://'+request.headers.host)){
    socket.close();return
  }
  const p=peer(data=>{
    if(socket.readyState===WebSocket.OPEN&&socket.bufferedAmount<256000)socket.send(data)
  })
  probe(socket,p.delay)
  const timeout=setTimeout(()=>{if(!p.code)socket.close()},15000)
  socket.on('error',()=>socket.terminate())
  socket.on('message',data=>hub.receive(p,data.toString()))
  socket.on('close',()=>{clearTimeout(timeout);hub.disconnect(p)})
})
let last=performance.now(),bank=0
setInterval(()=>{
  const now=performance.now()
  bank+=Math.min(250,now-last)*.06;last=now
  while(bank>=1){bank--;hub.step()}
},8)
server.listen(Number(process.env.PORT??8787),process.env.HOST??'127.0.0.1',()=>{
  const a=server.address()
  if(a&&typeof a!=='string')console.log('Ant Hill listening on http://'+a.address+':'+a.port)
})
