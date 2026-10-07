// One-time guarded restart of the exact parent-owned comparison listener.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
const query=`$c=Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort 4189 -State Listen -ErrorAction Stop; $p=Get-CimInstance Win32_Process -Filter ("ProcessId="+$c.OwningProcess); $parent=Get-CimInstance Win32_Process -Filter ("ProcessId="+$p.ParentProcessId); [pscustomobject]@{Pid=$p.ProcessId;ParentPid=$p.ParentProcessId;Command=$p.CommandLine;ParentCommand=$parent.CommandLine;Created=$p.CreationDate.ToString('o')} | ConvertTo-Json -Compress`;
function powershell(script){return execFileSync('powershell.exe',['-NoProfile','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],{encoding:'utf8'})}
const current=JSON.parse(powershell(query));
const launcher=path.resolve('desktop-comparison/start.bat');
if(current.Pid!==14660||current.ParentPid!==82032||!/^node\s+server\.mjs$/i.test(current.Command)||!current.ParentCommand.includes(launcher))throw Error('Listener ownership differs; no stop or restart');
const log=fs.openSync('desktop-comparison/windows11-locale-restart.log','wx');
try{
 const created=current.Created.replaceAll("'","''");
 powershell(`$p=Get-CimInstance Win32_Process -Filter 'ProcessId=14660'; if(!$p -or $p.ParentProcessId -ne 82032 -or $p.CreationDate.ToString('o') -ne '${created}'){throw 'Process changed; no stop'}; Stop-Process -Id 14660 -ErrorAction Stop`);
 const command='call '+String.fromCharCode(34)+launcher+String.fromCharCode(34);
 const child=spawn(process.env.ComSpec,['/d','/c',command],{cwd:process.cwd(),detached:true,stdio:['ignore',log,log],windowsHide:false,windowsVerbatimArguments:true});
 child.on('error',error=>{console.error(error.message);process.exitCode=1});child.unref();
 console.log(JSON.stringify({stoppedOwnedNode:14660,newOwnedLauncher:child.pid,port:4189}));
}finally{fs.closeSync(log)}
