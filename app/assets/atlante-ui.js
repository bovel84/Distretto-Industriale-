'use strict';

(() => {
    const U=UI,D=DI;
    const {escape:E}=U;
    const sfondi=new Map();
    const chiave=(s,id)=>String(D.scenario(s)?.seme||'Territori storici')+':'+id;
    function casuale(s,id) {
        let n=D.hash(chiave(s,id));
        return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
    }
    const dec=x=>x.toFixed(2);
    function terreno(s,zona) {
        const id=chiave(s,'regione:'+zona);
        if(sfondi.has(id))return sfondi.get(id);
        const rnd=casuale(s,'regione:'+zona);
        const centri=D.citta.flatMap((c,i)=>c.zona===zona?[D.comune(s,i)]:[]);
        const costa=centri.some(c=>c.scalo)||D.citta.some((c,i)=>c.zona===zona&&D.portuale(s,i));
        const profilo=[];
        const varia=rnd()*6.28;
        for(let i=0;i<40;i++){
            const t=i/40*Math.PI*2;
            let r=.90+.09*Math.sin(t*4+varia)+.06*Math.cos(t*7-varia)+rnd()*.11;
            for(const c of centri) {
                const dx=(c.x-50)/46,dy=(c.y-50)/44;
                const angolo=Math.atan2(dy,dx);
                if(Math.cos(angolo-t)>.94)r=Math.max(r,Math.hypot(dx,dy)+.14);
            }
            profilo.push([50+Math.cos(t)*46*r,50+Math.sin(t)*44*r]);
        }
        const media=([x,y],[a,b])=>dec((x+a)/2)+' '+dec((y+b)/2);
        const costaD='M'+media(profilo.at(-1),profilo[0])+profilo.map(([x,y],i)=>
            'Q'+dec(x)+' '+dec(y)+' '+media(profilo[i],profilo[(i+1)%profilo.length])).join(' ')+'Z';
        const soli=centri.filter(c=>c.risorse[D.indice.grano]||c.risorse[D.indice.uva]||c.risorse[D.indice.olive]);
        const passo=6+rnd()*5, monteX=22+rnd()*60,monteY=12+rnd()*21;
        const alveo=28+rnd()*38;
        const fiume=`M${dec(alveo)} 0 C${dec(alveo-21)} 18 ${dec(alveo+17)} 28 ${dec(alveo-2)} 42 S${dec(alveo-15)} 63 ${dec(alveo+4)} 75 S${dec(alveo+20)} 86 ${dec(alveo+15)} 104`;
        const campi=soli.map((c,i)=>{
            const dx=(i%2?1:-1)*(3+rnd()*4),dy=3+rnd()*3;
            return `<g transform="translate(${dec(c.x+dx)} ${dec(c.y+dy)}) rotate(${Math.floor(rnd()*54)-27})">
                <path d="M-6 -1 0 -5 6 -2 5 4-3 6Z" fill="#c9b569" stroke="#727a45" stroke-width=".25"/>
                <path d="M-6 -1 0 -5 6 -2 5 4-3 6Z" fill="url(#atlas-campi)"/></g>`;
        }).join('');
        const alberi=[];
        for(let y=9;y<96;y+=4)for(let x=4;x<98;x+=4){
            if(rnd()>.53||centri.some(c=>Math.hypot(c.x-x,c.y-y)<6))continue;
            const vx=x+rnd()*2,vy=y+rnd()*2;
            alberi.push(`<use href="#atlas-albero" x="${dec(vx)}" y="${dec(vy)}" opacity="${dec(.43+rnd()*.48)}"/>`);
        }
        const creste=Array.from({length:15},(_,i)=>{
            const x=monteX+(i-7)*passo*.65+rnd()*5,y=monteY+Math.sin(i*.72+varia)*6+rnd()*6;
            const alt=.58+rnd()*.72;
            return `<use href="#atlas-monte" transform="translate(${dec(x)} ${dec(y)}) scale(${dec(alt)})"/>`;
        }).join('');
        const mare=costa?'#397f92':'#869861';
        const insenature=centri.filter(c=>c.scalo).map((c,i)=>{
            const dx=c.x-50,dy=c.y-50,k=73/Math.max(1,Math.hypot(dx,dy));
            const ex=50+dx*k,ey=50+dy*k;
            const x=c.x+dx*.11,y=c.y+dy*.11;
            const d=`M${dec(x)} ${dec(y)} Q${dec((x+ex)/2+(i%2?7:-7))} ${dec((y+ey)/2)} ${dec(ex)} ${dec(ey)}`;
            return `<path d="${d}" fill="none" stroke="#dacd96" stroke-linecap="round" stroke-width="2.8"/>
                <path d="${d}" fill="none" stroke="#5498a5" stroke-linecap="round" stroke-width="2.05"/>`;
        }).join('');
        const svg=`<defs>
            <linearGradient id="atlas-verde" x2=".73" y2="1"><stop stop-color="#aab57a"/><stop offset=".53" stop-color="#b8c384"/><stop offset="1" stop-color="#8fae76"/></linearGradient>
            <pattern id="atlas-campi" width="1.7" height="1" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
                <path stroke="#f5dd9d" stroke-width=".24" d="M0 0v1m.55-1v1"/></pattern>
            <pattern id="atlas-mare" width="9" height="7" patternUnits="userSpaceOnUse">
                <path fill="none" stroke="#fff" opacity=".13" stroke-width=".16" d="M1 3h2m2.8 2.7h2"/></pattern>
            <clipPath id="atlas-terra"><path d="${costa?costaD:'M0 0h100v100H0Z'}"/></clipPath>
            <g id="atlas-albero"><path fill="#365c43" d="M0 0 1.05-2.34 2.2 0Z"/><path fill="#608653" d="M.14 0 1.05-2.34 1.2 0Z"/></g>
            <g id="atlas-monte"><path fill="#58674f" d="M-5 0 0-9 5.4-1 3 1.5Z"/>
                <path fill="#8d9274" d="M-5 0 0-9 1.4-3.8 0 1Z"/><path fill="#d7d3b3" d="M-1.8-5.8 0-9 2.1-5.6 .8-6.2 0-5.8-.9-6.4Z"/></g>
            </defs><rect width="100" height="100" fill="${mare}"/>${costa?`<rect width="100" height="100" fill="url(#atlas-mare)"/>
                <path d="${costaD}" fill="none" stroke="#70adb1" stroke-width="2.8"/><path d="${costaD}" fill="none" stroke="#e0d4a0" stroke-width="1.4"/>`:''}
            <g clip-path="url(#atlas-terra)"><rect width="100" height="100" fill="url(#atlas-verde)"/>
                <path d="M0 0h100v22Q73 19 65 34T30 26Q15 16 0 30Z" fill="#899769" opacity=".66"/>
                <path d="M0 87Q17 59 36 72T72 79Q88 83 100 59v41H0Z" fill="#a0b67c"/>
                ${campi}<path d="${fiume}" fill="none" stroke="#d3d4a4" stroke-width="1.75"/>
                <path d="${fiume}" fill="none" stroke="#64a3a1" stroke-width="1.03"/>
                ${alberi.join('')}${creste}${insenature}</g>`;
        const disegno={svg,costa};
        if(sfondi.size>=32)sfondi.delete(sfondi.keys().next().value);
        sfondi.set(id,disegno);
        return disegno;
    }

    function grigliaDistretto(s,luogo,lotti) {
        const rnd=casuale(s,'distretto:'+luogo);
        const zone=['estrattiva','industriale','urbana','logistica'];
        for(let i=zone.length-1;i>0;i--){
            const j=Math.floor(rnd()*(i+1));
            [zone[i],zone[j]]=[zone[j],zone[i]];
        }
        const colori={estrattiva:'#c5ad61',industriale:'#b5a6c6',urbana:'#d5af8c',logistica:'#a0bac6'};
        return zone.map((zona,i)=>{
            const x=4+(i%2)*51,y=6+Math.floor(i/2)*47;
            const arr=lotti.filter(l=>l.zona===zona);
            const larghezza=41,altezza=37;
            const n=arr.length>12?5:4,righe=Math.max(1,Math.ceil(arr.length/n));
            const punti=arr.map((lotto,j)=>({lotto,x:x+((j%n)+.5)*larghezza/n,y:y+7+(Math.floor(j/n)+.5)*30/righe}));
            return {zona,x,y,larghezza,altezza,colore:colori[zona],punti};
        });
    }

    function rete(s) {
        const vicini=D.citta.map(()=>[]);
        for(const [a,b,km] of D.reteStradale(s)) {
            vicini[a].push({a,b,km});
            vicini[b].push({a:b,b:a,km});
        }
        vicini.forEach(v=>v.sort((a,b)=>a.b-b.b));
        return vicini;
    }

    function percorso(s,vicini,da,a) {
        const tratte=[];
        let qui=da;
        while(qui!==a){
            const distanza=D.distanza(s,qui,a);
            const prossimo=vicini[qui].find(e=>e.km>0&&e.km+D.distanza(s,e.b,a)===distanza&&D.distanza(s,e.b,a)<distanza);
            if(!prossimo)return [];
            tratte.push(prossimo);
            qui=prossimo.b;
        }
        return tratte;
    }

    function curva(s,a,b) {
        const x=D.comune(s,a),y=D.comune(s,b),verso=a<b?1:-1;
        const mx=(x.x+y.x)/2+(y.y-x.y)*.11*verso,my=(x.y+y.y)/2-(y.x-x.x)*.11*verso;
        return {d:`M${x.x},${x.y} Q${mx},${my} ${y.x},${y.y}`,punto:t=>({
            x:(1-t)**2*x.x+2*t*(1-t)*mx+t*t*y.x,y:(1-t)**2*x.y+2*t*(1-t)*my+t*t*y.y
        })};
    }

    function posizione(s,tratte,frazione) {
        if(!tratte.length)return null;
        const km=D.sum(tratte.map(v=>v.km));
        let residuo=D.clamp(frazione,0,1)*km;
        for(const t of tratte){
            if(residuo<=t.km) return {...curva(s,t.a,t.b).punto(residuo/t.km),a:t.a,b:t.b,quota:residuo/t.km};
            residuo-=t.km;
        }
        return null;
    }

    function confine(s,qui,altro) {
        const c=D.comune(s,qui),z=D.citta[altro].zona;
        return {x:z>c.zona?98:2,y:D.clamp(c.y+(z-c.zona)*5,10,90)};
    }
    function segmento(s,zona,a,b) {
        const za=D.citta[a].zona,zb=D.citta[b].zona;
        if(za===zona&&zb===zona)return curva(s,a,b).d;
        if(za!==zona&&zb!==zona)return '';
        const qui=za===zona?a:b,altro=za===zona?b:a;
        const c=D.comune(s,qui),v=confine(s,qui,altro);
        return `M${c.x},${c.y} L${v.x},${v.y}`;
    }
    function proietta(s,zona,p) {
        if(!p)return null;
        const za=D.citta[p.a].zona,zb=D.citta[p.b].zona;
        if(za===zb)return za===zona?p:null;
        const partenza=p.quota<.5;
        if((partenza?za:zb)!==zona)return null;
        const qui=partenza?p.a:p.b,altro=partenza?p.b:p.a;
        const c=D.comune(s,qui),v=confine(s,qui,altro),t=partenza?p.quota*2:(1-p.quota)*2;
        return {x:c.x+(v.x-c.x)*t,y:c.y+(v.y-c.y)*t};
    }

    const progresso=(s,t,giorno=D.oggi(s))=>D.clamp((giorno-t.parte)/Math.max(1,t.arriva-t.parte),0,1);
    U.atlante = {terreno,grigliaDistretto,rete,percorso,posizione,segmento,proietta,progresso,seme:s=>E(D.scenario(s)?.seme||'Territori storici')};
})();
