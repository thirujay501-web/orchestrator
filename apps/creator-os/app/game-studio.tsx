"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Hero = { x:number; y:number; hp:number; stamina:number; xp:number; level:number; potions:number; facing:number; attack:number; dodge:number; parry:number; block:boolean; invuln:number; };
type Foe = { x:number; y:number; hp:number; maxHp:number; phase:number; telegraph:number; cooldown:number; stunned:number; };
type Hud = { hp:number; stamina:number; xp:number; level:number; potions:number; foeHp:number; foeMax:number; foeName:string; message:string; kills:number; won:boolean; lost:boolean; };
const W=960,H=480, FLOOR=390;
const initialHud:Hud={hp:100,stamina:100,xp:0,level:1,potions:3,foeHp:180,foeMax:180,foeName:"Ashen Warden",message:"A sealed gate stirs in the old forest…",kills:0,won:false,lost:false};

export default function GameStudio(){
  const canvas=useRef<HTMLCanvasElement>(null);
  const hero=useRef<Hero>({x:210,y:FLOOR,hp:100,stamina:100,xp:0,level:1,potions:3,facing:1,attack:0,dodge:0,parry:0,block:false,invuln:0});
  const foe=useRef<Foe>({x:700,y:FLOOR,hp:180,maxHp:180,phase:0,telegraph:1.4,cooldown:1.1,stunned:0});
  const keys=useRef(new Set<string>());
  const pressed=useRef(new Set<string>());
  const [hud,setHud]=useState<Hud>(initialHud);
  const [paused,setPaused]=useState(false);
  const [className,setClassName]=useState("Warden");
  const [journal,setJournal]=useState(false);
  
  const trigger=useCallback((key:string)=>{keys.current.add(key);pressed.current.add(key);},[]);
  const release=useCallback((key:string)=>{keys.current.delete(key);},[]);
  const restart=useCallback(()=>{hero.current={x:210,y:FLOOR,hp:100,stamina:100,xp:0,level:1,potions:3,facing:1,attack:0,dodge:0,parry:0,block:false,invuln:0};foe.current={x:700,y:FLOOR,hp:180,maxHp:180,phase:0,telegraph:1.4,cooldown:1.1,stunned:0};keys.current.clear();pressed.current.clear();setHud(initialHud);setPaused(false);},[]);
  useEffect(()=>{
    const down=(e:KeyboardEvent)=>{const k=e.key.toLowerCase();if([" ","arrowup","arrowdown","arrowleft","arrowright"].includes(k))e.preventDefault();if(!e.repeat){keys.current.add(k);pressed.current.add(k);}if(k==="escape")setPaused(v=>!v);};
    const up=(e:KeyboardEvent)=>{keys.current.delete(e.key.toLowerCase());};
    window.addEventListener("keydown",down);window.addEventListener("keyup",up);
    return()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);};
  },[]);
  useEffect(()=>{
    const c=canvas.current;if(!c)return;const ctx=c.getContext("2d");if(!ctx)return;
    let frame=0,last=performance.now(),raf=0;
    const draw=(now:number)=>{
      const dt=Math.min((now-last)/1000,.04);last=now;
      const p=hero.current,e=foe.current,k=keys.current;
      if(!paused&&!hud.won&&!hud.lost){
        const left=k.has("a")||k.has("arrowleft"),right=k.has("d")||k.has("arrowright");
        if(left||right){p.facing=right?1:-1;if(p.dodge<=0)p.x=Math.max(40,Math.min(1900,p.x+(right?1:-1)*(p.block?125:220)*dt));}
        p.stamina=Math.min(100,p.stamina+(p.block?5:17)*dt);
        p.attack=Math.max(0,p.attack-dt);p.dodge=Math.max(0,p.dodge-dt);p.parry=Math.max(0,p.parry-dt);p.invuln=Math.max(0,p.invuln-dt);
        p.block=k.has("shift")||k.has("l");
        if((k.has("j")||k.has("x"))&&p.attack<=0&&p.stamina>=(className==="Spellblade"?7:10)){p.attack=className==="Ranger" ? 0.22 : 0.28;p.stamina-=className==="Spellblade"?7:10;if(Math.abs(p.x-e.x)<(className==="Ranger"?150:125)&&e.hp>0&&e.stunned<=0){const hit=className==="Ranger"?19:className==="Spellblade"?22:24;e.hp=Math.max(0,e.hp-hit+(p.level-1)*3);e.stunned=.12;}}
        if(pressed.current.has("i")&&p.attack<=0&&p.stamina>=28){p.attack=.58;p.stamina-=28;if(Math.abs(p.x-e.x)<155&&e.hp>0&&e.stunned<=0){const hit=className==="Ranger"?44:className==="Spellblade"?54:58;e.hp=Math.max(0,e.hp-hit+(p.level-1)*4);e.stunned=.28;}}
        if((pressed.current.has("k")||pressed.current.has("z"))&&p.dodge<=0&&p.stamina>=25){p.dodge=.42;p.invuln=.32;p.stamina-=25;p.x=Math.max(40,Math.min(1900,p.x+p.facing*125));}
        if(pressed.current.has("l")&&p.parry<=0&&p.stamina>=12){p.parry=.22;p.stamina-=12;}
        if(pressed.current.has("q")&&p.potions>0&&p.hp<100){p.potions--;p.hp=Math.min(100,p.hp+38);setHud(v=>({...v,potions:p.potions,message:"You drink a field tonic. Health restored."}));}
        if(pressed.current.has("e")&&e.hp<=0&&!hud.won){p.xp+=120;p.level=Math.floor(p.xp/120)+1;e.hp=e.maxHp=260;e.x=720;e.phase=0;e.telegraph=1.8;e.stunned=0;setHud(v=>({...v,xp:p.xp,level:p.level,kills:v.kills+1,foeName:"The Hollow Regent",foeHp:260,foeMax:260,message:"The gate opens. The Hollow Regent emerges — beware the second phase."}));}
        if(e.hp>0){
          e.stunned=Math.max(0,e.stunned-dt);
          const dist=Math.abs(p.x-e.x);if(dist>105)e.x+=(p.x>e.x?1:-1)*75*dt;
          e.telegraph-=dt;
          if(e.telegraph<=0&&e.stunned<=0){if(dist<155&&p.invuln<=0){if(p.parry>0){e.stunned=1.1;setHud(v=>({...v,message:"PERFECT PARRY — the boss is staggered!"}));}else{p.hp=Math.max(0,p.hp-(p.block?8:18));if(p.block)p.stamina=Math.max(0,p.stamina-18);setHud(v=>({...v,message:p.block?"Guard absorbed part of the blow.":"You were struck! Watch the attack tell."}));}}e.telegraph=e.hp<e.maxHp*.45?1.0:1.65;}
          if(e.hp<e.maxHp*.45)e.phase=1;
        }
        pressed.current.clear();
        if(p.hp<=0)setHud(v=>({...v,lost:true,message:"You have fallen. Rest at the shrine and try another build."}));
        if(e.hp<=0&&hud.kills>=1&&!hud.won)setHud(v=>({...v,won:true,message:"The Hollow Regent falls. The forest remembers your victory."}));
      }
      ctx.clearRect(0,0,W,H);
      const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,"#101b2c");sky.addColorStop(.68,"#283449");sky.addColorStop(1,"#4a3a38");ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
      for(let i=0;i<24;i++){const x=(i*173)%W;ctx.fillStyle=i%3?"#c6c5b4":"#e8c98a";ctx.globalAlpha=.18+(i%4)*.08;ctx.fillRect(x,35+(i*47)%210,2,2);}ctx.globalAlpha=1;
      ctx.save();const cameraX=Math.max(0,Math.min(1040,p.x-390));ctx.translate(-cameraX,0);
      ctx.fillStyle="#182a2b";for(let i=0;i<17;i++){const x=i*128-20;ctx.beginPath();ctx.moveTo(x,FLOOR);ctx.lineTo(x+52,105+(i%3)*36);ctx.lineTo(x+112,FLOOR);ctx.fill();}
      ctx.fillStyle="#273332";ctx.fillRect(0,FLOOR,2100,H-FLOOR);ctx.fillStyle="#5d5546";ctx.fillRect(0,FLOOR,2100,8);
      for(let i=0;i<48;i++){ctx.fillStyle=i%2?"#3d4942":"#4a5145";ctx.fillRect(i*43,420+(i%3)*13,27,3);}
      // Original hero silhouette
      ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.facing,1);
      ctx.fillStyle="#0c111b";ctx.beginPath();ctx.ellipse(0,4,23,7,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#b5a17b";ctx.fillRect(-10,-62,20,42);ctx.fillStyle="#d5c3a0";ctx.beginPath();ctx.arc(0,-73,11,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#5d7891";ctx.fillRect(-14,-57,28,26);ctx.fillStyle="#8d9bad";ctx.fillRect(-17,-34,11,27);ctx.fillRect(6,-34,11,27);
      ctx.fillStyle="#b8c6d1";ctx.fillRect(14,-57,34,4);ctx.fillStyle="#6e8292";ctx.fillRect(40,-61,4,12);
      if(p.block){ctx.strokeStyle="#a9d7e8";ctx.lineWidth=4;ctx.beginPath();ctx.arc(17,-42,32,-1.1,1.1);ctx.stroke();}
      if(p.attack>0){ctx.strokeStyle="#e6d6a7";ctx.lineWidth=5;ctx.beginPath();ctx.arc(25,-48,47,-1.2,.8);ctx.stroke();}
      if(p.dodge>0){ctx.globalAlpha=.35;ctx.fillStyle="#91cde7";ctx.fillRect(-32,-65,64,55);}
      ctx.restore();
      // Enemy / boss
      if(e.hp>0){ctx.save();ctx.translate(e.x,e.y);ctx.fillStyle="#090d14";ctx.beginPath();ctx.ellipse(0,4,34,9,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=e.phase?"#613c48":"#41485c";ctx.fillRect(-23,-75,46,68);ctx.fillStyle="#242b3a";ctx.beginPath();ctx.arc(0,-87,22,0,Math.PI*2);ctx.fill();ctx.fillStyle="#e9a36e";ctx.fillRect(-12,-91,6,4);ctx.fillRect(7,-91,6,4);ctx.fillStyle="#8b9ba8";ctx.fillRect(-34,-67,13,45);ctx.fillStyle="#aeb5b9";ctx.fillRect(22,-68,9,5);ctx.fillRect(30,-74,4,17);
      if(e.telegraph<.48&&e.stunned<=0){ctx.strokeStyle="#e78a76";ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,-44,52,-.9,.9);ctx.stroke();}
      if(e.stunned>0){ctx.fillStyle="#e8d59a";ctx.font="bold 18px sans-serif";ctx.fillText("STAGGER", -42,-120);}ctx.restore();}
      ctx.restore();
      ctx.fillStyle="#e6e0d1";ctx.font="12px sans-serif";ctx.fillText("THE SUNKEN GROVE",28,34);
      ctx.fillStyle="#17202c";ctx.fillRect(28,48,190,7);ctx.fillStyle="#c5a56d";ctx.fillRect(28,48,190*(p.hp/100),7);
      ctx.fillStyle="#17202c";ctx.fillRect(W-250,28,210,8);ctx.fillStyle="#a95d68";ctx.fillRect(W-250,28,210*(Math.max(0,e.hp)/e.maxHp),8);
      ctx.fillStyle="#d5d9df";ctx.font="10px sans-serif";ctx.fillText("VITALITY",28,68);ctx.fillText(e.hp>0?(e.phase?"PHASE II · HOLLOW REGENT":"ASHEN WARDEN"):"GATE SEALED",W-250,20);
      if(e.telegraph<.48&&e.stunned<=0&&e.hp>0){ctx.fillStyle="#f0b18c";ctx.font="bold 14px sans-serif";ctx.fillText("INCOMING STRIKE",W/2-64,82);}
      frame++;if(frame%7===0){setHud(v=>({...v,hp:Math.round(p.hp),stamina:Math.round(p.stamina),xp:p.xp,level:p.level,potions:p.potions,foeHp:Math.max(0,e.hp),foeMax:e.maxHp}));}
      raf=requestAnimationFrame(draw);
    };
    raf=requestAnimationFrame(draw);return()=>cancelAnimationFrame(raf);
  },[paused,hud.won,hud.lost,hud.kills,className]);
  const bar=(label:string,value:number,color:string)=><div className="rpg-meter"><div><span>{label}</span><b>{Math.max(0,Math.round(value))}%</b></div><i><em style={{width:`${Math.max(0,Math.min(100,value))}%`,background:color}}/></i></div>;
  return <section className="module-page rpg-page">
    <div className="page-heading"><div><div className="eyebrow">PROJECTS / GAME STUDIO</div><h1>Legends of the Sunken Grove</h1><p>An original fantasy action RPG — story-led quests with deliberate stamina combat.</p></div><span className="status ready">Playable prototype</span></div>
    <div className="rpg-topline"><div><span className="rpg-kicker">CHAPTER I · THE FORGOTTEN GATE</span><strong>Explore. Learn the enemy. Earn the victory.</strong></div><div className="rpg-top-actions"><button onClick={()=>setJournal(v=>!v)}>{journal?"Close journal":"Quest journal"}</button><button onClick={()=>setPaused(v=>!v)}>{paused?"Resume":"Pause"}</button><button onClick={restart}>New run</button></div></div>
    {journal&&<div className="rpg-journal"><b>Quest: The Gate Beneath the Roots</b><p>Find the source of the forest's silence. Defeat the Ashen Warden, then face the Hollow Regent. Optional: land a perfect parry and preserve your tonic supply.</p><span>Reward: 120 XP · Regent's Sigil · Chapter unlock</span></div>}
    <div className="rpg-game-frame"><canvas ref={canvas} width={W} height={H} aria-label="Playable side-view fantasy RPG combat scene"/>{paused&&<div className="rpg-overlay"><b>PAUSED</b><button onClick={()=>setPaused(false)}>Continue adventure</button></div>}{hud.won&&<div className="rpg-overlay"><b>VICTORY</b><span>The Hollow Regent has fallen.</span><button onClick={restart}>Play again</button></div>}{hud.lost&&<div className="rpg-overlay"><b>YOU FELL</b><span>The grove waits for your return.</span><button onClick={restart}>Retry from shrine</button></div>}</div>
    <div className="rpg-controls-row"><div className="rpg-controls"><b>CONTROLS</b><span><kbd>A</kbd><kbd>D</kbd> Move</span><span><kbd>J</kbd> Light combo</span><span><kbd>I</kbd> Heavy strike</span><span><kbd>K</kbd> Dodge roll</span><span><kbd>Shift</kbd> Guard</span><span><kbd>L</kbd> Parry</span><span><kbd>Q</kbd> Tonic</span><span><kbd>E</kbd> Enter boss gate</span></div><div className="rpg-class"><label>Fighting style</label><select value={className} onChange={e=>setClassName(e.target.value)}><option>Warden</option><option>Ranger</option><option>Spellblade</option></select></div></div>
    <div className="rpg-hud-grid"><article className="rpg-panel"><div className="rpg-panel-head"><b>HUNTER STATUS</b><span>LVL {hud.level} · {className}</span></div>{bar("VITALITY",hud.hp,"#d36f78")}{bar("STAMINA",hud.stamina,"#78b89a")}<div className="rpg-xp"><span>EXPERIENCE</span><b>{hud.xp} / {hud.level*120} XP</b><i><em style={{width:`${Math.min(100,(hud.xp%(hud.level*120))/(hud.level*120)*100)}%`}}/></i></div><div className="rpg-loot"><span>Field tonics</span><b>{hud.potions}</b></div></article>
      <article className="rpg-panel"><div className="rpg-panel-head"><b>ENCOUNTER</b><span>{hud.kills?"BOSS GATE":"FOREST PATH"}</span></div><h3>{hud.foeName}</h3><div className="rpg-bossbar"><i><em style={{width:`${hud.foeMax?hud.foeHp/hud.foeMax*100:0}%`}}/></i></div><p>{hud.message}</p><div className="rpg-objective"><span>Current objective</span><b>{hud.kills?"Defeat the Hollow Regent":"Defeat the Ashen Warden"}</b></div></article>
      <article className="rpg-panel"><div className="rpg-panel-head"><b>FIELD GUIDE</b><span>COMBAT TIPS</span></div><ul className="rpg-tips"><li>Red arc means a heavy strike is coming.</li><li>Roll through the attack to gain brief invulnerability.</li><li>Parry just before impact to stagger the foe.</li><li>Guard reduces damage but drains stamina.</li></ul></article></div>
    <div className="rpg-mobile-pad"><button onPointerDown={()=>trigger("a")} onPointerUp={()=>release("a")} onPointerLeave={()=>release("a")}>◀</button><button onPointerDown={()=>trigger("d")} onPointerUp={()=>release("d")} onPointerLeave={()=>release("d")}>▶</button><button onPointerDown={()=>trigger("j")} onPointerUp={()=>release("j")} onPointerLeave={()=>release("j")}>Attack</button><button onPointerDown={()=>trigger("i")} onPointerUp={()=>release("i")} onPointerLeave={()=>release("i")}>Heavy</button><button onPointerDown={()=>trigger("k")} onPointerUp={()=>release("k")} onPointerLeave={()=>release("k")}>Dodge</button><button onPointerDown={()=>trigger("l")} onPointerUp={()=>release("l")} onPointerLeave={()=>release("l")}>Parry</button><button onPointerDown={()=>trigger("shift")} onPointerUp={()=>release("shift")} onPointerLeave={()=>release("shift")}>Guard</button><button onPointerDown={()=>trigger("q")} onPointerUp={()=>release("q")} onPointerLeave={()=>release("q")}>Tonic</button></div>
    <p className="rpg-footnote">Prototype build · Original placeholder visuals and original game logic. Progress is currently session-local and resets with a new run; cloud saves, multiplayer, audio, final art and additional chapters are not yet implemented.</p>
  </section>;
}
