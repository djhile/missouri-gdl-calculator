"""Independent calendar arithmetic oracle, tested against RC7.2 in three time zones."""
import datetime as dt, calendar, json, subprocess, os
start=dt.date(2000,1,1); end=dt.date(2040,12,31)
rows=[]
for n in range((end-start).days+1):
    d=start+dt.timedelta(days=n); vals=[]
    for months in (6,12):
        y,m=divmod(d.year*12+d.month-1+months,12);m+=1
        vals.append((dt.date(y,m,min(d.day,calendar.monthrange(y,m)[1]))+dt.timedelta(days=1)).isoformat())
    rows.append([d.isoformat(),*vals,(d+dt.timedelta(days=182)).isoformat(),(d+dt.timedelta(days=184)).isoformat()])
js='''const fs=require('node:fs');const {lookbackEligibilityDate,addDays}=require('./gdl-engine');const rows=JSON.parse(fs.readFileSync(0,'utf8'));const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');let failed=0,example=null;for(const [s,...expect] of rows){const d=new Date(s+'T00:00:00');const actual=[lookbackEligibilityDate(d,6),lookbackEligibilityDate(d,12),addDays(d,182),addDays(d,184)].map(iso);for(let i=0;i<4;i++)if(actual[i]!==expect[i]){failed++;example??={s,i,actual,expect};}}console.log(JSON.stringify({dates:rows.length,assertions:rows.length*4,failed,example}));'''
for zone in ('America/Chicago','UTC','America/Los_Angeles'):
    p=subprocess.run(['node','-e',js],input=json.dumps(rows),text=True,capture_output=True,check=True,env={**os.environ,'TZ':zone})
    print(zone,p.stdout.strip())
