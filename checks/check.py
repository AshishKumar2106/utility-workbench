from pathlib import Path
import json, re, subprocess
root=Path(__file__).resolve().parents[1]
index=(root/'index.html').read_text()
links=re.findall(r'href="(apps/[a-z0-9/-]+/index\.html)"',index)
assert len(set(links))==len(links)==30, "catalog links"
for link in links:
    assert (root/link).is_file(), link
tests=sorted(p for p in (root/'apps').glob('*/*') if p.is_file() and 'test' in p.name and p.suffix in {'.mjs','.cjs'})
assert len(tests)==5, f"expected one test file per group, found {len(tests)}"
subprocess.run(['node','--test',*[str(p) for p in tests]],check=True)
print('Catalog verified: 30 distinct routes, 5 test files.')
