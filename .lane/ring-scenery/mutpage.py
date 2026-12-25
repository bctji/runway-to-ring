# mutpage.py: a promise about the picture, broken in a copy, built, and its test run there: mutpage.py <src file> <from> <to> <test file> [name of the test]
import sys, subprocess, shutil, os
S='/SCRATCH'; R='/home/user/a32x-cbt'; W=f'{S}/mutp'
f,a,b,t=sys.argv[1:5]; name=sys.argv[5] if len(sys.argv)>5 else None
os.makedirs(f'{W}/flight/orbit',exist_ok=True); os.makedirs(f'{W}/flight/web',exist_ok=True)
subprocess.run(['rsync','-a','--delete','--exclude','node_modules',f'{R}/flight/orbit/web/',f'{W}/flight/orbit/web/'],check=True) if shutil.which('rsync') else (shutil.rmtree(f'{W}/flight/orbit/web',ignore_errors=True), shutil.copytree(f'{R}/flight/orbit/web',f'{W}/flight/orbit/web',symlinks=True))
for x in ['LICENSE','README.md','core','NOTICE.md','tools','CMakeLists.txt']:
    q=f'{W}/flight/orbit/{x}'
    if not os.path.exists(q) and os.path.exists(f'{R}/flight/orbit/{x}'): os.symlink(f'{R}/flight/orbit/{x}',q)
for x in os.listdir(f'{R}/flight/web'):
    q=f'{W}/flight/web/{x}'
    if not os.path.exists(q): os.symlink(f'{R}/flight/web/{x}',q)
p=f'{W}/flight/orbit/web/src/{f}'; s=open(p).read()
if a not in s: print('NOTHING TO BREAK:',a[:60]); sys.exit(1)
open(p,'w').write(s.replace(a,b))
B=f'{R}/flight/orbit/build-wasm'
r=subprocess.run(['node','web/tools/build.mjs','--core',f'{B}/orbit_core.js','--core-js',f'{B}/orbit_core_plain.js'],cwd=f'{W}/flight/orbit',capture_output=True,text=True)
if r.returncode: print('BUILD FAILED',r.stderr[-400:]); sys.exit(1)
env=dict(os.environ,NODE_PATH=subprocess.run(['npm','root','-g'],capture_output=True,text=True).stdout.strip())
cmd=['node','--test']+(['--test-name-pattern',name] if name else [])+[f'{W}/flight/orbit/web/test/{t}']
o=subprocess.run(cmd,capture_output=True,text=True,env=env).stdout
bad=[l for l in o.splitlines() if l.startswith('not ok') or l.strip().startswith('error:')]
print('caught:' if bad else 'MISSED:', a[:50],'->',b[:50]); print('\n'.join('   '+x[:220] for x in bad))
