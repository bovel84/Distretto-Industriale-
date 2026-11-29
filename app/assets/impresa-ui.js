'use strict';
(() => {
    const U=UI,D=DI;
    const {money:M,num:N,pct:P,escape:E,stat,card,table,btn,heading,label,option,inputNum,selectName,send,no,pill}=U;
    const sum=D.sum;
    const link=(nome,pagina)=>btn(nome,'go',pagina);
    const name=x=>D.prodotti[x.p].nome;
    const city=x=>D.citta[x.luogo].nome;
    const unit=x=>U.decimi.format(x)+' €/u.';
    const state=x=>!x.aperta?'Sospesa':!x.personale||!x.ritmo?'Ferma':x.ultimo.causa?'Vincolo rilevato':'Operativa';
    const find=id=>U.own().sedi.find(x=>x.id===id);
    function pianoCard(l) {
        const {x,stima,prodotte}=l, p=D.prodotti[x.p];
        const copertina=['grano','farina','pasta'].includes(p.id) ? p.id : p.settoreId==='imball' ? 'imballaggi' : 'fabbrica';
        const avanzamento=stima.piano ? Math.min(1,prodotte/stima.piano):0;
        return '<article class="card linea-industriale"><img class="linea-copertina" src="arte/'+copertina+'.webp" alt="" width="175" height="94"><div class="row between"><div><h3>'+E(p.nome)+'</h3><small>'+E(city(x))+' · Stadio '+p.livello+' · Livello '+x.livello+'</small></div>'+pill(state(x),!x.aperta||x.ultimo.causa?'warm':'')+'</div>'+
            '<div class="industrial-flow"><div><small>Materiali per unità</small>'+ (p.input.map(([i,q])=>'<span>'+N(q)+' × '+E(D.prodotti[i].nome)+'</span>').join('') || '<span>Riserva locale</span>')+'</div><div><small>Produzione</small><b>'+N(stima.piano)+' u./mese</b><span>'+N(x.turni||1)+' turni · '+N(x.personale)+' addetti</span><span>Priorità '+(x.priorita??2)+'/3</span></div><div><small>Prodotto</small><b>'+N(prodotte)+' u.</b><span>'+N(D.scortaSede(U.own(),x,x.p))+' in stock</span><span>'+unit(stima.costo)+' stimati</span><span>Scala: '+P(stima.scala.risparmio)+' risparmio lavorazione</span></div></div>'+
            '<div class="row between"><small>Avanzamento mensile</small><b>'+P(avanzamento)+'</b></div><progress max="1" value="'+avanzamento+'" aria-label="Avanzamento mensile"></progress>'+
            (stima.collo && x.aperta?'<small class="down">'+E(stima.collo)+' · stima '+N(stima.possibile)+' u.</small>':'')+
            '<div class="row">'+btn('Pianifica','piano-linea',x.id,'primary')+btn('Impianto','sede',x.id)+btn('Reparti e macchinari','reparti-80',x.id)+btn('Apri filiera','filiera',x.p+':'+x.luogo)+'</div></article>';
    }
    function schedaProssimoPasso(s,c) {
        const t=D.prossimoPasso(s,c);
        const bene=D.prodotti[t.p]?.nome;
        const sede=t.sede;
        const bottoni={
            cassa:()=>[t.allarme.titolo,t.allarme.nota,btn('Controlla i conti','go',t.allarme.pagina,'primary')],
            negozio:()=>['Apri un negozio','Scegli un prodotto da vendere. Il preventivo mostra quanto spenderai per aprire.',btn('Apri il primo negozio','build-guidato','negozio:'+t.luogo+':'+t.p,'primary')],
            fabbrica:()=>['Produci ciò che vendi','Apri una fabbrica di '+bene+' nello stesso comune del negozio per usare le scorte locali.',btn('Costruisci la filiera','filiera',t.p+':'+t.luogo,'primary')],
            inventario:()=>['Rifornisci la sede','L’inventario dedicato richiede una consegna o un trasferimento dal deposito comune.',btn('Apri inventario','inventario-sede',sede.id,'primary')],
            riattiva:()=>['Rimetti in funzione la sede',name(sede)+' · '+city(sede)+'. Controlla apertura, addetti e ritmo.',btn('Gestisci la sede','sede-guidata',sede.id,'primary')],
            attendi:()=>['La merce è in viaggio',bene+' · '+D.citta[t.luogo].nome+'. Avanza un giorno per far proseguire la consegna.',btn('Avanza un giorno','passo','giorno','primary')],
            compra:()=>['Rifornisci le scorte',bene+' · '+D.citta[t.luogo].nome+'. Rivedi quantità e prezzo prima di acquistare.',btn('Vedi l’acquisto','acquisto-guidato',t.luogo+':'+t.p+':'+t.richiesto,'primary')],
            cerca:()=>['Cerca un fornitore',bene+' · '+D.citta[t.luogo].nome+'. Controlla le offerte regionali o trasferisci merce da un altro deposito.',btn('Apri forniture','piano-mercato',t.luogo+':'+t.p,'primary')],
            giorno:()=>[sede?'Fai la prima vendita':'Avvia le attività',sede?'Il negozio è pronto. Quando passa un giorno, i clienti possono acquistare dalle scorte.':'Avanza un giorno per vedere la produzione e le consegne.',btn(sede?'Avanza e vendi':'Avanza un giorno','passo','giorno','primary')],
            produci:()=>['Avvia la fabbrica','I materiali sono disponibili. Avanza un giorno per avviare la lavorazione.',btn('Avanza un giorno','passo','giorno','primary')],
            mese:()=>['Controlla come sta andando l’impresa','Chiudi il mese per vedere ricavi, stipendi e risultato nel bilancio.',btn('Chiudi il mese','passo','mese','primary')]
        };
        const [titolo,nota,azione]=bottoni[t.tipo]();
        return `<section class="guida-prossimo card" aria-label="Prossimo passo"><small>Prossimo passo</small>
            <h2>${E(titolo)}</h2><p>${E(nota)}</p><div class="row">${azione}${sede?.tipo==='negozio'?btn('Esplora la filiera','filiera',sede.p+':'+sede.luogo):''}${U.last(c)?link('Ultimo bilancio','bilancio'):''}</div></section>`;
    }

    U.actions['sede-guidata']=id=>U.actions.sede(id,'stato');
    U.actions['acquisto-guidato']=id=>{
        const [luogo,p,richiesto]=id.split(':').map(Number);
        const s=U.s,c=U.own(),listino=D.quotazione(s,luogo,p);
        const prezzo=D.prezzoGrado(listino,'standard');
        const q=Math.min(richiesto,listino.disponibili,D.spazio(c,luogo),Math.floor(D.cassa(c)/prezzo));
        if (!q) return U.actions['piano-mercato'](luogo+':'+p);
        U.conferma('Conferma acquisto',N(q)+' u. di '+D.prodotti[p].nome+' a '+D.citta[luogo].nome+' · '+M(prezzo*q),
            ()=>U.comando('importa',{p,luogo,q,grado:'standard',pagamento:'cassa'},'Merce disponibile nel deposito locale'),'Acquista');
    };

    function quadroOperativo(s,c,piano) {
        const negozi=c.sedi.filter(x=>x.tipo==='negozio' && x.aperta);
        const carenze=negozi.flatMap(x=>D.articoliNegozio(x).map(v=>({x,p:v.p,scorte:D.scortaSede(c,x,v.p),arrivi:D.arriviSede(c,x,v.p)}))).filter(v=>!v.scorte);
        const materiali=piano.fabbisogni.filter(v=>v.scoperto>0);
        const ferme=piano.linee.filter(v=>v.x.aperta && (!v.x.personale||!v.x.ritmo||v.stima.collo));
        return card('Cosa richiede attenzione',`<div class="quadro-operativo">
            <div><b>${N(carenze.length)} referenze esaurite</b><small>Vendita a rischio</small>${carenze.length?btn('Rifornisci '+D.prodotti[carenze[0].p].nome,carenze[0].x.inventarioDedicato?'inventario-sede':'filiera',carenze[0].x.inventarioDedicato?carenze[0].x.id:carenze[0].p+':'+carenze[0].x.luogo,'primary'):link('Negozi','sedi')}</div>
            <div><b>${N(materiali.length)} materiali scoperti</b><small>Fabbisogno di produzione</small>${materiali.length?btn('Trova '+D.prodotti[materiali[0].p].nome,materiali[0].sede?'inventario-sede':'piano-mercato',materiali[0].sede||materiali[0].luogo+':'+materiali[0].p):link('Produzione','produzione')}</div>
            <div><b>${N(ferme.length)} linee con vincoli</b><small>Capacità e operatività</small>${ferme.length?btn('Risolvi vincolo','piano-linea',ferme[0].x.id):link('Stabilimenti','sedi')}</div>
            <div><b>${N(c.transito.length)} spedizioni</b><small>Merce in viaggio</small>${link('Logistica','logistica')}</div>
        </div>`);
    }
    U.actions['direttore']=()=>{
        const d=U.own().direttore;
        const attivo=d&&!d.inattivo;
        U.apri('Direttore aziendale',`<form class="grid-form" data-form="direttore">
            ${label('Delega',selectName('ruolo',[['manutenzione','Manutenzione impianti'],['produzione','Pianificazione produttiva'],['commerciale','Marketing']].map(([v,t])=>option(v,t,d?.ruolo||'manutenzione')).join('')))}
            ${label('Budget mensile incluso compenso',inputNum('budget',d?.budget||3000,1000,100000))}
            ${label('Liquidità da proteggere',inputNum('riserva',d?.riserva??10000,0,1e12))}
            <p class="full form-help">Compenso 900 €/mese quando finanziabile; esegue una volta al mese solo il mandato selezionato. Non apre sedi, non contrae debiti e non modifica i contratti.</p>
            <div class="row">${send('Conferma delega')}${attivo?btn('Revoca','direttore-revoca') : ''}</div></form>`,'cassetto');
    };
    U.forms.direttore=(f)=>U.comando('direttore',{attivo:true,ruolo:f.get('ruolo'),budget:Number(f.get('budget')),riserva:Number(f.get('riserva'))},'Delega attiva',()=>U.chiudi());
    U.actions['direttore-revoca']=()=>U.comando('direttore',{attivo:false},'Delega revocata',()=>U.chiudi());
    U.actions.marchi=()=>{
        const c=U.own(),p=c.sedi.find(x=>x.tipo==='negozio')?.p??D.indice.pane;
        U.apri('Marchi e franchising',`<form class="grid-form" data-form="marchio-scegli">${label('Prodotto',selectName('p',U.prodotti(p)))}${send('Gestisci prodotto')}</form>`+
            card('Rete commerciale',(c.licenzeMarchio||[]).map(l=>`<article class="filiera-fase"><b>${E(D.prodotti[l.p].nome)} · ${E(U.s.societa[l.partner]?.nome||l.partner)}</b><small>${l.aliquota}% · ${U.s.mese<l.inizio?'In attesa':U.s.mese>l.fine?'Scaduta':'Attiva'} · Royalties ${M(l.royalties)} · fino a ${U.date(l.fine)}</small>${btn('Chiudi licenza','licenza-revoca',l.id,'text-button')}</article>`).join('')||no('Nessuna licenza attiva.')),'cassetto');
    };
    U.forms['marchio-scegli']=f=>U.actions['marchio-prodotto'](Number(f.get('p')));
    U.actions['marchio-prodotto']=id=>{
        const p=Number(id),s=U.s,c=U.own(),nome=c.marchiNomi?.[p]||'',opzioni=D.licenzePossibili(s,c,p,5);
        U.apri('Marchio · '+D.prodotti[p].nome,
            card('Identità e reputazione',`<div class="row">${pill('Notorietà '+P(c.marchio[p]||.03))}${pill(nome?'Marchio registrato':'Non registrato')}</div>
                <form class="grid-form" data-form="marchio-nome" data-id="${p}">${label('Nome commerciale',`<input name="nome" maxlength="48" required value="${E(nome)}">`)}${send(nome?'Rinomina · 250 €':'Registra · 500 €')}</form>`)+
            card('Affilia un negozio indipendente',`<p>Licenza per 12 mesi, dal mese successivo. Il partner acquista e vende la propria merce, usa la reputazione del tuo marchio e versa il 5% dei suoi ricavi effettivi. Avvio: 2.500 €. Serve una notorietà di almeno il 25%, una tua rete di vendita e un vantaggio sul partner.</p>`+
                (opzioni.length?`<form class="grid-form" data-form="licenza-proponi" data-id="${p}">${label('Partner',selectName('partner',opzioni.map(v=>option(v.partner+':'+v.sede,s.societa[v.partner].nome+' · '+D.citta[v.luogo].nome)).join('')))}${send('Attiva licenza')}</form>`:no('Nessun partner disponibile con questi requisiti.')))+
                btn('Torna ai marchi','marchi'),'cassetto');
    };
    U.forms['marchio-nome']=(f,el)=>{const p=Number(el.dataset.id);U.comando('registraMarchio',{p,nome:f.get('nome')},'Marchio aggiornato',()=>U.actions['marchio-prodotto'](p));};
    U.forms['licenza-proponi']=(f,el)=>{const p=Number(el.dataset.id),[partner,sede]=f.get('partner').split(':');U.conferma('Attiva franchising','Investimento 2.500 €, royalties del 5% sulle vendite reali per 12 mesi.',()=>U.comando('licenzaMarchio',{p,partner,sede,aliquota:5},'Licenza attivata',()=>U.actions.marchi()),'Attiva');};
    U.actions['licenza-revoca']=id=>U.conferma('Chiudi licenza','Il rapporto termina senza recuperare il costo di avvio.',()=>U.comando('licenzaMarchio',{azione:'revoca',id},'Licenza chiusa',()=>U.actions.marchi()),'Chiudi');
    function cardDirettore(c){
        const d=c.direttore?.inattivo?null:c.direttore,ruoli={manutenzione:'Manutenzione',produzione:'Produzione',commerciale:'Marketing'};
        return card('Direttore aziendale',`<div class="direttore-card"><img src="arte/direzione-ritratto.webp" width="112" height="96" alt=""><div><b>${d?ruoli[d.ruolo]:'Gestione manuale'}</b><p>${d?'Budget '+M(d.budget)+' · speso '+M(d.speso)+' · '+N(d.interventi)+' interventi':'Delega attività ripetitive senza perdere il controllo della cassa.'}</p>${btn(d?'Modifica delega':'Nomina direttore','direttore','','primary')}</div></div>`);
    }
    U.views.impresa=()=>{
        const c=U.own(),s=U.s,b=D.bilancio(c),r=D.risultato(c),last=U.last(c);
        const piano=D.pianoProduzione(s,c),attive=c.sedi.filter(x=>x.aperta);
        const costi=sum(c.sedi.map(x=>{const v=D.costiMensiliSede(s,x);return v.stipendi+v.fissi+v.tasseLocali;}));
        const allarmi=D.allarmi(s,c);
        const prodotti=new Set(attive.filter(x=>x.tipo==='impianto').map(x=>x.p));
        const portali=[
            ['Produzione','produzione','fabbrica','salvia'],
            ['Stabilimenti','sedi','deposito','azzurro'],
            ['Filiere','filiere','farina','albicocca'],
            ['Mercato','mercato','negozio','terra'],
            ['Logistica','logistica','trasporto','azzurro'],
            ['Finanza','bilancio','ufficio','lavanda'],
            ['Società','gruppo','ufficio','albicocca']
        ];
        return `<header class="direzione-insegna"><div><small>Direzione generale</small><h2>${E(c.nome)}</h2></div>${btn('Home','go','home')}</header>
            ${D.scenario(s)?.profilo==='senza-azienda'&&!c.sedi.length ? card('Apri la prima sede',
                '<p>Scegli se iniziare con un impianto, un negozio o un magazzino.</p>'+btn('Scegli la sede','build','','primary')) : ''}
            <div class="stats impresa-kpi direzione-numeri">${stat('Liquidità',M(b.cassa))}${stat('Ricavi del mese',M(r.ricavi))}
                ${stat('Risultato ante imposte',U.valore(r.imponibile))}${stat('Patrimonio netto',M(b.patrimonio))}</div>
            ${U.pannelli('Pannelli della direzione',[
                ['attivita','Attività',()=>`<div class="direzione-portali">${portali.map(([nome,id,immagine,tinta])=>`<button type="button" class="portale ${tinta}" data-action="go" data-id="${id}">
                ${["fabbrica","deposito","farina","negozio","ufficio"].includes(immagine)?`<span class="arte-distretto arte-${immagine==="fabbrica"?"pane":immagine==="farina"?"mulino":immagine}" aria-hidden="true"></span>`:`<img src="arte/${immagine}.webp" alt="" width="175" height="94">`}<b>${nome}</b></button>`).join('')}</div>`],
                ['priorita','Priorità',()=>`<div class="row direzione-comandi">${btn('Avanza un giorno','passo','giorno')}${btn('Chiudi il mese','passo','mese')}
                ${btn('Bilancio','go','bilancio')}${btn('Allarmi ('+allarmi.length+')','allarmi')}</div>`+schedaProssimoPasso(s,c)+quadroOperativo(s,c,piano)],
                ['risultati','Andamento',()=>card('Andamento utile',`<small>Ultime 12 chiusure</small>${U.spark(c.storico.slice(-12).map(v=>v.utile),'Utile mensile',M)}
                    ${last?pill('Ultimo utile '+M(last.utile),last.utile<0?'red':''):''}`)],
                ['gestione','Gestione',()=>card('Decisioni societarie','<div class="row">'+btn('Consiglio di amministrazione','apri-cda',c.id)+
                    btn('Offerte rami','offerte-rami')+btn('Direzioni aziendali','dirigenti-80')+'</div>')+cardDirettore(c)+card('Marchi e rete commerciale',`<div class="direttore-card"><div class="arte-distretto arte-negozio" aria-hidden="true"></div><div><b>${N(Object.keys(c.marchiNomi||{}).length)} marchi · ${N((c.licenzeMarchio||[]).filter(l=>l.fine>=s.mese).length)} licenze</b><p>Royalties incassate nel mese ${M(-D.saldo(c,'royalties'))}</p>${btn('Gestisci marchi e franchising','marchi','','primary')}</div></div>`)],
                ['dettagli','Dettagli impresa',()=>'<div class="stats impresa-kpi">'+stat('Copertura costi',costi?U.decimi.format(b.cassa/costi)+' mesi':'—')+
            stat('Debito bancario',M(b.mutui))+stat('Scorte contabili',M(b.scorte))+stat('Addetti',N(sum(c.sedi.map(x=>x.personale))))+
            stat('Sedi attive',N(attive.length)+' / '+N(c.sedi.length))+'</div>'+
            '<div class="enterprise-grid">'+card('Produzione', '<div class="stats">'+stat('Fabbriche',N(piano.linee.length))+stat('Prodotti distinti',N(prodotti.size))+stat('Materiali scoperti',N(piano.fabbisogni.filter(m=>m.scoperto).length))+'</div><div class="row">'+link('Piano di produzione','produzione')+link('Sedi e personale','sedi')+link('Filiere','filiere')+'</div>')+
            card('Commerciale e logistica','<div class="stats">'+stat('Negozi attivi',N(attive.filter(x=>x.tipo==='negozio').length))+stat('Depositi attivi',N(attive.filter(x=>x.tipo==='deposito').length))+stat('Spedizioni',N(c.transito.length))+'</div><div class="row">'+link('Mercati','mercato')+link('Commesse','commesse')+link('Mappa','mappa')+'</div>')+
            card('Finanza e risultati','<div class="stats">'+stat('Ultimo utile chiuso',last?U.valore(last.utile):'—')+stat('Scaduti',M(b.scaduti))+'</div><div class="row">'+link('Bilancio','bilancio')+link('Credito e borsa','banche')+link('Patrimonio e cassa','patrimonio')+'</div>')+
            card('Priorità della direzione',allarmi.length?allarmi.slice(0,6).map(a=>'<div class="row between executive-alert"><span><b>'+E(a.titolo)+'</b><small>'+E(a.nota)+'</small></span>'+btn('Apri',a.sede?'sede':'go',a.sede||a.pagina)+'</div>').join(''):no('Nessun allarme operativo.'))+'</div>']
            ])}`;
    };
    U.views.produzione=()=>{
        const c=U.own(),piano=D.pianoProduzione(U.s,c),f=U.filters;
        const all=piano.linee;
        const lines=all.filter(l=>(f.prodStadio==null||f.prodStadio===''||D.prodotti[l.x.p].livello===Number(f.prodStadio)) &&
            (!f.prodCritici || l.x.aperta&&(l.stima.collo||l.x.ultimo.causa||!l.x.personale||!l.x.ritmo)));
        const max=Math.max(1,...D.prodotti.map(p=>p.livello));
        const prodotti=[...new Set(lines.map(l=>l.x.p))].sort((a,b)=>name({p:a}).localeCompare(name({p:b}),'it'));
        const selezione=(f.lineePerSocieta ||= {})[c.id]||{};
        const prodotto=prodotti.includes(selezione.p)?selezione.p:prodotti[0];
        const sedi=lines.filter(l=>l.x.p===prodotto);
        const linea=sedi.find(l=>l.x.id===selezione.sede)||sedi[0];
        const materiali=piano.fabbisogni;
        const scoperti=materiali.filter(m=>m.scoperto);
        const tableMateriali=righe=>table(['Materiale / città','Residuo','Orizzonte','Stock','In arrivo','Scoperto','Azione'],righe.map(m=>[
            E(D.prodotti[m.p].nome)+'<small>'+E(D.citta[m.luogo].nome)+' · '+(m.sede?'inventario dedicato':m.sedi+' linee')+'</small>',
            N(m.mensile),N(m.richiesto),N(m.scorte),N(m.arrivi),U.valore(-m.scoperto,()=>N(m.scoperto)),m.sede?btn('Inventario','inventario-sede',m.sede):btn('Forniture','piano-mercato',m.luogo+':'+m.p)]));
        return heading(c.nome,'Controllo produzione','Pianifica volumi, turni, priorità e approvvigionamenti per ogni impianto.',btn('Nuovo impianto','build-tipo','impianto:'+U.filters.luogo+':'+U.filters.prodotto,'primary')+link('Filiere','filiere'))+
            '<div class="stats">'+stat('Linee attive',N(all.filter(l=>l.x.aperta).length))+stat('Linee in produzione',N(all.filter(l=>l.prodotte).length))+stat('Fabbisogni scoperti',N(materiali.filter(m=>m.scoperto).length))+'</div>'+
            U.pannelli('Pannelli produzione',[
                ['linee','Linee produttive',()=>'<div class="row between">'+
                    label('Stadio produttivo','<select data-change="prod-stadio">'+option('','Tutti',f.prodStadio??'')+
                        Array.from({length:max},(_,i)=>option(i+1,'Stadio '+(i+1),f.prodStadio)).join('')+'</select>')+
                    btn(f.prodCritici?'Mostra tutte':'Solo linee critiche','prod-critici','',f.prodCritici?'active':'')+'</div>'+
                    (linea?card('',`<div class="row controls selezione-scheda">
                        ${label('Prodotto',`<select data-change="prod-scegli">${prodotti.map(p=>option(p,D.prodotti[p].nome,prodotto)).join('')}</select>`)}
                        ${sedi.length>1?label('Impianto',`<select data-change="prod-sede">${sedi.map(({x})=>
                            option(x.id,city(x)+' · Livello '+x.livello+' · #'+x.id.split('-')[0],linea.x.id)).join('')}</select>`):''}
                        </div>`)+pianoCard(linea):no('Nessuna linea corrispondente.'))],
                ['scoperti','Da rifornire ('+N(scoperti.length)+')',()=>card('Materiali da coprire',
                    scoperti.length?tableMateriali(scoperti):no('Nessun fabbisogno scoperto.'))],
                ['materiali','Tutti i materiali',()=>card('Fabbisogni',materiali.length?tableMateriali(materiali):no('Nessun fabbisogno.'))]
            ]);
    };
    U.actions['prod-critici']=()=>{U.filters.prodCritici=!U.filters.prodCritici;U.render();};
    U.changes['prod-stadio']=v=>{U.filters.prodStadio=v;U.render();};
    U.changes['prod-scegli']=v=>{U.filters.lineePerSocieta[U.own().id]={p:Number(v)};U.render();};
    U.changes['prod-sede']=id=>{
        const x=find(id);
        if(x){U.filters.lineePerSocieta[U.own().id]={p:x.p,sede:id};U.render();}
    };
    U.actions['piano-mercato']=id=>{
        const [i,p]=id.split(':').map(Number);
        Object.assign(U.filters,{luogo:i,zona:D.citta[i].zona,prodotto:p,mercato:'ingrosso'});U.go('mercato');
    };
    function anteprima(form) {
        const x=find(form.dataset.id),c=U.own(),s=U.s;
        if (!x) return;
        const e=form.elements;
        const sede={...x,approvv:e.approvv.value,giorniScorta:Number(e.giorniScorta.value),obiettivo:Number(e.obiettivo.value),
            turni:Number(e.turni.value),ritmo:Number(e.ritmo.value)};
        const v=D.stimaImpianto(s,c,sede),f=D.fabbisognoLinea(s,c,sede);
        form.querySelector('.projection').innerHTML='<div class="row">'+pill('Capacità '+N(v.capacita)+' u.')+
            pill('Piano '+N(v.piano)+' u.')+pill('Residuo '+N(f.residuo)+' u.')+pill('Organico '+N(x.personale)+'/'+N(D.organico(sede)))+'</div>'+
            (v.collo?'<small class="down">'+E(v.collo)+'</small>':'');
    }
    U.changes['anteprima-piano']=(_,el)=>anteprima(el.form);
    U.actions['piano-linea']=id=>{
        const x=find(id);if(!x)return;
        const num=(...args)=>inputNum(...args).replace('<input ','<input data-input="anteprima-piano" ');
        const opts=(name,values,sel)=>selectName(name,values.map(([v,t])=>option(v,t,sel)).join('')).replace('<select ','<select data-change="anteprima-piano" ');
        U.apri('Piano · '+name(x),'<form class="grid-form" data-form="piano-linea" data-id="'+E(id)+'">'+
            label('Obiettivo mensile (0 = piena capacità)',num('obiettivo',x.obiettivo||0,0,20000))+
            label('Ritmo (%)',num('ritmo',x.ritmo,0,100))+
            label('Turni',opts('turni',[[1,'1 turno'],[2,'2 turni'],[3,'3 turni']],x.turni||1))+
            label('Priorità tra linee dello stesso stadio',opts('priorita',[[1,'Bassa'],[2,'Normale'],[3,'Alta']],x.priorita??2))+
            label('Orizzonte approvvigionamenti (giorni)',num('giorniScorta',x.giorniScorta??6,1,15))+
            label('Approvvigionamento',opts('approvv',[['interno','Scorte proprie'],['misto','Acquisti automatici + scorte']],x.approvv))+
            '<div class="projection full" aria-live="polite"></div><div class="row">'+send('Applica piano')+'</div></form>','cassetto');
        anteprima(U.choices.querySelector('[data-form=piano-linea]'));
    };
    U.forms['piano-linea']=(f,el)=>{
        const d={id:el.dataset.id,approvv:f.get('approvv')};
        for(const k of ['obiettivo','ritmo','turni','priorita','giorniScorta'])d[k]=Number(f.get(k));
        U.comando('pianoLinea',d,'Piano salvato',()=>U.chiudi());
    };
})();
