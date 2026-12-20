import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import sharp from 'sharp';
import { createSessionToken, hashSessionToken } from '../backend/session-token.js';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(error => error ? reject(error) : resolve(port));
    });
  });
}

async function waitForHealth(baseUrl, child) {
  let lastError;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`API exited early with code ${child.exitCode}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return response.json();
    } catch (error) {
      lastError = error;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw lastError || new Error('API did not become healthy in time');
}

function sessionCookie(response) {
  const setCookie = response.headers.get('set-cookie');
  assert.ok(setCookie, 'signup should set an HttpOnly session cookie');
  return setCookie.split(';', 1)[0];
}

test('feed metadata survives create -> database -> feed roundtrip', { timeout: 30_000 }, async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fastfishing-api-'));
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const frontendOrigin = 'http://127.0.0.1:4173';
  const child = spawn(process.execPath, ['--import', './tests/fixtures/image-checks.mjs', 'server.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(port),
      DATA_DIR: dataDir,
      ALLOWED_ORIGINS: frontendOrigin + ',https://fastfishin.com',
      CROSS_SITE_COOKIES: '0',
      SERVE_FRONTEND: '1',
      UPLOADS_DIR: path.join(dataDir, 'uploads'),
      ADMIN_USERNAMES: 'TestKeeper'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let stderr = '';
  child.stderr.on('data', chunk => { stderr += String(chunk); });

  try {
    const health = await waitForHealth(baseUrl, child);
    assert.equal(health.ok, true);
    assert.equal(health.postMetadata, true);
    assert.ok(health.schemaVersion >= 8);
    assert.equal(health.competitionPhotos, true);
    assert.equal(health.competitions, true);
    const lobby=await (await fetch(baseUrl+'/kisa/')).text();
    assert.match(lobby, /<h1>Kalakisa<\/h1>/);
    assert.match(lobby, /Osallistu/);
    assert.match(lobby, /adsbygoogle\.js\?client=ca-pub-7506133239289138/);
    assert.match(lobby, /data-ff-placement="guide"/);
    const privatePage=await (await fetch(baseUrl+'/kisa/omat.html')).text();
    assert.match(privatePage,/Omat kisat/);
    assert.doesNotMatch(privatePage,/adsbygoogle|googlesyndication|placements\.js/);
    assert.equal((await fetch(baseUrl + '/kisa/kisa.js')).status, 200);
    assert.equal((await fetch(baseUrl + '/backend/competition-store.js')).status, 404);

    assert.deepEqual(Object.keys(health.backup).sort(), ['failed', 'lastSuccessAt', 'running']);
    const page = await fetch(baseUrl + '/saaliit');
    assert.equal(page.status, 200);
    assert.match(page.headers.get('cache-control'), /no-store/);
    assert.doesNotMatch(page.headers.get('content-security-policy'), /googlesyndication|unsafe-eval/);
    assert.equal((await fetch(baseUrl + '/backup.js')).status, 404);
    assert.equal((await fetch(baseUrl + '/backend/backup.js')).status, 404);
    assert.equal((await fetch(baseUrl + '/app.js')).status, 200);

    function postJson(route, body, origin = baseUrl) {
      return fetch(baseUrl + route, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}) },
        body: JSON.stringify(body)
      });
    }
    const signupPath = '/api/auth/signup';
    const account = { username: 'feedtest', password: 'correct-horse-battery' };
    for (const origin of [null, 'null', 'https://other.invalid']) {
      const denied = await postJson(signupPath, account, origin);
      assert.equal(denied.status, 403);
      assert.equal(denied.headers.get('access-control-allow-origin'), null);
    }
    assert.equal((await postJson(signupPath, { ...account, username: 'testKEEPER' })).status, 400);
    assert.equal((await postJson(signupPath, { ...account, password: 'ö'.repeat(37) })).status, 400);

    const signupResponse = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: frontendOrigin
      },
      body: JSON.stringify({ username: 'feedtest', password: 'correct-horse-battery' })
    });
    assert.equal(signupResponse.status, 200);
    assert.equal(signupResponse.headers.get('access-control-allow-origin'), frontendOrigin);
    assert.match(signupResponse.headers.get('set-cookie'), /HttpOnly/i);
    assert.match(signupResponse.headers.get('set-cookie'), /SameSite=Lax/i);
    assert.match(signupResponse.headers.get('cache-control'), /no-store/);
    const cookie = sessionCookie(signupResponse);
    const auth = { Cookie: cookie, Origin: baseUrl };
    const deniedLogout = await fetch(baseUrl + '/api/auth/logout', {
      method: 'POST', headers: { ...auth, Origin: 'https://other.invalid' }
    });
    assert.equal(deniedLogout.status, 403);
    const me = await fetch(baseUrl + '/api/auth/me', { headers: auth });
    assert.equal((await me.json()).user.isAdmin, false);
    const signup = await signupResponse.json();
    assert.equal(signup.username, 'feedtest');
    assert.equal(Object.hasOwn(signup, 'token'), false, 'bearer token must not be exposed to JavaScript');


    // The invite preview never grants access. A different account must explicitly join.
    const competition = (route, session, data, method = data ? 'POST' : 'GET') =>
      fetch(baseUrl + '/api/competitions' + route, {
        method, headers: { Origin: frontendOrigin, ...(session && { Cookie:session }), 'Content-Type':'application/json' },
        body: data && JSON.stringify(data)
      });
    assert.equal((await competition('',null)).status,401);
    const createdContest = await competition('',cookie,{name:'Haukikisa',species:'Hauki',metric:'length',hours:6});
    assert.equal(createdContest.status,201);
    const pathToBoard = '/' + (await createdContest.json()).id;
    const board = await (await competition(pathToBoard,cookie)).json();
    assert.equal(board.players.length,1);
    const second = await postJson(signupPath,{...account,username:'angler2'});
    assert.equal(second.status,200);
    const anglerCookie=sessionCookie(second);
    const invite={invite:board.invite};
    const peek=await competition('/preview',anglerCookie,invite);
    assert.equal(peek.status,200);
    assert.equal((await peek.json()).players,undefined);
    assert.equal((await competition(pathToBoard,anglerCookie)).status,404);
    assert.equal((await competition('/join',anglerCookie,invite)).status,200);
    const entry=await competition(pathToBoard+'/catches',anglerCookie,{species:'Hauki',cm:97.2});
    assert.equal(entry.status,201);
    const updated=await (await competition(pathToBoard,cookie)).json();
    assert.equal(updated.players[0].username,'angler2');
    assert.equal(updated.players[0].best.mm,972);
    // Uploaded photos are authenticated resources, independent of the public feed.
    const addPhoto=async (color,session=anglerCookie,type='image/png')=>{
      const buffer=await sharp({create:{width:240,height:180,channels:3,background:color}})
        .withMetadata({orientation:6}).png().toBuffer();
      const body=new FormData();
      body.set('image',new Blob([buffer],{type}),'private.png');
      body.set('species','Hauki');
      body.set('cm','103,4');
      body.set('kg','8.12');
      return fetch(baseUrl+'/api/competitions'+pathToBoard+'/catches',{
        method:'POST',headers:{Cookie:session,Origin:frontendOrigin},body
      });
    };
    const blue={r:20,g:90,b:120};
    assert.equal((await addPhoto(blue,cookie,'image/jpeg')).status,400);
    assert.equal((await addPhoto('lime')).status,400);
    assert.equal((await addPhoto('red')).status,503);
    assert.equal((await (await competition(pathToBoard,cookie)).json()).catches.length,1);
    const savedPhoto=await addPhoto(blue);
    assert.equal(savedPhoto.status,201);
    const catchId=(await savedPhoto.json()).id;
    const imagePath=pathToBoard+'/catches/'+catchId+'/photo';
    const rows=await (await competition(pathToBoard,cookie)).json();
    assert.equal(rows.players[0].best.hasPhoto,1);
    assert.equal(rows.players[0].best.mm,1034);
    assert.equal(rows.players[0].best.grams,8120);
    assert.equal(rows.players[0].best.image,null);
    assert.equal((await competition(imagePath,null)).status,401);
    const memberImage=await competition(imagePath,cookie);
    assert.equal(memberImage.status,200);
    assert.match(memberImage.headers.get('cache-control'),/no-store/);
    assert.equal(memberImage.headers.get('content-type'),'image/jpeg');
    assert.equal(memberImage.headers.get('access-control-allow-credentials'),'true');
    const decoded=await sharp(Buffer.from(await memberImage.arrayBuffer())).metadata();
    assert.equal(decoded.exif,undefined);
    assert.equal(decoded.width,180);
    assert.deepEqual(fs.readdirSync(path.join(dataDir,'uploads')),[]);
    assert.deepEqual((await (await fetch(baseUrl+'/api/posts')).json()).posts,[]);
    assert.equal((await competition(pathToBoard+'/catches/'+catchId,cookie,null,'DELETE')).status,200);
    assert.equal((await competition(imagePath,cookie)).status,404);
    const secondPhoto=await addPhoto(blue,cookie);
    assert.equal(secondPhoto.status,201);
    const otherPhoto=pathToBoard+'/catches/'+(await secondPhoto.json()).id+'/photo';
    assert.equal((await competition(otherPhoto,anglerCookie)).status,200);
    assert.equal((await competition(pathToBoard+'/membership',anglerCookie,null,'DELETE')).status,200);
    assert.equal((await competition(otherPhoto,anglerCookie)).status,404);
    assert.equal((await addPhoto(blue)).status,404);
    assert.equal((await competition('/join',anglerCookie,invite)).status,200);
    assert.equal((await competition(pathToBoard,anglerCookie,null,'DELETE')).status,403);
    assert.equal((await competition(pathToBoard,cookie,null,'DELETE')).status,200);
    assert.equal((await competition(pathToBoard,anglerCookie)).status,404);

    const png = await sharp({
      create: {
        width: 240,
        height: 180,
        channels: 3,
        background: { r: 20, g: 90, b: 120 }
      }
    }).png().toBuffer();
    for(const [species,kg] of [['Ahven','3,501'],['Salakka','0.251'],['','1'],['Hauki','0.0001']]){
      const bad=new FormData();
      bad.set('image',new Blob([png],{type:'image/png'}),'catch.png');
      bad.set('species',species);
      bad.set('weightKg',kg);
      const response=await fetch(baseUrl+'/api/posts',{method:'POST',headers:auth,body:bad});
      assert.equal(response.status,400);
      assert.match((await response.json()).error,/paino/);
    }
    const mismatch = new FormData();
    mismatch.append('image', new Blob([png], { type: 'image/jpeg' }), 'catch.jpg');
    assert.equal((await fetch(baseUrl + '/api/posts', {
      method: 'POST', headers: auth, body: mismatch
    })).status, 400);
    // A plausible species/caption must not bypass either failure. Neither
    // rejection may consume the successful-post cooldown or leave an upload.
    for (const [background, status] of [['lime', 400], ['red', 503]]) {
      const bytes = await sharp({ create: { width: 240, height: 180, channels: 3, background } }).png().toBuffer();
      const rejected = new FormData();
      rejected.append('image', new Blob([bytes], { type: 'image/png' }), 'ahven.png');
      rejected.append('species', 'Ahven');
      rejected.append('caption', 'Ahven 1 kg');
      const response = await fetch(baseUrl + '/api/posts', { method: 'POST', headers: auth, body: rejected });
      assert.equal(response.status, status);
      if (status === 400) assert.match((await response.json()).error, /kalaa/);
      assert.deepEqual(fs.readdirSync(path.join(dataDir, 'uploads')), []);
      assert.deepEqual((await (await fetch(baseUrl + '/api/posts')).json()).posts, []);
    }
    const form = new FormData();
    form.append('image', new Blob([png], { type: 'image/png' }), 'catch.png');
    form.append('caption', 'Integraatiotestin saalis');
    form.append('species', 'Ahven');
    form.append('weightKg', '1.25');
    form.append('lengthCm', '46.5');
    form.append('catchLocation', 'Päijänne, Asikkala');
    form.append('shareLocation', '1');
    form.append('lure', '10 cm vihreä jigi');

    const createResponse = await fetch(`${baseUrl}/api/posts`, {
      method: 'POST',
      headers: { Cookie: cookie, Origin: frontendOrigin },
      body: form
    });
    const createBody = await createResponse.text();
    assert.equal(createResponse.status, 201, createBody);
    const created = JSON.parse(createBody);
    assert.equal(created.species, 'Ahven');
    assert.equal(created.weightKg, 1.25);
    assert.equal(created.lengthCm, 46.5);
    assert.equal(created.catchLocation, 'Päijänne, Asikkala');
    assert.equal(created.lure, '10 cm vihreä jigi');

    const feedResponse = await fetch(`${baseUrl}/api/posts?limit=5`, {
      headers: { Cookie: cookie, Origin: frontendOrigin }
    });
    assert.equal(feedResponse.status, 200);
    const feed = await feedResponse.json();
    assert.equal(feed.posts.length, 1);
    assert.deepEqual(
      {
        species: feed.posts[0].species,
        weightKg: feed.posts[0].weightKg,
        lengthCm: feed.posts[0].lengthCm,
        catchLocation: feed.posts[0].catchLocation,
        lure: feed.posts[0].lure
      },
      {
        species: 'Ahven',
        weightKg: 1.25,
        lengthCm: 46.5,
        catchLocation: 'Päijänne, Asikkala',
        lure: '10 cm vihreä jigi'
      }
    );
    const photo = await fetch(baseUrl + created.imageUrl);
    assert.equal(photo.headers.get('content-type'), 'image/jpeg');
    assert.match(photo.headers.get('cache-control'), /no-store/);
    assert.equal(photo.status, 200);
    const photoBytes = Buffer.from(await photo.arrayBuffer());
    const other = await postJson(signupPath, { ...account, username: 'feedreader' });
    assert.equal(other.status, 200);
    const removeUrl = baseUrl + '/api/posts/' + created.id;
    assert.equal((await fetch(removeUrl, {
      method: 'DELETE', headers: { ...auth, Cookie: sessionCookie(other) }
    })).status, 403);
    assert.equal((await fetch(removeUrl, { method: 'DELETE', headers: auth })).status, 200);
    // Levylle jäänyt kopio ei kuulu julkiseen syötteeseen.
    fs.writeFileSync(path.join(dataDir, created.imageUrl), photoBytes);
    assert.equal((await fetch(baseUrl + created.imageUrl)).status, 404);

    const logout = await fetch(baseUrl + '/api/auth/logout', { method: 'POST', headers: auth });
    assert.equal(logout.status, 200);
    assert.equal((await (await fetch(baseUrl + '/api/auth/me', { headers: auth })).json()).user, null);
    assert.equal((await postJson('/api/auth/login', account)).status, 200);

    const site = 'https://fastfishin.com';
    const login = await postJson('/api/auth/login', account, site);
    assert.equal(login.status, 200);
    assert.equal(login.headers.get('access-control-allow-credentials'), 'true');
    const siteAuth = { Origin: site, Cookie: sessionCookie(login) };
    assert.match(siteAuth.Cookie, /^__Host-ff_feed=/);
    const currentUser = async headers => (await (await fetch(baseUrl + '/api/auth/me', { headers })).json()).user;
    assert.equal((await currentUser(siteAuth)).username, account.username);
    assert.equal(await currentUser({ ...siteAuth, Origin: baseUrl }), null);
    assert.equal(await currentUser({ ...siteAuth, Origin: 'https://other.invalid' }), null);
    const signOut = await fetch(baseUrl + '/api/auth/logout', { method: 'POST', headers: siteAuth });
    assert.equal(signOut.status, 200);
    for (const response of [login, signOut]) {
      const header = response.headers.get('set-cookie');
      assert.match(header, /^__Host-ff_feed=/);
      for (const attr of ['HttpOnly', 'Secure', 'Path=/', 'Partitioned', 'SameSite=None']) {
        assert.ok(header.split('; ').includes(attr), attr);
      }
    }
    assert.equal(await currentUser(siteAuth), null);
  } finally {
    child.kill('SIGTERM');
    await new Promise(resolve => child.once('exit', resolve));
    fs.rmSync(dataDir, { recursive: true, force: true });
    assert.equal(stderr.includes('API exited early'), false, stderr);
  }
});

test('startup removes overdue files, only admins can pin and only members can manage private photos', {timeout:30000}, async t=>{
  const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'fastfishing-expiry-'));
  const uploads=path.join(dataDir,'uploads');
  process.env.DATA_DIR=dataDir;
  process.env.UPLOADS_DIR=uploads;
  const {db}=await import('../backend/db.js');
  const port=await getFreePort();
  const base='http://127.0.0.1:'+port;
  const tokens=[createSessionToken(),createSessionToken(),createSessionToken()];
  for (const [i,name] of ['TestKeeper','Fisher','Outsider'].entries()){
    db.prepare("INSERT INTO users(username,password_hash) VALUES (?,'-')").run(name);
    db.prepare("INSERT INTO sessions(token,user_id,expires_at) VALUES (?,?,datetime('now','+1 day'))")
      .run(hashSessionToken(tokens[i]),i+1);
  }
  const names=['a','b','c'].map(s=>s.repeat(32)+'.jpg');
  for(const [i,name] of names.entries()){
    db.prepare("INSERT INTO posts(user_id,status,image_path,created_at) VALUES (2,'published',?,datetime('now',?))")
      .run(name,i===0?'-8 days':'-1 day');
    fs.writeFileSync(path.join(uploads,name),'test');
  }
  db.exec(`INSERT INTO competitions VALUES(1,1,'invite','Lake','Hauki','length',1,2);
    INSERT INTO competition_members VALUES(1,1),(1,2);
    INSERT INTO competition_catches(competition,user,species,mm,created) VALUES
      (1,2,'Hauki',910,1),(1,2,'Hauki',720,unixepoch()*1000);
    INSERT INTO competition_photos(catch_id,jpeg) VALUES (1,x'0123'),(2,x'4567');`);
  const child=spawn(process.execPath,['--import','./tests/fixtures/image-checks.mjs','server.js'],{
    env:{...process.env,NODE_ENV:'test',PORT:String(port),ALLOWED_ORIGINS:base,CROSS_SITE_COOKIES:'0',
      SERVE_FRONTEND:'1',ADMIN_USERNAMES:'TestKeeper,Outsider'},stdio:'ignore'
  });
  t.after(async()=>{
    if(child.exitCode===null && child.signalCode===null){
      const ended=new Promise(resolve=>child.once('exit',resolve));
      child.kill('SIGTERM');
      await ended;
    }
    db.close();
    fs.rmSync(dataDir,{recursive:true,force:true});
  });
  const health=await waitForHealth(base,child);
  assert.equal(health.photoRetentionDays,7);
  const call=(user,url,method='GET',body)=>fetch(base+url,{method,
    headers:{Cookie:'ff_session='+tokens[user-1],Origin:base,'Content-Type':'application/json'},
    body:JSON.stringify(body)});
  const pin=(user,url,pinned=true)=>call(user,url+'/pin','POST',{pinned,isAdmin:true});
  const old=path.join(uploads,names[0]);
  for(let i=0;i<50 && fs.existsSync(old);i++)await new Promise(r=>setTimeout(r,20));
  assert.equal(fs.existsSync(old),false);
  assert.equal((await fetch(base+'/uploads/'+names[0])).status,404);
  assert.equal((await fetch(base+'/uploads/'+names[1])).status,200);
  assert.equal(db.prepare('SELECT count(*) n FROM competition_photos').get().n,1);
  const post='/api/posts/2', entry='/api/competitions/1/catches/2', pic=entry+'/photo';
  for(const url of [post,pic]){
    assert.equal((await pin(2,url)).status,403);
    assert.equal((await pin(1,url)).status,200);
    assert.equal((await pin(1,url,false)).status,200);
    assert.equal((await pin(1,url)).status,200);
    assert.equal((await call(2,url,'DELETE')).status,403);
  }
  assert.equal((await pin(3,pic)).status,404);
  const list=async query=>(await (await call(1,'/api/posts'+query)).json()).posts;
  const first=await list('?limit=1');
  assert.equal(first[0].id,2);
  assert.equal(first[0].canPin,true);
  assert.equal(first[0].pinned,true);
  assert.deepEqual((await list('?before=2&beforePinned=1')).map(p=>p.id),[3]);
  db.exec('UPDATE posts SET photo_expires=1 WHERE id=2; UPDATE competition_photos SET photo_expires=1');
  assert.equal((await call(1,pic)).status,200);
  assert.equal((await call(2,entry,'DELETE')).status,409);
  assert.equal((await call(1,pic,'DELETE')).status,200);
  assert.equal((await call(1,pic)).status,404);
  assert.equal(db.prepare('SELECT count(*) n FROM competition_catches').get().n,2);
  assert.equal((await pin(1,post,false)).status,409);
  assert.equal((await call(1,post,'DELETE')).status,200);
  assert.equal(fs.existsSync(path.join(uploads,names[1])),false);
});
