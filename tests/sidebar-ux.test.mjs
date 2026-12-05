import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const shell=readFileSync('components/workspace/workspace-shell.tsx','utf8');
const css=readFileSync('components/workspace/workspace-repair.css','utf8');
test('expandable sidebar groups start collapsed',()=>{
 assert.match(shell,/\[open,setOpen\]=useState\(''\)/);
 assert.match(shell,/\[subOpen,setSubOpen\]=useState\(''\)/);
 assert.doesNotMatch(shell,/setOpen\(activeGroup\)/);
});
test('the dashboard home label is consistent',()=>{
 assert.match(shell,/داشبورد اصلی/);
 assert.doesNotMatch(shell,/خانه سامانه/);
});
test('duplicate account actions removed from sidebar but header toolbar stays',()=>{
 assert.doesNotMatch(shell,/className="unified-account"/);
 assert.match(shell,/<HomeToolbar user=\{user\}\/>/);
 assert.match(readFileSync('components/workspace/home-toolbar.tsx','utf8'),/<AccountMenu user=\{user\}\/>/);
});
test('sidebar has a single scrolling navigation region and consistent dark palette',()=>{
 assert.match(css,/#workspace-navigation\.unified-sidebar\{[^}]*overflow:hidden/);
 assert.match(css,/#workspace-navigation>nav\{[^}]*overflow-x:hidden;overflow-y:auto/);
 assert.match(css,/background:linear-gradient\(165deg,#203c61/);
});

test('desktop and mobile retain one nav scroll area and keyboard access',()=>{
 assert.match(shell,/aria-expanded=\{mobile\}/);
 assert.match(shell,/if\(event\.key==='Escape'\)/);
 assert.match(shell,/menuButton\.current\?\.focus\(\)/);
 assert.match(css,/@media\(max-width:760px\)/);
 assert.match(css,/#workspace-navigation\.open/);
 assert.match(css,/scrollbar-width:thin/);
});

test('reception and work use direct links and ticket desks use the expandable menu',()=>{
 assert.match(shell,/groups\.flatMap\(g=>g\.id==='operations'\s*\?g\.items\.map\(item=><section className="nav-group" key=\{item\.href\}>\{renderPrimaryLink\(item\)\}<\/section>\)/);
 assert.match(shell,/g\.id==='work'\?renderPrimaryLink\(g\.items\[0\]\)/);
 assert.match(shell,/aria-controls=\{'nav-'\+g\.id\}/);
 assert.match(shell,/<Link className="nav-group-title" href=\{item\.href\} onNavigate=/);
 assert.doesNotMatch(shell,/\.sort\(/);
});
