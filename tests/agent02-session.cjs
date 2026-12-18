// node --test tests/agent02-session.cjs — uses only fixture users and in-memory mocks.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');
const crypto=require('node:crypto');
function load(path,deps) {
 const source=fs.readFileSync(path,'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
 const mod={exports:{}};
 vm.runInThisContext('(function(require,module,exports){'+code+'\n})',{filename:path})(key=>{
  if(key in deps)return deps[key]; if(key==='crypto')return crypto; throw Error('Unexpected import '+key);
 },mod,mod.exports);return mod.exports;
}
function setup(){
 let currentCookie, returnedCookie, serial=0;
 const users=[{id:'admin-fixture',name:'Admin Fixture',email:'admin@fixture.invalid',role:'ADMIN',isBuilder:false,passwordHash:null}, {id:'user-fixture',name:'User Fixture',email:'user@fixture.invalid',role:'USER',isBuilder:false,passwordHash:null}];
 const sessions=new Map();
 const db={user:{
  findUnique:async ({where})=>users.find(x=>where.id? x.id===where.id : x.email===where.email)||null,
  findFirst:async ({where}={})=>where?.OR ? users.find(u=>where.OR.some(x=>(x.email && x.email===u.email)||(x.phone&&x.phone===u.phone)))||null : users[0]||null,
  create:async({data})=>{let user={...data,id:'new-fixture-'+(++serial),isBuilder:false};users.push(user);return user;},
  update:async({where,data})=>{let user=users.find(u=>u.id===where.id);Object.assign(user,data);return user;},
 },authSession:{
  create:async({data})=>{sessions.set(data.tokenHash,{...data});return data;},
  findUnique:async({where})=>{let s=sessions.get(where.tokenHash);return s?{...s,user:users.find(u=>u.id===s.userId)}:null;},
  deleteMany:async({where})=>{let count=0;for(const [k,v] of sessions){if((where.tokenHash&&k===where.tokenHash)||(where.userId&&v.userId===where.userId)){sessions.delete(k);count++;}}return {count};},
 }};
 db.$transaction=async fn=>fn(db);
 const headers={cookies:async()=>({get:name=>name===currentCookie?.name?{value:currentCookie.value}:undefined})};
 const NextResponse={json:(body,opts)=>({body,status:opts?.status||200,cookies:{set:(name,value,opts)=>{returnedCookie={name,value,opts};}}})};
 const deps={'@/lib/db':{db},'next/headers':headers,'next/server':{NextResponse}};
 const auth=load('src/lib/auth.ts',deps);deps['@/lib/auth']=auth;
 const admin=load('src/lib/admin.ts',deps),builder=load('src/lib/builder.ts',deps),routes={};
 for(const name of ['me','profile','logout','login','register','guest']) routes[name]=load(`src/app/api/auth/${name}/route.ts`,deps);
 return {users,sessions,db,auth,admin,builder,routes, cookie:()=>returnedCookie, use:c=>{currentCookie=c;}};
}
const req=value=>({json:async()=>value});
test('raw ID and bogus/malformed token never authenticate; no fallback',async()=>{
 const f=setup();assert.equal(await f.auth.getDefaultUser(),null);
 f.use({name:'vakilo_uid',value:'admin-fixture'});assert.equal(await f.auth.getDefaultUser(),null);
 f.use({name:f.auth.sessionCookieName(),value:'admin-fixture'});assert.equal(await f.auth.getDefaultUser(),null);
 f.use({name:f.auth.sessionCookieName(),value:'A'.repeat(43)});assert.equal(await f.auth.getDefaultUser(),null);
 assert.equal((await f.routes.me.GET()).body.user,null);assert.equal((await f.admin.checkAdmin()).status,401);
});
test('login issues random token, stores only digest, validates expiry and tampering',async()=>{
 const f=setup();f.users[1].passwordHash=f.auth.hashPassword('fake-password');
 assert.equal((await f.routes.login.POST(req({identifier:'user@fixture.invalid',password:'bad-fixture'}))).status,401);
 assert.equal((await f.routes.login.POST(req({identifier:'user@fixture.invalid',password:'fake-password'}))).status,200);
 const c=f.cookie(),digest=crypto.createHash('sha256').update(c.value).digest('hex');
 assert.notEqual(c.value,f.users[1].id);assert.match(c.value,/^[A-Za-z0-9_-]{43}$/);assert.ok(f.sessions.has(digest));assert.ok(!f.sessions.has(c.value));
 assert.equal(c.opts.httpOnly,true);assert.equal(c.opts.sameSite,'lax');assert.equal(c.opts.path,'/');
 f.use(c);assert.equal((await f.routes.me.GET()).body.user.id,'user-fixture');
 f.use({...c,value:(c.value[0]==='A'?'B':'A')+c.value.slice(1)});assert.equal(await f.auth.getDefaultUser(),null);
 f.sessions.get(digest).expiresAt=new Date(Date.now()-1);f.use(c);assert.equal(await f.auth.getDefaultUser(),null);
});
test('register and guest create separate new identity and sessions; no legacy transfer',async()=>{
 const f=setup();f.use({name:'vakilo_uid',value:'user-fixture'});
 let result=await f.routes.guest.POST();let gc=f.cookie();assert.equal(result.body.user.role,'GUEST');assert.notEqual(gc.value,result.body.user.id);f.use(gc);assert.equal((await f.auth.getDefaultUser()).role,'GUEST');
 result=await f.routes.register.POST(req({name:'Fixture New',identifier:'new@fixture.invalid',password:'fixture-password'}));let rc=f.cookie();assert.equal(result.status,200);assert.equal(result.body.user.role,'USER');assert.notEqual(rc.value,gc.value);f.use(rc);assert.equal((await f.auth.getDefaultUser()).id,result.body.user.id);
});
test('logout revokes only presented session; replay fails and other device remains valid',async()=>{
 const f=setup(),t1=await f.auth.issueSession('user-fixture'),t2=await f.auth.issueSession('user-fixture');let c={name:f.auth.sessionCookieName(),value:t1};f.use(c);await f.routes.logout.POST();assert.equal(f.cookie().opts.maxAge,0);assert.equal(await f.auth.getDefaultUser(),null);f.use({...c,value:t2});assert.equal((await f.auth.getDefaultUser()).id,'user-fixture');
});
test('password change revokes all user sessions, not another user',async()=>{
 const f=setup();f.users[1].passwordHash=f.auth.hashPassword('old-fixture');const a=await f.auth.issueSession('user-fixture'),b=await f.auth.issueSession('user-fixture'),c=await f.auth.issueSession('admin-fixture');
 const cookie=value=>({name:f.auth.sessionCookieName(),value});f.use(cookie(a));
 let r=await f.routes.profile.PATCH(req({currentPassword:'old-fixture',newPassword:'new-fixture'}));assert.equal(r.status,200);
 assert.equal(await f.auth.getDefaultUser(),null);f.use(cookie(b));assert.equal(await f.auth.getDefaultUser(),null);f.use(cookie(c));assert.equal((await f.auth.getDefaultUser()).id,'admin-fixture');
});
test('role gates yield 401 without session, 403 for user and guest, allow matching roles',async()=>{
 const f=setup();assert.equal((await f.admin.checkAdmin()).status,401);assert.equal((await f.builder.checkBuilder()).status,401);
 let t=await f.auth.issueSession('user-fixture');f.use({name:f.auth.sessionCookieName(),value:t});assert.equal((await f.admin.checkAdmin()).status,403);assert.equal((await f.builder.checkBuilder()).status,403);
 f.users[1].role='GUEST';assert.equal((await f.admin.checkAdmin()).status,403);
 t=await f.auth.issueSession('admin-fixture');f.use({name:f.auth.sessionCookieName(),value:t});assert.equal((await f.admin.checkAdmin()).user.role,'ADMIN');
 f.users[0].isBuilder=true;assert.equal((await f.builder.checkBuilder()).user.isBuilder,true);
});
test('stale verified password hash cannot issue session after password has changed',async()=>{
 const f=setup();f.users[1].passwordHash='new-fixture-hash';await assert.rejects(f.auth.issueSession('user-fixture','old-fixture-hash'));assert.equal(f.sessions.size,0);
});
test('host-only cookie is Secure in both production and development',()=>{
 const f=setup(),prev=process.env.NODE_ENV;
 try{process.env.NODE_ENV='production';assert.match(f.auth.sessionCookieName(),/^__Host-/);assert.equal(f.auth.sessionCookieOptions().secure,true);assert.equal(f.auth.sessionCookieOptions().domain,undefined);process.env.NODE_ENV='development';assert.equal(f.auth.sessionCookieOptions().secure,true);assert.equal(f.auth.sessionCookieName(),'__Host-vakilo_session');}finally{if(prev===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=prev;}
});
test('representative protected endpoint returns 401; optional past-exam listing remains anonymous',async()=>{
 const f=setup(); const NextResponse={json:(body,opts)=>({body,status:opts?.status||200})};
 f.db.examTemplate={findMany:async()=>[{id:'fake-exam',title:'Fixture',examYear:2000}]};
 const deps={'@/lib/db':{db:f.db},'next/server':{NextResponse},'@/lib/auth':f.auth};
 const protectedRoute=load('src/app/api/user/profile/route.ts',deps);
 assert.equal((await protectedRoute.POST(req({name:'Fixture'}))).status,401);
 const publicRoute=load('src/app/api/past-exams-vakilo/route.ts',deps);
 const result=await publicRoute.GET();assert.equal(result.status,200);assert.equal(result.body.exams[0].userAttempt,null);
});
test('admin about endpoint requires an authenticated admin role (401/403/200)',async()=>{
 const f=setup();
 const writes=[];
 f.db.appConfig={findUnique:async()=>null,create:async({data})=>{writes.push(data);return data;},update:async({data})=>data};
 const route=load('src/app/api/admin/about/route.ts',{'@/lib/db':{db:f.db},'@/lib/admin':f.admin,'next/server':{NextResponse:{json:(body,opts)=>({body,status:opts?.status||200})}}});
 const body={mission:'fixture mission'};
 assert.equal((await route.POST(req(body))).status,401);
 let token=await f.auth.issueSession('user-fixture');f.use({name:f.auth.sessionCookieName(),value:token});
 assert.equal((await route.POST(req(body))).status,403);
 token=await f.auth.issueSession('admin-fixture');f.use({name:f.auth.sessionCookieName(),value:token});
 const allowed=await route.POST(req(body));assert.equal(allowed.status,200);assert.equal(allowed.body.updated,1);assert.equal(writes.length,1);
});
test('session store outage rejects request instead of returning a fallback user',async()=>{
 const f=setup(), t=await f.auth.issueSession('user-fixture');f.use({name:f.auth.sessionCookieName(),value:t});
 f.db.authSession.findUnique=async()=>{throw Error('fixture-store-unavailable')};
 await assert.rejects(f.auth.getDefaultUser(),/fixture-store-unavailable/);
});
