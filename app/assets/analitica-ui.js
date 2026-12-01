'use strict';

(() => {
    const U = UI;
    const D = DI;
    const F = U.filters;
    const {money:M,num:N,pct:P,escape:E,stat,card,table,pill,btn,heading,no,label,option,selectName} = U;
    const euro = v => U.decimi.format(v)+' €';
    const titola = r => (r.tipo === 'deposito' ? 'Magazzino' : D.prodotti[r.p].nome)+' · '+D.citta[r.luogo].nome;
    const arteFiliera = {grano:'grano',farina:'mulino',pane:'pane'};

    function miniatura(prodotto,tipo) {
        const arte = tipo === 'deposito' || tipo === 'negozio' ? tipo : arteFiliera[prodotto.id];
        if (arte) return `<span class="arte-distretto arte-${arte}" aria-hidden="true"></span>`;
        const immagine = prodotto.id === 'pasta' ? 'pasta' : prodotto.settoreId === 'imball' ? 'imballaggi' :
            prodotto.risorsa ? 'paesaggio' : 'fabbrica';
        return `<img src="arte/${immagine}.webp" width="54" height="54" loading="lazy" alt="">`;
    }

    function intestazione(r) {
        const prodotto = D.prodotti[r.p];
        const tipo = {deposito:'Magazzino',negozio:'Negozio',impianto:'Impianto'}[r.tipo];
        return `<div class="analisi-intestazione">${miniatura(prodotto,r.tipo)}
            <div>${btn(r.tipo === 'deposito' ? 'Magazzino' : prodotto.nome,'centro-report',r.id,'text-button')}
            <small>${E(D.citta[r.luogo].nome)}${r.tipo === 'deposito' ? '' : ' · '+tipo}</small></div></div>`;
    }

    function indicatori(voci) {
        return `<dl class="analisi-indicatori">${voci.map(([nome,valore,rilievo]) =>
            `<div${rilievo ? ' class="analisi-risultato"' : ''}><dt>${nome}</dt><dd>${valore}</dd></div>`).join('')}</dl>`;
    }

    function diagnostica(centri) {
        if (!centri.length) return no('Nessuna anomalia nel consuntivo.');
        return `<div class="analisi-elenco">${centri.map(x=>`<article class="analisi-scheda">
            ${intestazione(x)}<ul class="analisi-avvisi">${x.cause.map(causa=>`<li>${E(causa)}</li>`).join('')}</ul>
            </article>`).join('')}</div>`;
    }

    function riparto(r) {
        const dati = r.centro;
        const line = r.tipo === 'impianto';
        const diretti = line ? [
            ['Materie e componenti',r.costoMaterie,'materie'],['Lavorazione',r.costoLavorazione,'lavorazione'],['Nolo input',r.noloInput,'logistica']
        ] : [
            ['Merce venduta',r.costoVenduto-r.logistica,'materie'],['Logistica sul venduto',r.logistica,'logistica']
        ];
        const voci = [...diretti,['Personale',dati.stipendi || 0,'personale'],
            ['Ammortamento',dati.ammortamenti || 0,'cespiti'],['Fissi e oneri locali',(dati.fissi || 0)+(dati.tasseLocali || 0),'fissi']];
        const tot = D.sum(voci.map(([,v]) => v));
        const bar = tot ? `<div class="cost-bar" aria-hidden="true">${voci.filter(([,v]) => v > 0).map(([,v,css]) =>
            `<span class="${css}" style="flex:${v/tot}"></span>`).join('')}</div>` : '';
        return bar+table(['Componente','Importo','Incidenza'],voci.filter(([,v]) => v > 0).map(([k,v]) =>
            [E(k),M(v),P(v/tot)]));
    }

    U.ripartoSede = riparto;
    U.views.analitica = () => {
        const s=U.s,c=U.own();
        const metrica=F.classifica || 'patrimonio';
        const metriche={patrimonio:'Patrimonio',utile:'Utile',quota:'Quota'};
        const classifica=D.classifica(s).sort((a,b)=>(b[metrica] ?? -Infinity)-(a[metrica] ?? -Infinity));
        const societa=s.societa[F.analisiSocieta] || c;
        const r=U.last(c);
        const critici=(r?.centri?.sedi || []).filter(x=>x.cause.length);
        return heading('','Analitica',r?'Ultimo consuntivo · '+U.date(r.mese):'')+U.pannelli('Pannelli di analitica',[
            ['diagnostica','Diagnostica ('+N(critici.length)+')',()=>card('Diagnostica',diagnostica(critici))],
            ['margini','Margini per prodotto',()=>margini(r,c.storico.at(-2))],
            ['centri','Centri di costo',()=>centriCosto(r)],
            ['classifica','Classifica',()=>card('Classifica',`<div class="segment">${Object.entries(metriche).map(([id,nome]) => btn(nome,'classifica',id,metrica===id?'active':'')).join('')}</div>
                ${table(['Società','Patrimonio','Utile','Quota¹'],classifica.map(x=>[
                    btn(x.nome,'storico-societa',x.id,'text-button'+(x.id===societa.id?' selected-trend':'')),M(x.patrimonio),
                    x.utile===null?'—':U.valore(x.utile),x.quota===null?'—':P(x.quota)]))}
                <details><summary>?</summary><small>¹ Quota per unità vendute al dettaglio nelle rilevazioni disponibili. L’utile è quello dell’ultimo consuntivo.</small></details>`)],
            ['trend','Trend',()=>card('Trend',`<div class="segment">${[['patrimonio','Patrimonio'],['utile','Utile'],['ricavi','Ricavi']].map(([id,nome])=>
                btn(nome,'metrica-trend',id,(F.metricaTrend || 'patrimonio')===id?'active':'')).join('')}</div>
                <h4>${E(societa.nome)}</h4>${U.spark(societa.storico.slice(-18).map(x=>x[F.metricaTrend || 'patrimonio']),
                ({...metriche,ricavi:'Ricavi'})[F.metricaTrend || 'patrimonio'],M)}
                ${btn('Scheda società','societa-dettaglio',societa.id)}`)],
            ['annuale','Bilancio annuale',()=>U.vistaAnnuale()]
        ]);
    };
    U.actions.classifica = id => { F.classifica=id; U.render(); };
    U.actions['storico-societa'] = id => { F.analisiSocieta=id; U.apriPannello('analitica','trend'); };
    U.actions['metrica-trend'] = id => { F.metricaTrend=id; U.render(); };

    function centriCosto(r) {
        if (!r?.centri) return card('',no('L’analisi è disponibile dopo una chiusura mensile calcolata con questo motore.'));
        const sedi = r.centri.sedi;
        const selezionata = sedi.find(x => x.id === F.centro) || sedi[0];
        const aSede = selezionata && card('Analisi · '+titola(selezionata),
            `<div class="row">${pill('Utilizzo '+P(selezionata.utilizzo))}${pill('Qualità '+(selezionata.qualita ? N(selezionata.qualita)+'/100' : '—'),'blue')}
            ${selezionata.costoPieno ? pill('Costo pieno '+euro(selezionata.costoPieno)+'/u.') : ''}</div>
            ${riparto(selezionata)}
            ${selezionata.cause.length ? `<div class="line"><h4>Cause rilevate</h4><ul>${selezionata.cause.map(v => `<li>${E(v)}</li>`).join('')}</ul></div>` : ''}
            <small>${selezionata.tipo === 'impianto' ? 'Il costo unitario include materiali, lavorazione, noli e costi del centro.' :
                'Il margine di contribuzione sottrae dai ricavi il costo delle unità vendute.'}</small>`,'analisi-dettaglio');
        if (!selezionata) return card('Centri di costo',no('Nessuna sede nel periodo.'));
        return card('Centri di costo · '+U.date(r.mese),
            label('Sede',`<select data-change="centro-report">${sedi.map(x =>
                option(x.id,titola(x),selezionata.id)).join('')}</select>`)+
            `<div class="analisi-intestazione">${miniatura(D.prodotti[selezionata.p],selezionata.tipo)}
                <b>${E(titola(selezionata))}</b></div>`+
            indicatori([['Utilizzo',P(selezionata.utilizzo)],['Costi periodo',M(D.sum(Object.values(selezionata.centro)))],
                ...(selezionata.tipo === 'negozio' ? [['Contribuzione',U.valore(selezionata.margine)]] : [])]))+aSede;
    }

    function margini(r,prima) {
        if (!r?.centri) return card('Margini per prodotto',no('I margini sono disponibili dopo la prima chiusura mensile.'));
        const vuota={q:0,ricavi:0,costoVenduto:0,risultato:0,margine:0,stipendi:0,fissi:0,ammortamenti:0};
        const voci={...Object.fromEntries(Object.keys(prima?.centri?.linee||{}).map(k=>[k,vuota])),...r.centri.linee};
        const linee=Object.entries(voci).sort((a,b)=>b[1].ricavi-a[1].ricavi);
        const selezione = linee.find(([id])=>id===F.margineProdotto) || linee[0];
        if (!selezione) return card('Margini per prodotto',no('Nessun movimento registrato.'));
        const [p,x] = selezione;
        const prodotto = D.prodotti[p];
        const ponte=prima?.centri?.linee && D.variazioneContribuzione(prima.centri.linee[p]||vuota,x);
        const cause=ponte?`<details><summary>Perché è cambiata la contribuzione? · ${U.valore(ponte.delta)}</summary>
            <small>Rispetto a ${E(U.date(prima.mese))}, ai prezzi e ai costi medi delle unità vendute.</small>
            ${indicatori([['Volume venduto',U.valore(ponte.volume)],['Prezzo medio',U.valore(ponte.prezzo)],['Costo unitario',U.valore(ponte.costo)]])}
            </details>`:'<small>Il confronto si apre dopo due chiusure mensili.</small>';
        return card('Margini per prodotto',label('Prodotto',`<select data-change="margine-prodotto">${linee.map(([id])=>
            option(id,D.prodotti[id].nome,p)).join('')}</select>`)+`<article class="analisi-scheda">
                <div class="analisi-intestazione">${miniatura(prodotto)}
                    ${btn(prodotto.nome,'filiera',p,'text-button')}</div>
                ${indicatori([['Ricavi',M(x.ricavi)],['Risultato di linea',U.valore(x.risultato),true],
                    ['Costo del venduto',M(x.costoVenduto)],['Contribuzione',U.valore(x.margine)],
                    ['Costi sede',M(x.stipendi+x.fissi+x.ammortamenti)]])}
                ${cause}</article>
            <small>Il risultato di linea include i costi delle sedi associate. Anche le consegne interne possono generare costi senza ricavi.</small>`);
    }

    U.vistaAnnuale = () => {
        const s = U.s;
        const r = s.annuali.find(x => x.anno === F.anno) || s.annuali.at(-1);
        if (!r) return card('Bilancio annuale di gruppo',no('Si forma dopo la chiusura di dicembre.'));
        return `${card('',`<div class="row controls">${label('Esercizio',`<select data-change="anno-report">${s.annuali.slice().reverse().map(x =>
            option(x.anno,'Anno '+x.anno,r.anno)).join('')}</select>`)}</div>`)}
        <div class="stats">${stat('Ricavi consolidati',M(r.ricavi))}${stat('Risultato consolidato',M(r.utile))}
            ${stat('Patrimonio di gruppo',M(r.patrimonio))}${stat('Cassa del gruppo',M(r.cassa))}</div>
        <div class="grid">
            ${card('Elisioni e patrimonio',table(['Voce','Importo'],[
                ['Attivo consolidato',M(r.attivo)],['Passività',M(r.passivo)],['Quote di terzi',M(r.quoteTerzi)],
                ['Partecipazioni eliminate',M(r.partecipazioni)],['Ricavi infragruppo eliminati',M(r.elisioni)],
                ['Dividendi interni eliminati',M(r.dividendiInterni)],['Rettifica rimanenze',M(r.rettificaScorte)]
            ])+'<small>Perimetro delle controllate di fine esercizio. Nel risultato entrano i mesi di controllo registrati dal nuovo motore.</small>')}
            ${card('Economia e valutazioni',`<p>Inflazione annua ${P(r.inflazione)} · reddito reale medio nelle località ${M(r.reale)}.</p>`+
                U.spark(s.annuali.map(x => x.patrimonio),'Patrimonio di gruppo',M))}
        </div>
        ${card('Società consolidate',table(['Società','Quota','Mesi','Ricavi','Utile','Patrimonio','Valutazione'],r.dossier.map(c =>
            [E(c.nome),P(c.quota,2),N(c.mesi),M(c.ricavi),U.valore(c.utile),M(c.patrimonio),M(c.valore)])))}`;
    };

    U.actions['centro-report'] = i => { F.centro = i; U.apriPannello('analitica','centri'); };
    U.changes['centro-report'] = i => { F.centro = i; U.render(); };
    U.changes['margine-prodotto'] = i => { F.margineProdotto = i; U.render(); };
    U.changes['anno-report'] = i => { F.anno = Number(i); U.render(); };
})();
