const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("studio", {
  lamp: (args) => ipcRenderer.invoke("lamp", args),
  load: () => ipcRenderer.sendSync("load"),
  save: (data) => ipcRenderer.invoke("save", data),
  ble: (req) => ipcRenderer.invoke("ble", req),
  listen: (fn) => ipcRenderer.on("event", (_, data) => fn(data)),
  done: () => ipcRenderer.send("done"),
});
