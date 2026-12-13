"""Build the static catalog and verify source layout. No dependencies."""
from pathlib import Path
import argparse, json, html, re, shutil
parser=argparse.ArgumentParser()
parser.add_argument("groups",type=Path)
parser.add_argument("output",type=Path)
args=parser.parse_args()
labels={"creator":"Creator","office":"Office","study":"Study","dev":"Developer","daily":"Everyday"}
groups=[]; seen=set(); output=args.output
output.mkdir(parents=True,exist_ok=True)
for group,label in labels.items():
    src=args.groups/group
    data=json.loads((src/"PROJECTS.json").read_text())
    assert len(data)==6,(group,len(data))
    cards=[]
    for app in data:
        slug=app["slug"]
        assert re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*",slug) and slug not in seen,slug
        seen.add(slug)
        page=src/slug/"index.html"
        content=page.read_text()
        assert re.search(r"<meta[^>]+viewport",content,re.I) and re.search(r"<h1[\s>]",content,re.I),page
        assert not re.search(r"<(?:script|iframe|img|link)[^>]+(?:src|href)\s*=\s*['\"](?:https?://|//)",content,re.I),page
        dst=output/"apps"/group/slug/"index.html"
        dst.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(page,dst)
        cards.append((slug,app["title"],app["description"]))
    groups.append((group,label,cards))
def esc(s):
    return html.escape(s,quote=True)
sections=[]
nav=['<button type="button" data-filter="all" aria-pressed="true">All tools</button>']
for group,label,cards in groups:
    nav.append(f'<button type="button" data-filter="{group}" aria-pressed="false">{label}</button>')
    links=''.join(f'<li><a class="card" href="apps/{group}/{slug}/index.html"><span class="tag">{label}</span><strong>{esc(title)}</strong><span>{esc(desc)}</span><span class="action">Open tool <b aria-hidden="true">↗</b></span></a></li>' for slug,title,desc in cards)
    sections.append(f'<section data-group="{group}" aria-labelledby="{group}"><h2 id="{group}">{label}</h2><ul>{links}</ul></section>')
template=(Path(__file__).resolve().parent/"catalog.template.html").read_text()
for k,v in {'$COUNT':str(len(seen)), '$FILTERS':'\n'.join(nav), '$SECTIONS':'\n'.join(sections)}.items():
    template=template.replace(k,v)
if not all((output/"apps"/g/s/"index.html").is_file() for g,l,c in groups for s,_,_ in c): raise ValueError("broken catalog link")
(output/"index.html").write_text(template)
readme=["# Utility Workbench","","30 independent browser apps in one catalog. No API keys, accounts, package installation, or backend.","",
"## Run locally","","From the repo root:","","```sh","python3 -m http.server 8000","```","","Open `http://localhost:8000`. You can also open any individual `apps/<group>/<tool>/index.html` directly. A local server is best for clipboard and storage support.","",
"Tool inputs are processed in the browser. Some tools save data in browser storage; use their export or clear controls where available. Sample records are synthetic. This is not a shared, synced workspace.","","## Included apps",""]
for g,l,c in groups:
    readme.extend([f"### {l}",""]+[f"- [{t}](apps/{g}/{s}/index.html) — {d}" for s,t,d in c]+[""])
readme.extend(["## Verification","","Run `python3 checks/check.py` to verify the catalog and the included Node tests. Node.js and Python 3 are required only for testing.",""])
(output/"README.md").write_text("\n".join(readme))
print(f"Built catalog with {len(seen)} apps in {len(groups)} groups.")
