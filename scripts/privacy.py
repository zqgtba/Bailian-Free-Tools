"""Fail closed without printing file contents or matched values."""
import json, re, subprocess, sys, zipfile, hashlib
from pathlib import Path, PurePosixPath

# Reviewed literal field names, key parser header and generic workspace routes
# in official CLI chunks. Never allow different bytes under the same filename.
known=json.loads(Path(__file__).with_name('upstream-patterns.json').read_text())
private = re.compile(r'(?i)^(?:(?:last|seed|sessions|exhausted|settings|credentials|history)\.json|bailian\.bin|profile|ebwebview|.*\.webview2|\.env.*|\.qwen|cookies.*|login data.*|local state|interval\.txt|.*\.(?:log|tmp|db|sqlite|jsonl|pdb|bak|pem|key|dmp))$')
rules = {
 'credential':rb'(?<![A-Za-z0-9_-])(?:sk-(?:ws-|sp-)?[a-zA-Z0-9]{20,}|LTAI[a-zA-Z0-9]{12,}|gh[pousr]_[a-zA-Z0-9]{25,}|github_pat_[a-zA-Z0-9_]{32,}|AKIA[A-Z0-9]{16})',
 'private key':rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----',
 'local path':rb'(?i)[a-z]:[\\/]+Users[\\/]+(?!Public\b|Default\b)[^\\/\s]+[\\/]|[a-z]:[\\/]+Software[\\/]+\xe9\x98\xbf|/work[s]pace/|/home/agen[t]/',
 'credential field':rb'''(?i)(?:accessKey(?:Id|Secret)|api[_-]?key|cookie|authorization|accountId|userId)["']?\s*[:=]\s*["'][a-z0-9+/=_;.-]{14,}["']''',
 'snapshot':rb'''"rows"\s*:\s*\[\s*\[\s*"|"(?:seed|time)"\s*:\s*(?:true|"20\d\d-\d\d-\d\d )''',
}
compiled={k:re.compile(v) for k,v in rules.items()}
def require(ok,what):
 if not ok: raise RuntimeError(what)
def inspect(name,data):
 parts=PurePosixPath(name.replace('\\','/')).parts
 require(parts and '..' not in parts and not any(private.fullmatch(p) for p in parts),'private filename')
 require(not name.lower().endswith(('.tgz','.zip','.7z','.rar')),'nested archive')
 if name.endswith('.ico'):
  require(hashlib.sha256(data).hexdigest()=='808e50f665bf64a79eb99d7b08876bb5b7649bcf87f15540154ae0ea9ee51147','unreviewed icon')
 # Inspect embedded resources and UTF-16 strings in local .NET executables.
 targets=[data]
 if name.lower().endswith('.exe') and parts[-1] not in ('node.exe','rg.exe'):
  targets.append(data.replace(b'\0',b''))
  require(b's\x00e\x00e\x00d\x00.\x00j\x00s\x00o\x00n' not in data,'seed reference')
 for content in targets:
  for label,pattern in compiled.items():
   if pattern.search(content):
    digest,labels=known.get(name,('',[]))
    require(label in labels and hashlib.sha256(data).hexdigest()==digest,'privacy check: '+label+' in '+name)
def source(staged=False):
 files=subprocess.check_output(['git','ls-files','-z']).decode().strip('\0').split('\0')
 for name in files:
  require(not Path(name).is_symlink() and not name.endswith(('.exe','.dll','.bin')),'unexpected binary/link')
  inspect(name,subprocess.check_output(['git','show',':'+name]) if staged else Path(name).read_bytes())
 print('checked',len(files),'index blobs' if staged else 'source files')
def tree(root):
 manifest={}
 for p in sorted(root.rglob('*')):
  require(not p.is_symlink(),'symlink')
  if not p.is_file(): continue
  name=p.relative_to(root).as_posix()
  data=p.read_bytes()
  inspect(name,data)
  manifest[name]=hashlib.sha256(data).digest()
 return manifest
def archive(path,expected):
 with zipfile.ZipFile(path) as z:
  require(sorted(z.namelist())==sorted(expected),'archive manifest mismatch')
  for name in z.namelist():
   data=z.read(name)
   inspect(name,data)
   require(hashlib.sha256(data).digest()==expected[name],'archive content mismatch')
 print('verified',path.name,len(expected),'files')
if __name__=='__main__': source('--staged' in sys.argv)
