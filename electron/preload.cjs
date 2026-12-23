const { contextBridge, ipcRenderer } = require('electron')
// No generic IPC, shell, file system, URL or token getter is exposed.
contextBridge.exposeInMainWorld('devAtlasConnections', Object.freeze({
  githubStatus: () => ipcRenderer.invoke('connections:github-status'),
  githubStart: (data) => ipcRenderer.invoke('connections:github-start', data),
  githubOpenVerification: () => ipcRenderer.invoke('connections:github-open'),
  githubRepositories: (data) => ipcRenderer.invoke('connections:github-repositories', data),
  githubImport: (data) => ipcRenderer.invoke('connections:github-import', data),
  githubDisconnect: () => ipcRenderer.invoke('connections:github-disconnect'),
  backendRead: (data) => ipcRenderer.invoke('connections:backend-read', data),
  backendProjects: (data) => ipcRenderer.invoke('connections:backend-projects', data),
  backendCancel: () => ipcRenderer.invoke('connections:backend-cancel'),
  oauthConfig: () => ipcRenderer.invoke('connections:oauth-config'),
  oauthAuthorize: (data) => ipcRenderer.invoke('connections:oauth-authorize',data),
  oauthCancel: () => ipcRenderer.invoke('connections:oauth-cancel'),
  oauthGithubDiscover: (data) => ipcRenderer.invoke('connections:oauth-github-discover',data),
  oauthGithubImport: (data) => ipcRenderer.invoke('connections:oauth-github-import',data),
}))
