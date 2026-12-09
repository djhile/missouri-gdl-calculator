"""Create a static deployment artifact and a host-neutral security-header manifest."""
from pathlib import Path
import base64,hashlib,json,re
root=Path(__file__).resolve().parent.parent
app=root/'Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html'
html=app.read_text(encoding='utf-8'); scripts=re.findall(r'<script>(.*?)</script>',html,re.S)
assert len(scripts)==2,'Review script tags and CSP before building'
hashes=['\'sha256-'+base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()+'\'' for s in scripts]
headers={'Content-Security-Policy':"default-src 'none'; script-src "+' '.join(hashes)+"; style-src 'unsafe-inline'; img-src data:; font-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()','Cache-Control':'no-cache'}
out=root/'deployment';out.mkdir(exist_ok=True)
(out/'index.html').write_bytes(app.read_bytes());(out/'security-headers.json').write_text(json.dumps(headers,indent=2)+'\n');(out/'_headers').write_text('/*\n'+''.join(f'  {k}: {v}\n' for k,v in headers.items()));
print('Static deployment generated with two exact script hashes.')
