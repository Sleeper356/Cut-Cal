const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('cutcalc',{
  version:()=>ipcRenderer.invoke('app-version'),
  checkUpdate:()=>ipcRenderer.invoke('update-check'),
  installUpdate:()=>ipcRenderer.invoke('update-install'),
  onProgress:(f)=>ipcRenderer.on('update-progress',(_e,p)=>f(p)),
  email:(m)=>ipcRenderer.invoke('email-outlook',m),
});
