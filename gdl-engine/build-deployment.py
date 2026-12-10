"""Create a static deployment artifact and a host-neutral security-header manifest."""
from pathlib import Path
import base64,hashlib,json,os,re
root=Path(__file__).resolve().parent.parent
app=root/'Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html'
html=app.read_text(encoding='utf-8'); scripts=re.findall(r'<script>(.*?)</script>',html,re.S)
assert len(scripts)==2,'Review script tags and CSP before building'
hashes=['\'sha256-'+base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()+'\'' for s in scripts]
headers={'Content-Security-Policy':"default-src 'none'; script-src "+' '.join(hashes)+"; style-src 'unsafe-inline'; img-src data:; font-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()','Cache-Control':'no-cache'}
# Pages does not read custom response-header manifests. Enforce the supported
# CSP directives in the document, before any style or script is evaluated.
meta_policy = headers['Content-Security-Policy'].replace("; frame-ancestors 'none'", '')
meta = f'<meta http-equiv="Content-Security-Policy" content="{meta_policy}">\n<meta name="referrer" content="no-referrer">'
commit = os.environ.get('GITHUB_SHA')
if commit:
    if not re.fullmatch(r'[0-9a-f]{40}', commit):
        raise ValueError('Invalid GitHub build commit')
    meta += f'\n<meta name="gdl-build-commit" content="{commit}">'
assert html.count('<head>') == 1, 'Review document head before building'
out=root/'deployment';out.mkdir(exist_ok=True)
(out/'index.html').write_bytes(html.replace('<head>', '<head>\n'+meta, 1).encode('utf-8'))
(out/'security-headers.json').write_bytes((json.dumps(headers,indent=2)+'\n').encode('utf-8'))
(out/'_headers').write_bytes(('/*\n'+''.join(f'  {k}: {v}\n' for k,v in headers.items())).encode('utf-8'))
print('Static deployment generated with two exact script hashes.')
