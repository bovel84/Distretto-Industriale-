'use strict';

(() => {
    const U = UI;
    const D = DI;
    const F = U.filters;
    const {escape:E,money:M,num:N,pct:P,btn,pill,stat,card,no,heading,table,label,selectName,option} = U;

    function quadroScenario(s) {
        const config = D.scenario(s);
        if (!config) return '';
        const scenario = s.scenario;
        const profilo = D.capitali[config.profilo];
        const obiettivo = D.obiettiviScenario[config.obiettivo];
        const p = scenario.progressi;
        const esito = scenario.esito;
        const patrimonio = D.bilancio(U.parent()).patrimonio;
        const progressi = config.obiettivo === 'patrimonio' ? M(patrimonio)+' di '+M(profilo.obiettivo)+' · termine Anno 15' :
            config.obiettivo === 'mercato' ? (p?.settore ? D.settori[p.settore]+' · '+P(p.quota)+' · '+N(p.volume)+' u.' : 'Quote da rilevare') :
            config.obiettivo === 'scalata' ? N(scenario.rivali.filter(x => D.controllo(s,x.id)).length)+' di 2 società sotto controllo' : '';
        return card(obiettivo.nome,`<div class="row between"><div class="row">${pill(profilo.nome)}
            ${pill('Seed '+config.seme,'blue')}${esito ? pill((esito.vinta ? 'Raggiunto' : 'Scaduto')+' · '+U.date(esito.mese),esito.vinta ? 'blue' : 'red') : ''}</div>
            ${btn('Copia seed','copia-seme',config.seme,'text-button')}</div>
            ${config.obiettivo !== 'libera' ? `<div><small>${E(obiettivo.nota)}</small><div><b>${E(progressi)}</b></div></div>` : ''}`);
    }

    function settoriCongiuntura(s){
        const dati=Object.entries(D.settori).map(([id,nome])=>({nome,...D.congiunturaSettore(s,id)})).sort((a,b)=>b.domanda-a.domanda);
        return card('Congiuntura per settore', '<small>Pressione aggiuntiva sulla domanda e sui costi di lavorazione. Non rappresenta una previsione dei ricavi.</small>'+
            table(['Settore','Domanda','Costi industriali'],dati.map(x=>[E(x.nome),U.valore(x.domanda-1,()=>P(x.domanda-1)),U.valore(1-x.costi,()=>P(x.costi-1))])));
    }
    U.views.quadro = () => {
        const s = U.s;
        const c = U.own();
        const b = D.bilancio(c);
        const r = U.last(c);
        const m = s.macro;
        const evento = D.eventi[m.evento];
        const ciclo = D.fase(s);
        const obiettivi = D.obiettivi(s);
        const statoCredito = D.merito(c);
        const lavoro = D.sum(c.sedi.map(x => x.personale));
        const attive = c.sedi.filter(x => x.aperta);
        const gruppo = D.controllate(s);
        const serie = c.storico.slice(-16);
        const patrimonio = serie.map(x => x.patrimonio);
        if (!serie.length || s.aperto || patrimonio.at(-1) !== b.patrimonio) patrimonio.push(b.patrimonio);
        const avvisi = [
            D.termina(c) ? 'Patrimonio negativo e insoluti persistenti. Riduci i costi o ricapitalizza la società.' : '',
            b.scaduti ? `${M(b.scaduti)} di debiti scaduti` : '',
            c.insoluto ? `${M(c.insoluto)} di capitale bancario insoluto` : '',
            c.sedi.some(x => x.aperta && x.personale === 0) ? 'Una o più sedi aperte senza addetti' : '',
            c.sedi.some(x => x.aperta && x.stato < 60) ? 'Controlla l’usura delle sedi' : ''
        ].filter(Boolean);
        const stato = `<div class="row">${pill(D.settori[c.settore])}${pill(D.citta[c.hq].nome,'blue')}${pill('Rating '+statoCredito.descrizione,b.scaduti ? 'red' : '')}</div>`;
        const prossime = c.fatture.filter(f => f.mese <= s.mese+1).sort((a,b) => a.mese-b.mese).slice(0,5);
        const news = s.novita.slice(0,6);
        return heading('Direzione',c.nome,'Controlla la cassa, le scadenze e i risultati dell’ultima chiusura.',
            btn('Apri sede','build','','primary')) +
            `<div class="stats">
                ${stat('Sedi operative',N(attive.length),N(c.sedi.length)+' sedi totali')}
                ${stat('Scorte e merci in viaggio',M(D.saldo(c,'scorte')),'Valore a bilancio')}
                ${stat('Utile ultimo mese',r ? M(r.utile) : '—',r ? M(r.ricavi)+' di ricavi' : 'Primo mese da chiudere',r ? U.status(r.utile) : '')}
                ${stat('Debiti bancari',M(b.mutui),N(lavoro)+' '+U.plural(lavoro,'addetto','addetti'))}
            </div>
            ${U.pannelli('Pannelli del riepilogo',[
                ['societa','Attività',()=>card('Attività della società',`${stato}<div class="row">${pill(N(attive.filter(x => x.tipo === 'impianto').length)+' linee')}
                    ${pill(N(attive.filter(x => x.tipo === 'negozio').length)+' negozi')}${pill(N(gruppo.length)+' società amministrate')}</div>
                    ${U.spark(patrimonio,'Patrimonio netto',M)}`)],
                ['economia','Economia',()=>card(ciclo.nome,`<p><b>${E(evento.nome)}</b>. ${E(evento.nota)}</p><div class="row">${pill('Tasso base '+P(m.tasso))}
                    ${pill('Spesa reale '+P(m.spesa-1)+' sul livello iniziale')}
                    ${pill('Energia '+P(m.energia-1)+' sul livello iniziale')}${pill('Inflazione annua '+P(m.inflazione))}</div>
                    ${U.spark(m.storia.slice(-12).map(x => x.tasso),'Tasso base',P)}`,'hero')+settoriCongiuntura(s)],
                ['scadenze','Scadenze',()=> (avvisi.length ? card('Scadenze da gestire',`<p>${avvisi.map(E).join(' · ')}</p><div>${btn('Apri bilancio','go','bilancio')}</div>`,'banner-note') : '')+
                    card('Incassi e pagamenti in arrivo',prossime.length ? table(['Fattura','Scadenza','Importo'],prossime.map(f =>
                    [E(f.nome),U.date(f.mese),U.valore(f.tipo === 'attiva' ? f.importo : -f.importo)])) :
                    no('Le fatture delle commesse e degli acquisti a credito compaiono qui.'))],
                ['notizie','Notizie',()=>card('Notizie economiche',news.length ? `<ul>${news.map(x => `<li><small>${U.date(x.mese)}</small><br>${E(x.testo)}</li>`).join('')}</ul>` :
                    no('Le decisioni dei rivali e le notizie del gruppo compaiono dopo la chiusura.'))],
                ['traguardi','Traguardi',()=>quadroScenario(s)+card('Traguardi',`<div class="row between"><small>${obiettivi.filter(x => x.fatto).length} su ${obiettivi.length} raggiunti</small></div>
                    <div class="grid">${obiettivi.map(x => `<div class="lesson"><b>${x.fatto ? '✓ ' : ''}${E(x.titolo)}</b><br><small>${E(x.testo)}</small></div>`).join('')}</div>`)]
            ])}`;
    };

    const visteMappa = {
        base:{nome:"Base",colore:"#7b9699",legenda:"Edifici e trasporti"},
        domanda:{nome:'Domanda',colore:'#527c9a',legenda:'Domanda stimata del prodotto e potere d’acquisto locale'},
        costi:{nome:'Costi',colore:'#a96042',legenda:'Terreno industriale e salario base mensile'},
        quote:{nome:'Quote',colore:'#87649f',legenda:'Quota del primo operatore locale sul volume venduto'},
        settori:{nome:'Settori',colore:'#55778e',legenda:'Variazione mensile del settore del prodotto selezionato. Verde in crescita, rosso in calo.'},
        abitanti:{nome:'Abitanti',colore:'#538568',legenda:'Popolazione attuale e variazione del mese. Tocca un comune per vedere i bisogni.'},
        logistica:{nome:'Logistica',colore:'#59805b',legenda:'Nolo per spedire 50 unità al nodo più vicino'}
    };
    const movimentiMappa = new Map();
    let gestiMappa = 0;
    let mezziAtlante=new Map(),ultimoTraffico=null,fotogrammaTraffico=0;
    const uid = i => D.comune(U.s,i);
    const classeSede = (x,allarmi) => !x.aperta ? 'sospesa' : allarmi.has(x.id) ? 'ferma' : 'owned';

    function misureMappa(s,c,i,p,visuale,occupati) {
        if(visuale==='settori'){
            const id=D.prodotti[p].settoreId,v=s.settoriLocali?.[i+':'+id],delta=v?.delta||0;
            return {intensita:v?Math.min(1,.2+Math.abs(delta)/10):0,colore:v?(delta>0?'#428955':delta<0?'#b45847':'#727f89'):'#9da3a3',
                nota:D.settori[id]+' · '+(v?(delta>0?'▲ +':delta<0?'▼ ':'= ')+U.decimi.format(delta)+' punti':'nessun dato')};
        }
        if (visuale==='abitanti') {
            const v=s.vitaComuni[i];
            const delta=v ? ' · '+(v.variazione>0?'+':'')+N(v.variazione)+' nel mese' : '';
            return {intensita:Math.min(1,Math.sqrt(s.pop[i]/85000)),nota:N(s.pop[i])+' abitanti'+delta};
        }
        if (visuale === 'base') return {intensita:0,nota:D.portuale(s,i) ? 'Scalo commerciale' : D.comune(s,i).tipo};
        if (visuale === 'costi') {
            const lotti = (s.mondo?.lotti[i] || []).filter(l => l.zona === 'industriale' && !occupati.has(l.id));
            const terreno = lotti.length ? Math.min(...lotti.map(l => D.valoreTerreno(s,l))) : 0;
            const paga = D.round(D.comune(s,i).paga * s.macro.salario);
            return {intensita:Math.min(1,(terreno+paga*11)/48000),nota:(terreno ? M(terreno)+' · ' : '')+M(paga)+'/m'};
        }
        if (visuale === 'quote') {
            const {operatori,volume} = D.fornita(s,i,p);
            const primo = operatori.sort((a,b) => b.q-a.q)[0];
            const quota = primo && volume ? primo.q/volume : 0;
            return {intensita:quota,nota:primo ? s.societa[primo.id].nome+' · '+P(quota) : 'Dati da rilevare'};
        }
        if (visuale === 'logistica') {
            const b = D.connessi(s,i)[1];
            const costo = D.nolo(s,i,b,50,c);
            return {intensita:Math.min(1,costo/200),nota:M(costo)+' · '+D.giorniRotta(s,i,b,c)+' g'};
        }
        const profilo = D.profilo(s,i);
        const m=D.fornita(s,i,p);
        const copertura=m.osservata ? m.volume/m.osservata : m.offertaNominale/m.voce.domanda;
        const spazio=Math.max(0,1-copertura);
        return {intensita:Math.min(1,profilo.potere*(.20+spazio*.8)),nota:N(m.voce.domanda)+' u. · '+P(spazio)+' scoperta'};
    }

    function corniceMappa(id,nome,svg,marcatori,dettaglio='') {
        return `<div class="map-console"><div class="map-frame" data-map="${E(id)}" aria-label="${E(nome)}">
            <div class="atlas-layer"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${svg}</svg>${marcatori}</div>
            <span class="map-north" aria-hidden="true">↑ N</span>${dettaglio}</div>
            <div class="map-zoom" aria-label="Ingrandimento della mappa">
                <button type="button" aria-label="Ingrandisci" data-action="mappa-zoom" data-id="in">+</button>
                <button type="button" aria-label="Riduci" data-action="mappa-zoom" data-id="out">−</button>
                <button type="button" aria-label="Centra mappa" data-action="mappa-zoom" data-id="centra">◎</button>
                <output aria-label="Scala della mappa">100%</output>
            </div>
        </div>`;
    }

    function territorioSvg(s,zona,strade,c,recenti,marcatori,indicatori) {
        const fondo=U.atlante.terreno(s,zona);
        const traccia = ([a,b],css) => `<path class="${css}${D.citta[a].zona!==D.citta[b].zona?' atlas-confine':''}"
            d="${U.atlante.segmento(s,zona,a,b)}"/>`;
        const entro=v=>D.citta[v.a].zona===zona||D.citta[v.b].zona===zona;
        const vicini=U.atlante.rete(s),luoghi=new Map();
        const tratta=(a,b)=> {
            const k=a+':'+b;
            if(!luoghi.has(k))luoghi.set(k,U.atlante.percorso(s,vicini,a,b));
            return luoghi.get(k);
        };
        const configurate=(c.rotteFiliera||[]).flatMap(r=>{
            const v=D.sediRotta(c,r.da,r.a,r.p);
            return v?tratta(v.origine.luogo,v.destinazione.luogo):[];
        });
        const traffico=[...c.transito,...recenti].flatMap(t=>tratta(t.a,t.b));
        const uniche=v=>[...new Map(v.filter(entro).map(r=>[Math.min(r.a,r.b)+':'+Math.max(r.a,r.b),[r.a,r.b]])).values()];
        mezziAtlante=new Map();
        const mezzi=F.mappaFlussi!==false&&F.mappaMezzi!==false?c.transito.map(t=>{
            const tratte=tratta(t.a,t.b);
            if(!tratte.some(entro))return '';
            const frazione=U.atlante.progresso(s,t);
            const m=U.atlante.proietta(s,zona,U.atlante.posizione(s,tratte,frazione));
            const nome=D.prodotti[t.p].nome+' · '+N(D.quantitaLotti(t.lotti))+' u. · '+D.citta[t.a].nome+' → '+D.citta[t.b].nome;
            mezziAtlante.set(t.id,{tratte,frazione,zona});
            const segui=F.spedizioneAtlante===t.id;
            return `<button type="button" class="atlas-mezzo${segui?' seguito':''}" data-mezzo="${E(t.id)}"
                data-action="atlante-spedizione" data-id="${E(c.id+':'+t.id)}" aria-label="${E(nome)}" title="${E(nome)}"
                style="--x:${m?.x??0}%;--y:${m?.y??0}%"${m?'':' hidden'}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h12v10H2zm12 5h4l3 3v2h-7z"/><circle cx="6" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg></button>`;
        }).join(''):'';
        const t=c.transito.find(v=>v.id===F.spedizioneAtlante);
        const inEvidenza=t?uniche(tratta(t.a,t.b)):[];
        const svg=fondo.svg+indicatori+
            (F.mappaStrade!==false?strade.map(x=>traccia(x,'map-link-bordo')+traccia(x,'map-link')).join(''):'')+
            (F.mappaCollegamenti!==false?uniche(configurate).map(x=>traccia(x,'atlas-rotta')).join(''):'')+
            (F.mappaFlussi!==false?uniche(traffico).map(x=>traccia(x,'map-flow')).join('')+
                inEvidenza.map(x=>traccia(x,'atlas-seguito')).join(''):'');
        return corniceMappa('regione:'+U.atlante.seme(s)+':'+zona,D.regioni[zona],svg,marcatori+mezzi,
            fondo.costa?'<span class="map-water" aria-hidden="true">Costa commerciale</span>':'');
    }

    function animaTraffico(frame) {
        cancelAnimationFrame(fotogrammaTraffico);
        const nodi=[...frame.querySelectorAll('[data-mezzo]')];
        const precedente=ultimoTraffico;
        ultimoTraffico={mappa:frame.dataset.map,azienda:societaAtlante(U.s).id,mezzi:mezziAtlante};
        if(!nodi.length||precedente?.mappa!==frame.dataset.map||precedente.azienda!==ultimoTraffico.azienda||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
        const passi=nodi.flatMap(el=>{
            const id=el.dataset.mezzo,v=mezziAtlante.get(id),prima=precedente.mezzi.get(id);
            return prima&&prima.frazione<v.frazione?[{el,v,inizio:prima.frazione}]:[];
        });
        if(!passi.length)return;
        const tempo=performance.now(),s=U.s;
        const aggiorna=ora=>{
            if(!frame.isConnected)return;
            const avanzamento=Math.min(1,(ora-tempo)/480);
            for(const {el,v,inizio} of passi){
                const p=U.atlante.proietta(s,v.zona,U.atlante.posizione(s,v.tratte,inizio+(v.frazione-inizio)*avanzamento));
                el.hidden=!p;
                if(p){el.style.setProperty('--x',p.x+'%');el.style.setProperty('--y',p.y+'%');}
            }
            if(avanzamento<1)fotogrammaTraffico=requestAnimationFrame(aggiorna);
        };
        aggiorna(tempo);
    }

    function posizioneMappa(frame) {
        const id=frame.dataset.map;
        if (!movimentiMappa.has(id)) {
            if(movimentiMappa.size>=40)movimentiMappa.delete(movimentiMappa.keys().next().value);
            movimentiMappa.set(id,{z:1,x:0,y:0});
        }
        const stato = movimentiMappa.get(id);
        const w = frame.clientWidth, h = frame.clientHeight;
        stato.x = D.clamp(stato.x, w*(1-stato.z),0);
        stato.y = D.clamp(stato.y, h*(1-stato.z),0);
        frame.querySelector('.atlas-layer').style.transform = `translate(${stato.x}px,${stato.y}px) scale(${stato.z})`;
        frame.style.setProperty('--inv',1/stato.z);
        frame.parentElement.querySelector('output').textContent = Math.round(stato.z*100)+'%';
        return stato;
    }

    function zoomMappa(frame,z,x = frame.clientWidth/2,y = frame.clientHeight/2) {
        const posizione = posizioneMappa(frame);
        const s = D.clamp(z,1,3.8);
        const rapporto = s/posizione.z;
        Object.assign(posizione,{z:s,x:x-(x-posizione.x)*rapporto,y:y-(y-posizione.y)*rapporto});
        posizioneMappa(frame);
    }

    function interazioneMappa() {
        const frame = U.main.querySelector('[data-map]');
        gestiMappa = 0;
        if (!frame) {cancelAnimationFrame(fotogrammaTraffico);ultimoTraffico=null;return;}
        animaTraffico(frame);
        const posizione = posizioneMappa(frame);
        const puntatori = new Map();
        let mosso = false;
        let vetoClick = 0;
        function centro() {
            const [a,b] = [...puntatori.values()];
            const r = frame.getBoundingClientRect();
            return {x:(a.x+b.x)/2-r.left,y:(a.y+b.y)/2-r.top,d:Math.hypot(a.x-b.x,a.y-b.y)};
        }
        frame.addEventListener('pointerdown',e => {
            if (e.target.closest('.map-zoom') || e.button !== 0) return;
            if (!puntatori.size) { mosso = false; vetoClick = 0; }
            puntatori.set(e.pointerId,{x:e.clientX,y:e.clientY});
            gestiMappa = puntatori.size;
            if (gestiMappa >= 2) {
                mosso = true;
                for (const id of puntatori.keys()) frame.setPointerCapture(id);
            }
        });
        frame.addEventListener('pointermove',e => {
            if (!puntatori.has(e.pointerId)) return;
            const nuovo = {x:e.clientX,y:e.clientY};
            const vecchio = puntatori.get(e.pointerId);
            if (puntatori.size > 1) {
                const prima = centro();
                puntatori.set(e.pointerId,nuovo);
                const dopo = centro();
                if (prima.d > 1) zoomMappa(frame,posizione.z*dopo.d/prima.d,prima.x,prima.y);
                posizione.x += dopo.x-prima.x;
                posizione.y += dopo.y-prima.y;
            } else {
                const dx = nuovo.x-vecchio.x,dy = nuovo.y-vecchio.y;
                if (!mosso && Math.hypot(dx,dy) < 7) return;
                mosso = true;
                if (!frame.hasPointerCapture(e.pointerId)) frame.setPointerCapture(e.pointerId);
                puntatori.set(e.pointerId,nuovo);
                posizione.x += dx;
                posizione.y += dy;
            }
            frame.classList.add('dragging');
            posizioneMappa(frame);
        });
        function rilascia(e) {
            if (!puntatori.delete(e.pointerId)) return;
            gestiMappa = puntatori.size;
            if (!gestiMappa) {
                frame.classList.remove('dragging');
                if (mosso) vetoClick = performance.now()+400;
            }
        }
        frame.addEventListener('pointerup',rilascia);
        frame.addEventListener('pointercancel',rilascia);
        frame.addEventListener('lostpointercapture',rilascia);
        frame.addEventListener('pointerleave',e => { if (!frame.hasPointerCapture(e.pointerId)) rilascia(e); });
        frame.addEventListener('click',e => {
            if (e.detail && !e.target.closest('.map-zoom') && (mosso && gestiMappa || performance.now() < vetoClick)) {
                e.preventDefault();
                e.stopImmediatePropagation();
            }
        },true);
        frame.addEventListener('wheel',e => {
            if (!e.ctrlKey) return;
            e.preventDefault();
            const r = frame.getBoundingClientRect();
            zoomMappa(frame,posizione.z*(e.deltaY < 0 ? 1.15 : 1/1.15),e.clientX-r.left,e.clientY-r.top);
        },{passive:false});
    }

    U.dopoRender(interazioneMappa);
    U.registraGesto(() => gestiMappa > 0);

    function mercatoDistretto(s,luogo,p) {
        const mercato = D.fornita(s,luogo,p);
        const domanda = mercato.osservata || mercato.voce.domanda;
        const offerta = mercato.osservata ? mercato.volume : mercato.offertaNominale;
        const scala = Math.max(1,domanda,offerta);
        const voce = (nome,val) => `<div class="market-meter"><div><small>${nome}</small><b>${N(val)} u.</b></div>
            <progress value="${val}" max="${scala}" aria-label="${nome}"></progress></div>`;
        return `<div class="gapped line"><h4>${E(D.prodotti[p].nome)} · Domanda e offerta</h4>
            ${voce(mercato.osservata ? 'Domanda osservata' : 'Domanda mensile stimata',domanda)}
            ${voce(mercato.osservata ? 'Unità vendute' : 'Offerta potenziale',offerta)}
            <small>${mercato.osservata ? (mercato.voce.ultimo.corrente ? 'Mese corrente' : U.date(mercato.dati.mese || s.mese)) : 'Stima da capacità dei negozi e offerta esterna'}
                · ${N(Math.max(0,domanda-offerta))} u. scoperte</small></div>`;
    }

    function risorseDistretto(s,luogo) {
        const l = D.comune(s,luogo);
        return Object.entries(l.risorse).map(([p,q]) => {
            const r = s.riserve[luogo][p];
            const rinnovo = D.rinnovabili[p];
            return `<div><div class="row between"><b>${E(D.prodotti[p].nome)}</b><small>${N(r)} / ${N(q)} u.</small></div>
                <progress value="${r}" max="${q}" aria-label="${E(D.prodotti[p].nome)}"></progress>
                <small>${rinnovo ? '+'+rinnovo+' u. al mese' : 'Giacimento finito'} · qualità di estrazione ${N(D.qualitàEstrazione(s,luogo,Number(p),r,q))}/100</small></div>`;
        }).join('');
    }

    function lottiDistretto(s,luogo,occupati) {
        const lotti = s.mondo?.lotti[luogo] || [];
        return Object.entries(D.zoneLotti).map(([zona,v]) => {
            const gruppo = lotti.filter(l => l.zona === zona);
            if (!gruppo.length) return '';
            const liberi = gruppo.filter(l => !occupati.has(l.id));
            return `<details class="zone-group"><summary>${E(v.nome)} · ${liberi.length} lotti liberi su ${gruppo.length}</summary>
                <div class="lot-list district-80">${gruppo.map(l => `<button type="button" data-action="lotto-mappa" data-id="${l.id}">
                    <img src="arte/${occupati.has(l.id)?(l.zona==='urbana'?'negozio':l.zona==='logistica'?'deposito':'fabbrica'):'paesaggio'}.webp" alt="" loading="lazy"><b>Lotto ${l.id.split('-')[1]}${l.prodotto !== null ? ' · '+E(D.prodotti[l.prodotto].nome) : ''}</b>
                    <small>${occupati.has(l.id) ? 'Occupato' : M(D.valoreTerreno(s,l))}${l.quiete ? ' · Uso leggero' : ''}</small></button>`).join('')}</div></details>`;
        }).join('');
    }

    function quadroSettori(s,luogo){
        if(!s.meseSettori)return no('Chiudi un mese per vedere come evolve l’economia locale.');
        const righe=Object.entries(D.settori).map(([id,nome])=>({id,nome,v:s.settoriLocali[luogo+':'+id]}))
            .filter(x=>x.v).sort((a,b)=>b.v.addetti-a.v.addetti||b.v.indice-a.v.indice);
        if(!righe.length)return no('In questo comune non si sono ancora registrate attività di settore.');
        const voce=righe.find(x=>x.id===F.settoreLocale)||righe[0],v=voce.v;
        return card('Economia locale · '+U.date(s.meseSettori),label('Settore',`<select data-change="settore-locale" data-luogo="${luogo}">${righe.map(x=>option(x.id,x.nome,voce.id)).join('')}</select>`)+
            `<div class="stats">${stat('Indice di attività',U.decimi.format(v.indice),(v.delta>0?'+':'')+U.decimi.format(v.delta)+' punti nel mese')}
            ${stat('Addetti',N(v.addetti))}${stat('Produzione',N(v.prodotte)+' u.')}${stat('Vendite locali',N(v.vendute)+' u.')}
            ${stat('Merci ricevute',N(v.ricevute)+' u.','Consegne da altri comuni')}</div>
            ${U.spark(v.storico,'Indice di attività · base 100',n=>U.decimi.format(n))}
            <small>L’indice segue produzione, vendite e utilizzo delle sedi. Le forniture arrivate pesano di più dove impianti e negozi lavorano.</small>`);
    }
    U.changes['settore-locale']=(id,el)=>{F.settoreLocale=id;apriDistretto(Number(el.dataset.luogo),'settori');};

    function vitaLocale(s,luogo) {
        const v=s.vitaComuni[luogo];
        if (!v) return no('I dati sui bisogni e sulla popolazione arrivano dopo la prima chiusura mensile.');
        const flussi=(s.migrazioniInterne||[]).filter(r=>r.da===luogo||r.a===luogo);
        const movimenti=v.migrazioneEsterna===undefined?'':`<details><summary>Da dove arrivano e dove si trasferiscono</summary>
            ${flussi.map(r=>`<div>${E(D.citta[r.da].nome)} → ${E(D.citta[r.a].nome)} · ${N(r.q)} persone</div>`).join('')||'<small>Nessun trasferimento fra comuni.</small>'}
            <small>Saldo con territori esterni · ${N(v.migrazioneEsterna)}</small></details>`;
        return card('Bisogni locali · '+U.date(v.mese),`<div class="row">
            ${pill('Copertura media '+P(v.media))}${pill('Occupazione '+P(v.lavoro),'blue')}
            ${pill('Saldo mensile '+(v.variazione>0?'+':'')+N(v.variazione),v.variazione<0?'red':'blue')}</div>
            ${v.bisogni.map((b,i)=>`<div class="vita-bisogno"><b>${E(D.panieri[i].nome)}</b><span>${P(b.copertura)} coperto</span>
            <progress value="${b.copertura}" max="1" aria-label="${E(D.panieri[i].nome)}"></progress>
            <small>${P(b.locale)} della domanda servita da negozi locali</small></div>`).join('')}
            <small>La copertura considera disponibilità, forniture esterne e prezzi. Lavoro e bisogni influenzano chi arriva e chi parte.</small>`)+
            card('Popolazione',`<div class="row">${pill('Saldo naturale '+N(v.saldoNaturale))}
                ${pill('Saldo migratorio '+(v.migrazione>0?'+':'')+N(v.migrazione))}${v.industria!==undefined?pill('Pressione dei settori '+(v.industria>0?'+':'')+N(v.industria)):''}</div>`+
                movimenti+U.spark(v.storico,'Abitanti',N));
    }

    function apriDistretto(luogo,tab='vita') {
        const s=U.s,c=U.own(),l=D.comune(s,luogo),t=D.profilo(s,luogo);
        const occupati=D.terreniOccupati(s);
        const sedi=c.sedi.filter(x=>x.luogo===luogo);
        const p=F.prodotto;
        const prodotti=[p,...D.prodotti.flatMap((z,i)=>z.settoreId===D.prodotti[p].settoreId && i!==p?[i]:[]).slice(0,11)];
        const righe=prodotti.map(i=>{
            const m=D.fornita(s,luogo,i);
            const vendute=D.sum(m.operatori.map(x=>x.q));
            const prezzo=vendute?D.sum(m.operatori.map(x=>x.q*x.prezzo))/vendute:m.voce.prezzo;
            const nomi=[E(D.prodotti[i].nome),N(m.osservata || m.voce.domanda),N(m.osservata ? m.volume : m.offertaNominale),M(prezzo)];
            return nomi;
        });
        const tipi=Object.entries(D.TIPI).map(([id,nome])=>{
            const articolo=id==='impianto' && D.prodotti[p].risorsa && !s.riserve[luogo][p]?D.indice.pane:p;
            const v=D.stimaInvestimento(s,c,id,articolo,luogo);
            return [btn(nome,'build-tipo',id+':'+luogo+':'+articolo,'text-button',!v.totale),
                v.totale?M(v.terreno):'—',v.totale?M(v.costruzione):'—',v.roi==null?'—':U.valore(v.roi,P)];
        });
        const risorse=risorseDistretto(s,luogo);
        U.apri(l.nome,`<div class="stats">${stat('Abitanti',N(s.pop[luogo]))}${stat('Reddito',M(t.reddito))}
            ${stat('Salario',M(D.round(l.paga*s.macro.salario)))}${stat('Oneri',P(t.tassa))}</div>
            <div class="segment">${btn('Vita locale','distretto-tab',luogo+':vita',tab==='vita'?'active':'')}
                ${btn('Settori','distretto-tab',luogo+':settori',tab==='settori'?'active':'')}
                ${btn('Mercato','distretto-tab',luogo+':mercato',tab==='mercato'?'active':'')}
                ${btn('Apri mappa lotti','mappa-distretto',luogo)}
                ${btn('Costruisci','distretto-tab',luogo+':costruisci',tab==='costruisci'?'active':'')}${btn('Servizi','distretto-tab',luogo+':servizi',tab==='servizi'?'active':'')}</div>
            ${tab==='vita'?vitaLocale(s,luogo):tab==='settori'?quadroSettori(s,luogo):tab==='mercato'? `<div class="gapped">${label('Prodotto',`<select data-change="prodotto-distretto" data-luogo="${luogo}">${U.prodotti(p)}</select>`)}
                ${table(['Bene','Domanda','Offerta','Prezzo'],righe)}
                <details><summary>?</summary><small>Offerta come venduto nei mercati rilevati, altrimenti capacità stimata. Prezzo medio delle vendite locali o listino.</small></details>
                ${btn('Scambi','mercato-luogo',luogo)}</div>`:
                tab==='costruisci'?`<div class="gapped">${table(['Edificio','Terreno','Cantiere','ROI annuo'],tipi)}
                    <details><summary>?</summary><small>ROI operativo sul capitale iniziale, stimato ai listini attuali. Ipotesi: ritmo al 75%, acquisti misti e vendita delle eccedenze degli impianti al grossista senza scorta minima. Magazzini senza ricavo diretto.</small></details>
                    <div class="district-list">${lottiDistretto(s,luogo,occupati)}</div></div>`:
                `<div class="gapped"><div class="row">${D.portuale(s,luogo)?pill('Porto','blue'):''}${pill(N(D.posti(s,luogo))+' candidati')}
                    ${pill('Infrastruttura '+P(t.infrastruttura))}
                    ${sedi.map(x=>btn(x.tipo==='deposito'?'Magazzino':D.prodotti[x.p].nome,'sede',x.id)).join('')}</div>
                    ${risorse?`<div class="resource-list">${risorse}</div>`:''}
                    ${table(['Destinazione','Km','Giorni'],D.reteStradale(s).filter(([a,b])=>a===luogo||b===luogo).map(([a,b,km])=>{
                        const i=a===luogo?b:a;
                        return [btn(D.citta[i].nome,'luogo-mappa',i,'text-button'),N(km),N(D.giorniRotta(s,luogo,i,c))];
                    }))}</div>`}`,'cassetto');
    }

    function apriLotto(id) {
        const s = U.s,c = U.own();
        const lotto = s.mondo?.lotti[F.luogo]?.find(l => l.id === id);
        if (!lotto) return;
        const {luogo,zona,prodotto} = lotto;
        const z = D.zoneLotti[zona];
        const comune = D.comune(s,luogo);
        const proprietario = D.terreniOccupati(s).get(id);
        const prodottoAdatto = p => D.lottoCompatibile(lotto,z.tipo,p);
        const p = prodotto ?? (prodottoAdatto(F.prodotto) ? F.prodotto : D.prodotti.findIndex((_,k) => prodottoAdatto(k)));
        const q = proprietario ? {} : D.stimaInvestimento(s,c,z.tipo,p,luogo,id);
        const t = D.profilo(s,luogo);
        U.apri('Lotto '+id.split('-')[1]+' · '+comune.nome,`<div class="gapped"><div class="row">${pill(z.nome,'blue')}
            ${lotto.quiete ? pill('Vincoli per industria pesante','warm') : ''}${prodotto !== null ? pill(D.prodotti[prodotto].nome) : ''}</div>
            <small>${N(s.pop[luogo])} abitanti · reddito ${M(t.reddito)}/mese · oneri locali ${P(t.tassa)}/anno</small>
            ${proprietario ? `<p>Occupato da <b>${E(s.societa[proprietario.societa].nome)}</b>.</p>` :
                `<div class="stats">${stat('Terreno',M(q.terreno ?? D.valoreTerreno(s,lotto)))}${stat('Investimento',q.totale ? M(q.totale) : '—')}
                    ${stat('Costi mensili',q.costi ? M(q.costi) : '—')}${stat('ROI annuo',q.roi == null ? '—' : P(q.roi))}</div>
                    ${z.tipo !== 'deposito' ? `<small>Preventivo per ${E(D.prodotti[p].nome)} · capacità del lotto ${P(lotto.capacita)} del riferimento.</small>` : ''}
                    ${q.errore ? `<small class="down">${E(q.errore)}</small>` : ''}`}
            ${mercatoDistretto(s,luogo,p)}
            <div class="row line">${btn('Torna al distretto','luogo-mappa',luogo)}
            ${proprietario?btn('Scheda del proprietario','atlante-proprietario',proprietario.societa+':'+proprietario.sede):''}
            ${!proprietario ? btn('Costruisci qui','build-lotto',id,'primary') : proprietario.societa===c.id ? btn('Gestisci sede','sede',proprietario.sede,'primary') : ''}</div></div>`,'cassetto');
    }

    function toggleMappa(nome,id,attivo) {
        return `<button type="button" data-action="toggle-atlante" data-id="${E(id)}" aria-pressed="${attivo}">${E(nome)}</button>`;
    }

    const societaAtlante=s=>s.societa[F.atlanteSocieta]||U.own();
    function selettoreAtlante(s,c) {
        const panoramica=s.fondazioneInAttesa ? option(D.CAPOGRUPPO,'Panoramica del territorio',c.id) : '';
        return label('Società sulla mappa',`<select data-change="atlante-societa">
            ${panoramica}${D.societaAttive(s).sort((a,b)=>a.nome.localeCompare(b.nome,'it')).map(v=>option(v.id,v.nome,c.id)).join('')}
            </select>`);
    }

    function riepilogoDistretto(s,c,luogo,occupati,inRegione=true) {
        const comune=D.comune(s,luogo);
        const profilo=D.profilo(s,luogo);
        const presenti=Object.values(s.societa).filter(a=>a.sedi.some(x=>x.luogo===luogo));
        const attive=presenti.flatMap(a=>a.sedi.filter(x=>x.luogo===luogo&&x.aperta&&x.personale));
        const edificabili=(s.mondo?.lotti[luogo]||[]).filter(x=>!occupati.has(x.id));
        const inViaggio=c.transito.filter(t=>t.b===luogo);
        const delta=s.vitaComuni[luogo]?.variazione;
        return card(comune.nome,`<div class="row">${pill(comune.tipo)}${D.portuale(s,luogo)?pill('Porto commerciale','blue'):''}</div>
            <div class="stats">${stat('Abitanti',N(s.pop[luogo]),delta===undefined?'':(delta>0?'+':'')+N(delta)+' ultimo mese')}
                ${stat('Occupazione',P(profilo.occupazione))}${stat('Imprese presenti',N(presenti.length))}
                ${stat('Sedi operative',N(attive.length))}${stat('Lotti liberi',N(edificabili.length))}
                ${stat('Unità in arrivo',N(D.sum(inViaggio.map(t=>D.quantitaLotti(t.lotti)))))}</div>
            <div class="row">${inRegione?btn('Apri distretto','mappa-distretto',luogo,'primary'):''}
                ${btn('Dati del comune','luogo-mappa',luogo)}${btn('Mercato locale','mercato-luogo',luogo)}
                ${btn('Scheda di '+c.nome,'societa-dettaglio',c.id)}</div>`,'atlante-riepilogo');
    }

    function vistaDistretto(s,c,occupati) {
        const luogo=F.luogo,comune=D.comune(s,luogo),lotti=s.mondo?.lotti[luogo]||[];
        const controlli=`<div class="row controls atlante-selettori">${label('Comune',`<select data-change="comune-distretto">${U.luoghi(luogo)}</select>`)}
            ${selettoreAtlante(s,c)}</div>`;
        if(!lotti.length)return card('Distretto di '+comune.nome,controlli+no('Questo salvataggio non contiene lotti catastali.')+
            `<div class="row">${c.sedi.filter(x=>x.luogo===luogo).map(x=>
                btn(x.tipo==='deposito'?'Magazzino':D.prodotti[x.p].nome,'sede',x.id)).join('')}</div>`);
        const zone=U.atlante.grigliaDistretto(s,luogo,lotti);
        const punti=zone.flatMap(z=>z.punti);
        const perSede=new Map(punti.flatMap(v=>{
            const o=occupati.get(v.lotto.id);
            return o?.societa===c.id?[[o.sede,v]]:[];
        }));
        const flussi=(c.rotteFiliera||[]).flatMap(r=>{
            const a=perSede.get(r.da),b=perSede.get(r.a);
            if(!a||!b)return [];
            return [`<path class="map-flow" marker-end="url(#freccia-distretto)" d="M${a.x},${a.y} Q50,49 ${b.x},${b.y}"/>`];
        }).join('');
        const definizioni=`<defs><marker id="freccia-distretto" markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto" markerUnits="strokeWidth">
            <path d="M0 0 4 2 0 4Z" fill="#276877"/></marker><pattern id="distretto-campi" width="3" height="3" patternUnits="userSpaceOnUse">
            <path d="M0 2h3" stroke="#f1dd97" stroke-width=".48"/></pattern></defs>`;
        const piazzole=F.distrettoZone!==false?zone.map(v=>`<rect x="${v.x}" y="${v.y}" width="${v.larghezza}" height="${v.altezza+2}"
            rx="2.5" fill="${v.colore}" stroke="#59634c" stroke-width=".38"/>${v.zona==='estrattiva'?
                `<rect x="${v.x}" y="${v.y}" width="${v.larghezza}" height="${v.altezza+2}" rx="2.5" fill="url(#distretto-campi)"/>`:''}`).join(''):'';
        const labels=F.distrettoZone!==false?zone.map(v=>`<span class="atlas-zona" style="--x:${v.x+2}%;--y:${v.y+2}%">
            ${E(D.zoneLotti[v.zona].nome)}</span>`).join(''):'';
        const icone=punti.map(({lotto,x,y})=>{
            const o=occupati.get(lotto.id);
            const nome='Lotto '+lotto.id.split('-')[1]+' · '+D.zoneLotti[lotto.zona].nome+
                (o?' · '+s.societa[o.societa].nome:' · libero');
            const arte=lotto.zona==='estrattiva'?'grano':o?.tipo==='deposito'?'deposito':o?.tipo==='negozio'?'negozio':'pane';
            return `<button type="button" class="atlas-lotto ${o?'occupato':'libero'} ${o?.societa===c.id?'proprio':''} ${F.lottoAtlante===lotto.id?'seguito':''}" style="--x:${x}%;--y:${y}%"
                data-action="lotto-mappa" data-id="${E(lotto.id)}" aria-label="${E(nome)}" title="${E(nome)}">
                ${o?`<span class="arte-distretto arte-${arte}" aria-hidden="true"></span>`:'<span aria-hidden="true">+</span>'}</button>`;
        }).join('');
        const svg=definizioni+`<rect width="100" height="100" fill="#a9b480"/>${piazzole}
            <path d="M0 49h100M50 0v100" stroke="#f8e5b8" stroke-width="4.1"/><path d="M0 49h100M50 0v100" stroke="#66726c" stroke-width="2.8"/>
            <path d="M0 49h100M50 0v100" stroke="#dfd7a9" stroke-dasharray="2 1" stroke-width=".22"/>`+
            (F.distrettoRotte!==false?flussi:'');
        return `<div class="atlante-layout"><section class="card map-shell">
            <div class="atlante-titolo"><div><h2>${E(comune.nome)}</h2><small>Seed ${U.atlante.seme(s)} · Distretto</small></div>
                <div class="segment">${toggleMappa('Zone','zone',F.distrettoZone!==false)}
                    ${toggleMappa('Rotte interne','rotte',F.distrettoRotte!==false)}</div></div>
            ${controlli}${corniceMappa('distretto:'+U.atlante.seme(s)+':'+luogo,comune.nome,svg,labels+icone)}
            <div class="row">${pill('+ Lotto libero')}${pill('Edificio · lotto occupato','blue')}${pill('Contorno verde · sede propria')}
                ${btn('Elenco e preventivi','distretto-tab',luogo+':costruisci')}</div></section>
            ${riepilogoDistretto(s,c,luogo,occupati,false)}</div>`;
    }

    U.views.mappa = () => {
        const s = U.s,c = societaAtlante(s),p = F.prodotto;
        const t=c.transito.find(x=>x.id===F.spedizioneAtlante);
        if(t&&(!U.pannelloSelezionato()||U.pannelloSelezionato()==='mappa')){
            const v=posizioneSpedizione(s,t);
            const luogo=v?(v.quota<.5?v.a:v.b):t.a;
            if(D.citta[luogo].zona!==F.zona)selezionaLuogo(luogo);
        }
        const zona=F.zona;
        const vista = F.mappaLayer || 'base';
        const layer = visteMappa[vista];
        const comune=punti => punti.includes(F.luogo)?F.luogo:punti[0];
        const punti = D.citta.flatMap((x,i) => x.zona === zona ? [i] : []);
        const strade = D.reteStradale(s).filter(([a,b]) => punti.includes(a) || punti.includes(b));
        const recenti = [...Object.values(s.flussi),...s.ultimiFlussi].filter(f => f.id === c.id);
        const allarmi = new Set(D.allarmi(s,c).filter(x=>x.sede).map(x=>x.sede));
        const occupati = D.terreniOccupati(s);
        const indicatori = [], righe = [];
        const marcatori = punti.map(i => {
            const x = uid(i);
            const sedi = c.sedi.filter(t => t.luogo === i);
            const classi = sedi.map(t => classeSede(t,allarmi));
            const stato = ['ferma','owned','sospesa'].find(k=>classi.includes(k)) || '';
            const misura = misureMappa(s,c,i,p,vista,occupati);
            if (vista!=='base') indicatori.push(`<circle class="map-halo" style="--halo:${misura.colore||layer.colore}" cx="${x.x}" cy="${x.y}" r="${(2+misura.intensita*7.2).toFixed(1)}"/>`);
            righe.push([btn(x.nome,'luogo-mappa',i,'text-button'),E(misura.nota),sedi.length ? N(sedi.length) : '—',D.portuale(s,i) ? 'Scalo' : E(x.tipo)]);
            return `<button type="button" class="map-point ${x.tipo === 'Città' ? 'urban' : ''} ${stato}"
                style="--x:${x.x}%;--y:${x.y}%;--scala-abitato:${D.clamp(Math.sqrt(s.pop[i]/D.comune(s,i).abitanti),.7,1.5)}" data-action="luogo-mappa" data-id="${i}" aria-pressed="${F.luogo === i}"
                aria-label="${E(x.nome)} · ${E(misura.nota)}${sedi.length ? ' · '+sedi.length+' sedi' : ''}" title="${E(misura.nota)}">
                <span class="map-edificio arte-distretto arte-${D.portuale(s,i)?'deposito':sedi.some(z=>z.tipo==='impianto')?'pane':x.tipo==='Città'?'ufficio':'negozio'}" aria-hidden="true"></span>
                <span class="dot" aria-hidden="true"></span>${sedi.length ? `<span class="map-site" aria-hidden="true">${sedi.length}</span>` : ''}
                <span class="map-label" aria-hidden="true">${E(x.nome)}${vista==='settori'?' · '+E(misura.nota.split(' · ').pop()):vista==='abitanti'?' · '+N(s.pop[i]):''}</span></button>`;
        }).join('');
        const locale=comune(punti);
        return U.pannelli('Pannelli del territorio',[
            ['mappa','Mappa regionale',()=>`<div class="atlante-layout"><section class="card map-shell">
                <div class="atlante-titolo"><div><h2>${E(D.regioni[zona])}</h2><small>Seed ${U.atlante.seme(s)}</small></div>
                    <div class="segment" aria-label="Livelli di rete">${toggleMappa('Strade','strade',F.mappaStrade!==false)}
                        ${toggleMappa('Collegamenti','collegamenti',F.mappaCollegamenti!==false)}
                        ${toggleMappa('Flussi merci','flussi',F.mappaFlussi!==false)}
                        ${toggleMappa('Mezzi','mezzi',F.mappaMezzi!==false)}</div></div>
                <div class="segment" aria-label="Regione">${D.regioni.map((r,i) => btn(r,'zona',i,i === zona ? 'active' : '')).join('')}</div>
                <div class="map-controls controls"><div class="segment" aria-label="Livello informativo">${Object.entries(visteMappa).map(([id,l]) =>
                    btn(l.nome,'layer-mappa',id,vista === id ? 'active' : '')).join('')}</div>
                    ${label('Prodotto di riferimento',`<select data-change="prodotto-mappa">${U.prodotti(p)}</select>`)}</div>
                <div class="row controls atlante-selettori">${selettoreAtlante(s,c)}</div>
                ${territorioSvg(s,zona,strade,c,recenti,marcatori,indicatori.join(''))}</section>
                ${riepilogoDistretto(s,c,locale,occupati)}</div>`],
            ['distretto','Mappa del distretto',()=>vistaDistretto(s,c,occupati)],
            ['legenda','Legenda e località',()=>card('Località · '+D.regioni[zona],`<div class="map-legend"><span class="halo-swatch" style="--halo:${layer.colore}" aria-hidden="true"></span><small>${layer.legenda}</small>
                    ${pill('● Sede attiva','blue')}${pill('● Sospesa','warm')}${pill('● Criticità','red')}
                    ${pill('Viola · Collegamento configurato')}${pill('Azzurro · Traffico osservato','blue')}${pill('Mezzo · Spedizione in corso')}
                    ${pill('Strada tratteggiata al bordo · Altra regione')}</div>
                ${table(['Comune',layer.nome,'Sedi proprie','Tipo'],righe)}`)],
            ['movimenti','Movimenti merci',()=>card('Ultimi movimenti',recenti.length ? table(['Merce','Da','A','Unità','Nolo'],recenti.slice(0,24).map(f =>
                [E(D.prodotti[f.p].nome),E(D.citta[f.a].nome),E(D.citta[f.b].nome),N(f.q),M(f.costo)])) : no('Le rotte compaiono quando spedisci o attivi rifornimenti automatici.'))+
                U.vistaSpedizioni(c)]
        ]);
    };

    function trovaProdotti() {
        const filtro = F.ricerca.toLocaleLowerCase('it-IT').trim();
        const valori = D.prodotti.map((x,i) => ({x,i})).filter(({x}) =>
            (!F.settore || x.settoreId === F.settore) && (!filtro || (x.nome+' '+x.famiglia).toLocaleLowerCase('it-IT').includes(filtro)));
        return valori.sort((a,b) => a.x.livello-b.x.livello || a.x.nome.localeCompare(b.x.nome));
    }

    function catalogoProdotti() {
        const elenco = trovaProdotti();
        const limit = F.elencoTutto ? elenco.length : 18;
        return `<small>${N(elenco.length)} prodotti corrispondenti</small>
            <div class="catalog">${elenco.slice(0,limit).map(({x,i}) => `<button type="button" class="${i === F.prodotto ? 'active' : ''}"
                data-action="filiera" data-id="${i}"><b>${E(x.nome)}</b><small>${E(x.famiglia)} · Stadio ${x.livello}</small></button>`).join('')}</div>
            ${elenco.length > 18 ? btn(F.elencoTutto ? 'Mostra meno' : 'Mostra tutti','catalogo') : ''}`;
    }

    const nomiImpianto={grano:'Coltiva il grano',farina:'Apri un mulino',pane:'Apri un forno'};
    const nomeImpianto=x=>nomiImpianto[x.id] || (x.risorsa ? 'Apri sito produttivo' : 'Apri impianto');

    function faseFiliera(s,c,nodo,luogo,produttivo) {
        const {p,richiesta,scorte,arrivi,manca,sede,deposito}=nodo;
        const x=D.prodotti[p],listino=D.quotazione(s,luogo,p);
        const costo=D.prezzoGrado(listino,'standard');
        const q=produttivo ? 0 : Math.min(manca,listino.disponibili,D.spazio(c,luogo),Math.floor(D.cassa(c)/costo));
        const progetto=sede ? null : D.comuneFiliera(s,c,p,luogo);
        const sedeLuogo=progetto?.luogo ?? sede?.luogo ?? luogo;
        const citta=D.citta[sedeLuogo].nome;
        const tratta=sedeLuogo!==luogo ? ' · '+N(D.distanza(s,luogo,sedeLuogo))+' km' : '';
        const attiva=sede && sede.aperta && sede.personale && sede.ritmo;
        const esito=sede ? attiva?'Sede attiva':'Sede da avviare' : progetto ?
            progetto.preventivo.errore?'Investimento da verificare':'Sede da costruire' : 'Lotti esauriti o assenti';
        return `<article class="filiera-fase" data-prodotto="${E(x.id)}">
            <div class="row between"><h4>${E(x.nome)}</h4>${pill(esito,attiva?'':'warm')}</div>
            <small>${x.input.length ? x.input.map(([i,dose])=>N(dose)+' '+E(D.prodotti[i].nome)).join(' + ')+' per unità' : 'Materia prima'}
                · ${E(citta)}${tratta}${progetto?' · '+M(progetto.preventivo.totale):''}</small>
            <div class="row filiera-valori">${pill('Piano '+N(richiesta)+' u.')}${pill('Scorte '+N(scorte))}${arrivi?pill('In viaggio '+N(arrivi),'blue'):''}
                ${manca?pill((produttivo?'Da produrre ':'Mancano ')+N(manca),'warm'):pill(richiesta?'Coperto':'Non serve ora')}
                ${pill('Prezzo acquisto '+M(costo)+'/u.')}</div>
            <div class="row">
                ${q?btn('Compra '+x.nome.toLocaleLowerCase('it-IT'),'filiera-compra',luogo+':'+p+':'+q,'primary'):''}
                ${!produttivo && deposito!==undefined && manca?btn('Trasferisci scorte','filiera-trasferisci',deposito+':'+luogo+':'+p+':'+manca):''}
                ${sede?btn('Spedisci a una sede','rotta-spedisci',sede.id)+btn('Gestisci sede','sede',sede.id,'text-button'):progetto?btn(nomeImpianto(x),'build-filiera','impianto:'+progetto.luogo+':'+p):''}
                ${btn('Fornitori','piano-mercato',luogo+':'+p,'text-button')}${btn('Acquisto o produzione?','filiera-confronto',luogo+':'+p+':'+Math.max(1,richiesta||nodo.completa))}
            </div>
        </article>`;
    }

    function sboccoFiliera(s,c,p,luogo,magazzino) {
        if (magazzino) {
            const depositi=c.sedi.filter(x=>x.tipo==='deposito' && x.luogo===luogo);
            const deposito=depositi.find(x=>x.aperta && x.personale) || depositi[0];
            return card('Arrivo in magazzino',`<div class="row between"><div><b>${E(D.citta[luogo].nome)}</b><br>
                <small>${deposito? 'Magazzino della società':'Nessun magazzino tuo qui'}</small></div>
                ${pill('Scorte del prodotto '+N(D.scorta(c,luogo,p))+' u.')}
                ${pill('In viaggio '+N(D.inArrivo(c,luogo,p))+' u.','blue')}</div>
                <div class="row">${deposito ? btn('Ricevi da una sede','rotta-ricevi',deposito.id+':'+p,'primary')+
                    btn('Gestisci magazzino','sede',deposito.id) :
                    btn('Apri magazzino','build-filiera','deposito:'+luogo+':'+p,'primary')}${btn('Logistica','go','logistica')}</div>`,'filiera-sbocco');
        }
        const negozi=c.sedi.filter(x=>x.tipo==='negozio' && x.luogo===luogo);
        const punti=negozi.filter(x=>D.articoliNegozio(x).some(v=>v.p===p));
        const negozio=punti.find(x=>x.aperta && x.personale && x.ritmo) || punti[0];
        const daAmpliare=negozi.find(x=>D.articoliNegozio(x).length<D.postiNegozio(x.livello)) || negozi[0];
        const q=D.quotazione(s,luogo,p);
        return card('Vendita al dettaglio',`<div class="row between"><div><b>${E(D.citta[luogo].nome)}</b><br>
            <small>${negozio ? (negozio.aperta && negozio.personale && negozio.ritmo ? 'Punto vendita già operativo' : 'Punto vendita da attivare') : 'Il prodotto non è in vendita in un tuo negozio qui'}</small></div>
            ${pill('Domanda '+N(q.domanda)+' u./mese','blue')}${pill('Prezzo '+M(q.prezzo)+'/u.')}</div>
            <div class="row">${negozio?btn('Assortimento','sede-assortimento',negozio.id,'primary'):
                btn('Apri punto vendita','build-filiera','negozio:'+luogo+':'+p,'primary')}
                ${negozio?btn('Ricevi da una sede','rotta-ricevi',negozio.id+':'+p):daAmpliare?btn('Usa un negozio esistente','sede-assortimento',daAmpliare.id+':'+p):''}
                ${btn('Confronta i comuni','filiera-sbocchi',p)}${btn('Commesse','go','commesse','text-button')}</div>`,'filiera-sbocco');
    }

    function selezioneFiliera(c) {
        const profili=(F.filierePerSocieta ||= {});
        if(!profili[c.id])profili[c.id]={prodotto:F.prodotto,viste:{}};
        return profili[c.id];
    }
    function impostazioniFiliera(c) {
        const scheda=selezioneFiliera(c);
        return scheda.viste[scheda.prodotto] ||= {luogo:c.hq,quantita:25,arrivo:'negozio',modo:'vendi'};
    }

    // Le catene ramificate mostrano uno stadio per volta, con i collegamenti esplicitati sui nodi.
    function mappaFiliera(c,p,piano,fasi,arrivo,luogo) {
        const lineare=piano.every((n,i)=>{
            const input=D.prodotti[n.p].input;
            return i===0?!input.length:input.length===1 && input[0][0]===piano[i-1].p;
        });
        const separatore=lineare?'<div class="mappa-freccia" aria-hidden="true">→</div>':'';
        const nodo=n=>{
            const x=D.prodotti[n.p], attiva=n.sede?.aperta && n.sede.personale && n.sede.ritmo;
            const stato=n.manca===0?'Coperto':attiva?'Sede attiva':n.sede?'Da avviare':'Da rifornire / costruire';
            const arte=x.id==='grano'?'grano':x.id==='farina'?'mulino':x.id==='pane'?'pane':null;
            return `<button class="mappa-nodo" data-action="filiera-fase-focus" data-id="${n.p}">${arte?`<span class="arte-distretto arte-${arte}" aria-hidden="true"></span>`:`<img src="arte/${x.risorsa?"grano":"fabbrica"}.webp" alt="">`}<strong>${E(x.nome)}</strong><small>${E(stato)}</small><span>${N(n.scorte)} in scorta comune · ${N(n.manca)} da coprire</span>${n.sede?.inventarioDedicato?`<small>Scorte dedicate: ${N(D.scortaSede(c,n.sede,n.p))}</small>`:''}${x.input.length?`<small>Riceve: ${x.input.map(([i,q])=>N(q)+' × '+E(D.prodotti[i].nome)).join(', ')}</small>`:''}</button>`;
        };
        const desiderato=impostazioniFiliera(c).stadio;
        const stadio=fasi.has(desiderato)?desiderato:[...fasi.keys()].at(-1);
        const visibili=lineare?[...fasi]:[[stadio,fasi.get(stadio)||[]]];
        return card('La tua catena produttiva',`${lineare?'':label('Stadio nello schema',`<select data-change="stadio-filiera">
            ${[...fasi.keys()].map(i=>option(i,'Stadio '+i,stadio)).join('')}</select>`)}
            <div class="mappa-filiera lineare" data-filiera="${E(c.id)}:${p}:${luogo}:${E(arrivo)}:${lineare?'catena':stadio}" aria-label="Schema della filiera">
                ${visibili.map(([livello,nodi])=>lineare?`<div class="mappa-stadio"><small>Stadio ${livello}</small><div class="mappa-nodi">${nodi.map(nodo).join('')}</div></div>`:
                    nodi.map(nodo).join('')).join(separatore)}
                ${lineare?`<div class="mappa-freccia" aria-hidden="true">→</div><div class="mappa-sbocco"><span class="arte-distretto arte-${arrivo==='Magazzino'?'deposito':'negozio'}" aria-hidden="true"></span><b>${E(arrivo)} · ${E(D.prodotti[p].nome)}</b><button data-action="filiera-sbocco-focus">Gestisci destinazione</button></div>`:''}</div>`);
    }
    function verificaTrimestre(piano) {
        const voci=piano.consuntivi.map(r=>`<div class="line"><b>${E(U.date(r.mese))} · ${N(r.volume)} u. prodotte</b>
            <small>${r.presente?'Costo in stabilimento '+M(r.costo)+(r.volume?' · '+U.decimi.format(r.costo/r.volume)+' €/u.':''):'Impianto assente nel consuntivo.'}</small>
            <small>Scarto sul volume programmato · ${N(r.volume-piano.q)} u.</small></div>`);
        return card('Verifica del piano',`<b>${N(piano.q)} u./mese · previsione del mese ${E(U.date(piano.mese))}</b>
            <small>${E(D.citta[piano.origine].nome)} · costo previsto in stabilimento ${M(piano.costoFabbrica)} al mese.
            Acquisto alternativo iniziale ${U.decimi.format(piano.prezzo)} €/u.</small>
            ${voci.join('')||'<small>In attesa del primo dei tre mesi interi successivi.</small>'}`);
    }
    U.forms['volume-confronto']=(form,el)=>mostraConfronto(el.dataset.id+':'+Number(form.get('q')),el.dataset.scheda);
    U.actions['annota-piano']=id=>{
        const [luogo,p,q]=id.split(':').map(Number);
        U.comando('annotaPiano',{luogo,p,q},'Previsione registrata',()=>mostraConfronto(id,'verifica'));
    };
    U.actions['confronto-scheda']=id=>{
        const [luogo,p,q,tab]=id.split(':');
        mostraConfronto([luogo,p,q].join(':'),tab);
    };
    U.actions['filiera-confronto']=id=>mostraConfronto(id);
    function mostraConfronto(id,scheda){
        const [luogo,p,q]=id.split(':').map(Number),s=U.s,c=U.own();
        const v=D.confrontoApprovvigionamento(s,c,p,luogo,q);
        if(!v)return;
        const z=v.produzione,contratto=D.preventivoContrattoAcquisto(s,p,luogo,q,6);
        const piano=c.previsioniFiliera?.find(r=>r.p===p&&r.luogo===luogo);
        const soglia=n=>n===null?'Nessun pareggio':N(n)+' u./mese'+(n>z.capacita?' · oltre capacità':'');
        const comprabili=Math.max(0,Math.min(q,v.disponibili,D.spazio(c,luogo),Math.floor(D.cassa(c)/v.acquisto)));
        const schede=[
            ['mercato','Mercato',M(v.totaleAcquisto),()=>card('Acquista sul mercato',`<b>${M(v.acquisto)}/u. · ${N(comprabili)} acquistabili ora</b>
                <small>Consegna al deposito comune di ${E(D.citta[luogo].nome)}.</small><div class="row">
                ${btn('Acquista '+N(comprabili)+' u.','acquisto-guidato',id,'primary',!comprabili)}
                ${btn('Altri fornitori','piano-mercato',luogo+':'+p)}</div>`)],
            ['contratto','Contratto',contratto?M(contratto.mensile):'Max 500 u.',()=>card('Contratto a prezzo fisso',`
                <b>${contratto?M(contratto.prezzo)+'/u. per 6 mesi':'Un contratto copre fino a 500 u./mese'}</b>
                <small>Prime consegne dal prossimo mese. Il preventivo riporta impegno e penali.</small>
                ${btn('Configura contratto','contratto-acquisto',luogo+':'+p+':'+Math.min(q,500),'primary')}`)],
            ['impianto','Impianto',z?M(z.totale):'Sito assente',()=>z?card('Produci in proprio',`<b>${E(D.citta[z.luogo].nome)} · ${N(z.possibile)} u. producibili ora</b>
                <small>${z.fattibile?'Piano coperto secondo la stima corrente.':E(z.errore||z.collo||'Volume oltre la capacità.')}</small>
                <p>Pareggio operativo · ${soglia(z.pareggioCassa)}<br>Pareggio con ammortamento · ${soglia(z.pareggioEconomico)}</p>
                <details><summary>Costi, capitale necessario e rientro</summary>
                <p>Risparmio operativo teorico sul mercato ${U.valore(z.risparmio)}/mese al volume scelto, prima di interessi e imposte.
                Nolo ${M(z.nolo)} e costi fissi dell’intera sede inclusi nel confronto.</p>
                <p>Investimento ${M(z.investimento)} · fondi per materiali, lavorazione, trasporto e spese fisse del primo mese ${M(z.circolante)}.
                Cassa residua dopo la riserva direzionale ${U.valore(z.cassaLibera)}.</p>
                <small>${z.esistente?'Impianto già di proprietà.':z.rientro===null?'Rientro non stimabile al volume richiesto.':'Rientro semplice stimato in '+N(Math.ceil(z.rientro))+' mesi a prezzi e volumi costanti.'}</small></details>
                <div class="row">${z.esistente?btn('Gestisci impianto','sede',z.idSede,'primary'):btn('Preventivo impianto','build-filiera','impianto:'+z.luogo+':'+p+':misto','primary')}
                ${(!piano||s.mese>piano.mese+3)&&q<=20000?btn('Registra previsione trimestrale','annota-piano',id):''}</div>`):no('Nessun sito disponibile.')],
        ];
        if(piano)schede.push(['verifica','Verifica',N(piano.consuntivi.length)+'/3 mesi',()=>verificaTrimestre(piano)]);
        const attiva=schede.find(r=>r[0]===scheda)||schede[0];
        U.apri('Come rifornire · '+D.prodotti[p].nome,`<form data-form="volume-confronto" data-scheda="${attiva[0]}" data-id="${luogo}:${p}" class="row controls">
            ${label('Unità al mese · '+D.citta[luogo].nome,U.inputNum('q',Math.min(q,20000),1,20000))}${U.send('Ricalcola')}</form>
            <nav class="opzioni-industriali" aria-label="Alternative mensili">${schede.map(([k,t,tot])=>
                `<button type="button" data-action="confronto-scheda" data-id="${E(id+':'+k)}" aria-pressed="${k===attiva[0]}"><strong>${t}</strong><small>${E(tot)}</small></button>`).join('')}</nav>
            ${attiva[3]()}`,'cassetto');
    }
    U.actions['filiera-fase-focus']=id=>{
        const s=U.s,c=U.own(),prodotto=selezioneFiliera(c).prodotto,{luogo,quantita,modo}=impostazioniFiliera(c);
        const produzione=modo==='produci';
        const fase=D.pianoFiliera(s,c,prodotto,luogo,quantita,produzione).find(n=>n.p===Number(id));
        if (fase) U.apri(D.prodotti[fase.p].nome,faseFiliera(s,c,fase,luogo,produzione && fase.p===prodotto),'cassetto');
    };
    U.actions['filiera-sbocco-focus']=()=>U.apriPannello('filiere','destinazione');
    function pannelloRete(s,c,p,v) {
        const arrivo=v.arrivo==='magazzino'?'deposito':'negozio';
        const tratte=D.reteFiliera(s,c,p,v.luogo,v.quantita,arrivo);
        const testi={destinazione:'Manca la sede di arrivo',ferma:'Destinazione ferma',origineFerma:'Origine ferma',fonte:'Manca una fonte interna',
            automatica:'Rifornimento automatico',locale:'Scorte locali condivise',proposta:'Da collegare'};
        const sede=x=>x.tipo==='impianto'?D.prodotti[x.p].nome:x.tipo==='deposito'?'Magazzino':'Negozio';
        const descrivi=r=>D.prodotti[r.p].nome+' → '+(r.prodottoDest===null?((r.dest?.tipo||arrivo)==='deposito'?'Magazzino':'Negozio'):D.prodotti[r.prodottoDest].nome);
        const nuove=tratte.filter(r=>r.stato==='proposta');
        const attive=tratte.filter(r=>['locale','automatica'].includes(r.stato)).length;
        const indice=v.tratta>=0&&v.tratta<tratte.length?v.tratta:Math.max(0,tratte.findIndex(r=>!['locale','automatica'].includes(r.stato)));
        const r=tratte[indice], target=r.regola?.q??r.target;
        const mancanti=Math.max(0,target-(r.scorte||0)-(r.viaggio||0));
        const azioni=[];
        if(r.stato==='destinazione'){
            if(r.prodottoDest===null)azioni.push(btn('Scegli lo sbocco','filiera-sbocco-focus'));
            else azioni.push(btn('Valuta impianto','filiera-fase-focus',r.prodottoDest));
        } else if(r.stato==='ferma'||r.stato==='origineFerma'){
            azioni.push(btn('Gestisci sede','sede',r.stato==='ferma'?r.dest.id:r.origine.id));
        } else {
            if(r.stato==='automatica'||r.stato==='proposta')azioni.push(btn('Gestisci tratta','rete-tratta',r.origine.id+':'+r.dest.id+':'+r.p+':'+r.target));
            if(r.stato==='fonte')azioni.push(btn('Valuta produzione interna','filiera-fase-focus',r.p));
            if(r.stato==='fonte'||mancanti)azioni.push(btn('Valuta forniture','filiera-confronto',r.dest.luogo+':'+r.p+':'+(mancanti||target)));
            const viaggio=D.movimento(c,r.dest.luogo,r.p,D.idInventario(r.dest))[0];
            if(viaggio)azioni.push(btn('Segui la consegna','atlante-segui',c.id+':'+viaggio.id));
        }
        return card('Collegamenti della filiera',`<div class="row">${pill(N(attive)+' di '+N(tratte.length)+' collegamenti locali o automatici')}
            ${nuove.length?btn('Attiva '+N(nuove.length)+' rifornimenti','rete-attiva','','primary'):''}</div>
            ${label('Passaggio',`<select data-change="rete-passaggio">${tratte.map((r,i)=>option(i,descrivi(r)+' · '+testi[r.stato],indice)).join('')}</select>`)}
            <div class="projection"><b>${E(descrivi(r))}</b><span>${E(testi[r.stato])}</span>
            ${r.origine?`<small>Da ${E(sede(r.origine))} · ${E(D.citta[r.origine.luogo].nome)} · ${N(D.scortaSede(c,r.origine,r.p))} u. disponibili</small>`:''}
            ${r.dest?`<small>A ${E(sede(r.dest))} · ${E(D.citta[r.dest.luogo].nome)} · ${N(r.scorte)} in sede, ${N(r.viaggio)} in arrivo</small>
                <small>Scorta obiettivo ${N(target)} u. · ${mancanti?'da coprire '+N(mancanti)+' u.':'coperta'}</small>`:''}
            ${r.regola&&mancanti&&r.origine?`<small>${r.viaggio?'Consegne in corso. ':''}${D.scortaSede(c,r.origine,r.p)===0?'In attesa di scorte in partenza.':!D.limiteRotta(s,c,{origine:r.origine,destinazione:r.dest,p:r.p},D.servizioRotta(c,r.regola),c.mandatoCda?.riserva||0)?'Spedizione in attesa di capacità, spazio, cassa o lotti validi.':'Prossimo rifornimento al passaggio del giorno.'}</small>`:''}
            ${r.quantita>5000?`<small>Fabbisogno del lotto ${N(r.quantita)} u. · massimo per rifornimento 5.000 u.</small>`:''}
            <div class="row">${azioni.join('')}</div></div>`);
    }
    U.changes['rete-passaggio']=id=>{impostazioniFiliera(U.own()).tratta=Number(id);U.render();};
    U.actions['rete-attiva']=()=>{
        const c=U.own(),p=selezioneFiliera(c).prodotto,v=impostazioniFiliera(c);
        const dati={p,luogo:v.luogo,q:v.quantita,arrivo:v.arrivo==='magazzino'?'deposito':'negozio'};
        const nuove=D.reteFiliera(U.s,c,p,dati.luogo,dati.q,dati.arrivo).filter(r=>r.stato==='proposta');
        if(!nuove.length)return;
        U.conferma('Attiva rifornimenti',nuove.map(r=>D.prodotti[r.p].nome+' · '+D.citta[r.origine.luogo].nome+' → '+D.citta[r.dest.luogo].nome+' · obiettivo '+N(r.target)+' u.').join(' / ')+'. I trasporti partono quando servono scorte e il nolo viene addebitato alla spedizione.',
            ()=>U.comando('collegaFiliera',dati,e=>N(e.collegate)+' rifornimenti attivati'),'Attiva');
    };
    U.views.filiere = () => {
        const s=U.s,c=U.own(),p=selezioneFiliera(c).prodotto,x=D.prodotti[p],v=impostazioniFiliera(c);
        const {luogo,quantita}=v;
        const produzione=v.modo==='produci';
        const magazzino=v.arrivo==='magazzino';
        const arrivo=magazzino?'Magazzino':'Negozio';
        const piano=D.pianoFiliera(s,c,p,luogo,quantita,produzione);
        const fasi=new Map();
        for (const n of piano) {
            const livello=D.prodotti[n.p].livello;
            if (!fasi.has(livello)) fasi.set(livello,[]);
            fasi.get(livello).push(n);
        }
        const progetto=c.progetti[p];
        const lineare=piano.every(n=>D.prodotti[n.p].input.length<=1);
        const catena=lineare && piano.length<=5 ? piano.map(n=>E(D.prodotti[n.p].nome)).join(' → ')+' → '+arrivo :
            N(piano.length)+' beni · '+N(fasi.size)+' stadi · '+arrivo;
        const fase=piano.find(n=>n.p===v.materiale)||piano.find(n=>n.p!==p&&n.manca>0)||piano.at(-1);
        const propri=new Set(c.sedi.flatMap(a=>a.tipo==='negozio'?D.articoliNegozio(a).map(z=>z.p):a.tipo==='impianto'?[a.p]:[]));
        return heading('','Costruisci la filiera',x.nome+' · '+D.citta[luogo].nome+' · '+N(quantita)+' u.')+
            card('',label('Scegli la filiera',`<select data-change="prodotto-filiera">
                ${propri.size?`<optgroup label="Prodotti della società">${[...propri].sort((a,b)=>D.prodotti[a].nome.localeCompare(D.prodotti[b].nome,'it'))
                    .map(i=>option(i,D.prodotti[i].nome,p)).join('')}</optgroup>`:''}
                ${U.prodotti(p,(_,i)=>!propri.has(i))}</select>`))+
            U.pannelli('Pannelli della filiera',[
                ['schema','Schema',()=>mappaFiliera(c,p,piano,fasi,arrivo,luogo)],
                ['rete','Collegamenti',()=>pannelloRete(s,c,p,v)],
                ['impostazioni','Imposta filiera',()=>card('',`<div class="row controls filiera-controlli">
                ${label('Comune di arrivo',`<select data-change="luogo-filiera">${U.luoghi(luogo)}</select>`)}
                ${label('Quantità',`<select data-change="quantita-filiera">${[1,10,25,50,100].map(n=>option(n,n+' u.',quantita)).join('')}</select>`)}
            </div><p class="filiera-percorso">${catena}</p>
            <div class="segment" aria-label="Destinazione finale">${btn('Destina al negozio','filiera-arrivo','negozio',magazzino?'':'active')}
                ${btn('Destina al magazzino','filiera-arrivo','magazzino',magazzino?'active':'')}</div>
            <div class="segment">${btn(magazzino?'Rifornisci il magazzino':'Rifornisci il negozio','filiera-modo','vendi',produzione?'':'active')}
                ${btn('Produci in proprio','filiera-modo','produci',produzione?'active':'')}</div>
            <small>${produzione?(x.input.length ? 'Per produrre '+E(x.nome.toLocaleLowerCase('it-IT'))+' ti serve '+x.input.map(([i])=>E(D.prodotti[i].nome.toLocaleLowerCase('it-IT'))).join(' e ')+'. Puoi acquistare i materiali o produrli negli impianti a monte.' :
                'Apri un sito produttivo dove è presente la risorsa e organizza la consegna.'):
                'Usa le scorte locali, compra il prodotto finito o ricevilo da una tua sede.'}</small>`)],
                ['materiali','Materiali',()=>`<section class="card"><h3>Materie prime, componenti e prodotto</h3>
                ${label('Componente',`<select data-change="componente-filiera">${[...fasi].map(([i,nodi])=>
                    `<optgroup label="Stadio ${i}">${nodi.map(n=>option(n.p,D.prodotti[n.p].nome,fase?.p)).join('')}</optgroup>`).join('')}</select>`)}
                ${fase?faseFiliera(s,c,fase,luogo,produzione&&fase.p===p):''}
            </section>`],
                ['destinazione','Destinazione',()=>sboccoFiliera(s,c,p,luogo,magazzino)],
                ['distinta','Distinta e ricerca',()=>`<section class="card"><h3>Distinta, ricerca e catalogo</h3>
                ${table(['Bene','Stadio','Senza scorte','In piano'],piano.map(n=>[E(D.prodotti[n.p].nome),N(D.prodotti[n.p].livello),N(n.completa),N(n.richiesta)]))}
                <div class="row">${pill('Tecnologia '+N(D.livelloTecnologia(s,c,p))+'/100')}
                    ${progetto ? pill('Ricerca fino a '+U.date(progetto.arriva),'blue') :
                    btn('Ricerca · '+M(D.costoRicerca(c,p)),'ricerca',p,'',(c.ricerca[p]||0)>=5 || D.cassa(c)<D.costoRicerca(c,p))}</div>
                <div class="row controls">${label('Cerca',`<input type="search" data-input="cerca-catalogo" value="${E(F.ricerca)}">`)}
                    ${label('Settore',`<select data-change="settore-catalogo">${U.settori(F.settore,true)}</select>`)}</div>
                <div id="catalog-results" class="gapped">${catalogoProdotti()}</div></section>`]
            ]);
    };

    U.changes['stadio-filiera']=v=>{impostazioniFiliera(U.own()).stadio=Number(v);U.render();};
    U.changes['componente-filiera']=v=>{impostazioniFiliera(U.own()).materiale=Number(v);U.render();};
    Object.assign(U.actions,{
        'filiera-arrivo':id=>{impostazioniFiliera(U.own()).arrivo=id;U.render();},
        'filiera-modo':id=>{impostazioniFiliera(U.own()).modo=id;U.render();},
        'filiera-compra':id=>{
            const [luogo,p,q]=id.split(':').map(Number);
            const costo=D.prezzoGrado(D.quotazione(U.s,luogo,p),'standard');
            U.conferma('Rifornisci la filiera',N(q)+' u. di '+D.prodotti[p].nome+' per '+D.citta[luogo].nome+' · '+M(costo*q),
                ()=>U.comando('importa',{luogo,p,q,grado:'standard',pagamento:'cassa'},'Scorte aggiornate'),'Acquista');
        },
        'filiera-trasferisci':id=>{
            const [da,luogo,p,manca]=id.split(':').map(Number);
            const s=U.s,c=U.own();
            const q=Math.min(manca,D.scorta(c,da,p),D.spazio(c,luogo),D.residuoCorriere(s,da,luogo));
            if (!q) return U.toast('Spazio o capacità di trasporto esauriti.',true);
            const costo=D.nolo(s,da,luogo,q,c), giorni=D.giorniRotta(s,da,luogo,c);
            U.conferma('Trasferisci le scorte',N(q)+' u. di '+D.prodotti[p].nome+' · '+D.citta[da].nome+' → '+D.citta[luogo].nome+' · '+giorni+' g · '+M(costo),
                ()=>U.comando('trasferisci',{luogo:da,dest:luogo,p,q},'Merce in viaggio'),'Spedisci');
        },
        'filiera-sbocchi':id=>{
            const p=Number(id),s=U.s,c=U.own();
            const comuni=D.citta.map((l,i)=>({l,i,q:D.quotazione(s,i,p)})).sort((a,b)=>b.q.domanda-a.q.domanda).slice(0,8);
            U.apri('Dove vendere '+D.prodotti[p].nome.toLocaleLowerCase('it-IT'),table(['Comune','Domanda stimata','Prezzo','Punto vendita'],
                comuni.map(({l,i,q})=>[E(l.nome),N(q.domanda)+' u./mese',M(q.prezzo)+'/u.',
                    btn(c.sedi.some(x=>x.luogo===i && D.articoliNegozio(x).some(v=>v.p===p))?'Usa il tuo comune':'Pianifica qui','filiera',p+':'+i)])),'cassetto');
        }
    });

    U.views.guida = () => heading('Guida','Come si gioca','Avanza un giorno per seguire produzione, spedizioni e vendite. Chiudi mese esegue i giorni rimanenti e registra i consuntivi.') +
        `<div class="grid">
            ${card('Primi incassi',`<ol><li>Con la Startup inizi con un negozio e scorte di pane. In Mappa confronta la domanda e scegli un comune per espanderti.</li>
            <li>In Mercato puoi rifornire un negozio dai grossisti. In Commesse trovi contratti di fornitura con cauzione e pagamento a scadenza.</li>
            <li>Chiudi il mese e confronta utile e cassa in Bilancio. Il valore delle scorte e le fatture aperte spiegano parte della differenza.</li></ol>`)}
            ${card('Dalla materia prima al prodotto finito',`<p>In Filiere seleziona un bene e calcola la distinta fino alle materie prime. La mappa mostra dove estrarle.</p>
            <p>Le linee lavorano dal primo all’ultimo stadio. La rete programma i prelievi dai depositi vicini. I lotti in viaggio restano a inventario e arrivano dopo il tempo della tratta. In modalità mista la linea può anche comprare.</p>`)}
            ${card('Concorrenti e società',`<p>I negozi si contendono la domanda per prezzo, marchio e qualità. Il reddito e l’occupazione determinano il peso di ogni fascia. I rivali possono integrare la filiera, investire sulla qualità o inseguire la domanda inevasa.</p>
            <p>Puoi fondare una società o controllarne una acquistando più della metà delle azioni. Usa il selettore in alto per amministrarla.</p>`)}
            ${card('Banche e borsa',`<p>Le banche valutano liquidità, debito e risultati recenti. Confronta rate, commissioni e tassi. I prestiti assorbono cassa anche nei mesi in perdita.</p>
            <p>Le azioni sono acquistate dalla capogruppo. Le società redditizie possono pagare dividendi. Gli ordini con limite usano il prezzo e il volume disponibili nelle chiusure.</p>`)}
            ${card('Partite e salvataggi',`<p>Hai quattro slot manuali oltre al salvataggio automatico. Esporta la partita in JSON per trasferirla. Per ricreare uno scenario nuovo usa lo stesso seed e le stesse impostazioni.</p>`)}
            ${card('Come leggere il bilancio',`<p>Le materie e i costi variabili entrano nelle scorte. Il costo del venduto incide sull’utile quando consegni la merce. Gli impianti si ammortizzano ogni mese.</p>
            <p>In Centri di costo trovi le componenti per sede e i margini per prodotto. In Annuale gruppo trovi il bilancio consolidato a fine esercizio.</p>`)}
        </div>`;

    const selezionaLuogo = i => {
        F.luogo = Number(i);
        F.zona = D.citta[F.luogo].zona;
    };
    function apriSpedizione(valore) {
        const [id,spedizione]=valore.split(':');
        const s=U.s,c=s.societa[id],t=c?.transito.find(v=>v.id===spedizione);
        if(!t)return U.toast('La spedizione non è più in viaggio.');
        const percorso=U.atlante.percorso(s,U.atlante.rete(s),t.a,t.b);
        const stato=U.atlante.progresso(s,t);
        U.apri('Spedizione · '+D.prodotti[t.p].nome,`
            <p><b>${E(c.nome)}</b> · ${E(D.citta[t.a].nome)} → ${E(D.citta[t.b].nome)}</p>
            <div class="stats">${stat('Carico',N(D.quantitaLotti(t.lotti))+' u.')}
                ${stat('Servizio',D.serviziTrasporto[t.servizio||'standard'].nome)}
                ${stat('Nolo',M(t.costo))}${stat('Arrivo',U.dataGiorno(t.arriva))}</div>
            <progress max="1" value="${stato}" aria-label="Avanzamento della spedizione"></progress>
            ${card('Itinerario stradale',`<ol><li>${E(D.citta[t.a].nome)}</li>
                ${percorso.map(r=>`<li>${E(D.citta[r.b].nome)} · ${N(r.km)} km</li>`).join('')}</ol>`)}
            <div class="row">${btn('Segui sulla mappa','atlante-segui',valore,'primary')}
                ${btn('Trasporti della società','societa-scheda-tab',id+':logistica')}</div>`,'cassetto');
    }
    function posizioneSpedizione(s,t) {
        const percorso=U.atlante.percorso(s,U.atlante.rete(s),t.a,t.b);
        return U.atlante.posizione(s,percorso,U.atlante.progresso(s,t));
    }
    Object.assign(U.actions,{
        zona:i => {
            const z = Number(i);
            F.spedizioneAtlante=undefined;
            selezionaLuogo(D.citta.findIndex(l => l.zona === z));
            U.render();
        },
        'luogo-mappa':i => {
            const zona = F.zona;
            selezionaLuogo(i);
            if (F.zona !== zona) U.render();
            else for (const nodo of U.main.querySelectorAll('.map-point')) nodo.setAttribute('aria-pressed',String(Number(nodo.dataset.id) === F.luogo));
            apriDistretto(F.luogo);
        },
        'lotto-mappa':apriLotto,
        'atlante-proprietario':valore=>{
            const [societa,sede]=valore.split(':');
            (F.sedeScheda||={})[societa]=sede;
            U.actions['societa-scheda-tab'](societa+':sedi');
        },
        'atlante-rete':valore=>{
            const [id,sede]=valore.split(':');
            const c=U.s.societa[id];
            if(!c)return;
            F.atlanteSocieta=id;
            F.spedizioneAtlante=undefined;
            const x=c.sedi.find(v=>v.id===sede);
            F.lottoAtlante=x?.lotto;
            selezionaLuogo(x?.luogo??c.hq);
            U.apriPannello('mappa',x?'distretto':'mappa');
        },
        'atlante-spedizione':apriSpedizione,
        'atlante-segui':valore=>{
            const [id,spedizione]=valore.split(':');
            const s=U.s,t=s.societa[id]?.transito.find(v=>v.id===spedizione);
            if(!t)return U.toast('La spedizione non è più in viaggio.');
            const v=posizioneSpedizione(s,t);
            F.atlanteSocieta=id;
            F.spedizioneAtlante=spedizione;
            F.mappaFlussi=true;
            F.mappaMezzi=true;
            selezionaLuogo(v?(v.quota<.5?v.a:v.b):t.a);
            movimentiMappa.delete('regione:'+U.atlante.seme(s)+':'+F.zona);
            U.apriPannello('mappa','mappa');
        },
        'mappa-distretto':i=>{selezionaLuogo(i);U.apriPannello('mappa','distretto');},
        'toggle-atlante':id=>{
            const chiave={strade:'mappaStrade',flussi:'mappaFlussi',collegamenti:'mappaCollegamenti',mezzi:'mappaMezzi',zone:'distrettoZone',rotte:'distrettoRotte'}[id];
            if(chiave){F[chiave]=F[chiave]===false;U.render();}
        },
        'decisione-distretto':id=>{const [luogo,settore]=id.split(':');F.settoreLocale=settore;apriDistretto(Number(luogo),'settori');},
        'distretto-tab':id=>{const [luogo,tab]=id.split(':');apriDistretto(Number(luogo),tab);},
        'layer-mappa':id => { F.mappaLayer = id; U.render(); },
        'mappa-zoom':id => {
            const f = U.main.querySelector('[data-map]');
            if (!f) return;
            const z = posizioneMappa(f).z;
            zoomMappa(f,id === 'centra' ? 1 : z*(id === 'in' ? 1.28 : 1/1.28));
        },
        'mappa-link':i => { selezionaLuogo(i); U.apriPannello('mappa','mappa'); },
        'mercato-luogo':i => { selezionaLuogo(i); U.go('mercato'); },
        'mercato-prodotto':p => { F.prodotto = Number(p); U.go('mercato'); },
        filiera:id => {
            const [p,luogo] = id.split(':').map(Number);
            const c=U.own();
            selezioneFiliera(c).prodotto=p;
            if(D.citta[luogo])impostazioniFiliera(c).luogo=luogo;
            U.apriPannello('filiere','schema');
        },
        catalogo:() => {
            F.elencoTutto = !F.elencoTutto;
            U.main.querySelector('#catalog-results').innerHTML = catalogoProdotti();
        },
        ricerca:p => U.comando('ricerca',{p:Number(p)},'Progetto di ricerca avviato')
    });
    Object.assign(U.changes,{
        'prodotto-distretto':(v,el)=>{F.prodotto=Number(v);U.render();apriDistretto(Number(el.dataset.luogo),'mercato');},
        'prodotto-mappa':v => { F.prodotto = Number(v); U.render(); },
        'comune-distretto':v=>{selezionaLuogo(v);U.render();},
        'atlante-societa':id=>{if(U.s.societa[id]){F.atlanteSocieta=id;F.spedizioneAtlante=undefined;F.lottoAtlante=undefined;U.render();}},
        'prodotto-filiera':v => { selezioneFiliera(U.own()).prodotto=Number(v); U.apriPannello('filiere','schema'); },
        'quantita-filiera':v => { impostazioniFiliera(U.own()).quantita=Number(v); U.render(); },
        'luogo-filiera':v => { impostazioniFiliera(U.own()).luogo=Number(v); U.render(); },
        'settore-catalogo':v => { F.settore = v; F.elencoTutto = false; U.main.querySelector('#catalog-results').innerHTML = catalogoProdotti(); },
        'cerca-catalogo':v => { F.ricerca = v; F.elencoTutto = false; U.main.querySelector('#catalog-results').innerHTML = catalogoProdotti(); }
    });
})();
