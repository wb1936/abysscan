const kind=new URLSearchParams(location.search).get('kind');
const config={winbox:{script:'vendor/winbox.js',label:'WinBox'},jspanel:{script:'vendor/jspanel.js',css:'vendor/jspanel.css',label:'jsPanel'},'98':{css:'vendor/98/theme.css',label:'Windows 98'},xp:{css:'vendor/xp/theme.css',label:'Windows XP'},'7':{css:'vendor/7/theme.css',label:'Windows 7'}}[kind];
if(!config)throw Error('Unknown preview');
document.querySelector('#brand').textContent=config.label+' · authored sample desktop · downloaded '+(config.script?'window library':'CSS skin');
const content={Inbox:'<h2>Inbox</h2><p>A sample application for comparing window styling.</p><ul><li>Welcome to your desktop</li><li>Team meeting — 10:00</li><li>Draft project notes</li></ul><p>No accounts, backend or network access.</p>',Files:'<h2>Files</h2><ul><li>Documents</li><li>Welcome.txt</li><li>Project notes.md</li><li>Pictures</li></ul><label>Scratch notes<textarea rows="4" placeholder="Type temporary sample text"></textarea></label>',Settings:'<h2>Settings</h2><fieldset><legend>Example controls</legend><label><input type="checkbox"> Enable notifications</label><p><label>Volume <input type="range" value="45"></label></p><button>Apply</button> <button>Cancel</button></fieldset><p>These controls are presentation-only.</p>'};
let windows=new Map(),z=10;
function open(title,index){
 const old=windows.get(title);if(old){if(old.min&&old.restore)old.restore();if(old.status==='minimized'&&old.normalize)old.normalize();if(old.front)old.front();if(old.focus)old.focus();if(old instanceof HTMLElement){old.hidden=false;old.style.zIndex=++z}return}
 const html='<div class="sample-content">'+content[title]+'</div>';
 const width=Math.min(480,innerWidth-30),height=Math.min(340,innerHeight-95),x=Math.min(60+index*100,Math.max(10,innerWidth-width-15)),y=Math.min(65+index*55,Math.max(10,innerHeight-height-75));
 if(kind==='winbox'){const box=new WinBox({title,x,y,width,height,html,onclose:()=>{windows.delete(title)}});windows.set(title,box);return}
 if(kind==='jspanel'){const box=jsPanel.create({headerTitle:title,content:html,panelSize:{width,height},position:{my:'left-top',at:'left-top',offsetX:x,offsetY:y},onclosed:()=>{windows.delete(title)}});windows.set(title,box);return}
 const box=document.createElement('section');box.className='window sample-window'+(kind==='7'?' glass active':'');box.style.cssText=`left:${x}px;top:${y}px;width:${width}px;height:${height}px;z-index:${++z}`;
 box.innerHTML='<div class="title-bar"><div class="title-bar-text">'+title+'</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div></div><div class="window-body">'+html+'</div>';
 box.addEventListener('pointerdown',()=>box.style.zIndex=++z);
 const bar=box.querySelector('.title-bar');bar.tabIndex=0;bar.setAttribute('aria-label','Move '+title+' window');
 bar.addEventListener('pointerdown',e=>{if(e.target.closest('button')||box.classList.contains('is-maximized'))return;const start=box.getBoundingClientRect(),sx=e.clientX,sy=e.clientY;bar.setPointerCapture(e.pointerId);const move=m=>{box.style.left=Math.max(0,Math.min(innerWidth-90,start.x+m.clientX-sx))+'px';box.style.top=Math.max(0,Math.min(innerHeight-65,start.y+m.clientY-sy))+'px'};bar.addEventListener('pointermove',move);bar.addEventListener('pointerup',()=>bar.removeEventListener('pointermove',move),{once:true})});
 bar.addEventListener('keydown',e=>{const d={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,-15],ArrowDown:[0,15]}[e.key];if(d){e.preventDefault();const r=box.getBoundingClientRect();box.style.left=Math.max(0,Math.min(innerWidth-90,r.x+d[0]))+'px';box.style.top=Math.max(0,Math.min(innerHeight-65,r.y+d[1]))+'px'}});
 box.querySelector('[aria-label="Minimize"]').onclick=()=>box.hidden=true;
 box.querySelector('[aria-label="Maximize"]').onclick=()=>box.classList.toggle('is-maximized');
 box.querySelector('[aria-label="Close"]').onclick=()=>{box.remove();windows.delete(title)};
 document.body.append(box);windows.set(title,box);
}
function ready(){Object.keys(content).forEach((title,index)=>{const button=document.createElement('button');button.textContent=title;button.onclick=()=>open(title,index);document.querySelector('#dock').append(button)});open('Inbox',0);open('Files',1)}
if(config.css){const link=document.createElement('link');link.rel='stylesheet';link.href=config.css;document.head.append(link)}
if(config.script){const script=document.createElement('script');script.src=config.script;script.onload=ready;script.onerror=()=>document.querySelector('#brand').textContent='Library could not load';document.body.append(script)}else ready();
