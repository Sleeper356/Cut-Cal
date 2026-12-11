const crypto=require('crypto');
const {app,BrowserWindow,Menu,shell,ipcMain,dialog}=require('electron');
const path=require('path'),fs=require('fs'),os=require('os');
let win=null,pendingFile=null;
const orderArg=argv=>argv.find(a=>/\.cutcalc$/i.test(a)&&fs.existsSync(a));
function sendOrder(f){if(!f)return;try{const t=fs.readFileSync(f,'utf8');win.webContents.send('open-order',t)}catch(e){}}
function create(){
  const w=win=new BrowserWindow({width:1280,height:860,minWidth:360,minHeight:500,title:'CutPilot',icon:path.join(__dirname,'app','icon-512.png'),autoHideMenuBar:true,backgroundColor:'#ffffff',
    webPreferences:{contextIsolation:true,sandbox:true,preload:path.join(__dirname,'preload.js')}});
  w.loadFile(path.join(__dirname,'app','index.html'));
  w.webContents.on('did-finish-load',()=>{if(pendingFile){setTimeout(()=>sendOrder(pendingFile),300);pendingFile=null}});
  const ext=url=>/^(https?|mailto):/i.test(url);
  w.webContents.setWindowOpenHandler(({url})=>{if(ext(url))shell.openExternal(url);return{action:'deny'}});
  w.webContents.on('will-navigate',(e,url)=>{if(ext(url)){e.preventDefault();shell.openExternal(url)}});
}
// ---- Updates: newest GitHub release first, then the "Cut Calc Installer" folder on the Desktop ----
const UPD=(()=>{try{return JSON.parse(fs.readFileSync(path.join(__dirname,'update.json'),'utf8'))}catch(e){return{}}})();
const newer=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)>(y[i]||0)}return false};
const clean=v=>String(v||'').trim().replace(/^v/i,'');
async function fromGitHub(){
  if(!UPD.owner||!UPD.repo)return null;
  // 1) releases/latest.json in the repository (how Claude publishes updates)
  // downloads live in the public CutPilot repo; the old cut-cal repo is the fallback while it is still public
  for(const repo of [UPD.repo,UPD.fallbackRepo].filter(Boolean)){
  try{const r=await fetch(`https://raw.githubusercontent.com/${UPD.owner}/${repo}/main/releases/latest.json?t=${Date.now()}`,{headers:{'User-Agent':'CutCalc','Cache-Control':'no-cache'}});
    if(r.ok){const j=await r.json();if(j.version&&j.file)return{version:clean(j.version),url:`https://github.com/${UPD.owner}/${repo}/raw/main/releases/${encodeURIComponent(j.file)}`,size:j.size||0}}}catch(e){}}
  // 2) a GitHub release with an .exe attached
  const r=await fetch(`https://api.github.com/repos/${UPD.owner}/${UPD.repo}/releases/latest`,{headers:{'Accept':'application/vnd.github+json','User-Agent':'CutCalc'}});
  if(!r.ok)return null;
  const j=await r.json(),a=(j.assets||[]).find(x=>/\.exe$/i.test(x.name));
  return a?{version:clean(j.tag_name),url:a.browser_download_url,name:a.name,size:a.size}:null;
}
function findFolder(){
  const home=os.homedir(),c=[path.join(app.getPath('desktop'),'Cut Calc Installer'),path.join(home,'OneDrive','Desktop','Cut Calc Installer'),path.join(home,'Desktop','Cut Calc Installer')];
  return c.find(d=>fs.existsSync(path.join(d,'version.txt')));
}
function fromFolder(){const dir=findFolder();if(!dir)return null;return{version:clean(fs.readFileSync(path.join(dir,'version.txt'),'utf8')),dir}}
async function best(){
  let g=null;try{g=await fromGitHub()}catch(e){}
  const f=fromFolder();
  if(g&&f)return newer(f.version,g.version)?f:g;
  return g||f;
}
ipcMain.handle('update-check',async()=>{
  const cur=app.getVersion(),b=await best();
  if(!b)return{state:'none',current:cur};
  return{state:newer(b.version,cur)?'available':'latest',current:cur,latest:b.version};
});
ipcMain.handle('update-install',async(ev)=>{
  const b=await best();if(!b)return{ok:false,msg:'No update found.'};
  const v=b.version;let exe;
  if(b.url){
    exe=path.join(os.tmpdir(),`Cut Calc Setup ${v}.exe`);
    const r=await fetch(b.url,{headers:{'User-Agent':'CutCalc'}});if(!r.ok)return{ok:false,msg:'Download failed. Check the internet connection.'};
    const total=+r.headers.get('content-length')||b.size||0,out=fs.createWriteStream(exe),rd=r.body.getReader();let got=0,last=0;
    for(;;){const{done,value}=await rd.read();if(done)break;out.write(Buffer.from(value));got+=value.length;
      const pct=total?Math.floor(got*100/total):0;if(pct>=last+5){last=pct;ev.sender.send('update-progress',pct)}}
    await new Promise(res=>out.end(res));
  }else{
    exe=path.join(b.dir,`Cut Calc Setup ${v}.exe`);
    if(!fs.existsSync(exe)){
      const parts=[];for(let i=0;fs.existsSync(path.join(b.dir,'setup.part'+i));i++)parts.push(path.join(b.dir,'setup.part'+i));
      if(!parts.length)return{ok:false,msg:'No installer found in the update folder.'};
      exe=path.join(os.tmpdir(),`Cut Calc Setup ${v}.exe`);
      const out=fs.createWriteStream(exe);
      for(const p of parts){await new Promise((res,rej)=>{const r=fs.createReadStream(p);r.on('error',rej);r.on('end',res);r.pipe(out,{end:false})})}
      await new Promise(res=>out.end(res));
    }
  }
  const err=await shell.openPath(exe);
  if(err)return{ok:false,msg:'Could not start the installer: '+err};
  setTimeout(()=>app.quit(),800);
  return{ok:true,msg:`Installing version ${v}…`};
});
ipcMain.handle('app-version',()=>app.getVersion());
// ---- License keys (Full version) ----
// 1) CutPilot keys "CP1.<payload>.<signature>", signed with an Ed25519 key that is not in this repository; checked offline.
// 2) Payment-provider keys (Lemon Squeezy) once license.json has "lsStoreId": activated online, then remembered.
const LIC_PUB=crypto.createPublicKey('-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEA+dClfPMMBIA55l7kbGPRV/VwrCdmqslG1l1FjCxS2f8=\n-----END PUBLIC KEY-----\n');
const LIC_CFG=(()=>{try{return JSON.parse(fs.readFileSync(path.join(__dirname,'license.json'),'utf8'))}catch(e){return{}}})();
function verifyCP(key){const m=/^CP1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(String(key).trim());if(!m)return null;
  try{if(!crypto.verify(null,Buffer.from(m[1]),LIC_PUB,Buffer.from(m[2],'base64url')))return{ok:false,msg:'That key is not valid.'};
    const p=JSON.parse(Buffer.from(m[1],'base64url').toString('utf8'));
    if(p.x&&p.x*1000<Date.now())return{ok:false,msg:'That key has expired.'};
    return{ok:true,name:p.n||'',kind:p.k||'full',exp:p.x||0,src:'cp'}}catch(e){return{ok:false,msg:'That key is not valid.'}}}
async function activateLS(key){
  if(!LIC_CFG.lsStoreId)return{ok:false,msg:'That key is not valid.'};
  try{const r=await fetch('https://api.lemonsqueezy.com/v1/licenses/activate',{method:'POST',headers:{'Accept':'application/json','Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({license_key:String(key).trim(),instance_name:os.hostname()})});
    const j=await r.json();
    if(!j.activated)return{ok:false,msg:j.error||'That key could not be activated.'};
    if(String(j.meta&&j.meta.store_id)!==String(LIC_CFG.lsStoreId))return{ok:false,msg:'That key is for a different product.'};
    return{ok:true,name:(j.meta&&j.meta.customer_name)||'',kind:'full',exp:0,src:'ls',instance:j.instance&&j.instance.id}}
  catch(e){return{ok:false,msg:'Could not reach the license server. Check the internet connection.'}}}
ipcMain.handle('lic-verify',async(_e,key,recheck)=>{const c=verifyCP(key);if(c)return c;
  if(recheck)return{ok:true,src:'ls'}; // provider keys were checked when activated
  return activateLS(key)});
// The Outlook user's own email address, so a buyer's reply can come back to them
ipcMain.handle('outlook-me',async()=>{
  const ps="$ErrorActionPreference='Stop';$o=New-Object -ComObject Outlook.Application;$u=$o.Session.CurrentUser.AddressEntry;$x=$null;try{$x=$u.GetExchangeUser()}catch{};if($x -and $x.PrimarySmtpAddress){$x.PrimarySmtpAddress}else{$o.Session.Accounts.Item(1).SmtpAddress}";
  const enc=Buffer.from(ps,'utf16le').toString('base64');
  return await new Promise(res=>{require('child_process').execFile('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-EncodedCommand',enc],{windowsHide:true,timeout:30000},(err,out)=>{const m=String(out||'').match(/[^\s@]+@[^\s@]+\.[^\s@]+/);res(err||!m?'':m[0])})});
});
ipcMain.handle('save-file',async(_e,{name,content})=>{
  const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),name),filters:[{name:'CutPilot order',extensions:['cutcalc']}]});
  if(r.canceled||!r.filePath)return{ok:false};fs.writeFileSync(r.filePath,content,'utf8');return{ok:true,path:r.filePath}});
// ---- Email through Outlook (classic Outlook via COM), fall back to the default mail app ----
ipcMain.handle('email-outlook',async(_e,{to,subject,body,attach})=>{
  let att='';if(attach&&attach.content){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cutcalc-'));att=path.join(dir,String(attach.name||'Material order.cutcalc').replace(/[\\/:*?"<>|]+/g,' '));fs.writeFileSync(att,attach.content,'utf8')}
  const b64=v=>Buffer.from(String(v||''),'utf8').toString('base64');
  const ps=`$ErrorActionPreference='Stop'
$d=[Text.Encoding]::UTF8
$to=$d.GetString([Convert]::FromBase64String('${b64(to)}'))
$sub=$d.GetString([Convert]::FromBase64String('${b64(subject)}'))
$body=$d.GetString([Convert]::FromBase64String('${b64(body)}'))
$att=$d.GetString([Convert]::FromBase64String('${b64(att)}'))
$o=New-Object -ComObject Outlook.Application
$m=$o.CreateItem(0)
$m.To=$to;$m.Subject=$sub;$m.Body=$body
if($att){[void]$m.Attachments.Add($att)}
$m.Display()`;
  const enc=Buffer.from(ps,'utf16le').toString('base64');
  const ok=await new Promise(res=>{
    const {execFile}=require('child_process');
    execFile('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-EncodedCommand',enc],{windowsHide:true,timeout:60000},err=>res(!err));
  });
  if(ok)return{ok:true,via:'outlook'};
  const {execFile}=require('child_process');
  // 2) classic Outlook command line can attach a file even when COM is blocked: outlook.exe /c ipm.note /m "mailto" /a "file"
  const q=`mailto:${encodeURIComponent(to||'').replace(/%40/g,'@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const olk=(()=>{const pf=[process.env['ProgramFiles'],process.env['ProgramFiles(x86)']].filter(Boolean);
    for(const b of pf)for(const v of['root\\Office16','Office16','root\\Office15','Office15'])
      {const f=path.join(b,'Microsoft Office',v,'OUTLOOK.EXE');if(fs.existsSync(f))return f}return null})();
  if(olk&&att){const ok2=await new Promise(res=>{try{const c=execFile(olk,['/c','ipm.note','/m',q.length<1800?q:q.split('&body=')[0],'/a',att],{windowsHide:false});c.on('error',()=>res(false));setTimeout(()=>res(true),1500)}catch(e){res(false)}});
    if(ok2)return{ok:true,via:'outlook-cmd'}}
  // 3) default mail app (new Outlook, Mail...): mailto can't attach, so save the order file where it is easy to drag into the email
  let saved='';if(att){try{const dir=app.getPath('desktop');saved=path.join(dir,path.basename(att));fs.copyFileSync(att,saved);shell.showItemInFolder(saved)}catch(e){saved=''}}
  try{await shell.openExternal(q);return{ok:true,via:'mailto',saved:saved?path.basename(saved):''}}catch(e){return{ok:false,saved:saved?path.basename(saved):''}}
});
Menu.setApplicationMenu(null);
if(!app.requestSingleInstanceLock())app.quit();
else{
  app.on('second-instance',(_e,argv)=>{if(win){if(win.isMinimized())win.restore();win.focus();sendOrder(orderArg(argv))}});
  pendingFile=orderArg(process.argv)||null;
  app.whenReady().then(create);
}
app.on('window-all-closed',()=>app.quit());
