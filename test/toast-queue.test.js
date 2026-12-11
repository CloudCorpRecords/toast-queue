import test from "node:test";
import assert from "node:assert/strict";
import { createToastQueue } from "../src/index.js";
function clock(start=0){ let t=start; return { now:()=>t, advance:(ms)=>{t+=ms;}, set:(v)=>{t=v;} }; }
const titles=(a)=>a.map(x=>x.title);

test("shows up to maxVisible, rest wait in insertion order",()=>{
 const q=createToastQueue({maxVisible:2,now:clock().now});
 ["a","b","c","d"].forEach(t=>q.push(t));
 assert.deepEqual(titles(q.getState().visible),["a","b"]);
 assert.deepEqual(titles(q.getState().waiting),["c","d"]);
});
test("waiting queue is priority desc, ties keep insertion order",()=>{
 const q=createToastQueue({maxVisible:1,now:clock().now});
 q.push("shown"); q.push({title:"low",priority:1}); q.push({title:"high",priority:9});
 q.push({title:"mid-a",priority:5}); q.push({title:"mid-b",priority:5});
 assert.deepEqual(titles(q.getState().waiting),["high","mid-a","mid-b","low"]);
});
test("higher priority never evicts a toast already on screen",()=>{
 const q=createToastQueue({maxVisible:1,now:clock().now});
 q.push({title:"first",priority:0}); q.push({title:"urgent",priority:99});
 assert.deepEqual(titles(q.getState().visible),["first"]);
});
test("dismiss promotes the head of the waiting queue and starts its timer then",()=>{
 const c=clock(1000); const q=createToastQueue({maxVisible:1,defaultDuration:4000,now:c.now});
 const a=q.push("a"); q.push("b"); c.advance(3000);
 assert.equal(q.dismiss(a),true);
 const b=q.getState().visible[0];
 assert.equal(b.title,"b"); assert.equal(b.shownAt,4000); assert.equal(b.expiresAt,8000);
 assert.equal(q.dismiss("nope"),false);
});
test("tick expires only due toasts, returns their ids, promotes",()=>{
 const c=clock(); const q=createToastQueue({maxVisible:2,now:c.now});
 const a=q.push({title:"a",duration:1000}); q.push({title:"b",duration:5000}); q.push({title:"c",duration:1000});
 c.advance(999); assert.deepEqual(q.tick(),[]);
 c.advance(1); assert.deepEqual(q.tick(),[a]);
 assert.deepEqual(titles(q.getState().visible),["b","c"]);
});
test("sticky toasts (null or Infinity) never expire",()=>{
 const c=clock(); const q=createToastQueue({now:c.now});
 q.push({title:"s",duration:null}); q.push({title:"i",duration:Infinity});
 c.advance(10**9); assert.deepEqual(q.tick(),[]); assert.equal(q.remainingMs(q.getState().visible[0].id),null);
});
test("zero-duration toast promoted by an expiry expires in the same tick",()=>{
 const c=clock(); const q=createToastQueue({maxVisible:1,now:c.now});
 const a=q.push({title:"a",duration:10}); const z=q.push({title:"z",duration:0}); q.push({title:"c",duration:1000});
 c.advance(10); assert.deepEqual(q.tick(),[a,z]);
 assert.deepEqual(titles(q.getState().visible),["c"]);
});
test("pause freezes remaining time, resume continues from it",()=>{
 const c=clock(); const q=createToastQueue({now:c.now});
 const a=q.push({title:"a",duration:4000}); c.advance(1500);
 assert.equal(q.pause(a),true); assert.equal(q.pause(a),false);
 assert.equal(q.remainingMs(a),2500);
 c.advance(60000); assert.deepEqual(q.tick(),[]); assert.equal(q.remainingMs(a),2500);
 assert.equal(q.resume(a),true); c.advance(2499); assert.deepEqual(q.tick(),[]);
 c.advance(1); assert.deepEqual(q.tick(),[a]);
});
test("pauseAll and resumeAll count only toasts they changed",()=>{
 const c=clock(); const q=createToastQueue({now:c.now});
 q.push("a"); q.push({title:"sticky",duration:null});
 assert.equal(q.pauseAll(),1); assert.equal(q.pauseAll(),0); assert.equal(q.resumeAll(),1);
});
test("dedupe by key updates in place, counts occurrences, resets the timer",()=>{
 const c=clock(); const q=createToastQueue({now:c.now,defaultDuration:4000});
 const a=q.push({key:"save",title:"Saving"}); c.advance(3000);
 const again=q.push({key:"save",title:"Saved",variant:"success"});
 assert.equal(again,a); assert.equal(q.getState().visible.length,1);
 const t=q.getState().visible[0];
 assert.equal(t.title,"Saved"); assert.equal(t.variant,"success"); assert.equal(t.occurrences,2);
 assert.equal(t.expiresAt,7000);
});
test("dedupe of a waiting toast re-sorts it by its new priority",()=>{
 const q=createToastQueue({maxVisible:1,now:clock().now});
 q.push("shown"); q.push({key:"k",title:"k",priority:1}); q.push({title:"other",priority:5});
 q.push({key:"k",title:"k",priority:9});
 assert.deepEqual(titles(q.getState().waiting),["k","other"]);
 assert.equal(q.getState().waiting[0].occurrences,2);
});
test("explicit id collision is an update, not a second toast",()=>{
 const q=createToastQueue({now:clock().now});
 q.push({id:"x",title:"one"}); q.push({id:"x",title:"two"});
 assert.equal(q.getState().visible.length,1); assert.equal(q.getState().visible[0].title,"two");
});
test("dedupe while paused resets paused remaining, sticky unpauses",()=>{
 const c=clock(); const q=createToastQueue({now:c.now});
 const a=q.push({key:"k",title:"a",duration:4000}); c.advance(3000); q.pause(a);
 q.push({key:"k",title:"a2",duration:4000}); assert.equal(q.remainingMs(a),4000);
 assert.equal(q.getState().visible[0].paused,true);
 q.push({key:"k",title:"a3",duration:null});
 assert.equal(q.getState().visible[0].paused,false); assert.equal(q.remainingMs(a),null);
});
test("remainingMs: waiting reports full duration, unknown id is null",()=>{
 const q=createToastQueue({maxVisible:1,now:clock().now});
 q.push("a"); const b=q.push({title:"b",duration:1234});
 assert.equal(q.remainingMs(b),1234); assert.equal(q.remainingMs("ghost"),null);
});
test("snapshot identity is stable between changes (useSyncExternalStore safe)",()=>{
 const q=createToastQueue({now:clock().now}); q.push("a");
 assert.equal(q.getSnapshot(),q.getSnapshot());
 const before=q.getSnapshot(); q.push("b"); assert.notEqual(q.getSnapshot(),before);
 assert.throws(()=>{ before.visible.push({}); },TypeError);
});
test("subscribers fire on change only, unsubscribe works",()=>{
 const c=clock(); const q=createToastQueue({now:c.now}); let n=0;
 const off=q.subscribe(()=>n++);
 q.push({title:"a",duration:100}); assert.equal(n,1);
 q.tick(); assert.equal(n,1); // nothing due, no emit
 c.advance(100); q.tick(); assert.equal(n,2);
 off(); q.push("b"); assert.equal(n,2);
});
test("clear empties both lists",()=>{
 const q=createToastQueue({maxVisible:1,now:clock().now}); q.push("a"); q.push("b"); q.clear();
 assert.deepEqual(q.getState().visible,[]); assert.deepEqual(q.getState().waiting,[]);
});
test("invalid input is rejected loudly",()=>{
 assert.throws(()=>createToastQueue({maxVisible:0}),TypeError);
 assert.throws(()=>createToastQueue({defaultDuration:-1}),TypeError);
 const q=createToastQueue();
 assert.throws(()=>q.push({title:"  "}),TypeError);
 assert.throws(()=>q.push({title:"a",priority:NaN}),TypeError);
 assert.throws(()=>q.push({title:"a",duration:"soon"}),TypeError);
});
