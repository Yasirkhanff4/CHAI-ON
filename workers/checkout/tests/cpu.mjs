// Local Node process CPU estimate for a warm isolate. No network or real keys.
// Actual workerd wall time is reported separately by the integration suite.
import { SignJWT, generateKeyPair } from 'jose'
import { verifyIdentity } from '../src/auth.ts'
import { database } from '../src/firestore.ts'
import { checkout } from '../src/handler.ts'
import { order } from './fixture.mjs'
import assert from 'node:assert/strict'

const origin = 'https://example.test'
const project = 'demo-chaion'
const now = Math.floor(Date.now()/1000)
const keys = await generateKeyPair('RS256')
const token = await new SignJWT({sub:'demo',aud:project,iss:'https://securetoken.google.com/'+project,
  auth_time:now,iat:now,exp:now+600}).setProtectedHeader({alg:'RS256',kid:'demo'}).sign(keys.privateKey)
const verify = value => verifyIdentity(value,project,async()=>keys.publicKey)
const connect = async signal => database(origin,project,'demo',signal)
globalThis.fetch = async (url, init) => {
  const {documents} = JSON.parse(init.body)
  if (url.endsWith(':beginTransaction')) return Response.json({transaction:'demo'})
  if (url.endsWith(':commit')) return Response.json({})
  return Response.json(documents.map((name,i)=>{
    if (name.endsWith('/settings/store')) return {found:{name,fields:{
      isOrderingOpen:{booleanValue:true},openingTime:{stringValue:'00:00'},closingTime:{stringValue:'00:00'},
      deliveryCharge:{integerValue:'0'},minimumOrder:{integerValue:'0'},
    }}}
    if (name.includes('/products/')) return {found:{name,fields:{
      name:{stringValue:'Demo Tea'},isActive:{booleanValue:true},isAvailable:{booleanValue:true},
      price:{integerValue:String(99+i)},
    }}}
    return {missing:name}
  }))
}

for (const size of [1,3,5,10,20]) {
  const body=JSON.stringify(order(size))
  const run=async()=>{
    const request=new Request(origin+'/api/orders',{method:'POST',body,headers:{
      origin,'Content-Type':'application/json',Authorization:'Bearer '+token,'CF-Connecting-IP':'192.0.2.1',
    }})
    const result=await checkout(request,origin,verify,connect)
    assert.equal(result.status,201)
    await result.text()
  }
  for(let i=0;i<12;i++) await run()
  const samples=[]
  for(let group=0;group<5;group++){
    const start=process.cpuUsage()
    for(let i=0;i<50;i++) await run()
    const cpu=process.cpuUsage(start)
    samples.push((cpu.user+cpu.system)/50000)
  }
  console.log(size,'lines, median local CPU ms/request',samples.sort((a,b)=>a-b)[2].toFixed(2))
}
