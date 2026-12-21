const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../web/core.js');
const t=s=>new Date(s).getTime();
test('暂停时间不计入，多次恢复后按起止时间累计',()=>{let s=C.start(C.initial(),1000);s=C.toggle(s,61000);assert.equal(C.duration(s.active,999999),60000);s=C.toggle(s,121000);s=C.finish(s,181000);assert.equal(C.duration(s.records[0],999999),120000);assert.equal(s.active,null);});
test('不依赖刷新次数，长时间锁屏与序列化恢复不漂移',()=>{let s=C.start(C.initial(),1000);s=JSON.parse(JSON.stringify(s));assert.equal(C.duration(s.active,36001000),36000000);assert.ok(C.validState(s));});
test('重复开始或结束不会重复产生记录',()=>{let s=C.start(C.initial(),1000);s=C.start(s,2000);assert.equal(s.active.started,1000);s=C.finish(s,3000);s=C.finish(s,4000);assert.equal(s.records.length,1);});
test('跨午夜仍归同一学习日且总量守恒',()=>{let s=C.start(C.initial(),t('2026-09-27T23:50:00'));s=C.finish(s,t('2026-09-28T00:20:00'));const rows=C.rows(s,t('2026-09-28T00:20:00'));assert.equal(rows.length,1);assert.equal(rows[0].date,'2026-09-27');assert.equal(rows[0].ms,1800000);assert.equal(C.buckets(s,'week',t('2026-09-28T12:00:00')).sessions,1);});
test('跨日暂停不会给暂停日添加学习时长',()=>{let s=C.start(C.initial(),t('2026-09-26T23:00:00'));s=C.toggle(s,t('2026-09-26T23:10:00'));s=C.toggle(s,t('2026-09-28T09:00:00'));s=C.finish(s,t('2026-09-28T09:20:00'));const rows=C.rows(s,0);assert.deepEqual(rows.map(r=>r.date),['2026-09-26','2026-09-28']);assert.equal(rows.reduce((n,r)=>n+r.ms,0),1800000);});
test('近七天含今天、排除第八天，空日期补零',()=>{let s=C.initial();for(const day of ['20','21','28']){s=C.start(s,t(`2026-09-${day}T12:00:00`));s=C.finish(s,t(`2026-09-${day}T13:00:00`));}const d=C.buckets(s,'week',t('2026-09-28T14:00:00'));assert.equal(d.buckets.length,7);assert.equal(d.buckets[0].key,'2026-09-22');assert.equal(d.total,3600000);assert.equal(d.activeDays,1);});
test('跨年月份有序、近30天长度正确',()=>{const now=t('2026-01-02T12:00:00');const d=C.buckets(C.initial(),'year',now);assert.equal(d.buckets[0].key,'2025-01');assert.equal(d.buckets[12].key,'2026-01');assert.equal(C.buckets(C.initial(),'month',now).buckets.length,30);});
test('系统时间回调不产生负时长',()=>{const s=C.start(C.initial(),5000);assert.equal(C.duration(s.active,1000),0);});
test('损坏的数据会被识别',()=>{assert.equal(C.validState({version:1,records:[{}],active:null}),false);assert.ok(C.validState(C.initial()));});
test('暂停后直接结束只保留中途暂停，重开后保存的记录截止到最后一次暂停',()=>{
 const at=time=>t('2026-12-21T'+time+':00');
 let s=C.start(C.initial(),at('08:00'));
 for(const time of ['09:00','09:30','10:00'])s=C.toggle(s,at(time));
 s=C.finish(JSON.parse(JSON.stringify(s)),at('12:00'));
 assert.equal(s.records[0].ended,at('10:00'));
 const [row]=C.rows(s,at('12:00'));
 assert.equal(row.start,at('08:00'));
 assert.equal(row.end,at('10:00'));
 assert.equal(row.ms,90*60000);
 assert.equal(row.focusPercent,75);
});
test('最后一次暂停跨过学习日分界时不延长记录',()=>{
 const start=t('2026-12-21T03:00:00'),pause=start+1800000,end=start+7200000;
 const s=C.finish(C.toggle(C.start(C.initial(),start),pause),end);
 assert.deepEqual(C.rows(s,end).map(r=>[r.date,r.end,r.focusPercent]),[['2026-12-20',pause,100]]);
});
