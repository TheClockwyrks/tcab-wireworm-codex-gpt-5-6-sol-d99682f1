import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const base='http://127.0.0.1:4173/';
await fs.mkdir('proof',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
async function pageFor(videoDir){const context=await browser.newContext({viewport:{width:1280,height:720},recordVideo:videoDir?{dir:videoDir,size:{width:1280,height:720}}:undefined});const page=await context.newPage();await page.goto(base);await page.waitForFunction(()=>window.__wireworm?.version===1);return{context,page}}

{
 const {context,page}=await pageFor(); await page.screenshot({path:'proof/title.png'});
 const report=await page.evaluate(()=>{const a=window.__wireworm;a.reset({seed:42});a.enterPlay();a.clearField();a.setCursor(656,688);a.setNode(20,15,3);a.setNode(19,14,2);a.setNode(18,13,1);a.setNode(5,5,0);a.setWorm({segments:[{c:25,r:10},{c:24,r:10},{c:23,r:10},{c:22,r:10},{c:21,r:10},{c:20,r:10}],dh:-1,dv:1});a.spawnFoe('glitch',{x:960,y:520,vx:-120});a.fire();a.step(8);return a.snapshot()});
 if(report.nodes.length<4||report.worms.length!==1||report.foes.length!==1)throw Error('posed gameplay state failed');
 await page.screenshot({path:'proof/gameplay.png'});
 await page.evaluate(()=>{const a=window.__wireworm;a.setLives(1);a.setCursor(688,672);a.setWorm({segments:[{c:20,r:18}],dh:1,dv:1});a.step(20)});const end=await page.evaluate(()=>window.__wireworm.snapshot());if(end.screen!=='gameover')throw Error(`expected gameover, got ${end.screen}`);await page.screenshot({path:'proof/game-over.png'});await context.close();
}
async function clip(name,setup,action,wait=3200){const tmp=`proof/.${name}`;await fs.mkdir(tmp,{recursive:true});const {context,page}=await pageFor(tmp);await page.evaluate(setup);await page.waitForTimeout(500);await page.evaluate(action);await page.waitForTimeout(wait);const video=page.video();await context.close();const source=await video.path();await fs.rename(source,`proof/${name}.webm`);await fs.rm(tmp,{recursive:true,force:true})}
await clip('discharge',()=>{const a=window.__wireworm;a.reset({seed:7});a.enterPlay();a.clearField();for(let c=16;c<=24;c++)for(let r=10;r<=14;r++)if((c+r)%2===0)a.setNode(c,r,c===20&&r===14?3:2);a.setWorm({segments:[{c:24,r:12},{c:23,r:12},{c:22,r:12},{c:21,r:12},{c:20,r:12},{c:19,r:12},{c:18,r:12}],dh:-1,dv:1});a.setCursor(656,688);a.setAutoStep(true)},()=>window.__wireworm.fire(),2200);
await clip('worm',()=>{const a=window.__wireworm;a.reset({seed:9});a.enterPlay();a.clearField();a.setNode(26,9,1);a.setNode(27,10,3);a.setNode(12,12,0);a.setWorm({segments:[{c:26,r:8},{c:25,r:8},{c:24,r:8},{c:23,r:8},{c:22,r:8},{c:21,r:8},{c:20,r:8},{c:19,r:8}],dh:1,dv:1});a.spawnFoe('corruptor',{x:160,row:4,vx:110});a.setCursor(656,688);a.setAutoStep(true)},()=>window.__wireworm.fire(),3200);
await browser.close();
console.log('proof captured');
