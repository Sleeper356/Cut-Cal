const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('cutcalc',{
  version:()=>ipcRenderer.invoke('app-version'),
  checkUpdate:()=>ipcRenderer.invoke('update-check'),
  installUpdate:()=>ipcRenderer.invoke('update-install'),
  onProgress:(f)=>ipcRenderer.on('update-progress',(_e,p)=>f(p)),
  license:(k,recheck)=>ipcRenderer.invoke('lic-verify',k,!!recheck),
  me:()=>ipcRenderer.invoke('outlook-me'),
  saveFile:(f)=>ipcRenderer.invoke('save-file',f),
  onOpenOrder:(f)=>ipcRenderer.on('open-order',(_e,t)=>f(t)),
  email:(m)=>ipcRenderer.invoke('email-outlook',m),
});
