"""Build portable x64 packages using only declared inputs."""
import hashlib, json, os, shutil, subprocess, sys, tarfile, tempfile, zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from privacy import tree, archive, require, inspect

root=Path(__file__).resolve().parents[1]
os.chdir(root)
cache=root/'.build'
out=root/'dist'
cache.mkdir(exist_ok=True)
out.mkdir(exist_ok=True)
work=Path(tempfile.mkdtemp(dir=cache))
windows=os.name=='nt'
target=sys.argv[1]
gui=sys.argv[2].lower()=='true'
version='v'+json.loads(Path('package.json').read_text())['version']
monitor=Path('apps/bailian-quota-monitor')
qwen=Path('apps/qwen-code-free')
def run(*args,cwd=root,timeout=240):
 subprocess.run([str(a) for a in args],cwd=cwd,timeout=timeout,check=True)
def verified(name,digest):
 p=cache/name
 require(hashlib.sha256(p.read_bytes()).hexdigest()==digest,'dependency SHA256 mismatch')
 return p
def copy(src,dest):
 dest.parent.mkdir(parents=True,exist_ok=True)
 shutil.copyfile(src,dest)
sdk=work/'sdk'
with zipfile.ZipFile(verified('sdk.zip','911a472128c82ac8baa0c486c23342cc9dd6e7dc50d754e676726642ca065c60')) as z:
 z.extractall(sdk)
with zipfile.ZipFile(verified('node.zip','e612af99f626ab415ea225af6bce5c971feb448cb5cae250bb1c3fa50c5f7d9f')) as z:
 z.extractall(work)
nodehome=work/'node-v24.22.3-win-x64'
node=nodehome/'node.exe' if windows else 'node'
if windows: os.environ['PATH']=str(nodehome)+os.pathsep+os.environ['PATH']
if target!='monitor':
 # Isolate npm ci from any existing workspace dependencies.
 for name in ('package.json','package-lock.json'): copy(Path(name),work/name)
 npm=[node,nodehome/'node_modules/npm/bin/npm-cli.js'] if windows else ['npm']
 run(*npm,'ci','--ignore-scripts','--no-audit','--no-fund',cwd=work)
modules=work/'node_modules'
def compile_app(app,dest,trial=False):
 src=app/'src'
 refs=['System','System.Core','System.Web.Extensions','System.Windows.Forms','System.Drawing','System.Security']
 if windows:
  csc=[Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe']
  opts=['/r:'+r+'.dll' for r in refs]
 else:
  csc=['dotnet',os.environ['ROSLYN_CSC']]
  opts=['/nostdlib','/deterministic']+['/r:'+str(Path(os.environ['NET48_REF'])/(r+'.dll')) for r in ['mscorlib']+refs]
 opts+=['/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001','/win32icon:'+str(src/'app.ico'),'/out:'+str(dest)]
 resources={'loader':sdk/'runtimes/win-x64/native/WebView2Loader.dll','reader':src/'read.js','units':src/'units.json'}
 for component in ('Core','WinForms'):
  dll='Microsoft.Web.WebView2.'+component+'.dll'
  resources[dll]=sdk/'lib/net462'/dll
  opts.append('/r:'+str(resources[dll]))
 if app==monitor:
  resources.update(ui=src/'ui.html',LICENSE=sdk/'LICENSE.txt',NOTICE=sdk/'NOTICE.txt')
  if trial:
   opts.append('/define:TEST')
   reader=work/'testread.js'
   js=(src/'read.js').read_text(encoding='utf-8')
   reader.write_text(js.replace("if(location.origin","if(location.href!=='about:blank' && (location.origin").replace("free-quota')return null;","free-quota'))return null;"),encoding='utf-8')
   resources.update(reader=reader,mock=app/'tests/mock.html',check=app/'tests/check.js')
 else:
  ui=(src/'layout.html').read_text(encoding='utf-8')
  for token,file in [('/*CSS*/','chat.css'),('<!--CHAT-->','chat.html'),('/*APP*/','chat.js')]:
   ui=ui.replace(token,(src/file).read_text(encoding='utf-8'))
  (work/'combined.html').write_text(ui,encoding='utf-8')
  resources.update(ui=work/'combined.html',marked=modules/'marked/lib/marked.umd.js',purify=modules/'dompurify/dist/purify.min.js')
 for key,path in resources.items():
  inspect(path.name,path.read_bytes())
  opts.append('/resource:'+str(path)+','+key)
 run(*csc,*opts,*sorted(src.glob('*.cs')))
 data=dest.read_bytes()
 require(data[:2]==b'MZ' and data[int.from_bytes(data[60:64],'little')+4:][:2]==b'\x64\x86','invalid x64 PE')
 for path in resources.values(): require(path.read_bytes() in data,'missing embedded resource')
def engine(runtime):
 tgz=verified('engine.tgz','7bb681c43d560d0ecd4199c4135db595448a90ba20540ed4fb4413966006daa5')
 with tarfile.open(tgz) as t:
  for member in t:
   name=member.name.removeprefix('package/')
   if not member.isfile() or not (name.startswith(('chunks/','locales/','vendor/ripgrep/x64-win32/','generated-ui/')) or name in ('package.json','LICENSE','vendor/ripgrep/COPYING') or ('/' not in name and name.endswith('.js'))):continue
   require('..' not in Path(name).parts and not Path(name).is_absolute(),'bad package path')
   dest=runtime/'engine'/name
   dest.parent.mkdir(parents=True,exist_ok=True)
   dest.write_bytes(t.extractfile(member).read())
 for file in ('router.mjs','bridge.mjs'): copy(qwen/'src'/file,runtime/'src'/file)
 # Resolve the locked dependencies even in a source checkout with no node_modules.
 shutil.copytree(qwen/'src',work/'sdk-input',ignore=shutil.ignore_patterns('*.ico','*.cs','*.html','*.css'))
 run(node,'--input-type=module','-e',"""import {build} from 'esbuild';
 await build({entryPoints:['sdk-input/sdk.ts'],bundle:true,platform:'node',format:'esm',outfile:process.argv[1],legalComments:'eof'});""",runtime/'sdk.mjs',cwd=work)
 test=work/'integration'
 test.mkdir()
 for file in ['router.test.mjs','smoke.mjs']:
  copy(qwen/'tests'/file,test/file)
 # Run tests outside the package. Never collect test profiles in the portable directory.
 for file in test.glob('*.mjs'):
  file.write_text(file.read_text(encoding='utf-8').replace('../src/',(runtime/'src').as_uri()+'/'),encoding='utf-8')
 run(node,'--test',test/'router.test.mjs',cwd=test)
 run(node,test/'smoke.mjs',cwd=test,timeout=85)
def package(app,title,exe):
 dest=work/title
 dest.mkdir()
 lic=dest/'licenses'
 for name in ['LICENSE','THIRD_PARTY_NOTICES.md','CHANGELOG.md','SECURITY.md']: copy(Path(name),dest/name)
 for name in ['LICENSE','NOTICE']:copy(sdk/(name+'.txt'),lic/('WebView2-'+name+'.txt'))
 copy(app/'README.md',dest/'使用说明.md')
 for name in ['architecture','configuration','installation','model-routing','verification']:
  copy(Path('docs')/(name+'.md'),dest/'docs'/(name+'.md'))
 if app==qwen:
  runtime=dest/'runtime'
  copy(nodehome/'node.exe',runtime/'node.exe')
  copy(nodehome/'LICENSE',lic/'Node.txt')
  for name in ['CLI-NOTICES.txt','PCRE2.md','ripgrep-MIT.txt']:copy(Path('licenses')/name,lic/name)
  for name in ['dompurify','marked','zod']:copy(modules/name/'LICENSE',lic/(name+'.txt'))
  engine(runtime)
 else:
  run(node,'--test',app/'tests/reader.test.mjs')
  compile_app(app,work/'trial.exe',True)
  if gui:
   run(work/'trial.exe',cwd=work,timeout=90)
   result=(work/'trial/test.txt').read_text(encoding='utf-8-sig')
   count,raw=result.split(' ',1)
   data=json.loads(raw)
   require(count=='15' and data[:8]==[15,'12','0','0','1','3',1,3],'mock category failure')
   require('demo-12' in data[8] and data[9:]==['2027-01-01','2027-01-01'],'mock search/date failure')
 compile_app(app,dest/exe)
 manifest=tree(dest)
 path=out/(title+'-'+version+'-Windows-x64.zip')
 with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for name in manifest: z.write(dest/name,name)
 archive(path,manifest)
 if gui:
  unpack=work/('unpacked-'+title)
  with zipfile.ZipFile(path) as z:z.extractall(unpack)
  run(unpack/exe,'--self-test',cwd=unpack,timeout=75)
  copy(unpack/'preview.png',out/(title+'.png'))
 return hashlib.sha256(path.read_bytes()).hexdigest()+'  '+path.name+'\n'
sums=''
if target!='qwen':sums+=package(monitor,'Bailian-Quota-Monitor','百炼额度助手.exe')
if target!='monitor':sums+=package(qwen,'Qwen-Code-Free','Qwen Code Free.exe')
(out/'SHA256SUMS.txt').write_bytes(sums.encode())
print(sums)
