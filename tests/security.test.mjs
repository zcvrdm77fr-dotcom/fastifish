import test from 'node:test';
import assert from 'node:assert/strict';
import { browserRequests, createRateLimiter, securityHeaders, _resetRateLimitersForTests } from '../backend/security.js';

function mockRes(){
  return {
    headers:new Map(), statusCode:200, body:null,
    setHeader(k,v){ this.headers.set(k,v); },
    status(code){ this.statusCode=code; return this; },
    json(body){ this.body=body; return this; }
  };
}

test('securityHeaders asettaa perusotsakkeet', () => {
  const res=mockRes(); let nextCalled=false;
  securityHeaders({},res,()=>{nextCalled=true;});
  assert.equal(res.headers.get('X-Content-Type-Options'),'nosniff');
  assert.equal(res.headers.get('X-Frame-Options'),'DENY');
  assert.equal(nextCalled,true);
});

test('rate limiter pysäyttää rajan ylittävän pyynnön', () => {
  _resetRateLimitersForTests();
  const limiter=createRateLimiter({windowMs:60000,max:2,keyPrefix:'test'});
  const req={ip:'127.0.0.1'};
  const first=mockRes(); const second=mockRes(); const third=mockRes();
  let passed=0;
  limiter(req,first,()=>passed++);
  limiter(req,second,()=>passed++);
  limiter(req,third,()=>passed++);
  assert.equal(passed,2);
  assert.equal(third.statusCode,429);
  assert.match(third.body.error,/Liikaa pyyntöjä/);
});

test('production accepts its HTTPS feed and checks the origin before any changes', () => {
  const guard = browserRequests({
    allowedOrigins: ['https://site.example'], serveFrontend: true, production: true
  });
  function check(headers) {
    const res = mockRes();
    res.vary = () => {};
    guard({ method: 'POST', headers: { host: 'feed.example', ...headers } }, res, () => {});
    return res.statusCode;
  }
  assert.equal(check({ origin: 'https://feed.example' }), 200);
  assert.equal(check({ origin: 'https://site.example' }), 200);
  assert.equal(check({ referer: 'https://feed.example/saaliit' }), 200);
  assert.equal(check({ origin: 'http://feed.example' }), 403);
  assert.equal(check({ origin: 'null', referer: 'https://feed.example/saaliit' }), 403);
  assert.equal(check({}), 403);
});
