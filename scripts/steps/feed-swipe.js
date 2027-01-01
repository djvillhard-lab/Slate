(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));document.documentElement.classList.contains("fd-cmp")||document.querySelector("#fdc-btn").click();await W(1500);window.scrollTo(0,500);await W(900);
window.T=(ty,x)=>{const el=window.EL||(window.EL=document.elementFromPoint(300,400)),t=new Touch({identifier:1,target:el,clientX:x,clientY:400});el.dispatchEvent(new TouchEvent(ty,{bubbles:true,cancelable:true,touches:ty==="touchend"?[]:[t],changedTouches:[t]}))};
window.DX=(()=>{const c=[...document.querySelectorAll(".fd-strip:not(.fd-filt) .fd-chip")],i=c.findIndex(x=>x.classList.contains("on"));return i<c.length-1?-1:1})();window.Q=()=>{const mm=document.querySelector(".fd-mid");const b=document.querySelector("#feed-body > .fd-bug"),f=document.querySelector("#feed-body > .fd-field:not(.hp-top)"),o=e=>{if(!e)return null;const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.height),getComputedStyle(e).opacity,e.className,e.textContent.slice(0,24)]};return JSON.stringify({y:scrollY,mid:mm&&Math.round(mm.getBoundingClientRect().left),b:o(b),f:o(f),h:document.documentElement.scrollHeight})};
return Q()})()
---
(()=>{window.EL=null;T("touchstart",250);T("touchmove",250+20*DX);T("touchmove",250+140*DX);return Q()})()
---
(async()=>{window.ST=window.setTimeout;window.HELD=[];window.setTimeout=function(f,ms){if(ms===160){HELD.push(f);return -1}return ST.apply(window,arguments)};T("touchend",250+160*DX);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));document.getAnimations().forEach(a=>{a.pause();a.currentTime=80});return Q()})()
---
(()=>{window.setTimeout=ST;HELD.forEach(f=>f());document.getAnimations().filter(a=>/fdIn/.test(a.animationName||"")).forEach(a=>{a.pause();a.currentTime=20});return Q()})()
---
(()=>{document.getAnimations().filter(a=>/fdIn/.test(a.animationName||"")).forEach(a=>{a.pause();a.currentTime=80});return Q()})()
---
(async()=>{document.getAnimations().forEach(a=>{try{a.finish()}catch(e){a.play()}});await new Promise(r=>ST(r,50));return Q()})()
---
(async()=>{await new Promise(r=>ST(r,2500));return Q()})()
