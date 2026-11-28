'use strict';

(() => {
    const U=UI,D=DI;
    const {escape:E,money:M,num:N,btn,pill,card,no,heading,label,option}=U;
    const tipi={grano:'Campo di grano',farina:'Mulino',pane:'Forno'};
    const nome=x=>{
        const prodotto=D.prodotti[x.p];
        const nomeSede=x.tipo==='deposito'?'Magazzino':x.tipo==='negozio'?'Negozio · '+prodotto.nome : tipi[prodotto.id] || prodotto.nome+' · Impianto';
        return nomeSede+' · '+D.citta[x.luogo].nome;
    };
    const attiva=x=>x.aperta && x.personale && (x.tipo==='deposito' || x.ritmo);

    function aggiornaRotta(form) {
        const c=U.own(),s=U.s;
        const {da,a,q}=form.elements;
        const anteprima=form.querySelector('.projection');
        const spedisci=form.querySelector('[value=spedisci]');
        const salva=form.querySelector('[value=salva]');
        const sedi=D.sediRotta(c,da.value,a.value,Number(form.dataset.prodotto));
        spedisci.disabled=true;
        salva.disabled=true;
        if (!sedi) {
            anteprima.textContent='Seleziona due sedi distinte e compatibili.';
            return;
        }
        const {origine,destinazione,p}=sedi;
        const partenza=origine.luogo,arrivo=destinazione.luogo;
        if (form.dataset.origine!==da.value || form.dataset.arrivo!==a.value) {
            const rotta=c.rotteFiliera?.find(r=>r.da===da.value && r.a===a.value && (r.p ?? origine.p)===p);
            q.value=rotta?.q ?? form.dataset.qIniziale;
            form.dataset.origine=da.value;
            form.dataset.arrivo=a.value;
        }
        const unità=Number(q.value);
        const locale=partenza===arrivo;
        const scorte=D.scortaSede(c,origine,p);
        if (locale && D.idInventario(origine)===D.idInventario(destinazione)) {
            anteprima.innerHTML=`<b>Scorte condivise · ${N(scorte)} u.</b>
                <p>La sede di arrivo può già usare queste scorte. Per riservarle della merce, attiva il suo inventario dedicato.</p>
                <small>L’inventario dedicato vale per tutti i prodotti della sede e parte vuoto. Le scorte attuali restano disponibili nel comune.</small>
                <div class="row">${btn('Attiva inventario a destinazione','rotta-attiva-inventario',destinazione.id,'primary')}</div>`;
            return;
        }
        const pronto=Number.isSafeInteger(unità) && unità>=1 && unità<=5000;
        const limite=D.limiteRotta(s,c,sedi);
        const viaggio=locale?'Consegna immediata': 'Viaggio '+D.giorniRotta(s,partenza,arrivo,c)+' g';
        const nolo=locale?'Nolo gratuito': pronto?'Nolo '+M(D.nolo(s,partenza,arrivo,unità,c)):'';
        anteprima.innerHTML=`<div class="row">${pill('Scorte in partenza '+N(scorte)+' u.')}
                ${pill('Scorte a destinazione '+N(D.scortaSede(c,destinazione,p))+' u.')}
                ${pill('Spedibili ora '+N(limite)+' u.')}${pill(viaggio,'blue')}${nolo?pill(nolo):''}</div>
                <small>Con un rifornimento automatico la scorta obiettivo comprende anche la merce in viaggio.</small>`;
        spedisci.disabled=!pronto || unità>limite;
        salva.disabled=!pronto;
    }

    function apriRotta(p,da,a,quantita) {
        const c=U.own(),s=U.s,bene=D.prodotti[p];
        if (!bene) return;
        const sorgenti=D.sorgentiRotta(c,p).filter(x=>x.id!==a),destinazioni=D.destinazioniRotta(c,p).filter(x=>x.id!==da);
        const origine=sorgenti.find(x=>x.id===da);
        const arrivo=destinazioni.find(x=>x.id===a);
        sorgenti.sort((x,y)=>Number(D.scortaSede(c,y,p)>0)-Number(D.scortaSede(c,x,p)>0) ||
            D.distanza(s,arrivo?.luogo ?? c.hq,x.luogo)-D.distanza(s,arrivo?.luogo ?? c.hq,y.luogo));
        destinazioni.sort((x,y)=>Number(Boolean(attiva(y)))-Number(Boolean(attiva(x))) ||
            D.distanza(s,origine?.luogo ?? c.hq,x.luogo)-D.distanza(s,origine?.luogo ?? c.hq,y.luogo));
        if (!sorgenti.length || !destinazioni.length) {
            U.apri('Logistica · '+bene.nome,`<p>${!sorgenti.length?'Ti serve un impianto o un magazzino che disponga di questo bene.':'Ti serve un magazzino, un impianto che usi il bene o un negozio che lo venda.'}</p>
                <div class="row">${btn('Apri filiera','filiera',p+':'+(origine?.luogo ?? arrivo?.luogo ?? c.hq),'primary')}
                ${arrivo?btn('Cerca fornitori','piano-mercato',arrivo.luogo+':'+p):''}</div>`,'cassetto');
            return;
        }
        da=origine?.id ?? sorgenti[0].id;
        a=arrivo?.id ?? destinazioni.find(x=>x.id!==da)?.id ?? destinazioni[0].id;
        const sedi=D.sediRotta(c,da,a,p);
        const massimo=sedi?D.limiteRotta(s,c,sedi):0;
        const qIniziale=quantita ?? (Math.min(25,massimo) || 25);
        const selettore=(id,sedi,scelta)=>`<select name="${id}" data-change="preventivo-rotta">
            ${sedi.map(x=>option(x.id,nome(x),scelta)).join('')}</select>`;
        U.apri('Spedisci · '+bene.nome,`<form class="grid-form" data-form="rotta-materiale" data-prodotto="${p}" data-q-iniziale="${qIniziale}">
            ${label('Da',selettore('da',sorgenti,da))}${label('A',selettore('a',destinazioni,a))}
            ${label('Quantità o scorta obiettivo',`<input type="number" name="q" required min="1" max="5000" value="${qIniziale}"
                inputmode="numeric" data-input="preventivo-rotta">`)}
            <div class="projection full" aria-live="polite"></div>
            <div class="row"><button type="submit" value="spedisci" class="primary">Spedisci ora</button>
                <button type="submit" value="salva">Rifornisci in automatico</button></div>
        </form>`,'cassetto');
        aggiornaRotta(U.choices.querySelector('[data-form=rotta-materiale]'));
    }

    U.actions['rotta-deposito']=id=>{
        const c=U.own();
        const possibili=[...new Set(c.sedi.filter(x=>x.tipo==='impianto').map(x=>x.p))];
        if (!possibili.length) return U.apri('Ricevi in magazzino',no('Apri un impianto per inviare la sua produzione.')+btn('Apri filiere','go','filiere'),'cassetto');
        U.apri('Ricevi in magazzino',`<form data-form="prodotto-deposito" data-id="${E(id)}" class="grid-form">
            ${label('Prodotto',`<select name="prodotto">${U.prodotti(possibili[0],(_,p)=>possibili.includes(p))}</select>`)}
            ${U.send('Scegli origine')}</form>`,'cassetto');
    };
    U.forms['prodotto-deposito']=(f,el)=>apriRotta(Number(f.get('prodotto')),undefined,el.dataset.id);
    U.actions['rotta-deposito-invia']=id=>{
        const c=U.own(),x=c.sedi.find(z=>z.id===id && z.tipo==='deposito');
        if(!x)return;
        const possibili=D.prodotti.map((_,p)=>p).filter(p=>D.sorgentiRotta(c,p).some(z=>z.id===id));
        if(!possibili.length)return U.apri('Distribuzione',no('Ricevi prima la merce da un impianto o configura un rifornimento in entrata.'),'cassetto');
        U.apri('Distribuisci dal magazzino',`<form data-form="deposito-invia" data-id="${E(id)}" class="grid-form">${label('Prodotto',`<select name="prodotto">${U.prodotti(possibili[0],(_,p)=>possibili.includes(p))}</select>`)}${U.send('Scegli destinazione')}</form>`,'cassetto');
    };
    U.forms['deposito-invia']=(f,el)=>apriRotta(Number(f.get('prodotto')),el.dataset.id);
    U.actions['rotta-spedisci']=id=>{
        const x=U.own().sedi.find(x=>x.id===id && x.tipo==='impianto');
        if (x) apriRotta(x.p,x.id);
    };
    U.actions['rotta-ricevi']=id=>{
        const [sede,p]=id.split(':');
        apriRotta(Number(p),undefined,sede);
    };
    U.actions['rotta-modifica']=id=>{
        const [da,a,p]=id.split(':');
        const sedi=D.sediRotta(U.own(),da,a,p===undefined?undefined:Number(p));
        if (sedi) apriRotta(sedi.p,da,a);
    };
    U.actions['rotta-rimuovi']=id=>{
        const [da,a,p]=id.split(':');
        U.comando('rottaFiliera',{da,a,q:0,p:p===undefined?undefined:Number(p)},'Rifornimento automatico rimosso');
    };
    U.actions['rotta-attiva-inventario']=(id,el)=>{
        const form=el.closest('[data-form=rotta-materiale]');
        const {da,a,q}=form.elements;
        const origine=da.value,p=Number(form.dataset.prodotto),quantita=q.valueAsNumber;
        const sedi=D.sediRotta(U.own(),origine,a.value,p);
        if (!sedi || a.value!==id || sedi.destinazione.inventarioDedicato) return;
        U.comando('inventarioSede',{id,attivo:true},'Inventario dedicato attivo',()=>
            apriRotta(p,origine,id,Number.isSafeInteger(quantita) && quantita>=1 && quantita<=5000?quantita:undefined));
    };
    U.changes['preventivo-rotta']=(_,el)=>aggiornaRotta(el.form);
    U.forms['rotta-materiale']=(f,el,submitter)=>{
        if (!['salva','spedisci'].includes(submitter?.value) || submitter.disabled) return;
        const automatico=submitter.value==='salva';
        const da=f.get('da'),a=f.get('a'),p=Number(el.dataset.prodotto);
        const sedi=D.sediRotta(U.own(),da,a,p);
        if (!sedi) return;
        const locale=sedi.origine.luogo===sedi.destinazione.luogo;
        U.comando(automatico?'rottaFiliera':'spedisciRotta',{da,a,p,q:Number(f.get('q'))},
            automatico?'Rifornimento automatico attivo':locale?'Merce consegnata':'Merce in viaggio',()=>U.chiudi());
    };

    U.views.logistica=()=>{
        const c=U.own();
        const attive=(c.rotteFiliera || []).flatMap(r=>{
            const sedi=D.sediRotta(c,r.da,r.a,r.p);
            if (!sedi) return [];
            const {origine,destinazione,p}=sedi,id=r.da+':'+r.a+':'+p;
            return [`<article class="filiera-fase"><b>${E(D.prodotti[p].nome)} · ${N(r.q)} u. obiettivo</b>
                <small>${E(nome(origine))} → ${E(nome(destinazione))}</small>
                <div class="row">${pill(attiva(destinazione)?'Attivo':'In pausa','warm')}
                    ${pill('In viaggio '+N(D.arriviSede(c,destinazione,p))+' u.','blue')}
                    ${btn('Modifica','rotta-modifica',id)}${btn('Rimuovi','rotta-rimuovi',id,'text-button')}</div></article>`];
        });
        const ordini=c.ordiniFornitura||[];
        return heading('','Logistica','',btn('Mappa','go','mappa'))+U.pannelli('Pannelli della logistica',[
            ['spedizioni','Spedizioni ('+N(c.transito.length)+')',()=>U.vistaSpedizioni(c)],
            ['rifornimenti','Rifornimenti ('+N(attive.length)+')',()=>card('Rifornimenti automatici',attive.length?`<div class="filiera-elenco">${attive.join('')}</div>`:
                no('Apri una scheda di filiera e scegli una sede di partenza e una di destinazione.')+btn('Apri filiere','go','filiere'))],
            ['contratti','Contratti',()=>card('Contratti a prezzo fisso',(c.contrattiAcquisto||[]).map(x=>
                `<article class="filiera-fase"><b>${E(D.prodotti[x.p].nome)} · ${E(D.citta[x.luogo].nome)}</b><small>${N(x.q)} u./mese · ${M(x.prezzo)}/u. fisso · ${N(x.consegnate)} ritirate nel mese · scadenza ${U.date(x.fine)}</small>${btn('Recedi','contratto-recedi',x.id,'text-button')}</article>`).join('')||no('Nessun contratto a prezzo fisso.'))],
            ['acquisti','Acquisti programmati',()=>card('Acquisti programmati',ordini.length?ordini.map(o=>
                `<article class="filiera-fase"><b>${E(D.prodotti[o.p].nome)} · ${E(D.citta[o.luogo].nome)}</b><small>${o.scadenza>=U.s.mese?'Attivo':'Scaduto'} · ${N(o.target)} u. obiettivo · ${M(o.prezzoMax)}/u. massimo · ${E(U.s.societa[o.fornitore]?.nome|| (o.fornitore?'Fornitore non disponibile':'Grossista'))}</small><div class="row">${btn('Modifica','ordine-fornitura',o.luogo+':'+o.p)}${btn('Rimuovi','ordine-fornitura-rimuovi',o.luogo+':'+o.p,'text-button')}</div></article>`).join(''):
                no('Non hai ancora programmato acquisti.')+btn('Apri forniture','go','mercato'))]
        ]);
    };
})();
