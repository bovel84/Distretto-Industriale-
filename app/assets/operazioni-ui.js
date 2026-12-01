'use strict';

(() => {
    const U = UI;
    const D = DI;
    const F = U.filters;
    const {money:M,num:N,pct:P,escape:E,stat,card,table,pill,btn,heading,no,label,option,selectName,inputNum,send} = U;
    const n = (form,k) => Number(form.get(k));
    const sito = id => U.own().sedi.find(x => x.id === id);
    const nombre = x => x.tipo === 'deposito' ? 'Magazzino logistico' : D.prodotti[x.p].nome;
    const gradi = {economica:'Economica',standard:'Standard',scelta:'Selezionata'};
    const opzioniGrado = sel => Object.entries(gradi).map(([i,n]) => option(i,n,sel)).join('');
    const percento = (val,allowed) => allowed.map(i => option(i,i+'%',val)).join('');

    function datiAvvio(form) {
        const e=form.elements;
        return [U.s,U.own(),e.tipo.value,Number(e.prodotto.value),Number(e.ritmo.value),e.piano.value,e.piano.value==='ingrosso'?Number(e.riserva.value):0];
    }

    function metricheAvvio(v,tipo,piano) {
        const saldo=v.margine==null ? '' : ' · Margine '+M(v.margine)+'/mese';
        if(tipo==='deposito') return N(v.spazio)+' unità di spazio aggiuntivo';
        if(tipo==='negozio') return N(v.volume)+' vendite/mese su '+N(v.domanda)+' richieste stimate'+saldo;
        return N(v.volume)+' unità producibili/mese'+(piano==='ingrosso'?' · '+N(v.ritiro)+' ritirabili':'')+saldo;
    }

    function mostraConfronto(form) {
        const area=form.querySelector('.confronto-comuni');
        if (!area.open) return;
        const args=datiAvvio(form), tipo=args[2], piano=args[5];
        const classifica=D.confrontaComuni(...args);
        const criterio=tipo==='deposito'?'investimento minore':tipo==='impianto'&&piano!=='ingrosso'?'produzione stimata maggiore':'margine stimato maggiore';
        area.querySelector('.esiti-comuni').innerHTML=classifica.length
            ? '<small>Comuni con apertura possibile, ordinati per '+criterio+'.</small>'+classifica.slice(0,3).map(v=>
                '<div class="projection"><b>'+E(D.comune(U.s,v.luogo).nome)+'</b><small>'+metricheAvvio(v,tipo,piano)+'</small><small>Investimento '+M(v.investimento)+'</small>'+
                (v.luogo===Number(form.elements.luogo.value)?pill('Selezionato'):btn('Usa questo comune','usa-comune-avvio',v.luogo))+'</div>').join('')
            : no('Nessun comune consente questa apertura con il capitale e le risorse attuali.');
    }

    function preventivoSede(form,preferito) {
        const s = U.s,c = U.own();
        const tipo = form.elements.tipo.value;
        const p = Number(form.elements.prodotto.value);
        const luogo = Number(form.elements.luogo.value);
        const piani=form.elements.piano, scelto=piani.value || form.dataset.pianoIniziale || 'interno';
        piani.innerHTML=option('interno',tipo==='negozio'?'Vendi le scorte proprie':'Usa le scorte proprie',scelto)+
            (tipo==='deposito'?'':option('misto',tipo==='negozio'?'Acquista e rivendi':'Acquista gli input mancanti',scelto))+
            (tipo==='impianto'?option('ingrosso','Vendi le eccedenze al grossista',scelto):'');
        piani.closest('label').hidden=tipo==='deposito';
        form.elements.riserva.disabled=piani.value!=='ingrosso';
        form.elements.riserva.closest('label').hidden=form.elements.riserva.disabled;
        const prodotto = D.prodotti[p];
        const lotti = form.elements.lotto;
        const selezionato = preferito || lotti.value;
        const occupati = D.terreniOccupati(s);
        const liberi = (s.mondo?.lotti[luogo] || []).filter(l => !occupati.has(l.id) && D.lottoCompatibile(l,tipo,p))
            .sort((a,b) => D.valoreTerreno(s,a)-D.valoreTerreno(s,b));
        lotti.innerHTML = option('',s.mondo ? 'Scelta automatica' : 'Sede nella mappa storica',selezionato)+liberi.map(l =>
            option(l.id,D.zoneLotti[l.zona].nome+' · Lotto '+l.id.split('-')[1]+' · '+M(D.valoreTerreno(s,l)),selezionato)).join('');
        lotti.disabled = !s.mondo;
        const q = D.preventivoSede(s,c,tipo,p,luogo,lotti.value || undefined);
        const ingredienti = tipo !== 'impianto' ? '' : prodotto.risorsa ? ' · Estrazione dalla riserva locale' :
            ' · '+prodotto.input.map(([i,n]) => n+' '+D.prodotti[i].nome.toLowerCase()).join(' + ')+' per unità';
        form.querySelector('#build-msg').innerHTML = q.totale ? `
            <div class="row between"><b>Investimento ${M(q.totale)}</b>${pill(q.personale+' '+U.plural(q.personale,'addetto','addetti'))}</div>
            <small>Terreno ${M(q.terreno)} · cantiere ${M(q.costruzione)} · costi ricorrenti ${M(q.costi)}/mese.</small>
            <small>${q.vicina == null ? 'Nessuna sede produttiva o logistica attiva' :
                q.vicina === 0 ? 'Una sede produttiva o logistica è già nel comune' : N(q.vicina)+' km dalla sede produttiva o logistica più vicina'}${E(ingredienti)}</small>
            ${q.errore ? '<small class="down">'+E(q.errore)+'</small>' : ''}` : `<small class="down">${E(q.errore)}</small>`;
        if (!q.errore) {
            const args=datiAvvio(form);
            const v=D.valutaAvvio(U.s,c,tipo,p,luogo,args[4],args[5],lotti.value || undefined,args[6]);
            if (v.errore) {
                form.querySelector('#build-msg').textContent=v.errore;
                form.querySelector('button[type=submit]').disabled=true;
                mostraConfronto(form);
                return;
            }
            form.querySelector('#build-msg').insertAdjacentHTML('beforeend','<strong>'+metricheAvvio(v,tipo,args[5])+'</strong><small>Cassa dopo l’apertura '+M(v.cassa)+
                (v.collo?' · Limite: '+E(v.collo):'')+'</small>'+(tipo==='deposito'?'':'<small>Stima mensile ai prezzi e alle disponibilità attuali.</small>'));
        }
        mostraConfronto(form);
        form.querySelector('button[type=submit]').disabled = Boolean(q.errore);
        form.elements.prodotto.disabled = tipo === 'deposito';
        form.elements.ritmo.disabled = tipo === 'deposito';
    }

    function apriBuild(p = F.prodotto,luogo = F.luogo,lotto,distretto = false,tipoScelto,guidato = false,pianoIniziale) {
        const s = U.s;
        const c = U.own();
        const tipo = tipoScelto || (lotto ? D.zoneLotti[lotto.zona].tipo : distretto && !D.prodotti[p].risorsa ? 'negozio' : 'impianto');
        if (lotto) {
            p = lotto.prodotto ?? p;
            if (!D.lottoCompatibile(lotto,tipo,p)) p = D.prodotti.findIndex((_,i) => D.lottoCompatibile(lotto,tipo,i));
        } else if (!distretto && D.prodotti[p].risorsa && !s.riserve[luogo][p]) {
            luogo = D.connessi(s,luogo).find(i => s.riserve[i][p]) ?? luogo;
        }
        U.apri('Apri una sede',`
            <p>${E(c.nome)} finanzia l’investimento e assume l’organico iniziale.</p>
            <form class="grid-form" data-form="build" data-piano-iniziale="${pianoIniziale==='misto'?'misto':'interno'}" data-ritorno="${guidato === true ? 'impresa' : guidato || 'sedi'}">
                ${label('Tipo di attività',`<select name="tipo" data-change="build">${Object.entries(D.TIPI).map(([id,x]) => option(id,x,tipo)).join('')}</select>`)}
                ${label('Prodotto',`<select name="prodotto" data-change="build">${U.prodotti(p)}</select>`)}
                ${label('Località',`<select name="luogo" data-change="build">${U.luoghi(luogo)}</select>`)}
                ${label('Lotto',`<select name="lotto" data-change="build"></select>`)}
                ${label('Ritmo iniziale',`<select name="ritmo" data-change="build">${percento(75,[20,40,60,75,90,100])}</select>`)}
                ${label('Piano di avvio','<select name="piano" data-change="build"></select>')}
                ${label('Unità da tenere per la filiera','<input type="number" name="riserva" value="0" min="0" max="5000" step="1" data-change="build">')}
                <details class="confronto-comuni full"><summary>Confronta i comuni</summary><div class="esiti-comuni gapped"></div></details>
                <div id="build-msg" class="projection full" aria-live="polite"></div><div class="row">${send('Apri sede')}</div>
            </form>`,lotto || distretto ? 'cassetto' : '');
        const form=U.choices.querySelector('form[data-form=build]');
        form.querySelector('.confronto-comuni').addEventListener('toggle',()=>mostraConfronto(form));
        preventivoSede(form,lotto?.id);
    }

    function flussoImpianto(s,c,x) {
        const prodotto = D.prodotti[x.p],r = x.ultimo;
        const piano = D.stimaImpianto(s,c,x);
        const cap = r.cap || 0;
        const sat = cap ? (r.prodotte || 0)/cap : 0;
        const stato = !x.aperta ? 'Sede sospesa' : !x.personale ? 'Organico assente' : !x.ritmo ? 'Ritmo a zero' :
            r.causa || (piano.collo ? 'Limite del piano · '+piano.collo : '');
        const input = prodotto.risorsa ? `<small>Riserva locale</small><b>${N(piano.riserva)} u.</b>` :
            piano.input.map(l => `<div class="flow-material">${btn(D.prodotti[l.p].nome,'scambi-sede',x.id+':'+l.p,'text-button')}
                <small>${N(l.scorte)} u. · ${U.decimi.format(l.prezzo)} €/u.${l.qualita ? ` · Q ${N(l.qualita)}/100` : ''}${l.inArrivo ? ' · '+N(l.inArrivo)+' in arrivo' : ''}</small>
                <small class="${l.massimo < piano.piano ? 'down' : ''}">${N(l.richiesto)} u. richieste</small>${btn('Ricevi da una sede','rotta-ricevi',x.id+':'+l.p,'text-button')}</div>`).join('');
        const lotti = D.datiLotti(D.lotto(c,x.luogo,x.p,D.idInventario(x)));
        return `<div class="gapped line"><div class="plant-flow" aria-label="Flusso di produzione">
            <section><h4>Input</h4>${input || '<small>Nessuna materia prima distinta</small>'}</section>
            <section><h4>Lavorazione</h4><small>${N(piano.capacita)} u./mese · ${N(x.turni || 1)} ${U.plural(x.turni || 1,'turno','turni')}</small>
                <small>Piano ${N(piano.piano)} · stima ${N(piano.possibile)} u. · ${N(piano.perTurno)} u. con un turno</small>
                <small>Economia di scala: ${P(piano.scala.risparmio)} di risparmio sulla lavorazione · ${U.decimi.format(piano.variabile)} €/u. di lavorazione</small>
                <progress class="${sat>.95 ? 'satura' : sat<.50 && cap ? 'bassa' : ''}" value="${Math.min(1,sat)}" max="1" aria-label="Capacità utilizzata"></progress>
                <small>${cap ? P(sat)+' di capacità utilizzata' : 'In attesa di produzione'}</small></section>
            <section><h4>Output</h4><b>${E(prodotto.nome)}</b><small>${N(r.prodotte || 0)} u. prodotte</small>
                <small>${N(lotti.q)} u. in deposito${lotti.q ? ' · Qualità '+N(lotti.qualita)+'/100' : ''}</small><small>${x.exportAuto ? 'Ingrosso '+x.exportAuto+'%' : 'Rete interna'}</small>${btn('Spedisci a una sede','rotta-spedisci',x.id)}</section>
            </div>${stato ? `<small class="${x.aperta ? 'down' : 'warm-text'}">${E(stato)}</small>` : ''}</div>`;
    }

    function cursore(titolo,nome,val,min,max,maxCursore = max) {
        return `<label class="range-field full"><span>${E(titolo)}</span><span class="control-range">
            <input type="range" aria-label="${E(titolo)}" min="${min}" max="${maxCursore}" value="${val}" data-campo="${nome}" data-input="proiezione-cursore">
            <input type="number" aria-label="${E(titolo)} (valore)" name="${nome}" min="${min}" max="${max}" value="${val}" inputmode="numeric" data-input="proiezione-valore" required></span></label>`;
    }

    function proiezioneSede(form,x) {
        const s = U.s,c = U.own(), f = form?.elements;
        const sede = f ? {...x,ritmo:Number(f.ritmo.value),approvv:f.approvv.value,consegna:f.consegna.value,qualitaAcquisti:f.grado.value} : x;
        if (x.tipo === 'negozio') {
            const stima = D.stimaNegozio(s,c,D.vistaReferenza(c,sede,sede.p),Math.max(1,Number(f?.prezzo.value || x.prezzo)));
            return `<b>Proiezione mensile del negozio</b><p>Domanda ${N(stima.domanda)} u. · vendite da scorte e forniture ${N(stima.vendite)} u.
                · risultato ${U.valore(stima.margine)} · ${M(Math.max(1,Number(f?.prezzo.value || x.prezzo))-stima.costoUnitario)}/u.</p><small>Domanda stimata per clientela · Attenta al prezzo ${N(stima.segmenti[0])} u. · Abituale ${N(stima.segmenti[1])} u. · Esigente ${N(stima.segmenti[2])} u.</small>`;
        }
        const stima = D.stimaImpianto(s,c,sede,Number(f?.obiettivo.value ?? x.obiettivo),Number(f?.turni.value || x.turni || 1));
        return `<b>Proiezione mensile della linea</b><p>Capacità ${N(stima.capacita)} u. · producibili ${N(stima.possibile)} u. · ritiro grossisti ${N(stima.domanda)} u.
            · margine da vendita all’ingrosso ${U.valore(stima.margine)}.</p><small>${N(D.organico({...x,turni:Number(f?.turni.value || x.turni || 1)}))} addetti a regime.
            Costo variabile stimato € ${U.decimi.format(stima.costo)}/u.</small>`;
    }

    function proiezionePromo(form,i = Number(form?.dataset.luogo ?? F.luogo),p = Number(form?.dataset.prodotto ?? F.prodotto)) {
        const s = U.s,c = U.own();
        const budget = Math.max(0,Number(form?.elements.importo.value ?? 1500));
        const negozio=c.sedi.filter(x=>x.aperta && x.luogo===i).map(x=>D.vistaReferenza(c,x,p)).find(Boolean);
        const precedente = Math.min(.30,(c.campagne[p] || 0)/18000);
        const nuovo = Math.min(.30,((c.campagne[p] || 0)+budget)/18000);
        const nota = 'Spinta promozionale stimata '+P(nuovo-precedente)+' sul parametro di attrattività del marchio.';
        if (!negozio) return `<b>Effetto atteso sul marchio</b><p>${E(nota)} Apri un negozio locale per stimare vendite e margine.</p>`;
        const stima = D.stimaNegozio(s,c,negozio,negozio.prezzo,budget);
        return `<b>Proiezione mensile con campagna</b><p>Domanda ${N(stima.domanda)} u. · vendite ${N(stima.vendite)} u. · margine dopo costi e budget ${U.valore(stima.margine)}.</p>
            <small>${E(nota)}</small>`;
    }

    function aggiornaProiezione(form) {
        const viste = form.dataset.form === 'marketing' ? proiezionePromo(form) : proiezioneSede(form,sito(form.dataset.id));
        form.querySelector('.projection').innerHTML = viste;
    }

    function assortimento(s,c,x) {
        const articoli=D.articoliNegozio(x);
        const posti=D.postiNegozio(x.livello);
        return `<div class="row between"><b>${N(articoli.length)} / ${N(posti)} referenze</b>
            ${x.livello<5 ? btn('Amplia · '+M(D.prezzoUpgrade(x)),'amplia',x.id,'',D.cassa(c)<D.prezzoUpgrade(x)) : ''}</div>
            <small>Ogni prodotto ha il suo prezzo. I prodotti condividono addetti e capacità di vendita.
                ${x.livello<5?'Dopo l’ampliamento: '+D.postiNegozio(x.livello+1)+' referenze.':''}</small>
            <div class="filiera-elenco">${articoli.map(v=>`<article class="filiera-fase">
                <b>${E(D.prodotti[v.p].nome)}</b>
                <small>${N(D.scortaSede(c,x,v.p))} u. in scorta · ${N(D.arriviSede(c,x,v.p))} in arrivo · ${N(v.ultimo.vendute || 0)} vendute</small>
                <form class="row controls" data-form="referenza" data-id="${E(x.id)}" data-prodotto="${v.p}">
                    ${label('Prezzo (€)',inputNum('prezzo',v.prezzo,1,Math.max(v.prezzo,D.prodotti[v.p].prezzo*4)))}
                    ${send('Applica prezzo')}${v.p!==x.p?btn('Togli','referenza-togli',x.id+':'+v.p,'text-button'):''}</form>
                <div class="row">${btn('Ricevi','rotta-ricevi',x.id+':'+v.p)}${btn('Filiera','filiera',v.p+':'+x.luogo)}</div>
            </article>`).join('')}</div>
            ${articoli.length<posti? `<form class="row controls" data-form="aggiungi-referenza" data-id="${E(x.id)}">
                ${label('Nuovo prodotto',`<select name="prodotto">${U.prodotti(F.referenzaSuggerita ?? -1,(_,p)=>!articoli.some(v=>v.p===p))}</select>`)}
                ${send('Aggiungi prodotto')}</form>` : ''}`;
    }

    U.actions['inventario-sede']=id=>{
        const c=U.own(),x=c.sedi.find(v=>v.id===id);if(!x)return;
        const righe=D.contenutoInventario(c,x);
        const ammessi=D.prodotti.map((_,p)=>p).filter(p=>x.tipo==='deposito'||x.tipo==='impianto'&&(p===x.p||D.prodotti[x.p].input.some(([i])=>i===p))||D.articoliNegozio(x).some(v=>v.p===p)||D.scortaSede(c,x,p)>0);
        U.apri('Inventario · '+nombre(x),card(x.inventarioDedicato?'Scorte dedicate':'Scorte condivise per comune',
            '<p>'+(x.inventarioDedicato?'Le altre sedi non possono consumare queste scorte. Usa i collegamenti o sposta merce dal deposito comune.':'Attiva la separazione per gestire materiali e prodotti di questa sede. Le scorte esistenti restano nel deposito comune.')+'</p>'+
            btn(x.inventarioDedicato?'Torna a scorte condivise':'Attiva inventario dedicato','inventario-modalita',id,'primary'))+
            (x.inventarioDedicato?card('Disponibilità',righe.length?table(['Prodotto','Scorte','In arrivo'],righe.map(v=>[E(D.prodotti[v.p].nome),N(v.q),N(v.arrivi)])):no('Inventario vuoto.'))+
            `<form class="grid-form" data-form="assegna-inventario" data-id="${E(id)}">${label('Prodotto',selectName('p',U.prodotti(ammessi[0],(_,p)=>ammessi.includes(p))))}
                ${label('Quantità',inputNum('q',10,1,5000))}${label('Movimento',selectName('verso',option('si','Dal deposito comune alla sede','si')+option('no','Dalla sede al deposito comune','si')))}${send('Sposta merce')}</form>`:''),
            'cassetto');
    };
    U.actions['inventario-modalita']=id=>{
        const x=U.own().sedi.find(v=>v.id===id);if(!x)return;
        U.conferma('Modalità inventario',x.inventarioDedicato?'Scorte e spedizioni dedicate saranno riassegnate al deposito comune.':'Le scorte comuni restano condivise; assegna poi i materiali a questa sede.',
            ()=>U.comando('inventarioSede',{id,attivo:!x.inventarioDedicato},'Inventario aggiornato',()=>U.actions['inventario-sede'](id)),'Conferma');
    };
    U.forms['assegna-inventario']=(f,el)=>{
        const id=el.dataset.id;U.comando('assegnaInventario',{id,p:Number(f.get('p')),q:Number(f.get('q')),verso:f.get('verso')==='si'},'Merce spostata',()=>U.actions['inventario-sede'](id));
    };
    function dettaglioSede(x) {
        if (!x) return;
        const c = U.own();
        const s = U.s;
        const bene = D.prodotti[x.p];
        const sitoNome = D.citta[x.luogo].nome;
        const destinazione = x.zonaLotto ? D.zoneLotti[x.zonaLotto].nome : '';
        const imp = x.tipo === 'impianto';
        const negozio = x.tipo === 'negozio';
        const mag = x.tipo === 'deposito';
        const r = negozio ? D.risultatiNegozio(x) : x.ultimo;
        const organico = D.organico(x);
        const ultimoCentro = U.last(c)?.centri?.sedi.find(v => v.id === x.id);
        const pannello = F.pannelloSede || 'filiera';
        const tabs = [['filiera','Filiera'],...(negozio?[['assortimento','Assortimento']]:[]),['prezzi','Prezzi e mercato'],['costi','Costi'],['stato','Stato']];
        const metriche = D.indicatoriSede(s,c,x,ultimoCentro);
        const mercato = negozio ? barreMercato(s,c,x.luogo,x.p) : '';
        const costi = U.ripartoSede(ultimoCentro || D.centroStimato(s,x));
        const xConsegna = mag ? '' : label('Scorte utilizzabili',`<select name="consegna" data-change="proiezione">${option('rete','Qualsiasi deposito della società',x.consegna)+option('locale','Solo deposito locale',x.consegna)}</select>`);
        const xApprovv = mag ? '' : label('Approvvigionamento',`<select name="approvv" data-change="proiezione">${option('interno','Scorte proprie',x.approvv)+option('misto','Scorte e acquisti automatici',x.approvv)}</select>`);
        U.apri(nombre(x)+' · '+sitoNome,`
            <div class="row">${pill(D.TIPI[x.tipo])}${destinazione ? pill(destinazione) : ''}${pill('Livello '+x.livello)}
            ${pill('Efficienza '+N(x.stato)+'%')}${pill(metriche.stato,metriche.colore === 'down' ? 'red' : metriche.colore === 'warm-text' ? 'warm' : '')}
            ${btn('Mappa','mappa-link',x.luogo)}${btn(x.inventarioDedicato?'Inventario dedicato':'Inventario','inventario-sede',x.id,'primary')}</div>
            <div class="segment unit-tabs">${tabs.map(([id,titolo]) => btn(titolo,'pannello-sede',id,id===pannello?'active':'')).join('')}</div>
            <section data-unita="filiera"${pannello==='filiera'?'':' hidden'}>
                ${imp ? flussoImpianto(s,c,x) : `<div class="stats">${stat('Scorte',N(mag ? (x.inventarioDedicato?D.sum(D.contenutoInventario(c,x).map(v=>v.q)):D.pesoStoccato(c,x.luogo)) : D.scortaSede(c,x,x.p)))}
                    ${stat('In arrivo',N(D.arriviSede(c,x,mag ? undefined : x.p)))}
                    ${stat(mag ? 'Spazio' : 'Vendute',N(mag ? D.spazio(c,x.luogo) : r.vendute || 0))}</div>`}
                <div class="row">${!mag ? btn('Scambi','scambi-sede',x.id+':'+x.p) : btn('Ricevi un prodotto','rotta-deposito',x.id)+btn('Distribuisci merce','rotta-deposito-invia',x.id,'primary')}${negozio ? btn('Ricevi da una sede','rotta-ricevi',x.id+':'+x.p) : ''}${!mag ? btn('Costruisci la filiera','filiera',x.p+':'+x.luogo,'primary') : ''}</div>
            </section>
            ${negozio ? `<section class="gapped" data-unita="assortimento"${pannello==='assortimento'?'':' hidden'}>${assortimento(s,c,x)}</section>` : ''}
            <section class="gapped" data-unita="prezzi"${pannello==='prezzi'?'':' hidden'}>
                ${mercato}
            ${!mag ? `<form class="grid-form line" data-form="sede-config" data-id="${E(x.id)}">
                ${label('Ritmo',`<select name="ritmo" data-change="proiezione">${percento(x.ritmo,[...new Set([0,20,40,60,75,90,100,x.ritmo])].sort((a,b) => a-b))}</select>`)}
                ${imp ? label('Turni',`<select name="turni" data-change="proiezione">${[1,2,3].map(t => option(t,t,x.turni || 1)).join('')}</select>`) : ''}
                ${negozio ? cursore('Prezzo (€)','prezzo',x.prezzo,1,Math.max(x.prezzo,bene.prezzo*4))+passi('prezzo') : ''}
                ${xConsegna}${xApprovv}
                ${label('Qualità acquisti',`<select name="grado" data-change="proiezione">${opzioniGrado(x.qualitaAcquisti)}</select>`)}
                ${imp ? cursore('Limite produzione (0 = capacità piena)','obiettivo',x.obiettivo || 0,0,20000,
                    Math.max(x.obiettivo || 0,60,Math.min(20000,D.capacita(c,{...x,ritmo:100,turni:3})*2)))+passi('obiettivo') : ''}
                ${imp ? label('Esporta eccedenze',selectName('exportAuto',percento(x.exportAuto,[0,25,50,100]))) : ''}
                ${imp ? label('Scorta minima (u.)',inputNum('riserva',x.riservaScorta,0,5000)) : ''}
                <div class="projection full" aria-live="polite">${proiezioneSede(null,x)}</div>
                <div class="row">${send('Applica attività')}${btn('Apri filiera','filiera',x.p)}</div>
            </form>` : ''}
            ${negozio ? `<form class="grid-form line" data-form="marketing" data-luogo="${x.luogo}" data-prodotto="${x.p}" data-sede="${E(x.id)}">
                ${cursore('Marketing (€)','importo',1500,300,25000)}${passi('importo')}
                <div class="projection full" aria-live="polite">${proiezionePromo(null,x.luogo,x.p)}</div>
                <div class="row">${send('Lancia campagna')}</div></form>` : ''}
            </section>
            <section class="gapped" data-unita="costi"${pannello==='costi'?'':' hidden'}>
                <small>${ultimoCentro ? U.date(U.last(c).mese) : 'Mese in corso'}</small>${costi}
                ${ultimoCentro?.cause.length ? `<details><summary>Diagnosi</summary>${ultimoCentro.cause.map(v=>`<div>${E(v)}</div>`).join('')}</details>` : ''}
            </section>
            <section class="gapped" data-unita="stato"${pannello==='stato'?'':' hidden'}>
            <form class="grid-form line" data-form="personale" data-id="${E(x.id)}">
                <div class="row">${pill('Organico '+x.personale+'/'+organico)}${pill('Morale '+x.morale+'%')}${pill('Formazione '+x.formazione+'/5')}</div>
                ${label('Addetti',inputNum('addetti',x.personale,0,Math.min(organico+3,x.personale+D.posti(s,x.luogo))))}
                ${label('Salario rispetto al territorio',selectName('salario',percento(x.salario,[...new Set([75,85,95,100,105,115,130,145,160,x.salario])].sort((a,b) => a-b))))}
                <div class="row">${pill(M(D.stipendio(x,s))+'/addetto')}${pill(D.posti(s,x.luogo)+' candidati')}</div>
                <div class="row">${send('Aggiorna organico')}${btn('Forma squadra · '+M(D.costoFormazione(x)),'forma',x.id,'',x.formazione >= 5 || !x.personale || D.cassa(c) < D.costoFormazione(x))}</div>
            </form>
            <div class="row line">
                ${btn('Amplia · '+M(D.prezzoUpgrade(x)),'amplia',x.id,'',x.livello >= 5 || D.cassa(c) < D.prezzoUpgrade(x))}
                ${btn('Revisione · '+M(D.prezzoRevisione(x)),'revisiona',x.id,'',!D.prezzoRevisione(x) || D.cassa(c) < D.prezzoRevisione(x))}
                ${btn(x.aperta ? 'Sospendi' : 'Riattiva','sospendi',x.id)}
                ${btn('Cedi sede','cedi',x.id,'danger')}
            </div></section>`,'cassetto');
    }

    U.views.sedi = () => {
        const s=U.s,c=U.own(),filtro=F.reparto;
        const p=F.prodotto;
        const inventario=D.citta.flatMap((l,i)=>{
            const v=D.datiLotti(D.lotto(c,i,p)),inArrivo=D.inArrivo(c,i,p);
            return v.q || inArrivo ? [[btn(l.nome,'mercato-luogo',i,'text-button'),N(v.q),N(inArrivo),
                v.q?N(v.qualita)+'/100':'—',M(v.costo)]] : [];
        });
        const report = new Map((U.last(c)?.centri?.sedi || []).map(r => [r.id,r]));
        const dati = c.sedi.map(x => [x,D.indicatoriSede(s,c,x,report.get(x.id))]);
        const vista = dati.filter(([x,r]) => filtro==='tutte' || filtro==='perdita' && r.margine<0 ||
            filtro==='critici' && r.colore!=='up' || filtro===x.tipo);
        const filtri = [['tutte','Tutti'],['perdita','In perdita'],['critici','Fermi / saturi'],['impianto','Fabbriche'],['negozio','Negozi'],['deposito','Depositi']];
        return heading('','Sedi e scorte','',btn('Apri sede','build','','primary'))+U.pannelli('Pannelli delle sedi',[
            ['edifici','Edifici',()=>`<div class="segment">${filtri.map(([id,nome])=>btn(nome,'reparto',id,filtro===id?'active':'')).join('')}</div>
            <section class="card ops-master" aria-label="Edifici">
                <div class="riga-operativa ops-label"><small>Edificio</small><small>Utilizzo</small><small>Risultato</small><small>Stato</small></div>
                ${vista.map(([x,r]) => `<button type="button" class="riga-operativa" data-action="sede" data-id="${E(x.id)}">
                    <span><b>${{impianto:'▥',negozio:'▣',deposito:'▤'}[x.tipo]} ${E(nombre(x))}</b><small>${E(D.citta[x.luogo].nome)}</small></span>
                    <span><progress value="${Math.min(1,r.utilizzo)}" max="1" class="${r.utilizzo>.90?'satura':''}" aria-label="Utilizzo"></progress><small>${P(r.utilizzo)}</small></span>
                    <span>${r.margine===null?'—':U.valore(r.margine)}</span>
                    <span class="${r.colore}" title="${E(r.stato)}" aria-label="${E(r.stato)}">●</span>
                </button>`).join('')||no('Nessuna sede.')}</section>`],
            ['scorte','Scorte di rete',()=>card('',label('Prodotto',`<select data-change="inventario">${U.prodotti(p)}</select>`)+
                (inventario.length?table(['Località','Unità','In arrivo','Qualità','Valore'],inventario):no('Scorte esaurite.')))],
            ['spedizioni','Spedizioni',()=>U.vistaSpedizioni(c)]
        ]);
    };

    function passi(campo) {
        return `<div class="row full passi">${btn('−5%','passo-valore',campo+':-1')}${btn('+5%','passo-valore',campo+':1')}${btn('Auto','passo-valore',campo+':0')}</div>`;
    }

    U.actions['contratto-acquisto']=id=>{
        const [luogo,p,quantita=30]=id.split(':').map(Number),c=U.own();
        if(c.contrattiAcquisto?.some(x=>x.p===p&&x.luogo===luogo)){U.apriPannello('logistica','contratti');return;}
        U.apri('Contratto a prezzo fisso · '+D.prodotti[p].nome,`<form class="grid-form" data-form="contratto-acquisto" data-id="${id}">
            ${label('Quantità mensile',inputNum('q',D.clamp(quantita,1,500),1,500))}
            ${label('Durata',selectName('mesi',[3,6,12].map(m=>option(m,m+' mesi',6)).join('')))}
            <p class="full form-help">Grossista esterno. Parte il prossimo mese, con prezzo bloccato e consegne giornaliere. Le quantità non ritirate per spazio o liquidità generano una penale del 15%. Il recesso comporta una penale del 15% sugli impegni residui.</p>
            ${send('Calcola preventivo')}</form>`,'cassetto');
    };
    U.forms['contratto-acquisto']=(f,el)=>{
        const [luogo,p]=el.dataset.id.split(':').map(Number),q=Number(f.get('q')),mesi=Number(f.get('mesi')),v=D.preventivoContrattoAcquisto(U.s,p,luogo,q,mesi);
        if(!v)return U.toast('Parametri non validi',true);
        U.conferma('Firma contratto',M(v.prezzo)+'/u. · '+M(v.mensile)+'/mese · impegno totale '+M(v.totale)+' · penale 15% sugli impegni non ritirati.',
            ()=>U.comando('contrattoAcquisto',{p,luogo,q,mesi,prezzo:v.prezzo},'Contratto firmato',()=>U.chiudi()),'Firma');
    };
    U.actions['contratto-recedi']=id=>{
        const c=U.own(),x=c.contrattiAcquisto?.find(o=>o.id===id);
        if(!x)return;
        const residuo=Math.max(0,x.fine-Math.max(U.s.mese+1,x.inizio)+1)*x.q+(U.s.mese>=x.inizio&&U.s.mese<=x.fine?Math.max(0,x.q-(x.mese===U.s.mese?x.consegnate:0)):0);
        U.conferma('Recedi dal contratto','Penale massima residua '+M(Math.ceil(residuo*x.prezzo*.15)),
            ()=>U.comando('contrattoAcquisto',{azione:'recedi',id},'Contratto chiuso'),'Recedi');
    };
    U.actions['ordine-fornitura']=id=>{
        const [luogo,p]=id.split(':').map(Number),s=U.s,c=U.own(),m=D.quotazione(s,luogo,p);
        const attuale=c.ordiniFornitura?.find(x=>x.p===p&&x.luogo===luogo),offerte=D.offerteDomestiche(s,c,luogo,p);
        const fornitori=[...new Set([...offerte.map(x=>x.id),...(attuale?.fornitore&&s.societa[attuale.fornitore]?[attuale.fornitore]:[])])];
        U.apri('Rifornimento programmato · '+D.prodotti[p].nome,`<form class="grid-form" data-form="ordine-fornitura" data-id="${id}">
            ${label('Fornitore',selectName('fornitore',option('','Grossista esterno',attuale?.fornitore||'')+fornitori.map(i=>option(i,s.societa[i].nome,attuale?.fornitore)).join('')))}
            ${label('Scorta obiettivo',inputNum('target',attuale?.target||30,1,5000))}
            ${label('Prezzo massimo consegnato (€/u.)',inputNum('prezzoMax',attuale?.prezzoMax||m.acquisto,1,1e7))}
            ${label('Liquidità minima da proteggere (€)',inputNum('riserva',attuale?.riserva??10000,0,1e12))}
            ${label('Durata (mesi)',inputNum('mesi',Math.max(1,Math.min(24,(attuale?.scadenza??s.mese+2)-s.mese+1)),1,24))}
            <p class="full form-help">Prima della produzione controlla scorte e arrivi, poi ordina solo ciò che manca entro il prezzo massimo e la riserva di cassa. Le consegne dipendono dalle offerte disponibili: non sono garantite.</p>
            <div class="row">${send('Salva mandato')}${attuale?btn('Rimuovi mandato','ordine-fornitura-rimuovi',id,'text-button'):''}</div></form>`,'cassetto');
    };
    U.forms['ordine-fornitura']=(f,el)=>{
        const [luogo,p]=el.dataset.id.split(':').map(Number);
        U.comando('ordineFornitura',{luogo,p,fornitore:f.get('fornitore'),...Object.fromEntries(['target','prezzoMax','riserva','mesi'].map(k=>[k,Number(f.get(k))]))},'Rifornimento programmato salvato',()=>U.chiudi());
    };
    U.actions['ordine-fornitura-rimuovi']=id=>{
        const [luogo,p]=id.split(':').map(Number);
        U.comando('ordineFornitura',{luogo,p,target:0},'Mandato rimosso',()=>U.chiudi());
    };
    function scambiLocali(mercato,loc,p) {
        const s = U.s;
        const c = U.own();
        const x = D.prodotti[p];
        const dispon = D.scorta(c,loc,p);
        const qcompra = Math.min(mercato.disponibili,D.spazio(c,loc));
        const analisi = D.datiLotti(D.lotto(c,loc,p));
        const offres = D.offerteDomestiche(s,c,loc,p);
        const ritiro = Math.min(mercato.ritiro,dispon);
        const destinazione = D.connessi(s,loc).find(i => i !== loc) ?? (loc === 0 ? 1 : 0);
        const iniziale=D.limiteTrasferimento(s,c,p,loc,destinazione,undefined,undefined);
        const mandato=c.ordiniFornitura?.find(o=>o.p===p&&o.luogo===loc);
        return card('Rifornimento programmato',`<p>${mandato?(mandato.scadenza>=s.mese?'Attivo':'Scaduto')+' · scorta obiettivo '+N(mandato.target)+' u. · massimo '+M(mandato.prezzoMax)+'/u.':'Imposta un riordino automatico con prezzo massimo e liquidità minima.'}</p>${btn(mandato?'Modifica mandato':'Programma acquisti','ordine-fornitura',loc+':'+p,'primary')}${btn('Contratto a prezzo fisso','contratto-acquisto',loc+':'+p)}`)+`<div class="grid">
            ${card('Grossisti esterni',`<div class="row">${pill('Acquisto '+M(mercato.acquisto))}${pill('Ritiro '+M(mercato.offerta))}</div>
                <small>${N(qcompra)} u. acquistabili · ${N(ritiro)} u. vendibili dalle scorte locali.</small>
                <form class="grid-form" data-form="commercio">
                    ${label('Quantità (u.)',inputNum('q',Math.max(1,Math.min(10,qcompra || ritiro)),1,50000))}
                    ${label('Pagamento per l’acquisto',selectName('pagamento',option('cassa','Immediato','cassa')+option('credito','A 60 giorni (+2,6%)','cassa')))}
                    ${label('Grado di qualità',`<select name="grado" data-change="grado-ingrosso">${opzioniGrado('standard')}</select>`)}
                    <p class="form-help" id="grado-prezzo">${M(mercato.acquisto)}/u. · qualità ${D.qualitàImportata(s,loc,p,'standard')}/100</p>
                    <div class="row"><button class="primary" type="submit" value="compra"${qcompra ? '' : ' disabled'}>Acquista</button>
                    <button type="submit" value="vendi"${ritiro ? '' : ' disabled'}>Vendi al grossista</button></div>
                    <small>Fido commerciale disponibile ${M(D.importoCredito(c))}.</small>
                </form>`)}
            ${card('Fornitori regionali',offres.length ?
                `<form class="gapped" data-form="domestico">
                    ${label('Offerta con stima consegnata',selectName('fornitore',offres.map(o => option(o.id,
                        s.societa[o.id].nome+' · '+N(o.q)+' u. · '+M(o.stima)+'/u. · '+N(o.qualita)+'/100 · '+o.giorni+' g',offres[0].id)).join('')))}
                    <div class="row controls">${label('Quantità (u.)',inputNum('q',Math.min(10,offres[0].q),1,50000))}${send('Compra dal fornitore')}</div>
                </form>` : no('Nessuna impresa offre questo bene al momento.'),
                '')}
        </div>
        ${card('Trasferisci tra depositi',`<form class="grid-form" data-form="trasferimento">
            ${label('Destinazione',`<select name="dest" data-change="preventivo-trasporto">${U.luoghi(destinazione,(_,i) => i !== loc)}</select>`)}
            ${label('Unità di '+x.nome,`<input name="q" type="number" min="1" max="${dispon}" value="1" data-input="preventivo-trasporto" inputmode="numeric" required>`)}
            ${label('Servizio',`<select name="servizio" data-change="preventivo-trasporto">${Object.entries(D.serviziTrasporto)
                .map(([id,v])=>option(id,v.nome,'standard')).join('')}</select>`)}
            <p class="form-help" id="stima-trasporto">${N(D.distanza(s,loc,destinazione))} km · ${D.giorniRotta(s,loc,destinazione,c)} g · ${M(D.nolo(s,loc,destinazione,1,c))} di nolo · spedibili ${N(iniziale)} u.</p>
            <div class="row">${send('Spedisci',!iniziale)}</div></form>`)}
        ${card('Lotti nel deposito',analisi.q ? `<div class="row">${pill('Qualità media '+N(analisi.qualita)+'/100','blue')}${pill('Costo medio '+U.decimi.format(analisi.unitario)+' €/u.')}</div>`+
            table(['Carico','Unità','Qualità','Valore','Scadenza'],D.lotto(c,loc,p).slice(0,16).map(l => [
                U.dataGiorno(l.creato),N(l.q),N(l.qualita)+'/100',M(l.costo),l.fino ? U.dataGiorno(l.fino) : '—'
            ])) : no('Non ci sono lotti disponibili in questo deposito.'))}
        ${U.vistaSpedizioni(c,p)}`;
    }

    function barreMercato(s,c,i,p) {
        const dati = D.confrontoMercato(s,c,i,p);
        const campioni = [['Noi',dati.noi,'noi'],['Mercato',dati.media,'media'],
            [dati.leader ? s.societa[dati.leader.id].nome : 'Leader',dati.leader,'leader']];
        const scalaPrezzo = Math.max(1,...campioni.map(([,v]) => v?.prezzo || 0));
        const indicatori = [['Prezzo al pubblico','prezzo',scalaPrezzo,M],['Qualità','qualita',100,v => N(v)+'/100'],['Marchio','marchio',1,P]];
        return `<div class="comparison">${indicatori.map(([titolo,k,max,fmt]) => `<section><h4>${titolo}</h4>${campioni.map(([nome,x,classe]) => {
            const v = x?.[k];
            const misura = Number.isFinite(v);
            return `<div class="comparison-row ${classe}"><small>${E(nome)}</small>
                <span class="bar-bg" aria-hidden="true">${misura ? '<i style="--misura:'+Math.min(100,v/max*100).toFixed(2)+'%'+'"></i>' : ''}</span>
                <b>${misura ? fmt(v) : '—'}</b></div>`;
        }).join('')}</section>`).join('')}</div><details><summary>?</summary><small>Media ponderata per unità di vendita. Il prezzo segue il listino in assenza di rilevazioni.</small></details>`;
    }

    function quoteMercato(s,c,mercato,loc,p) {
        const d = mercato.ultimo;
        const corrente = d.corrente;
        const quot = corrente || d;
        const prezzo = corrente ? Math.round(corrente.riferimento/corrente.giorni) : d.quotato;
        const v = D.profilo(s,loc);
        const vendite = Object.entries(quot.societa).sort((a,b) => b[1].q-a[1].q);
        const domanda = quot.domanda || 0;
        const used = D.sum(vendite.map(([,r]) => r.q))+(quot.esterno || 0);
        let sostituti='';
        if(p===D.indice.pane||p===D.indice.pasta){
            const delta=D.spostamentoAlimentare(s,loc)*(p===D.indice.pane?1:-1);
            sostituti=`<small>Scelta fra pane e pasta · ${delta>0?'+':''}${N(delta)} occasioni di acquisto nel mese per ${E(D.prodotti[p].nome)}, in base a prezzo e disponibilità osservati.</small>`;
        }
        const budget=quot.budget===undefined?'':`<small>Budget locale per questo prodotto · spesi ${M(quot.speso)} su ${M(quot.budget)} nel mese.</small>`;
        const tabella = vendite.map(([id,r]) => [s.societa[id] ? btn(s.societa[id].nome,'societa-dettaglio',id,'text-button')
            : E(s.archivioSocieta[id] || id),N(r.q),M(r.totale/r.q),r.qualita ? N(r.qualita/r.q)+'/100' : '—',P(r.q/Math.max(1,used))]);
        if (quot.esterno) tabella.push(['Dettaglio esterno',N(quot.esterno),M(prezzo),'—',P(quot.esterno/Math.max(1,used))]);
        return `<div class="grid">
            ${card('Prezzi a ' + D.citta[loc].nome,`<div class="row">${pill('Prezzo '+M(mercato.prezzo))}
                ${pill('Domanda '+N(mercato.domanda)+' u./mese')}${pill('Scorte '+N(D.scorta(c,loc,p))+' u.','blue')}</div>
                <details><summary>Storico del prezzo</summary>${U.spark(d.prezzi,'Storico prezzo al dettaglio',M)}</details>`)}
            ${card('Quote e domanda inevasa',domanda ? table(['Operatore','Unità','Prezzo medio','Qualità','Quota vendite'],tabella)+
                `<small>${corrente ? 'Mese in corso' : d.mese ? U.date(d.mese) : 'Ultimo consuntivo'} · ${N(used)} u. vendute su ${N(domanda)} · ${N(Math.max(0,domanda-used))} u. inevase.</small>` :
                no('Avanza un giorno per vedere vendite e prezzi effettivi.'))}
        </div>
        <details class="card"><summary>Confronta prezzo, qualità e marchio</summary>${barreMercato(s,c,loc,p)}</details>
        <div class="grid">
            ${card('Clienti del comune',`<p>Reddito medio ${M(v.reddito)}/mese · occupazione ${P(v.occupazione)}.</p>
                <div class="row">${v.fasce.map((q,i) => pill(['Economica','Media','Alta'][i]+' '+P(q))).join('')}</div>
                <small>Sensibilità al prezzo ${U.decimi.format(v.elasticita)}. La fascia alta dà più peso a qualità e marchio.</small>${budget}${sostituti}`)}
            ${card('Promozione commerciale',`<form class="grid-form" data-form="marketing">
                ${cursore('Budget (€)','importo',1500,300,25000)}${passi('importo')}
                <div class="projection full" aria-live="polite">${proiezionePromo()}</div><div class="row">${send('Lancia campagna')}</div></form>`)}
        </div>`;
    }

    U.views.mercato = () => {
        const s = U.s;
        const c = U.own();
        const loc = F.luogo;
        const p = F.prodotto;
        const m = D.quotazione(s,loc,p);
        const x = D.prodotti[p];
        return heading('Commercio','Mercati locali','',btn('Formati commerciali','formati-80')+btn('Commercio estero','estero-80')) +
            `${card('',`<div class="row controls">${label('Località',`<select data-change="mercato-luogo">${U.luoghi(loc)}</select>`)}
                ${label('Prodotto',`<select data-change="mercato-prodotto">${U.prodotti(p)}</select>`)}</div>
                <div class="row">${pill(x.settore)}${pill(N(D.scorta(c,loc,p))+' u. nel deposito locale','blue')}${pill(N(s.pop[loc])+' abitanti')}</div>`)}
            <div class="segment">${btn('Dettaglio','mercato-tab','dettaglio',F.mercato==='dettaglio'?'active':'')}
                ${btn('Ingrosso e logistica','mercato-tab','ingrosso',F.mercato==='ingrosso'?'active':'')}
                ${btn('Listino di settore','mercato-tab','listino',F.mercato==='listino'?'active':'')}</div>
            ${F.mercato === 'ingrosso' ? scambiLocali(m,loc,p) : F.mercato === 'listino' ? card(x.settore,
                table(['Prodotto','Domanda','Rif. dettaglio','Acquisto','Ritiro','Scorte proprie'],D.prodotti.flatMap((z,i) => {
                    if (z.settoreId !== x.settoreId) return [];
                    const q = D.quotazione(s,loc,i);
                    return [[btn(z.nome,'mercato-scegli',i,'text-button'),N(q.domanda),M(q.prezzo),M(q.acquisto),M(q.offerta),N(D.scorta(c,loc,i))]];
                }))) : quoteMercato(s,c,m,loc,p)}`;
    };

    U.views.commesse = () => {
        const s = U.s;
        const c = U.own();
        const vive = s.contratti.filter(x => x.idSoc === c.id && x.residui > 0);
        const concluse = s.contratti.filter(x => x.idSoc === c.id && !x.residui).reverse();
        const bandi = s.bandi.filter(b => b.scade >= s.mese).sort((a,b) => a.scade-b.scade || b.prezzo*b.q-a.prezzo*a.q);
        const corrente = F.bando;
        const nomi = {aperti:'Bandi aperti',attivi:'Contratti attivi',archivio:'Archivio'};
        function contratto(x) {
            const titolo = D.prodotti[x.p].nome+' · '+D.citta[x.luogo].nome;
            const pn = x.q*x.prezzo;
            const aperto = !x.idSoc;
            const ok = x.residui > 0;
            return `<section class="card"><div class="row between"><h3>${E(titolo)}</h3>${pill(x.cliente)}</div>
                <p>${N(x.q)} u./mese a ${M(x.prezzo)}/u. · ${M(pn)} per consegna completa</p>
                <small>Accredito a ${x.ritardo*30} giorni · penale 15% per unità mancante</small>
                ${aperto ? `<small>${x.mesi} consegne · termina adesione ${U.date(x.scade)} · cauzione ${M(D.round(x.mesi*pn*.045))}</small>
                    <div class="row">${btn('Accetta commessa','firma',x.id,'primary',D.cassa(c) < D.round(x.mesi*pn*.045))}${btn('Vedi filiera','filiera',x.p)}</div>` :
                    `<small>${x.residui} consegne rimanenti · ${N(x.consegnato)} u. consegnate · ${M(x.penali)} di penali</small>
                        ${x.parziale ? `<small>Mese in corso · ${N(x.parziale.q)} su ${N(x.q)} u. consegnate</small>` : ''}
                        ${x.ultimo ? `<small>Ultima consegna ${U.date(x.ultimo.mese)} · ${N(x.ultimo.q)} u.</small>` : `<small>Prima consegna ${U.date(x.inizia)}</small>`}
                        ${ok ? `<div>${btn('Rinuncia','rinuncia',x.id,'danger')}</div>` : ''}`}
            </section>`;
        }
        const visibili = corrente === 'aperti' ? bandi.slice(0,F.bandiTutti ? bandi.length : 16) : corrente === 'attivi' ? vive : concluse.slice(0,20);
        return heading('Vendite B2B','Commesse e forniture','Le commesse riservano la domanda, impegnano le scorte e generano crediti da incassare.') +
            `<div class="stats">${stat('Contratti in corso',N(vive.length))}${stat('Crediti da incassare',M(D.crediti(c)))}
                ${stat('Cauzioni impegnate',M(D.saldo(c,'garanzie')))}${stat('Bandi aperti',N(bandi.length))}</div>
            <div class="segment">${Object.entries(nomi).map(([id,z]) => btn(z,'bando-tab',id,corrente===id?'active':'')).join('')}</div>
            <div class="grid">${visibili.map(contratto).join('') || card('',no('Nessuna commessa in questa sezione.'))}</div>
            ${corrente === 'aperti' && !F.bandiTutti && bandi.length > 16 ? `<div>${btn('Mostra altri bandi','bandi-tutti')}</div>` : ''}`;
    };

    function cambiaXSede(id,codice,messaggio,dati = {}) {
        if (!sito(id)) return;
        U.comando(codice,{id,...dati},messaggio,() => dettaglioSede(sito(id)));
    }

    Object.assign(U.actions,{
        'usa-comune-avvio':(id,el)=>{
            el.form.elements.luogo.value=id;
            el.form.elements.lotto.value='';
            preventivoSede(el.form);
        },
        build:() => apriBuild(),
        'build-tipo':id=>{const [tipo,luogo,p]=id.split(':');apriBuild(Number(p),Number(luogo),undefined,true,tipo);},
        'build-guidato':id=>{const [tipo,luogo,p]=id.split(':');apriBuild(Number(p),Number(luogo),undefined,true,tipo,true);},
        'build-filiera':id=>{const [tipo,luogo,p,piano]=id.split(':');apriBuild(Number(p),Number(luogo),undefined,true,tipo,'filiere',piano);},
        'build-local':i => {
            const luogo = Number(i);
            apriBuild(F.prodotto,luogo,undefined,true);
        },
        'build-lotto':id => {
            const lotto = U.s.mondo?.lotti[F.luogo]?.find(l => l.id === id);
            if (lotto) apriBuild(F.prodotto,lotto.luogo,lotto,false,undefined,U.pagina==='mappa'?'mappa':false);
        },
        'build-prodotto':id => apriBuild(Number(id)),
        sede:(id,origine) => { F.pannelloSede=['stato','assortimento'].includes(origine)?origine:'filiera'; dettaglioSede(sito(id)); },
        'pannello-sede':(id,el) => {
            F.pannelloSede=id;
            for (const pane of U.choices.querySelectorAll('[data-unita]')) pane.hidden=pane.dataset.unita!==id;
            for (const t of el.parentElement.querySelectorAll('button')) t.classList.toggle('active',t===el);
        },
        'scambi-sede':id => {
            const [sede,p] = id.split(':');
            const x=sito(sede);
            if (!x) return;
            F.luogo=x.luogo;
            F.zona=D.citta[x.luogo].zona;
            F.prodotto=Number(p);
            F.mercato='ingrosso';
            U.go('mercato');
        },
        'passo-valore':(id,el) => {
            const [campo,dir] = id.split(':');
            const form=el.closest('form');
            const input=form.elements[campo];
            const x=sito(form.dataset.id);
            const valore=Number(input.value) || (campo==='obiettivo' ? D.capacita(U.own(),x) : Number(input.min));
            const auto=campo==='prezzo'?D.quotazione(U.s,x.luogo,x.p).prezzo:campo==='importo'?1500:0;
            input.value=D.clamp(Number(dir) ? valore+Number(dir)*Math.max(1,D.round((valore || 20)*.05)) : auto,Number(input.min),Number(input.max));
            U.changes['proiezione-valore'](input.value,input);
        },
        'sede-assortimento':id=>{
            const [sede,p]=id.split(':');
            F.referenzaSuggerita=p===undefined ? undefined : Number(p);
            U.actions.sede(sede,'assortimento');
        },
        'referenza-togli':id=>{
            const [sede,p]=id.split(':');
            cambiaXSede(sede,'referenza','Prodotto tolto dall’assortimento',{p:Number(p),prezzo:0});
        },
        reparto:id => { F.reparto = id; U.render(); },
        forma:id => cambiaXSede(id,'forma','Formazione completata'),
        amplia:id => cambiaXSede(id,'amplia','Sede ampliata. Controlla l’organico.'),
        revisiona:id => cambiaXSede(id,'revisione','Revisione completata'),
        sospendi:id => cambiaXSede(id,'sospendi','Calendario della sede aggiornato'),
        cedi:id => {
            const x = sito(id);
            if (!x) return;
            const ricavo = M(D.ricavoCessione(x));
            U.conferma('Cedi sede','Incasserai '+ricavo+'. La sede sarà rimossa e il risultato della cessione entrerà in bilancio.',() =>
                U.comando('cedi',{id},'Sede ceduta'),'Cedi');
        },
        'mercato-tab':id => { F.mercato = id; U.render(); },
        'mercato-scegli':id => { F.prodotto = Number(id); F.mercato = 'dettaglio'; U.render(true); },
        'bando-tab':id => { F.bando = id; U.render(); },
        'bandi-tutti':() => { F.bandiTutti = true; U.render(); },
        firma:id => {
            const b = U.s.bandi.find(x => x.id === id);
            if (!b) return;
            U.conferma('Accetta commessa',`Impegno: ${b.q} u. di ${D.prodotti[b.p].nome} al mese per ${b.mesi} mesi. Prima consegna da ${U.date(U.s.mese+1)}.`,() => {
                U.comando('firma',{id},'Commessa accettata',() => { F.bando = 'attivi'; U.render(); });
            },'Accetta');
        },
        rinuncia:id => U.conferma('Rinuncia al contratto','La cauzione verrà svincolata e sarà addebitata una penale del 16% sulle consegne residue.',() =>
            U.comando('rinuncia',{id},'Contratto chiuso'),'Rinuncia')
    });

    Object.assign(U.forms,{
        referenza:(f,el)=>cambiaXSede(el.dataset.id,'referenza','Prezzo aggiornato',{p:Number(el.dataset.prodotto),prezzo:n(f,'prezzo')}),
        'aggiungi-referenza':(f,el)=>{
            const p=n(f,'prodotto'),x=sito(el.dataset.id);
            if (x && D.prodotti[p]) cambiaXSede(x.id,'referenza','Prodotto aggiunto',{p,prezzo:D.quotazione(U.s,x.luogo,p).prezzo});
        },
        build:(form,el) => {
            const tipo = form.get('tipo');
            const p = n(form,'prodotto');
            const luogo = n(form,'luogo');
            const ritmo = n(form,'ritmo') || 75;
            U.comando('apriSede',{tipo,p,luogo,ritmo,lotto:form.get('lotto'),piano:form.get('piano'),riserva:n(form,'riserva')},'Sede operativa a '+D.citta[luogo].nome,() => U.go(el.dataset.ritorno));
        },
        'sede-config':(form,el) => cambiaXSede(el.dataset.id,'impostaSede','Configurazione salvata',{
            ritmo:n(form,'ritmo'),prezzo:n(form,'prezzo'),approvv:form.get('approvv'),consegna:form.get('consegna'),
            grado:form.get('grado'),obiettivo:n(form,'obiettivo'),exportAuto:n(form,'exportAuto'),riserva:n(form,'riserva'),
            turni:form.has('turni') ? n(form,'turni') : undefined
        }),
        personale:(form,el) => {
            const id = el.dataset.id;
            const x = sito(id);
            if (!x) return;
            const addetti = n(form,'addetti');
            const paga = n(form,'salario');
            const azione = () => cambiaXSede(id,'personale','Organico aggiornato',{addetti,paga});
            if (addetti < x.personale) U.conferma('Riduci organico','Costo liquidazioni '+M((x.personale-addetti)*D.stipendio(x,U.s)*2)+'.',azione,'Conferma');
            else azione();
        },
        commercio:(form,_,submitter) => {
            const tipo = submitter?.value === 'vendi' ? 'esporta' : 'importa';
            U.comando(tipo,{luogo:F.luogo,p:F.prodotto,q:n(form,'q'),pagamento:form.get('pagamento'),grado:form.get('grado')},
                tipo === 'esporta' ? 'Merce venduta' : 'Acquisto registrato');
        },
        domestico:form => U.comando('fornitore',{luogo:F.luogo,p:F.prodotto,id:form.get('fornitore'),q:n(form,'q')},'Fornitura registrata'),
        trasferimento:form => U.comando('trasferisci',{luogo:F.luogo,p:F.prodotto,dest:n(form,'dest'),q:n(form,'q'),servizio:form.get('servizio')},'Spedizione in viaggio'),
        marketing:(form,el) => U.comando('pubblicita',{p:Number(el.dataset.prodotto ?? F.prodotto),importo:n(form,'importo')},
            'Campagna avviata',el.dataset.sede ? () => dettaglioSede(sito(el.dataset.sede)) : undefined)
    });

    U.vistaSpedizioni = (c,p) => {
        const rr = c.transito.filter(x => p === undefined || x.p === p).sort((a,b) => a.arriva-b.arriva);
        return card('Spedizioni in viaggio',rr.length ? rr.slice(0,32).map(t=>{
            const avanzamento=D.clamp((D.oggi(U.s)-t.parte)/Math.max(1,t.arriva-t.parte),0,1);
            const giorni=Math.max(0,t.arriva-D.oggi(U.s));
            const sede=c.sedi.find(x=>x.id===t.sedeDest);
            return `<article class="filiera-fase"><b>${E(D.prodotti[t.p].nome)} · ${N(D.quantitaLotti(t.lotti))} u.</b>
                <small>${E(D.citta[t.a].nome)} → ${E(D.citta[t.b].nome)}${sede?' · '+E(nombre(sede)):''}</small>
                <progress max="1" value="${avanzamento}" aria-label="Avanzamento della spedizione"></progress>
                <div class="row">${pill(giorni?'Arrivo fra '+N(giorni)+' g · '+U.dataGiorno(t.arriva):'Arrivo oggi','blue')}
                    ${pill(D.serviziTrasporto[t.servizio||'standard'].nome)}${pill(M(t.costo))}</div>
                <div class="row">${btn('Itinerario','atlante-spedizione',c.id+':'+t.id)}
                    ${btn('Segui sulla mappa','atlante-segui',c.id+':'+t.id)}</div></article>`;
        }).join('') : no('Nessuna merce in transito.'));
    };

    Object.assign(U.changes,{
        build:(_,el) => preventivoSede(el.form),
        proiezione:(_,el) => aggiornaProiezione(el.form),
        'proiezione-cursore':(v,el) => {
            el.form.elements[el.dataset.campo].value = v;
            aggiornaProiezione(el.form);
        },
        'proiezione-valore':(v,el) => {
            el.closest('.control-range').querySelector('[type=range]').value = v;
            aggiornaProiezione(el.form);
        },
        'grado-ingrosso':(v,el) => {
            const m = D.quotazione(U.s,F.luogo,F.prodotto);
            el.form.querySelector('#grado-prezzo').textContent = M(D.prezzoGrado(m,v))+'/u. · qualità '+D.qualitàImportata(U.s,F.luogo,F.prodotto,v)+'/100';
        },
        inventario:x => { F.prodotto = Number(x); U.render(); },
        'mercato-luogo':x => { F.luogo = Number(x); F.zona = D.citta[F.luogo].zona; U.render(); },
        'mercato-prodotto':x => { F.prodotto = Number(x); U.render(); },
        'preventivo-trasporto':(_,el) => {
            const forma = el.form;
            const a = Number(forma.elements.dest.value);
            const q = Math.max(0,Number(forma.elements.q.value));
            const servizio=forma.elements.servizio.value;
            const s=U.s,c=U.own(),da=F.luogo;
            const limite=D.limiteTrasferimento(s,c,F.prodotto,da,a,undefined,undefined,servizio);
            forma.querySelector('#stima-trasporto').textContent = N(D.distanza(s,da,a))+' km · '+M(D.nolo(s,da,a,q,c,servizio))+
                ' di nolo · arrivo '+U.dataGiorno(D.oggi(s)+D.giorniServizio(s,da,a,c,servizio))+' · spedibili '+N(limite)+' u.';
            forma.querySelector('[type=submit]').disabled=q<1||q>limite;
        }
    });
})();
