import assert from "node:assert/strict";
import test from "node:test";
import {mkdtempSync, mkdirSync, writeFileSync, rmSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {profile, progress, validateRecord, paperBrief} from "../src/lib/learner/papers.ts";
import {readArchive} from "../src/lib/learner/paper-store.ts";

const part = {part:"1(a)", topic:"Limits", score:1, total:2, issue:"Rigour", evidence:"Incomplete proof."};
const good = {part:"1(b)",topic:"Limits",score:2,total:2,evidence:"Correct."};
const record = {version:1,date:"2026-12-01",parts:[part,good]};
const paper = {...record,course:"Analysis", title:"2024", original:{score:3,total:4},upsolved:{score:4,total:4}};
const check = {date:"2026-12-02",result:"correct",kind:"upsolve",help:"independent",note:"Proved."};

test("one original score, consistent marks and genuine review dates",()=>{
  assert.equal(validateRecord(record,paper.original),record);
  for (const bad of [{score:1.5},{part:"1(b)"},{issue:undefined},{help:"assumed"},{reviews:[{...check,date:"2026-11-31"}]},{reviews:[{...check,date:"2026-11-30"}]}])
    assert.throws(()=>validateRecord({...record,parts:[{...part,...bad},good]},paper.original));
});
test("upsolved totals, hints and same-day success cannot establish retention",()=>{
  const state = (...reviews)=>progress({...part,date:record.date,reviews}).state;
  const later = {...check,kind:"retest",date:"2026-12-09"};
  assert.equal(state(),"Revisit");
  assert.equal(state({...check,help:"hint"}),"Assisted");
  assert.equal(state({...check,help:"unknown"}),"Recheck");
  assert.equal(state(check,{...later,date:check.date}),"Independent");
  assert.equal(state(check,later),"Retained");
  assert.equal(state(check,later,{...later,result:"miss"}),"Revisit");
});
test("topic recurrence counts papers, keeps courses apart and keeps raw evidence out of the brief",()=>{
  const first = {...paper,parts:[part,{...part,part:"2",hypothesis:"private guess"},good]};
  const data = profile([first,{...paper,title:"2025"},{...paper,course:"Calculus"}],"2026-12-03","Analysis");
  assert.equal(data.papers.length,2);
  assert.equal(data.gaps[0].misses,2);
  assert.equal(data.strengths[0].full,2);
  assert.equal(data.next.length,1);
  assert.equal(data.next[0].state,"Revisit");
  assert.doesNotMatch(paperBrief(data),/Calculus|private guess|Incomplete proof/);
});
test("archive retains scores but drops stale evidence, and omits unmarked papers",t=>{
  const root=mkdtempSync(path.join(tmpdir(),"practice-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const dir=path.join(root,"PPQs","Analysis","2024");
  mkdirSync(dir,{recursive:true});
  const write=(name,text)=>writeFileSync(path.join(dir,name),text);
  write("Learning.json",JSON.stringify(record));
  assert.equal(readArchive(root).length,0);
  write("Marking.md","Mark: 3/4");
  write("Upsolved.txt","Mark: 4/4");
  write("Transcript.typ","Original");
  const [item] = readArchive(root);
  assert.equal(item.parts.length,2);
  assert.equal(item.original.score,3);
  assert.equal(item.upsolved.score,4);
  assert.ok(item.transcript);
  write("Marking.typ","Mark: 2/4");
  assert.equal(readArchive(root)[0].parts.length,0);
  assert.match(readArchive(root)[0].warning,/breakdown/);
  write("Learning.json","{");
  assert.match(readArchive(root)[0].warning,/Invalid/);
});

test("links preserve part labels and avoid duplicate headings and arbitrary markup",async()=>{
  const {indexTranscript,partAnchor}=await import("../src/lib/learner/transcript.ts");
  const heading="<h4>1(a) [p. 2]</h4>";
  const {body,links}=indexTranscript(heading+heading+'<h4>2(b) <a class="script-page" href="/files/open/foo#page=3">Script p. 3</a></h4><h4>bad" [p. 1]</h4>');
  assert.deepEqual([...links.keys()],[partAnchor("1(a)"),partAnchor("2(b)")]);
  assert.equal(body.match(/<h4 id=/g).length,2);
});
test("mixed practice rotates courses, keeps subtotals out, and preserves their marks",()=>{
  const subtotal={...good,subtotal:true,topic:"Remaining"};
  const results=profile([{...paper,parts:[part,subtotal]},{...paper,course:"Calculus"}],"2026-12-03");
  assert.equal(results.next.length,2);
  assert.equal(results.strengths.length,1);
  assert.equal(results.entries.length,4);
});
