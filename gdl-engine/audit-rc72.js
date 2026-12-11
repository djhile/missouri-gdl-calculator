/* RC7.2 read-only audit. Run with TZ=America/Chicago node audit-rc72.js. */
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), crypto=require('node:crypto');
const {buildEligibility}=require('./gdl-engine-v2');
const {licensingAnniversary,addDays,ageAt,lookbackEligibilityDate}=require('./gdl-engine');
const bundle=fs.readFileSync(path.join(__dirname,'gdl-engine-v2.browser.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'..','Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html'),'utf8');
const ctx={window:{},Date,Set,Map,Object,Array,String,Number,Boolean,Math};vm.runInNewContext(bundle,ctx);
const browser=ctx.window.MissouriGDLEngineV2;
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const date=s=>new Date(s+'T00:00:00');
const iso=d=>`${d.getFullYear().toString().padStart(4,'0')}-${(d.getMonth()+1).toString().padStart(2,'0')}-${d.getDate().toString().padStart(2,'0')}`;
const base={dob:'2006-06-23',asof:'2026-12-08',credential:'None',status:'none',trafficHistory:'No',alcoholHistory:'No'};
const cases=[];
const summary=r=>({valid:r.canCalculate,errors:r.validation.errors,stages:Object.fromEntries(['permit','intermediate','full'].map(k=>[k,{state:r[k].state,date:r[k].dateISO||null,name:r[k].name}])),next:r.next&&{name:r.next.name,date:r.next.dateISO,state:r.next.state},retesting:r.baseline?.retestingRequired,ageAtBase:r.baseline?.ageAtBase});
function probe(id,description,input,expected,verify,classification='defect',extra=r=>({})){const result=buildEligibility(input);let ok=verify(result);cases.push({id,description,classification,expected,pass:ok,input,actual:summary(result),detail:extra(result)});return result;}
const reapplication={...base,credential:'Nondriver ID',credentialIssue:'2026-07-17',credentialExpiry:'2029-07-17',priorHeld:'Yes',priorCredentialType:'Full License',priorCredentialIssue:'2025-07-11',priorLicenseExpiry:'2027-06-23',trafficHistory: 'Yes', trafficClassification: 'nonalcoholic',trafficDate:'2026-09-13'};
const intermediate={...base,dob:'2008-10-05',credential:'Intermediate License',credentialIssue:'2024-10-05',credentialExpiry:'2026-10-05',trafficHistory: 'Yes', trafficClassification: 'nonalcoholic',trafficDate:'2026-09-13'};
const full={...base,credential:'Full License',credentialIssue:'2025-07-11',credentialExpiry:'2027-06-23',trafficHistory: 'Yes', trafficClassification: 'nonalcoholic',trafficDate:'2026-09-13'};
const permit={...base,dob:'2010-01-01',credential:'Instruction Permit',credentialIssue:'2026-01-01',credentialExpiry:'2027-01-01',hours40:'Yes',night10:'Yes'};
probe('P01','reapplication: former Full License, Nondriver ID, traffic conviction',reapplication,'Intermediate future 2027-03-14; Full 2027-06-23; retest required',r=>r.intermediate.state==='future'&&r.intermediate.dateISO==='2027-03-14'&&r.full.dateISO==='2027-06-23'&&r.baseline.retestingRequired,'regression');
probe('P02','reapplication-equivalent nonchemical revocation',{...full,status:'revoked',chemicalRefusal:'No',restoreDate:'2027-01-01'},'Intermediate 2027-03-14; Full 2027-06-23',r=>r.intermediate.dateISO==='2027-03-14'&&r.full.dateISO==='2027-06-23','regression');
probe('P03','Prior Intermediate expired less than 184 days, recent traffic',{...intermediate},'Renew Intermediate without a new issuance lookback if otherwise eligible (DOR FAQ; verify expired renewal scope)',r=>r.intermediate.dateISO==='2026-12-08','policy-review');
probe('P04','Suspended unexpired Intermediate, reinstatement before six-month lookback',{...intermediate,credentialExpiry:'2027-10-05',status:'suspended',restoreDate:'2027-01-01'},'Restoration path distinct from new issuance; confirm return at reinstatement',r=>r.intermediate.dateISO==='2027-01-01','policy-review');
probe('P05','Chemical revocation, unexpired Intermediate, independent traffic event',{...intermediate,credentialExpiry:'2028-10-05',status:'revoked',chemicalRefusal:'Yes',restoreDate:'2027-01-01'},'No automatic retest; confirm restoration date rather than new-issuance lookback',r=>r.intermediate.dateISO==='2027-01-01','policy-review');
probe('P06','Suspended unexpired Full License, recent traffic',{...full,status:'suspended',restoreDate:'2027-01-01'},'Confirm existing Full License can be returned at reinstatement',r=>r.full.dateISO==='2027-01-01','policy-review');
probe('P07','Current Intermediate, conviction after issuance',{...intermediate,credentialExpiry:'2027-10-05'},'Current credential must not present new-issuance lookback as a controlling outstanding requirement',r=>r.intermediate.state==='current'&&!r.intermediate.requirements.some(q=>q.id==='INTERMEDIATE-TRAFFIC-LOOKBACK'&&q.isControlling),'defect',r=>({lookback:r.intermediate.requirements.find(q=>q.id==='INTERMEDIATE-TRAFFIC-LOOKBACK')}));
probe('P08','Current Full License, conviction after issuance',full,'Current credential must not present Full issuance lookback as controlling',r=>r.full.state==='current'&&!r.full.requirements.some(q=>q.id==='FULL-TRAFFIC-LOOKBACK'&&q.isControlling),'defect',r=>({lookback:r.full.requirements.find(q=>q.id==='FULL-TRAFFIC-LOOKBACK')}));
probe('P09','Underage at historical Intermediate issue date',{...intermediate,dob:'2010-10-05',credentialIssue:'2025-10-05',credentialExpiry:'2027-10-05'},'Reject impossible Missouri Intermediate issue before age 16',r=>!r.canCalculate);
probe('P10','Historical Full License before birth',{...full,credentialIssue:'2005-01-01'},'Reject issuance before DOB',r=>!r.canCalculate);
probe('P11','Nondriver ID dated before purported previous Full License',{...reapplication,priorCredentialIssue:'2026-08-01'},'Reject inconsistent previous driver license date (confirm permissible permit coexistence separately)',r=>!r.canCalculate);
probe('P12','Future conviction despite question saying past 12 months',{...reapplication,status:'suspended',restoreDate:'2027-06-01',trafficDate:'2027-01-01'},'Reject future reported conviction in historical questionnaire',r=>!r.canCalculate);
probe('P13','Traffic history Yes, event more than 12 months ago',{...reapplication,trafficDate:'2025-12-01'},'Require correction or clear explanation that record is outside lookback',r=>!r.canCalculate);
probe('P14','First-time applicant shortly before age 18',{...base,dob:'2009-01-01'},'Do not present an Intermediate stage after earlier direct Full License date as a required next milestone',r=>r.intermediate.state==='not-applicable'||r.intermediate.dateISO<=r.full.dateISO,'path-design');
probe('P15','First-time applicant age 20, both lookbacks clear before projected 182-day permit gate',{...base,dob:'2006-06-23',trafficHistory: 'Yes', trafficClassification: 'nonalcoholic',trafficDate:'2026-01-01'},'Intermediate should be identified as unnecessary if direct Full License becomes eligible first',r=>r.intermediate.state==='not-applicable'||r.intermediate.dateISO<=r.full.dateISO,'path-design');
probe('P16','Near age 18 with permit and completed hours, eligible for Intermediate now',{...permit,dob:'2009-01-01'},'Potential early graduation conditional on actual Intermediate issuance before age-18 date; assess if this should be offered',r=>r.full.dateISO==='2026-12-08','policy-review');
probe('P17','Prior Intermediate expired; applicant in 30-day window',{...base,dob:'2009-01-01',credential:'Intermediate License',credentialIssue:'2025-01-01',credentialExpiry:'2026-12-01'},'Do not treat historical Intermediate as currently valid for early graduation; show required renewal/reissuance condition',r=>r.full.dateISO==='2027-01-01'||r.full.state==='conditional','defect',r=>({reason:r.full.reason}));
probe('P18','Leap birthday age-21 threshold',{...base,dob:'2004-02-29',asof:'2025-02-28',alcoholHistory:'Yes',alcoholDate:'2024-11-02'},'Reported age 20 on February 28; independent age-21 issuance on March 1',r=>r.baseline.ageAtBase===20&&r.full.dateISO==='2025-03-01'&&r.full.name==='Full License (21+)','regression');
probe('P19','Reported active status after completed nonchemical reinstatement; old unexpired Full License remains most recent',full,'Input model must distinguish still-valid license from old invalid document awaiting mandatory retest',r=>r.full.state!=='current','missing-fact');
probe('P20','Suspended same-day reinstatement, still suspended',{...full,status:'suspended',restoreDate:'2026-12-08',trafficHistory:'No'},'Projection is conditional on actual reinstatement, not unqualified eligible',r=>r.next?.state!=='eligible');
probe('P21','Previously issued direct adult Full License may never have held permit',{...reapplication,priorCredentialIssue:'2025-07-11'},'Require evidence of completed permit stage rather than infer it from any Full License when retesting',r=>r.intermediate.requirements.find(q=>q.id==='INTERMEDIATE-PRIOR-PERMIT')?.status!=='met','missing-fact');
probe('P22','Nondriver ID prior Permit with expiration before day 182',{...permit,credential:'Nondriver ID',credentialIssue:'2026-04-01',credentialExpiry:'2029-04-01',priorHeld:'Yes',priorCredentialType:'Instruction Permit',priorCredentialIssue:'2026-01-01',priorLicenseExpiry:'2026-04-01'},'Confirm how expired permit intervals count; cannot silently credit unverified continuous holding time',r=>r.intermediate.state==='conditional','policy-review');
probe('P23','Intermediate expiration on Saturday, within five-business-day grace period',{...base,dob:'2009-01-01',credential:'Intermediate License',credentialIssue:'2025-01-01',credentialExpiry:'2026-12-05'},'Recognize valid Intermediate grace period through eligible business days',r=>r.intermediate.state==='current');
probe('P24','New first-time applicant at age 21, no license',{...base,dob:'2005-12-08'},'Direct adult Full License with explicit first-time exams; no GDL gates',r=>r.full.requirements.some(q=>q.id==='FULL-ADULT-EXAMINATIONS')&&r.permit.state==='not-applicable','defect');
probe('P25','DST fall-back count: two calendar days from Oct 31 through Nov 2',{...permit,asof:'2026-10-31',trafficHistory: 'Yes', trafficClassification: 'nonalcoholic',trafficDate:'2026-05-01'},'Remaining calendar days=2 (not elapsed 24-hour intervals)',r=>r.intermediate.requirements.find(q=>q.id==='INTERMEDIATE-TRAFFIC-LOOKBACK')?.remaining===2,'defect',r=>({remaining:r.intermediate.requirements.find(q=>q.id==='INTERMEDIATE-TRAFFIC-LOOKBACK')?.remaining}));
probe('P26','184th day is Sunday, renewal on next working day',{...full,asof:'2026-12-07',credentialExpiry:'2026-06-05'},'No expiration-triggered retest on Monday Dec 7 under 12 CSR 10-24.190(3)',r=>!r.baseline.expiredBeyond184);
probe('P27','Renewed permit: original permit issued 2025-08-01, renewed 2026-08-01',{...permit,dob:'2010-06-14',credentialIssue:'2026-08-01',credentialExpiry:'2027-08-01'},'If continuous original permit holding is creditable, use original date rather than current print date; existing input cannot express this history',r=>r.intermediate.dateISO==='2026-12-08','missing-fact');
probe('P28','Nondriver ID obtained during chemical revocation, unexpired former Full License',{...reapplication,status:'revoked',chemicalRefusal:'Yes',restoreDate:'2027-01-01'},'Determine whether surrender allows return of existing license without new examination; do not assume every Nondriver ID forces retesting',r=>!r.baseline.retestingRequired,'policy-review');
probe('P29','Renewal/reapplication deadline crossed while waiting for projected Full License',{...intermediate,credentialExpiry:'2026-10-05'},'Reevaluate testing at actual projected application date if credential not renewed in meantime; identify conditional alternative paths',r=>r.full.requirements.some(q=>q.id==='REQUIRED-EXAMINATIONS'),'path-design');
probe('P30','Valid current permit alongside later-issued Nondriver ID',{...permit,credential:'Nondriver ID',credentialIssue:'2026-07-17',credentialExpiry:'2029-07-17',priorHeld:'Yes',priorCredentialType:'Instruction Permit',priorCredentialIssue:'2026-01-01',priorLicenseExpiry:'2027-01-01'},'Distinguish a permit still held alongside ID from former/canceled permit (same current input)',r=>r.permit.state==='current','missing-fact');
// Matrix: feasible dates for each history category. Synthetic combinations exercise
// consistency properties, not independently certified legal outcomes.
const matrix={tested:0,valid:0,invalid:0,throws:0,parityMismatches:0,presentationParityMismatches:0,issueBeforeBase:0,futureIntermediateAfterFull:0,currentWithControllingLookback:0,examples:{}};
const sample=(key,input,r)=>{if(!matrix.examples[key])matrix.examples[key]={input,result:summary(r)}};
const asof='2026-12-08';
for(const dob of ['2012-01-01','2012-02-29','2011-12-08','2010-12-08','2009-01-01','2008-12-08','2008-02-29','2007-06-14','2006-06-23','2005-12-09','2005-12-08','2004-06-14','2004-02-29']){
 const age=ageAt(date(dob),date(asof));
 const hist=[{credential:'None'},{credential:'Nondriver ID',credentialIssue:'2026-12-01',credentialExpiry:'2029-12-01',priorHeld:'No'}];
 for(const [type,min] of [['Instruction Permit',15],['Intermediate License',16],['Full License',18]]){
  if(age<min)continue;
  const issue=iso(licensingAnniversary(date(dob),min));
  for(const expiry of ['2027-12-08','2026-10-08','2026-06-06']){
   if(expiry<issue)continue;
   hist.push({credential:type,credentialIssue:issue,credentialExpiry:expiry});
   if(issue<='2026-12-01')hist.push({credential:'Nondriver ID',credentialIssue:'2026-12-01',credentialExpiry:'2029-12-01',priorHeld:'Yes',priorCredentialType:type,priorCredentialIssue:issue,priorLicenseExpiry:expiry});
  }
 }
 for(const h of hist)for(const status of ['none','suspended','revoked'])for(const restoreDate of status==='none'?[null]:[asof,'2027-03-14','2027-12-08'])for(const chemicalRefusal of status==='revoked'?['Yes','No']:[''])for(const trafficDate of [null,'2025-12-08','2026-06-08','2026-09-13'])for(const alcoholDate of [null,'2025-12-08','2026-11-02'])for(const hours of ['Yes','No']){
  const input={...base,dob,...h,status,restoreDate,chemicalRefusal,trafficHistory:trafficDate?'Yes':'No',trafficClassification:trafficDate?'nonalcoholic':'',trafficDate,alcoholHistory:alcoholDate?'Yes':'No',alcoholDate,hours40:hours,night10:hours};matrix.tested++;
  try{const r=buildEligibility(input),b=browser.buildEligibility(input);if(JSON.stringify(summary(r))!==JSON.stringify(summary(b))){matrix.parityMismatches++;sample('parityMismatches',input,r);}if(!r.canCalculate){matrix.invalid++;continue;}matrix.valid++;
   if(JSON.stringify(r.presentation)!==JSON.stringify(b.presentation)){
    matrix.presentationParityMismatches++;sample('presentationParityMismatches',input,r);
   }
   const bound=status==='none'?asof:restoreDate;
   if(['permit','intermediate','full'].some(k=>['eligible','future','conditional'].includes(r[k].state)&&r[k].dateISO<bound)){matrix.issueBeforeBase++;sample('issueBeforeBase',input,r);}
   if(['eligible','future','conditional'].includes(r.intermediate.state)&&r.full.dateISO&&r.intermediate.dateISO>r.full.dateISO){matrix.futureIntermediateAfterFull++;sample('futureIntermediateAfterFull',input,r);}
   if(['intermediate','full'].some(k=>r[k].state==='current'&&r[k].requirements.some(q=>q.id.includes('LOOKBACK')&&q.isControlling))){matrix.currentWithControllingLookback++;sample('currentWithControllingLookback',input,r);}
  }catch(e){matrix.throws++;if(!matrix.examples.throws)matrix.examples.throws={input,error:e.stack};}
 }
}
console.log(JSON.stringify({timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,htmlSHA256:sha(html),embeddedBundleMatches:html.includes(bundle),cases,matrix},null,2));
