'use strict';

(() => {
    const U = UI;
    const D = DI;
    const F = U.filters;
    const {money:M,num:N,pct:P,escape:E,stat,card,table,pill,btn,heading,no,label,option,selectName,inputNum,send} = U;
    const n = (form,k) => Number(form.get(k));
    const lookup = id => U.s.societa[id];
    const serie = (c,k,mesi = 12) => c.storico.slice(-mesi).map(x => x[k]);

    function compSocieta(c) {
        const s=U.s,b=D.bilancio(c),ult=U.last(c),gestibile=D.controllo(s,c.id);
        const ticker=s.borsa[c.id],strategia=D.archetipo(c.id,s);
        return card(c.nome,`<div class="row">${pill(D.settori[c.settore])}${pill(D.citta[c.hq].nome)}
                ${pill(ticker?.id||(gestibile?'Gruppo':'Privata'),'blue')}${strategia&&!gestibile?pill(strategia.nome,'warm'):''}</div>
            <div class="stats">${stat('Cassa',M(b.cassa))}${stat('Ultimo utile',ult?U.valore(ult.utile):'—')}
                ${stat('Sedi operative',N(c.sedi.filter(x=>x.aperta&&x.personale).length)+' / '+N(c.sedi.length))}
                ${stat('Patrimonio netto',M(b.patrimonio))}</div>
            <div class="row">${btn('Apri scheda','societa-dettaglio',c.id,'primary')}
                ${gestibile?btn('Amministra','gestisci-societa',c.id):btn('Parla con la direzione','direzione-rivale',c.id)}
                ${btn('CDA','apri-cda',c.id)}</div>`,'profilo-societa');
    }

    function offerteRami(s,c) {
        const offerte = s.offerteRami.filter(o=>o.acquirente===c.id||o.venditore===c.id)
            .flatMap(o=>{const v=D.valutaRamo(s,o);return v?[{o,v}]:[];});
        const sezione = (acquisto,titolo,vuoto)=>card(titolo,offerte.filter(({o})=>(o.acquirente===c.id)===acquisto)
            .map(({o,v})=>`<article class="filiera-fase"><b>${E(D.comune(s,o.luogo).nome)} · ${N(o.sedi.length)}
                ${U.plural(o.sedi.length,'sede','sedi')}</b>
                <small>${E(acquisto?v.venditore.nome:v.acquirente.nome)} · fino a ${U.date(o.scadenza)}</small>
                <div class="row">${pill('Totale '+M(v.costo),acquisto?'warm':'blue')}${btn('Esamina offerta','ramo-dettaglio',o.id)}</div></article>`)
            .join('')||no(vuoto));
        return sezione(true,'Rami da acquistare','Nessuna proposta di cessione per la società selezionata.')+
            sezione(false,'Offerte per le tue sedi','Non hai offerte di acquisto in corso.')+
            '<small>Le proposte si aggiornano alla chiusura del mese. Il prezzo delle scorte dedicate è calcolato al momento della decisione.</small>';
    }

    function cronacaEconomica(s) {
        const tipi = {ingresso:'Nuova impresa',uscita:'Uscita dal mercato',cessione:'Cessione di ramo',opa:'OPA',finanza:'Finanziamento e capitale',fusione:'Fusione',antitrust:'Antitrust'};
        return card('Cronaca economica',s.cronacaEconomica.length?s.cronacaEconomica.slice(0,18).map(v=>
            `<article class="line"><small>${U.date(v.mese)} · ${tipi[v.tipo]}</small><p>${E(v.testo)}</p>
            ${v.luogo!==null?btn('Vai al comune','luogo-mappa',v.luogo,'text-button'):''}</article>`).join(''):
            no('Le nuove imprese, le liquidazioni e le cessioni compariranno qui.'));
    }

    function mercatoCapitale(s){
        return card('Offerte pubbliche di acquisto',(s.opaIA||[]).map(o=>`<article class="filiera-fase"><b>${E(s.societa[o.acquirente]?.nome||o.acquirente)} → ${E(s.societa[o.target]?.nome||o.target)}</b><small>${N(o.q)} azioni · ${M(o.prezzo)}/azione · totale ${M(o.q*o.prezzo)} · scadenza ${U.date(o.fine)}</small><div class="row">${btn('Esamina OPA','opa-esamina',o.id,'primary')}${btn('Rifiuta','opa-rifiuta',o.id)}</div></article>`).join('')||no('Nessuna OPA ricevuta.'))+
            card('Finanziamenti societari',(s.prestitiIA||[]).map(v=>`<article class="filiera-fase"><b>${E(s.societa[v.creditore]?.nome||v.creditore)} → ${E(s.societa[v.debitore]?.nome||v.debitore)}</b><small>Residuo ${M(v.residuo)} · tasso annuo ${P(v.tasso)} · quota capitale ${M(v.rata)}</small></article>`).join('')||no('Nessun finanziamento societario attivo.'))+
            card('Regolatore di mercato','<p>Le scalate IA vengono bloccate se due gruppi con almeno il 10% ciascuno supererebbero il 65% delle vendite osservate di un prodotto in un comune (almeno 30 unità complessive).</p><small>Regola semplificata di gioco, non normativa reale. Le fusioni IA richiedono il possesso di tutti i diritti di voto, risorse finanziarie e assenza di rapporti pendenti incompatibili.</small>');
    }
    U.actions['opa-esamina']=id=>{
        const o=U.s.opaIA?.find(x=>x.id===id);if(!o)return;
        U.conferma('Adesione OPA','Incasso '+M(o.q*o.prezzo)+'. La vendita può comportare la perdita del controllo della società. Confermi?',()=>U.comando('rispondiOPA',{id,accetta:true},'OPA accettata',()=>U.chiudi()),'Vendi azioni');
    };
    U.actions['opa-rifiuta']=id=>U.comando('rispondiOPA',{id,accetta:false},'OPA rifiutata');
    U.views.gruppo = () => {
        const s = U.s;
        const gestite = D.controllate(s);
        const altre = Object.values(s.societa).filter(c => !D.controllo(s,c.id));
        const portafoglio = Object.entries(s.portafoglio).filter(([,v]) => v.q > 0);
        const padre = U.parent();
        const c = U.own();
        const offerte = s.offerteRami.filter(o=>(o.acquirente===c.id||o.venditore===c.id)&&D.valutaRamo(s,o)).length;
        const elenco = (lista,gruppo)=>{
            const scelte=lista.filter(Boolean).slice().sort((a,b)=>a.nome.localeCompare(b.nome,'it'));
            const scelta=scelte.find(v=>v.id===F.societaViste?.[gruppo])||
                (gruppo==='gruppo'&&scelte.includes(c)?c:scelte[0]);
            if(!scelta)return card('',no('Nessuna società in questa sezione.'));
            return card('',label('Società',`<select data-gruppo="${gruppo}" data-change="societa-scegli">
                ${scelte.map(v=>option(v.id,v.nome,scelta.id)).join('')}</select>`))+compSocieta(scelta);
        };
        return heading('Assetto proprietario','Società e partecipazioni','Ogni società ha cassa, organico, impianti, contratti e bilancio propri.',
            btn('Costituisci società','nuova-societa','','primary')+btn('Conferisci ramo','spin-off','', '',!padre.sedi.length)) +
            `<div class="stats">${stat('Società controllate',N(gestite.length))}${stat('Cassa capogruppo',M(D.cassa(padre)))}
                ${stat('Liquidità delle controllate',M(D.sum(gestite.filter(c => c !== padre).map(D.cassa))))}
                ${stat('Partecipazioni quotate',N(portafoglio.length))}</div>
            ${U.pannelli('Pannelli delle società',[
                ['gruppo','Gruppo',()=>elenco(gestite,'gruppo')],
                ['rivali','Concorrenti ('+N(altre.length)+')',()=>card('Intensità competitiva · '+D.competizione(s).nome,'<p>'+E(D.competizione(s).nota)+'</p><small>Le imprese reagiscono alle quote osservate, alla redditività e alla liquidità effettiva. Nessun vantaggio gratuito sui costi di produzione.</small>')+elenco(altre,'rivali')],
                ['possessi','Partecipazioni',()=>elenco(portafoglio.map(([id])=>s.societa[id]),'possessi')],
                ['offerte','Offerte rami ('+N(offerte)+')',()=>offerteRami(s,c)],
                ['capitale','OPA e capitale',()=>mercatoCapitale(s)],
                ['cronaca','Giornale economico',()=>cronacaEconomica(s)]
            ])}`;
    };

    U.actions['offerte-rami']=()=>U.apriPannello('gruppo','offerte');
    function apriCda(id=U.own().id) {
        const s=U.s,c=lookup(id);
        if(!c)return;
        const controllata=D.controllo(s,id);
        const v=D.quadroCda(s,c);
        const ultima=c.revisioniCda?.[0];
        const piano=c.pianoIA;
        const mandato=c.mandatoCda||{tipo:'equilibrio',riserva:0};
        const consegne=c.consegne||[];
        const spedite=D.sum(consegne.map(x=>x.unita));
        const ricevute=D.sum(consegne.map(x=>x.ricevute));
        U.apri('CDA · '+c.nome,`
            <div class="stats">${stat('Cassa',M(D.cassa(c)))}${stat('Riserva obiettivo',M(v.riserva))}
                ${stat('Esito ultimi 3 mesi',U.valore(v.utile))}${stat('Sedi aperte',N(v.sedi))}</div>
            ${card('Delibera del consiglio',`<b>${E(D.esitiCda[ultima?.esito??v.esito])}</b>
                <small>${ultima?'Ultima revisione '+U.date(ultima.mese):'Valutazione corrente'} · ${N(v.perdite)} mesi in perdita negli ultimi tre.</small>
                ${piano?`<small>Piano ${E(piano.tipo)} · ${N(v.sedi)} sedi su ${N(piano.obiettivoSedi)} a obiettivo · fino a ${U.date(piano.fine)}</small>`:''}
                ${spedite?`<small>Ultime consegne registrate · ${P(ricevute/spedite)} delle unità a destinazione.</small>`:''}`)}
            ${controllata?card('Mandato operativo',`<form class="grid-form" data-form="mandato-cda" data-id="${E(id)}">
                ${label('Indirizzo',selectName('tipo',Object.entries(D.mandatiCda).map(([k,x])=>option(k,x.nome,mandato.tipo)).join('')))}
                ${label('Riserva minima (€)',inputNum('riserva',mandato.riserva,0,1e12))}
                <small class="full">${E(D.mandatiCda[mandato.tipo].nota)} La riserva vale per il direttore, gli ordini programmati e i rifornimenti tra sedi.</small>
                <div class="row">${send('Salva mandato')}</div></form>`):''}
            ${c.revisioniCda?.length?`<details><summary>Verbali precedenti</summary>
                ${table(['Data','Delibera','Risultato','Riserva'],c.revisioniCda.map(r=>[
                    U.date(r.mese),E(D.esitiCda[r.esito]),M(r.utile),M(r.riserva)]))}</details>`:''}`,'cassetto');
    }
    U.actions['apri-cda']=id=>apriCda(id||undefined);
    U.forms['mandato-cda']=(f,el)=>{
        const id=el.dataset.id;
        U.comando('mandatoCda',{id,tipo:f.get('tipo'),riserva:n(f,'riserva')},'Mandato aggiornato',()=>apriCda(id));
    };
    function direzioneRivale(id,argomento='piano') {
        const s=U.s,c=lookup(id);
        if(!c||D.controllo(s,id))return;
        const legame=D.legameIA(s,U.own().id,id);
        const rami=argomento==='ramo'?D.ramiDaDiscutere(s,c):[];
        const nomeRamo=sedi=>D.comune(s,sedi[0].luogo).nome+' · '+sedi.map(x=>x.tipo==='deposito'?'Magazzino':D.prodotti[x.p].nome).join(', ');
        U.apri('Direzione · '+c.nome,`
            <div class="row">${pill('Accordi conclusi '+N(legame.accordi),'blue')}${pill('Offerte rifiutate '+N(legame.rotture))}</div>
            <div class="segment">${[['piano','Piano aziendale'],['decisioni','Ultime decisioni'],['ramo','Vorrei acquistare un ramo']].map(([tema,testo])=>
                btn(testo,'direzione-tema',id+':'+tema,tema===argomento?'active':'')).join('')}</div>
            ${argomento==='ramo'?card('Direzione commerciale',rami.length?
                `<form class="grid-form" data-form="direzione-ramo" data-id="${E(id)}">
                    ${label('Ramo',selectName('sede',rami.map(v=>option(v[0].id,nomeRamo(v),rami[0][0].id)).join('')))}
                    <div class="row">${send('Chiedi un prezzo')}</div></form>`:no('Al momento non abbiamo sedi su cui aprire una trattativa.')):
                card(c.nome,D.motivazioneIA(s,c,argomento).map(t=>'<p>'+E(t)+'</p>').join(''))}`,'cassetto');
    }
    U.actions['direzione-rivale']=id=>direzioneRivale(id);
    U.actions['direzione-tema']=valore=>{
        const [id,tema]=valore.split(':');
        direzioneRivale(id,tema);
    };
    U.forms['direzione-ramo']=(form,el)=>U.comando('chiediRamo',{partner:el.dataset.id,idSede:form.get('sede')},'',
        esito=>U.actions['ramo-dettaglio'](esito.id));

    function dialogoRamo(o,compra,partner,motivo) {
        const dialogo=o.dialogo||[];
        const risposte={accettata:'Accettiamo il prezzo proposto. Conferma tu il trasferimento.',
            controproposta:'Possiamo venirti incontro a queste condizioni.',
            rifiutata:'Non possiamo accettare quella cifra. Resta valido il prezzo indicato.'};
        const ultimo=dialogo.at(-1);
        const scambi=dialogo.slice(0,-1);
        const risposta=ultimo?'<p>'+risposte[ultimo.risposta]+' <b>'+M(ultimo.prezzo)+'.</b></p><small>'+
            E(D.ragioniTrattativa[ultimo.ragione])+'</small>':'<p>'+E(D.ragioniTrattativa[motivo])+'</p>';
        return card('Trattativa con '+partner.nome,`${risposta}
            ${scambi.length?`<details><summary>Scambi precedenti</summary><ul>${scambi.map(v=>
                `<li>${U.date(v.mese)} · Hai proposto ${M(v.proposta)}. ${risposte[v.risposta]} ${M(v.prezzo)}.</li>`).join('')}</ul></details>`:''}
            ${dialogo.length<4?`<form class="grid-form" data-form="ramo-negozia" data-id="${E(o.id)}">
                ${label(compra?'Quanto offri per le sedi (€)':'Quanto chiedi per le sedi (€)',
                    inputNum('prezzo',Math.max(1,Math.min(1e12,Math.round(o.prezzo*(compra?.94:1.06)))),1,1e12))}
                <div class="row">${send('Invia controproposta')}</div></form>`:no('Hai utilizzato tutte le controproposte.')}
            <small>${4-dialogo.length} controproposte rimaste · scorte dedicate pagate a parte</small>`);
    }
    U.forms['ramo-negozia']=(form,el)=>U.comando('negoziaRamo',{id:el.dataset.id,prezzo:n(form,'prezzo')},'',
        ()=>U.actions['ramo-dettaglio'](el.dataset.id));

    function dettaglioRamo(id,tab='trattativa'){
        const s=U.s,c=U.own(),o=s.offerteRami.find(x=>x.id===id);
        if (!o || ![o.acquirente,o.venditore].includes(c.id)) return;
        const v=D.valutaRamo(s,o);
        if (!v) return U.toast('L’offerta non è più disponibile.',true);
        const compra = o.acquirente===c.id;
        U.apri(compra?'Acquisto di ramo':'Offerta per le tue sedi',`
            <p><b>${E(v.venditore.nome)}</b> → <b>${E(v.acquirente.nome)}</b><br>${E(D.comune(s,o.luogo).nome)} · fino a ${U.date(o.scadenza)}</p>
            <div class="row">${pill('Sedi '+M(o.prezzo))}${pill('Scorte dedicate '+M(v.scorte))}
                ${pill('Totale '+M(v.costo),'blue')}</div>
            <div class="segment">${btn('Trattativa','ramo-tab',id+':trattativa',tab==='trattativa'?'active':'')}
                ${btn('Sedi incluse','ramo-tab',id+':sedi',tab==='sedi'?'active':'')}</div>
            ${tab==='sedi'?card('Sedi incluse',`<ul>${v.sedi.map(x=>`<li>${E(D.TIPI[x.tipo])}${x.tipo==='deposito'?'':' · '+E(D.prodotti[x.p].nome)}
                · ${N(x.personale)} ${U.plural(x.personale,'addetto','addetti')} · ${x.aperta?'Aperta':'Sospesa'}</li>`).join('')}</ul>`)
                +'<small>Passano sedi, personale, inventari dedicati e rispettive consegne in viaggio. Scorte comuni, contratti e debiti restano al venditore.</small>':
                dialogoRamo(o,compra,compra?v.venditore:v.acquirente,D.terminiRamo(s,o,v).ragione)}
            ${v.errore?no(v.errore):''}<div class="row">
                ${btn(compra?'Acquista il ramo':'Vendi il ramo','ramo-accetta',id,'primary',Boolean(v.errore))}
                ${btn('Rifiuta','ramo-rifiuta',id)}</div>`,'cassetto');
    }
    U.actions['ramo-dettaglio']=id=>dettaglioRamo(id);
    U.actions['ramo-tab']=valore=>{
        const [id,tab]=valore.split(':');
        dettaglioRamo(id,tab);
    };
    U.actions['ramo-accetta']=id=>{
        const s=U.s,c=U.own(),o=s.offerteRami.find(x=>x.id===id);
        const v=o&&D.valutaRamo(s,o);
        if (!v || ![o.acquirente,o.venditore].includes(c.id) || v.errore) return U.toast(v?.errore||'Offerta non disponibile.',true);
        const compra = o.acquirente===c.id;
        U.conferma(compra?'Conferma acquisto':'Conferma cessione',
            (compra?'La società pagherà ':'La società incasserà ')+M(v.costo)+' per '+N(v.sedi.length)+' '+U.plural(v.sedi.length,'sede','sedi')+'.',
            ()=>U.comando('trattaRamo',{id,accetta:true},compra?'Ramo acquisito':'Ramo ceduto',()=>U.chiudi()),'Conferma');
    };
    U.actions['ramo-rifiuta']=id=>U.comando('trattaRamo',{id,accetta:false},'Offerta rifiutata',()=>U.chiudi());

    function risultatiSocieta(c) {
        const b=D.bilancio(c),ult=U.last(c);
        const serieUlt=c.storico.slice(-6);
        const margine=ult?.ricavi?ult.utile/ult.ricavi:null;
        const quotaDebiti=b.patrimonio>0?b.mutui/b.patrimonio:null;
        const precedente=serieUlt.at(-2),flussi=ult?.flussi;
        const cassa=flussi?`<details><summary>Come è cambiata la cassa · ${U.valore(ult.cassa-ult.cassaInizio)}</summary>
            <div class="stats">${stat('All’apertura',M(ult.cassaInizio))}${stat('Gestione operativa',U.valore(flussi.operativo))}
            ${stat('Investimenti',U.valore(flussi.investimento))}${stat('Finanziamenti e capitale',U.valore(flussi.finanziario))}
            ${stat('Alla chiusura',M(ult.cassa))}</div></details>`:'';
        const piani=D.controllo(U.s,c.id)?c.previsioniFiliera||[]:[];
        const previsioni=piani.length?`<details><summary>Previsioni industriali (${N(piani.length)})</summary>
            ${piani.map(v=>btn(D.prodotti[v.p].nome+' · '+D.citta[v.luogo].nome,'previsione-societa',c.id+':'+v.luogo+':'+v.p+':'+v.q)).join('')}</details>`:'';
        return card('Conti della società',`<div class="stats">
            ${stat('Ricavi ultimo mese',ult?M(ult.ricavi):'—',ult&&precedente?.ricavi?'Variazione '+P(ult.ricavi/precedente.ricavi-1):'')}
            ${stat('Utile ultimo mese',ult?U.valore(ult.utile):'—',margine===null?'':'Margine netto '+P(margine))}
            ${stat('Cassa',M(b.cassa))}${stat('Patrimonio netto',M(b.patrimonio))}
            ${stat('Debiti finanziari',M(b.mutui),quotaDebiti===null?'':'Sul patrimonio '+P(quotaDebiti))}
            ${stat('Debiti scaduti',U.valore(-b.scaduti,()=>M(b.scaduti)))}${stat('Crediti da incassare',M(b.crediti))}
            ${stat('Scorte e transito',M(b.scorte))}</div>${cassa}${previsioni}`)+
            (serieUlt.length?card('Ultime chiusure',U.spark(serieUlt.map(m=>m.utile),'Utile mensile',M)+
                table(['Periodo','Ricavi','Utile','Cassa'],serieUlt.slice().reverse().map(m=>[U.date(m.mese),M(m.ricavi),U.valore(m.utile),M(m.cassa)]))):
                card('',no('Il primo consuntivo sarà disponibile alla chiusura del mese.')));
    }

    function operazioniSocieta(s,c,gestibile) {
        const sedi=c.sedi;
        const x=sedi.find(v=>v.id===F.sedeScheda?.[c.id])||sedi[0];
        if(!x)return card('Sedi e filiere',no('La società non dispone ancora di sedi.')+
            (gestibile?btn('Gestisci la società','gestisci-societa',c.id):''));
        const consuntivo=U.last(c)?.centri?.sedi?.find(v=>v.id===x.id);
        const r=D.indicatoriSede(s,c,x,consuntivo);
        const nome=v=>v.tipo==='deposito'?'Magazzino':D.prodotti[v.p].nome;
        const volume=U.last(c)?.volumi||{};
        const p=D.prodotti[x.p];
        const lotti=x.tipo==='impianto'?[x.p,...p.input.map(([i])=>i)]:D.articoliNegozio(x).map(v=>v.p);
        return card('Rete operativa',`<div class="row">${pill(N(sedi.length)+' sedi')}${pill(N(new Set(sedi.map(v=>v.luogo)).size)+' comuni')}
            ${pill(N(D.sum(sedi.map(v=>v.personale)))+' addetti')}${pill(N(c.transito.length)+' spedizioni','blue')}</div>
            ${label('Sede',`<select data-change="scheda-sede" data-id="${E(c.id)}">${sedi.map(v=>
                option(v.id,nome(v)+' · '+D.citta[v.luogo].nome+' · #'+v.id.split('-')[0],x.id)).join('')}</select>`)}`)+
            card(nome(x)+' · '+D.citta[x.luogo].nome,`<div class="row">
                ${pill(D.TIPI[x.tipo])}${pill(r.stato,r.colore==='up'?'blue':'warm')}${pill('Livello '+N(x.livello))}
                ${pill(N(x.personale)+' addetti')}</div><div class="stats">${stat('Utilizzo',P(r.utilizzo))}
                ${stat('Condizione',P(x.stato/100))}${stat('Margine ultimo mese',r.margine===null?'—':U.valore(r.margine))}</div>
                ${x.tipo==='impianto'&&p.input.length?'<small>Ricetta · '+p.input.map(([i,q])=>N(q)+' × '+E(D.prodotti[i].nome)).join(' · ')+'</small>':''}
                ${consuntivo?.cause?.length?`<div class="line"><b>Cause rilevate</b><small>${E(consuntivo.cause[0])}</small></div>`:''}
                ${gestibile&&lotti.length?table(['Bene','In sede','In arrivo'],lotti.map(i=>
                    [E(D.prodotti[i].nome),N(D.scortaSede(c,x,i)),N(D.arriviSede(c,x,i))])):''}
                ${x.tipo!=='deposito'&&volume[x.p]?`<small>${N(volume[x.p].prodotte)} u. prodotte e ${N(volume[x.p].vendute)}
                    u. vendute nell’ultimo mese, in tutta la società.</small>`:''}
                <div class="row">${btn('Localizza sede','atlante-rete',c.id+':'+x.id)}
                ${gestibile?btn('Gestisci sede','scheda-gestisci-sede',c.id+':'+x.id)+
                    (x.tipo==='deposito'?'':btn('Apri filiera','scheda-apri-filiera',c.id+':'+x.p+':'+x.luogo)):''}</div>`);
    }

    function logisticaSocieta(s,c) {
        const arrivi=c.transito.slice().sort((a,b)=>a.arriva-b.arriva);
        const rotte=c.rotteFiliera||[];
        const comunita=new Set(c.sedi.map(x=>x.luogo));
        const consegne=c.consegne||[];
        const statistiche=card('Rete logistica',`<div class="stats">${stat('Comuni serviti',N(comunita.size))}
            ${stat('Collegamenti configurati',N(rotte.length))}${stat('Unità in viaggio',N(D.sum(arrivi.map(t=>D.quantitaLotti(t.lotti)))))}
            ${stat('Prossimo arrivo',arrivi[0]?U.dataGiorno(arrivi[0].arriva):'—')}</div>
            <div>${btn('Mostra rete sulla mappa','atlante-rete',c.id,'primary')}</div>`);
        return statistiche+U.vistaSpedizioni(c)+card('Ultime consegne',consegne.length?
            table(['Merce','Arrivo','Unità ricevute','Nolo'],consegne.slice(0,6).map(t=>[
                E(D.prodotti[t.p].nome),E(D.citta[t.b].nome)+' · '+U.dataGiorno(t.giorno),N(t.ricevute)+' / '+N(t.unita),M(t.costo)])):
            no('Nessuna consegna registrata.'));
    }

    function mercatiSocieta(s,c) {
        const ultimo=U.last(c);
        const righe=Object.entries(s.mercati).flatMap(([k,m])=>{
            const v=m.societa?.[c.id];
            if(!v?.q||m.mese!==ultimo?.mese)return [];
            const [luogo,p]=k.split(':').map(Number);
            const totale=D.sum(Object.values(m.societa).map(o=>o.q))+(m.esterno||0);
            return [{luogo,p,q:v.q,quota:totale?v.q/totale:0,ricavi:v.totale}];
        }).sort((a,b)=>b.ricavi-a.ricavi);
        const selezione=righe.find(v=>v.luogo+':'+v.p===F.mercatoScheda?.[c.id])||righe[0];
        if(!selezione)return card('Mercati al dettaglio',no('Nessuna vendita al dettaglio registrata nell’ultimo mese.'));
        const {luogo,p,q,quota,ricavi}=selezione;
        const nome=v=>D.prodotti[v.p].nome+' · '+D.citta[v.luogo].nome;
        return card('Vendite al dettaglio · '+U.date(ultimo.mese),
            label('Prodotto e comune',`<select data-change="scheda-mercato" data-id="${E(c.id)}">${righe.map(v=>
                option(v.luogo+':'+v.p,nome(v),luogo+':'+p)).join('')}</select>`)+
            `<div class="stats">${stat('Unità vendute',N(q))}${stat('Quota locale',P(quota))}
                ${stat('Ricavi al dettaglio',M(ricavi))}${stat('Prezzo medio',U.decimi.format(ricavi/q)+' €')}</div>
                <small>La quota usa tutte le unità vendute nel comune per questo bene, incluse le vendite esterne.</small>
                <div>${btn('Confronta il mercato','scheda-apri-mercato',luogo+':'+p)}</div>`);
    }

    function assettoSocieta(s,c,controllata) {
        const privata=Boolean(s.private[c.id]);
        const ticker=s.borsa[c.id];
        const quota=D.quota(s,c.id);
        const azionista=c.id===D.CAPOGRUPPO?'':privata?D.CAPOGRUPPO:D.azionistaControllante(s,c.id);
        const figlie=c.id===D.CAPOGRUPPO?D.controllate(s).filter(v=>v.id!==c.id):D.controllateIA(s,c.id).map(id=>s.societa[id]).filter(Boolean);
        return card('Chi controlla la società',`<div class="row">${pill(c.id===D.CAPOGRUPPO?'Capogruppo':
            'Controllante '+(s.societa[azionista]?.nome||'non presente'))}${pill('Quota del gruppo '+P(quota,2),'blue')}</div>
            ${ticker?`<small>${N(D.azioniVotanti(ticker))} azioni con diritto di voto · ${N(D.posizioni(s,c.id).q)} in portafoglio ·
                capitalizzazione ${M(ticker.azioni*ticker.prezzo)}.</small>`:''}
            ${figlie.length?`<div class="row">${figlie.map(v=>btn(v.nome,'societa-dettaglio',v.id)).join('')}</div>`:''}
            <div class="row">${ticker?btn('Vedi azioni','titolo',c.id):''}
                ${c.id!==D.CAPOGRUPPO&&quota>=1?btn('Incorpora','incorpora',c.id,'danger'):''}</div>`)+`
            ${privata ? `<div class="gapped line">
                <h3>Capitale e mercato</h3>
                <form class="row controls" data-form="capitale" data-id="${E(c.id)}">${label('Versamento dalla capogruppo (€)',inputNum('importo',5000,1000,D.cassa(U.parent())))}
                    ${send('Aumenta capitale',D.cassa(U.parent()) < 1000)}</form>
                <form class="row controls" data-form="ipo" data-id="${E(c.id)}">${label('Azioni di nuova emissione',selectName('percentuale',[15,25,35].map(v =>
                    option(v,v+'% del capitale dopo il collocamento',25)).join('')))}${send('Proponi quotazione')}
                    <small>La società incassa il capitale raccolto. La capogruppo conserva la maggioranza ma la sua quota si diluisce.</small>
                </form></div>` : ''}
            ${controllata && s.borsa[c.id] ? `<div class="gapped line">
                <h3>Capitale quotato</h3>
                <form class="row controls" data-form="emetti" data-id="${E(c.id)}">
                ${label('Nuove azioni su capitale attuale',selectName('percentuale',[10,20,30].map(v => option(v,v+'%',10)).join('')))}${send('Emetti azioni')}</form>
                <form class="row controls" data-form="buyback" data-id="${E(c.id)}">
                ${label('Numero azioni da ritirare',inputNum('q',Math.max(1,Math.min(100,D.limiteBuyback(s,c))),1,Math.max(1,D.limiteBuyback(s,c))))}
                ${send('Riacquista',!D.limiteBuyback(s,c))}</form>
                <small>${N(s.borsa[c.id].proprie || 0)} azioni proprie. Il riacquisto usa la cassa dell’emittente.</small>
            </div>` : ''}`;
    }

    function governoSocieta(s,c,controllata) {
        const norma=[0,10,25,40,60],q=D.quadroCda(s,c),piano=c.pianoIA;
        const alleanza=c.alleanzaIA;
        const scelte=(c.scelteLocali||[]).map(v=>'<div><small>'+E(U.date(v.mese))+'</small><br><b>'+E(({rifornisce:'Nuova rotta interna',entra:'Ingresso nel mercato',apre:'Apertura di un negozio',riapre:'Riapertura per ripresa locale',sospende:'Sospensione per crisi locale'})[v.azione])+'</b> · '+E(D.prodotti[v.p].nome)+' · '+(v.azione==='rifornisce'?E(D.citta[v.da].nome)+' → ':'')+btn(D.citta[v.luogo].nome,'decisione-distretto',v.luogo+':'+D.prodotti[v.p].settoreId,'text-button')+(v.servizio?'<small>Servizio '+E(v.servizio)+' · '+N(v.quantita)+' u. in '+N(v.giorni)+' giorni · risparmio previsto sul primo carico '+M(v.risparmio)+'</small>':'')+'</div>');
        return (scelte.length?card('Ultime decisioni sul territorio',scelte.join('')):'')+card('Direzione e investimenti',`<b>${E(D.esitiCda[c.revisioniCda?.[0]?.esito??q.esito])}</b>
            ${piano?`<small>Piano di ${E(piano.tipo)} · ${N(q.sedi)} su ${N(piano.obiettivoSedi)} sedi previste
                · fino a ${U.date(piano.fine)}.</small>`:''}
            ${alleanza&&D.alleanzaAttiva(s,c,alleanza.p,alleanza.partner)?
                `<small>Fornitura da ${E(s.societa[alleanza.partner].nome)} · ${E(D.prodotti[alleanza.p].nome)} · ${N(alleanza.quantita)} u. acquistate</small>`:''}
            <div class="row">${btn('Verbali del CDA','apri-cda',c.id)}
                ${controllata?'':btn('Parla con la direzione','direzione-rivale',c.id)}</div>`)+`
            ${controllata ? `<form class="grid-form line" data-form="politica" data-id="${E(c.id)}">
                ${c.id !== D.CAPOGRUPPO ? label('Dividendo trimestrale',selectName('dividendo',norma.map(v => option(v,v+'% degli utili',c.politicaDividendi)).join(''))) : ''}
                ${label('Vendi scorte a imprese',selectName('b2b',option(0,'Offerta chiusa',c.offertaB2B || 0)+[.9,1,1.08].map(v => option(v,P(v)+' del prezzo grossista',c.offertaB2B)).join('')))}
                <div class="row">${send('Salva politica')}</div>
            </form>` : ''}`;
    }

    function dettaglio(c,tab='conti') {
        const s=U.s,gestibile=D.controllo(s,c.id);
        const schede=[
            ['conti','Risultati',()=>risultatiSocieta(c)],
            ['sedi','Sedi e filiere',()=>operazioniSocieta(s,c,gestibile)],
            ['logistica','Logistica',()=>logisticaSocieta(s,c)],
            ['mercati','Mercati',()=>mercatiSocieta(s,c)],
            ['controllo','Proprietà',()=>assettoSocieta(s,c,gestibile)],
            ['governo','Direzione',()=>governoSocieta(s,c,gestibile)]
        ];
        const aperta=schede.find(v=>v[0]===tab)||schede[0];
        U.apri(c.nome,`<div class="row">${pill(D.settori[c.settore])}${pill(D.citta[c.hq].nome)}
                ${gestibile?btn('Amministra','gestisci-societa',c.id,'primary'):''}</div>
            <nav class="scheda-tabs" aria-label="Sezioni della scheda societaria">${schede.map(([k,nome])=>
                `<button type="button" data-action="societa-scheda-tab" data-id="${E(c.id)}:${k}" aria-pressed="${k===aperta[0]}">${nome}</button>`).join('')}</nav>
            <div class="pannello-corrente">${aperta[2]()}</div>`,'cassetto');
    }

    U.actions['previsione-societa']=id=>{
        const [azienda,...piano]=id.split(':');
        if(U.own().id!==azienda)U.actions['gestisci-societa'](azienda);
        U.actions['confronto-scheda'](piano.join(':')+':verifica');
    };
    U.actions['societa-scheda-tab']=id=>{
        const [societa,tab]=id.split(':');
        const c=lookup(societa);
        if(c)dettaglio(c,tab);
    };
    U.actions['scheda-gestisci-sede']=id=>{
        const [societa,sede]=id.split(':');
        if(!D.controllo(U.s,societa))return;
        U.chiudi();U.societa(societa);U.go('sedi');U.actions.sede(sede);
    };
    U.actions['scheda-apri-filiera']=id=>{
        const [societa,p,luogo]=id.split(':');
        if(!D.controllo(U.s,societa))return;
        U.chiudi();U.societa(societa);U.actions.filiera(p+':'+luogo);
    };
    U.actions['scheda-apri-mercato']=id=>{
        const [luogo,p]=id.split(':').map(Number);
        Object.assign(F,{luogo,zona:D.citta[luogo].zona,prodotto:p,mercato:'dettaglio'});
        U.go('mercato');
    };
    U.changes['societa-scegli']=(id,el)=>{(F.societaViste||={})[el.dataset.gruppo]=id;U.render();};
    U.changes['scheda-sede']=(sede,el)=>{const id=el.dataset.id;(F.sedeScheda||={})[id]=sede;dettaglio(lookup(id),'sedi');};
    U.changes['scheda-mercato']=(mercato,el)=>{const id=el.dataset.id;(F.mercatoScheda||={})[id]=mercato;dettaglio(lookup(id),'mercati');};

    function costituisci() {
        U.apri('Costituisci società',`
            <p>Il capitale iniziale viene versato dalla capogruppo. Cassa disponibile ${M(D.cassa(U.parent()))}.</p>
            <form class="grid-form" data-form="nuova-societa">
                ${label('Ragione sociale','<input name="nome" type="text" minlength="3" maxlength="37" placeholder="Es. Officine del Distretto" required>')}
                ${label('Settore prevalente',selectName('settore',U.settori('met')))}
                ${label('Sede legale',selectName('hq',U.luoghi(F.luogo)))}
                ${label('Capitale sociale (€)',inputNum('capitale',15000,10000,D.cassa(U.parent())))}
                <div class="row">${send('Costituisci',D.cassa(U.parent()) < 10000)}</div>
            </form>`);
    }

    function vistaTitolo(t) {
        const s = U.s;
        const c = s.societa[t.id];
        const p = D.posizioni(s,t.id);
        const q = D.quotazioneTitolo(s,t.id);
        const y = t.apertura ? (t.prezzo-t.apertura)/t.apertura : 0;
        return `<div class="grid">
            ${card(t.id+' · '+c.nome,`<div class="row">${pill('Ultimo '+M(t.prezzo))}${pill('Variazione '+P(y),y < 0 ? 'red' : '')}
                ${pill('Denaro '+M(q.denaro)+' · lettera '+M(q.lettera),'blue')}</div>
                ${U.spark(t.storia.slice(-20).map(x => x.prezzo),'Prezzo per azione',M)}
                <div class="row">${pill(N(q.comprabili)+' acquistabili')}${pill(N(q.vendibili)+' vendibili')}${pill('Volume ultimo mese '+N(t.volumi))}</div>`)}
            ${card('Posizione della capogruppo',`<p>${N(p.q)} azioni su ${N(D.azioniVotanti(t))} con diritto di voto · <b>${P(D.quota(s,c.id),2)}</b> del capitale.</p>
                <p>Valore di mercato ${M(p.q*t.prezzo)} · costo ${M(p.costo)} · differenza ${U.valore(p.q*t.prezzo-p.costo)}.</p>
                <small>Liquidità capogruppo ${M(D.cassa(U.parent()))} · flottante ${N(D.flottante(s,t.id))} azioni · ${N(t.proprie || 0)} azioni proprie.</small>
                <div>${btn('Scheda societaria','societa-dettaglio',c.id)}</div>`)}
        </div>
        <div class="grid">
            ${card('Ordine al mercato',`<form class="grid-form" data-form="scambia" data-id="${E(t.id)}">
                ${label('Quantità di azioni',inputNum('q',Math.max(1,Math.min(100,q.comprabili || q.vendibili)),1,t.azioni))}
                <div class="row">
                    <button type="submit" class="primary" value="compra"${!q.comprabili ? ' disabled' : ''}>Compra al meglio</button>
                    <button type="submit" value="vendi"${!q.vendibili ? ' disabled' : ''}>Vendi al meglio</button>
                </div>
                <small>Il volume del mese può limitare l’esecuzione. Commissione 0,25%, minimo 6 €.</small>
            </form>`)}
            ${card('Ordine con prezzo limite',`<form class="grid-form" data-form="ordine" data-id="${E(t.id)}">
                ${label('Operazione',selectName('lato',option('compra','Acquisto','compra')+option('vendi','Vendita','compra')))}
                ${label('Quantità',inputNum('q',100,1,t.azioni))}
                ${label('Prezzo limite (€)',inputNum('limite',t.prezzo,1,500000))}
                ${label('Durata',selectName('mesi',[1,3,6].map(v => option(v,v+' '+U.plural(v,'mese','mesi'),1)).join('')))}
                <div class="row">${send('Inserisci ordine')}</div>
            </form>`)}
        </div>`;
    }

    U.views.borsa = () => {
        const s = U.s;
        const t = s.borsa[F.book] || Object.values(s.borsa)[0];
        const view = F.azioni;
        const listino = Object.values(s.borsa);
        if (!listino.length) return strumentiCapitale()+card('Borsa',no('Al momento nessuna società è quotata.'));
        const p = Object.entries(s.portafoglio).filter(([,v]) => v.q > 0);
        const valore = D.sum(p.map(([id,q]) => q.q*s.borsa[id].prezzo));
        const ordini = s.ordini;
        const totale = D.saldo(U.parent(),'titoli');
        const tabs = [['trading','Negoziazione'],['listino','Listino azionario'],['portafoglio','Portafoglio'],['ordini','Ordini aperti']];
        const tutte = listino.map(q => {
            const a = s.societa[q.id];
            return [btn(q.id+' · '+a.nome,'titolo',q.id,'text-button'),M(q.prezzo),P((q.prezzo-q.apertura)/q.apertura),
                M(q.prezzo*q.azioni),M(D.bilancio(a).patrimonio),P(D.quota(s,a.id),2)];
        });
        return strumentiCapitale() + card('Gestione liquidità',btn('Cedi crediti commerciali','factoring-80'))+
            `<div class="stats">${stat('Società quotate',N(listino.length))}${stat('Valore portafoglio',M(valore))}
                ${stat('Valore a bilancio',M(totale))}${stat('Ordini aperti',N(ordini.length))}</div>
            <div class="segment">${tabs.map(([i,x]) => btn(x,'borsa-tab',i,view===i?'active':'')).join('')}</div>
            ${view === 'listino' ? card('Listino azionario',table(['Emittente','Prezzo','Variazione','Capitalizzazione','Patrimonio','Quota detenuta'],tutte)) :
                view === 'portafoglio' ? card('Posizioni della capogruppo',p.length ? table(['Titolo','Azioni','Quota','Costo','Mercato','Plus/minus latente'],
                    p.map(([i,z]) => [btn(i,'titolo',i,'text-button'),N(z.q),P(D.quota(s,i),2),M(z.costo),M(z.q*s.borsa[i].prezzo),U.valore(z.q*s.borsa[i].prezzo-z.costo)])) :
                    no('Acquista un titolo per vedere la posizione.')) :
                view === 'ordini' ? card('Ordini condizionati',ordini.length ? table(['Titolo','Lato','Residuo','Limite','Scadenza',''],ordini.map(o =>
                    [btn(o.titolo,'titolo',o.titolo,'text-button'),o.lato==='compra'?'Acquisto':'Vendita',N(o.q),M(o.limite),U.date(o.scade),btn('Revoca','revoca-ordine',o.id)])) :
                    no('Nessun ordine aperto.')) :
                card('',`<div class="row controls">${label('Emittente',`<select data-change="seleziona-titolo">${listino.map(q =>
                    option(q.id,q.id+' · '+s.societa[q.id].nome,t.id)).join('')}</select>`)}</div>`)+vistaTitolo(t)}`;
    };

    function anteprimaCredito(form) {
        const s = U.s;
        const c = U.own();
        const banca = form.elements.banca.value;
        const importo = Number(form.elements.importo.value);
        const mesi = Number(form.elements.mesi.value);
        const variabile = form.elements.tasso.value === 'variabile';
        const q = D.preventivoMutuo(s,c,banca,importo,mesi,variabile);
        const wrapper = form.querySelector('#preventivo-mutuo');
        wrapper.innerHTML = q.rata ?
            `<div class="row">${pill('Tasso annuo '+P(q.tasso,2),'blue')}${pill('Rata iniziale '+M(q.rata))}
            ${pill('Istruttoria '+M(q.commissione))}</div><small>Capacità per questa durata ${M(q.max)} · servizio mensile aggiuntivo fino a ${M(q.maxRata)}.</small>
            ${q.errore ? `<p class="down">${E(q.errore)}</p>` : ''}` : `<p class="down">${E(q.errore)}</p>`;
        form.querySelector('button[type=submit]').disabled = Boolean(q.errore);
    }

    function schedaMutuo(id) {
        const s = U.s;
        const c = U.own();
        const m = c.mutui.find(x => x.id === id);
        if (!m) return;
        const t = D.tassoDelMutuo(s,m);
        const rata = D.rataDelMutuo(s,m);
        let capitale = m.residuo;
        const simulata = [];
        for (let i=0;i<Math.min(m.mesi,12);i++) {
            const interesse = D.round(capitale*t/12);
            const quota = i+1 >= m.mesi ? capitale : Math.min(capitale,Math.max(0,rata-interesse));
            capitale -= quota;
            simulata.push([U.date(s.mese+i),M(interesse+quota),M(interesse),M(quota),M(capitale)]);
        }
        U.apri(D.banca(m.bancaId).nome,`
            <p>Debito residuo ${M(m.residuo)} · tasso annuo ${P(t,2)} ${m.variabile ? 'variabile' : 'fisso'} · ${m.mesi} mesi residui.</p>
            ${m.pregresso ? `<p class="down">Capitale scaduto ${M(m.pregresso)}.</p>` : ''}
            <div class="gapped line"><h3>Piano ai tassi attuali</h3>${table(['Mese','Rata','Interessi','Capitale','Residuo'],simulata)}</div>
            <form class="row controls line" data-form="rimborso" data-id="${E(id)}">
                ${label('Capitale da rimborsare (€)',inputNum('importo',Math.max(1,Math.min(m.residuo,D.cassa(c),5000)),1,m.residuo))}
                ${send('Rimborsa in anticipo',!D.cassa(c))}
                <small>${m.variabile ? 'Rimborso anticipato senza penale.' : 'Commissione di rimborso anticipato dello 0,8%.'}</small>
            </form>`);
    }

    function prestiti(c,b) {
        const s = U.s;
        const banche = D.banche.map(x => option(x.id,x.nome,b.id)).join('');
        const esistente = c.mutui.map(m => [btn(D.banca(m.bancaId).nome,'mutuo',m.id,'text-button'),
            M(m.residuo),P(D.tassoDelMutuo(s,m),2)+(m.variabile?' var.':' fisso'),M(D.rataDelMutuo(s,m)),N(m.mesi),M(m.pregresso)]);
        const q = D.preventivoMutuo(s,c,b.id,10000,b.mesi[0],false);
        return `<div class="grid">
            ${card('Preventivo di credito',`<form class="grid-form" data-form="mutuo">
                ${label('Banca',`<select name="banca" data-change="banca-preventivo">${banche}</select>`)}
                ${label('Importo (€)',`<input type="number" name="importo" value="10000" min="1000" max="2000000" required inputmode="numeric" data-input="preventivo">`)}
                ${label('Durata',`<select name="mesi" data-change="preventivo">${b.mesi.map(m => option(m,m+' mesi',b.mesi[0])).join('')}</select>`)}
                ${label('Tasso',`<select name="tasso" data-change="preventivo">${option('fisso','Fisso','fisso')}${option('variabile','Variabile','fisso')}</select>`)}
                <div id="preventivo-mutuo" class="full gapped" aria-live="polite"><div class="row">${pill('Tasso annuo '+P(q.tasso,2),'blue')}
                ${pill('Rata iniziale '+M(q.rata))}${pill('Istruttoria '+M(q.commissione))}</div>
                <small>Capacità per questa durata ${M(q.max)} · servizio mensile aggiuntivo fino a ${M(q.maxRata)}.</small>
                ${q.errore ? `<p class="down">${E(q.errore)}</p>` : ''}</div><div class="row">${send('Accetta finanziamento',!!q.errore)}</div>
            </form>`)}
            ${card('Istituti di credito',D.banche.map(x => `<div class="line"><b>${E(x.nome)}</b><p>${E(x.profilo)}</p>
                <small>${x.mesi.join(' / ')} mesi · differenziale base ${P(x.spread,2)}</small></div>`).join(''))}
        </div>
        ${card('Finanziamenti attivi',esistente.length ? table(['Banca','Residuo','Tasso','Rata','Mesi','Insoluto'],esistente) :
            no('Nessun finanziamento attivo.'))}`;
    }

    function depositi(c,b) {
        const s = U.s;
        const rr = c.depositiBanca.map(m => [E(D.banca(m.bancaId).nome),M(m.importo),P(m.tasso,2),U.date(m.scade),
            M(D.round(m.importo*m.tasso*m.mesi/12)),btn('Svincola','svincola',m.id)]);
        return `<div class="grid">
            ${card('Apri deposito vincolato',`<form class="grid-form" data-form="deposito">
                ${label('Banca',selectName('banca',D.banche.map(x => option(x.id,x.nome+' · '+P(Math.max(.004,s.macro.tasso*.60+x.deposito),2),b.id)).join('')))}
                ${label('Importo (€)',inputNum('importo',5000,1000,D.cassa(c)))}
                ${label('Durata',selectName('mesi',[3,6,12].map(m => option(m,m+' mesi',6)).join('')))}
                <div class="row">${send('Vincola liquidità',D.cassa(c)<1000)}</div>
            </form>`)}
            ${card('Condizioni',`<p>Gli interessi si incassano alla scadenza. La durata di 12 mesi aggiunge 0,4 punti al tasso annuo.</p>
                <p>Lo svincolo anticipato azzera gli interessi e costa l’1,2% del capitale, con un minimo di 20 €.</p>`)}
        </div>
        ${card('Depositi attivi',rr.length ? table(['Banca','Capitale','Tasso','Scadenza','Interessi',''],rr) : no('Nessun deposito vincolato.'))}`;
    }

    function vistaFido(c,b) {
        const s = U.s;
        const f = c.fido;
        const q = D.preventivoFido(s,c,b.id);
        return `<div class="grid">
            ${f ? card('Linea attiva · '+D.banca(f.bancaId).nome,`
                <div class="row">${pill('Accordato '+M(f.limite))}${pill('Utilizzato '+M(f.debito))}
                    ${pill('Tasso '+P(D.tassoFido(s,f),2),'blue')}</div>
                <p>Scadenza ${U.date(f.scade)}. Disponibile ${M(f.limite-f.debito)}.</p>
                <form class="grid-form" data-form="usa-fido">
                    ${label('Importo (€)',inputNum('importo',1000,1,Math.max(1,f.debito,f.limite-f.debito)))}
                    <div class="row"><button type="submit" class="primary" value="prelievo"${f.limite===f.debito?' disabled':''}>Utilizza</button>
                    <button type="submit" value="rientro"${!f.debito?' disabled':''}>Rimborsa</button></div>
                </form>`) : card('Apri linea di credito',`<form class="grid-form" data-form="apri-fido">
                    ${label('Banca',`<select name="banca" data-change="banca-fido">${D.banche.map(x => option(x.id,x.nome,b.id)).join('')}</select>`)}
                    ${label('Fido richiesto (€)',inputNum('limite',Math.max(1000,Math.min(10000,q.massimo)),1000,Math.max(1000,q.massimo)))}
                    ${label('Scadenza',selectName('mesi',option(6,'6 mesi',6)+option(12,'12 mesi',6)))}
                    <p class="form-help">Massimo ${M(q.massimo)} · tasso annuo iniziale ${P(q.tasso,2)}.
                        ${q.errore ? E(q.errore) : 'Commissione apertura 0,4%, minimo 35 €.'}</p>
                    <div class="row">${send('Apri fido',!!q.errore)}</div></form>`)}
            ${card('Come funziona',`<p>Il credito rimane disponibile fino a scadenza e paghi interesse sulla parte utilizzata.
                Il costo annuo della quota libera è 0,4%. Gli utilizzi entrano nel debito, i rientri riducono la cassa.</p>
                <p>Alla scadenza la banca richiede il saldo. L’eventuale quota scoperta passa tra gli arretrati.</p>`)}
        </div>`;
    }

    U.views.banche = () => {
        const s = U.s;
        const c = U.own();
        const b = D.banca(F.banca) || D.banche[0];
        const r = D.merito(c);
        return strumentiCapitale() +
            `<div class="stats">${stat('Rating interno',r.descrizione)}${stat('Tasso di riferimento',P(s.macro.tasso,2))}
                ${stat('Debito bancario',M(D.bilancio(c).mutui))}${stat('Depositi vincolati',M(D.saldo(c,'deposito')))}</div>
            <div class="segment">${btn('Credito','banca-tab','credito',F.finanza==='credito'?'active':'')}
            ${btn('Depositi','banca-tab','depositi',F.finanza==='depositi'?'active':'')}
            ${btn('Linea di credito','banca-tab','fido',F.finanza==='fido'?'active':'')}</div>
            ${F.finanza === 'depositi' ? depositi(c,b) : F.finanza === 'fido' ? vistaFido(c,b) : prestiti(c,b)}`;
    };

    function strumentiCapitale() {
        return `<div class="segment">${btn('Banche','go','banche',U.pagina==='banche'?'active':'')}
            ${btn('Borsa','go','borsa',U.pagina==='borsa'?'active':'')}${btn('Società e M&A','go','gruppo')}</div>`;
    }

    function variazione(v,prima) {
        return Number.isFinite(prima) && prima ? U.valore((v-prima)/Math.abs(prima),x=>P(x,1)) : '—';
    }

    function contoEconomico(r,prima) {
        const gruppi=[
            ['Ricavi','ricavi',(_,k)=>D.conti[k][1]==='ricavo'],
            ['Costi','costi',(_,k)=>D.conti[k][1]==='operativo'],
            ['Ammortamenti',null,(v,k)=>k==='ammortamenti'],
            ['Oneri finanziari',null,(_,k)=>D.conti[k][1]==='finanziario'],
            ['Imposte',null,(v,k)=>k==='imposte']
        ];
        const conti=Object.entries(r.contoEconomico);
        return `<div class="dashboard-compare">
            ${card('Risultati',table(['Voce','Importo','Δ%'],[['EBITDA','ebitda'],['EBIT','ebit'],['Imponibile','imponibile'],['Utile','utile']]
                .map(([nome,k])=>[nome,U.valore(r[k]),variazione(r[k],prima?.[k])])))}
            ${card('Dettaglio',gruppi.map(([nome,k,filtro])=>{
                const voci=conti.filter(([id,v])=>filtro(v,id) && (v || prima?.contoEconomico[id]));
                const sommatoria=og=>-D.sum(voci.map(([id])=>og?.contoEconomico[id]||0));
                const val=k?(k==='costi'?-r[k]:r[k]):sommatoria(r);
                const confronto=prima?(k?(k==='costi'?-prima[k]:prima[k]):sommatoria(prima)):null;
                return `<details class="conto-espandibile"><summary><span>${nome}</span><b>${M(val)}</b><span>${variazione(val,confronto)}</span></summary>
                    ${table(['Conto','Importo','Δ%'],voci.map(([id,v])=>[E(D.conti[id][0]),M(-v),variazione(-v,-prima?.contoEconomico[id])]))}</details>`;
            }).join(''))}
        </div>`;
    }

    function statoPatrimoniale(c,r) {
        const saldi = r ? r.posizioni : c.conti;
        const b = r || D.bilancio(c);
        const riga = (classe,segno) => Object.entries(D.conti).filter(([k,v]) => v[1] === classe && saldi[k])
            .map(([k,v]) => [E(v[0]),M(segno*saldi[k])]);
        return `<div class="grid">
            ${card('Attivo',table(['Voce','Valore'],[...riga('attivo',1),['<b>Totale attivo</b>',M(b.attivo)]]))}
            ${card('Passività e patrimonio',table(['Voce','Valore'],[...riga('passivo',-1),['<b>Totale passività</b>',M(b.passivo)],
                ...riga('patrimonio',-1),['Risultato del periodo',M(r ? r.utile : D.risultato(c).utile)],['<b>Patrimonio netto</b>',M(b.patrimonio)]]))}
        </div>`;
    }

    function rendiconto(r) {
        return table(['Flusso','Importo'],[['Cassa iniziale',M(r.cassaInizio)],
            ...Object.entries(D.sezioniFlusso).map(([id,nome]) => [E(nome),U.valore(r.flussi[id])]),['Cassa finale',M(r.cassa)]]);
    }

    function scadenziario(c) {
        const s = U.s;
        const fatture = c.fatture.slice().sort((a,b) => a.mese-b.mese);
        return `<div class="grid">
            ${card('Scadenziario commerciale',fatture.length ? table(['Partita aperta','Tipo','Scadenza','Importo'],
                fatture.slice(0,50).map(x => [E(x.nome),x.tipo==='attiva'?'Da incassare':'Da pagare',U.date(x.mese),M(x.importo)])) :
                no('Nessuna fattura aperta.'))}
            ${card('Tesoreria e impegni',table(['Voce','Valore'],[['Cassa',M(D.cassa(c))],['Crediti commerciali',M(D.crediti(c))],
                ['Debiti verso fornitori',M(-D.saldo(c,'fornitori'))],['Arretrati',M(-D.saldo(c,'arretrati'))],
                ['Rata bancaria del mese',M(D.sum(c.mutui.map(x => D.rataDelMutuo(s,x))))],['Cauzioni',M(D.saldo(c,'garanzie'))]]))}
        </div>`;
    }

    function periodo(c) {
        return `<div class="row controls">${label('Periodo',`<select data-change="periodo-bilancio">
            ${option(0,'Ultimo / in corso',F.giornale)}${c.storico.slice().reverse().map(m=>option(m.mese,U.date(m.mese),F.giornale)).join('')}</select>`)}</div>`;
    }

    U.views.bilancio = () => {
        const c=U.own();
        const r=c.storico.find(x=>x.mese===F.giornale) || U.last(c);
        const righe=F.giornale ? r?.giornale || [] : c.righe;
        return periodo(c)+U.pannelli('Pannelli del bilancio',[
            ['conto','Conto economico',()=>r?contoEconomico(r,c.storico.find(x=>x.mese===r.mese-1)):no('In attesa della prima chiusura.')],
            ['giornale','Giornale',()=>card('Giornale',table(['Causale','Conto','Dare','Avere'],righe.slice(-85).reverse().flatMap(v=>v.righe.map(([k,q],i)=>
                [i?'':E(v.descrizione),E(D.conti[k][0]),q>0?M(q):'—',q<0?M(-q):'—']))))]
        ]);
    };

    U.views.patrimonio = () => {
        const c=U.own(),r=c.storico.find(x=>x.mese===F.giornale);
        const mese=r || U.last(c);
        return periodo(c)+U.pannelli('Pannelli patrimonio e cassa',[
            ['patrimonio','Stato patrimoniale',()=>statoPatrimoniale(c,r)],
            ['flussi','Flussi di cassa',()=>card('Flussi · '+(mese?U.date(mese.mese):'In corso'),
                rendiconto(mese || {cassaInizio:c.cassaInizio,flussi:c.movimenti,cassa:D.cassa(c)}))],
            ['andamento','Andamento',()=>card('Patrimonio',U.spark(serie(c,'patrimonio',16),'Patrimonio',M))],
            ['scadenze','Scadenze',()=>scadenziario(c)]
        ]);
    };

    function spinOff() {
        const parent = U.parent();
        if (U.own().id !== D.CAPOGRUPPO) U.societa(D.CAPOGRUPPO);
        U.apri('Conferisci ramo',`<p>La nuova controllata riceve una sede, il personale e le scorte locali del prodotto. I contratti della capogruppo restano attivi.</p>
            <form class="grid-form" data-form="spin-off">
                ${label('Sede',selectName('sede',parent.sedi.map(x => option(x.id,D.TIPI[x.tipo]+' · '+D.citta[x.luogo].nome+
                    (x.tipo === 'deposito' ? '' : ' · '+D.prodotti[x.p].nome),parent.sedi[0]?.id)).join('')))}
                ${label('Ragione sociale','<input name="nome" type="text" minlength="3" maxlength="37" required>')}
                ${label('Cassa conferita (€)',inputNum('importo',10000,10000,Math.max(10000,D.cassa(parent))))}
                <div class="row">${send('Conferisci',D.cassa(parent) < 10000 || !parent.sedi.length)}</div>
            </form>`);
    }

    Object.assign(U.actions,{
        'spin-off':spinOff,
        incorpora:id => {
            const c = lookup(id);
            if (!c) return;
            U.conferma('Incorpora '+c.nome,'La società confluirà nella capogruppo insieme a sedi, scorte, cassa, crediti e debiti.',() =>
                U.comando('incorpora',{id},'Incorporazione completata',U.chiudi),'Incorpora');
        },
        'societa-dettaglio':id => { const c = lookup(id); if (c) dettaglio(c); },
        'gestisci-societa':id => { U.chiudi(); F.giornale = 0; U.societa(id); U.go('impresa'); },
        'nuova-societa':costituisci,
        titolo:id => { F.book = id; F.azioni = 'trading'; U.go('borsa'); },
        'borsa-tab':id => { F.azioni = id; U.render(); },
        'revoca-ordine':id => U.comando('revocaOrdine',{id},'Ordine revocato'),
        'banca-tab':id => { F.finanza = id; U.render(); },
        mutuo:schedaMutuo,
        svincola:id => U.conferma('Svincola deposito','Il capitale sarà riaccreditato al netto della commissione; gli interessi maturandi saranno annullati.',
            () => U.comando('svincola',{id},'Deposito svincolato'),'Svincola'),
        'report-tab':id => { F.report = id; U.render(); }
    });

    Object.assign(U.forms,{
        'nuova-societa':forma => U.comando('nuovaSocieta',{nome:forma.get('nome'),settore:forma.get('settore'),
            hq:n(forma,'hq'),importo:n(forma,'capitale')},'Società costituita. Puoi selezionarla in alto.',() => {
                U.chiudi();
                F.gruppo = 'gruppo';
                U.render();
            }),
        politica:(forma,el) => U.comando('politica',{id:el.dataset.id,dividendo:n(forma,'dividendo'),offerta:n(forma,'b2b')},
            'Politica commerciale e societaria aggiornata',U.chiudi),
        capitale:(forma,el) => U.comando('capitale',{id:el.dataset.id,importo:n(forma,'importo')},'Capitale versato',U.chiudi),
        ipo:(forma,el) => {
            const id = el.dataset.id;
            const percentuale = n(forma,'percentuale');
            U.conferma('Quotazione in borsa','Le azioni di nuova emissione rappresenteranno circa il '+percentuale+'% dopo il collocamento.',() =>
                U.comando('ipo',{id,percentuale},'Collocamento completato',() => U.actions.titolo(id)),'Quota società');
        },
        scambia:(forma,el,submitter) => U.comando('scambia',{id:el.dataset.id,lato:submitter?.value || 'compra',q:n(forma,'q')},
            r => N(r.q)+' azioni eseguite a '+M(r.prezzo)+' · commissione '+M(r.costo)),
        ordine:(forma,el) => U.comando('ordine',{id:el.dataset.id,lato:forma.get('lato'),q:n(forma,'q'),limite:n(forma,'limite'),mesi:n(forma,'mesi')},
            'Ordine inserito per la prossima chiusura'),
        mutuo:forma => {
            const banca = forma.get('banca');
            const importo = n(forma,'importo');
            const mesi = n(forma,'mesi');
            const variabile = forma.get('tasso') === 'variabile';
            const q = D.preventivoMutuo(U.s,U.own(),banca,importo,mesi,variabile);
            if (q.errore) return U.toast(q.errore,true);
            U.conferma('Accetta finanziamento',M(importo)+' per '+mesi+' mesi · rata iniziale '+M(q.rata)+' · istruttoria '+M(q.commissione)+'.',() =>
                U.comando('mutuo',{banca,importo,mesi,variabile},'Finanziamento erogato'),'Accetta');
        },
        rimborso:(forma,el) => U.comando('rimborso',{id:el.dataset.id,importo:n(forma,'importo')},'Capitale rimborsato',U.chiudi),
        deposito:forma => U.comando('deposito',{banca:forma.get('banca'),importo:n(forma,'importo'),mesi:n(forma,'mesi')},'Deposito aperto'),
        'apri-fido':forma => U.comando('aperturaFido',{banca:forma.get('banca'),limite:n(forma,'limite'),mesi:n(forma,'mesi')},'Linea di credito aperta'),
        'usa-fido':(forma,el,pulsante) => U.comando('muoviFido',{importo:n(forma,'importo'),prelievo:pulsante?.value === 'prelievo'},'Linea di credito aggiornata'),
        'spin-off':forma => U.conferma('Conferma il conferimento','Sede e attività selezionate passano alla nuova controllata.',() =>
            U.comando('conferimento',{id:forma.get('sede'),nome:forma.get('nome'),importo:n(forma,'importo')},'Ramo conferito',U.chiudi),'Conferisci'),
        emetti:(forma,el) => {
            const id = el.dataset.id;
            const percentuale = n(forma,'percentuale');
            const q = D.preventivoEmissione(U.s,lookup(id),percentuale);
            if (q.errore) return U.toast(q.errore,true);
            const nota = q.quota <= .5 ? ' Dopo il collocamento perdi il controllo.' : '';
            U.conferma('Emetti azioni',N(q.nuove)+' azioni per '+M(q.valore-q.costo)+' netti. Quota residua '+P(q.quota,2)+'.'+nota,() =>
                U.comando('emetti',{id,percentuale},'Emissione completata',U.chiudi),'Emetti');
        },
        buyback:(forma,el) => U.comando('azioniProprie',{id:el.dataset.id,q:n(forma,'q')},'Riacquisto completato',U.chiudi)
    });

    Object.assign(U.changes,{
        'banca-fido':v => { F.banca = v; U.render(); },
        'seleziona-titolo':v => { F.book = v; U.render(); },
        'banca-preventivo':(v,el) => {
            F.banca = v;
            const b = D.banca(v);
            const scelta = el.form.elements.mesi;
            const vecchio = Number(scelta.value);
            scelta.innerHTML = b.mesi.map(m => option(m,m+' mesi',b.mesi.includes(vecchio) ? vecchio : b.mesi[0])).join('');
            anteprimaCredito(el.form);
        },
        preventivo:(_,el) => anteprimaCredito(el.form),
        'periodo-bilancio':v => { F.giornale = Number(v); U.render(); }
    });
})();
