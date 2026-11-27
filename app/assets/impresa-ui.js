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
        const avanzamento=stima.piano ? Math.min(1,prodotte/stima.piano):0;
        return '<article class="card linea-industriale"><div class="row between"><div><h3>'+E(p.nome)+'</h3><small>'+E(city(x))+' · Stadio '+p.livello+' · Livello '+x.livello+'</small></div>'+pill(state(x),!x.aperta||x.ultimo.causa?'warm':'')+'</div>'+
            '<div class="industrial-flow"><div><small>INPUT / unità</small>'+ (p.input.map(([i,q])=>'<span>'+N(q)+' × '+E(D.prodotti[i].nome)+'</span>').join('') || '<span>Riserva locale</span>')+'</div><div><small>PROCESSO</small><b>'+N(stima.piano)+' u./mese</b><span>'+N(x.turni||1)+' turni · '+N(x.personale)+' addetti</span><span>Priorità '+(x.priorita??2)+'/3</span></div><div><small>OUTPUT</small><b>'+N(prodotte)+' u.</b><span>'+N(D.scorta(U.own(),x.luogo,x.p))+' in stock</span><span>'+unit(stima.costo)+' stimati</span></div></div>'+
            '<div class="row between"><small>Avanzamento mensile</small><b>'+P(avanzamento)+'</b></div><progress max="1" value="'+avanzamento+'" aria-label="Avanzamento mensile"></progress>'+
            (stima.collo && x.aperta?'<small class="down">'+E(stima.collo)+' · stima '+N(stima.possibile)+' u.</small>':'')+
            '<div class="row">'+btn('Pianifica','piano-linea',x.id,'primary')+btn('Impianto','sede',x.id)+btn('Gestisci fabbrica','fabbrica-desk',x.id)+btn('Filiera','filiera',x.p)+'</div></article>';
    }
    U.views.impresa=()=>{
        const c=U.own(),s=U.s,b=D.bilancio(c),r=D.risultato(c),last=U.last(c);
        const piano=D.pianoProduzione(s,c),attive=c.sedi.filter(x=>x.aperta);
        const costi=sum(c.sedi.map(x=>{const v=D.costiMensiliSede(s,x);return v.stipendi+v.fissi+v.tasseLocali;}));
        const allarmi=D.allarmi(s,c);
        const prodotti=new Set(attive.filter(x=>x.tipo==='impianto').map(x=>x.p));
        return heading('Direzione generale',c.nome,(D.settori[c.settore]||'')+' · '+city({luogo:c.hq}),link('Società e partecipazioni','gruppo'))+
            '<div class="stats impresa-kpi">'+stat('Liquidità',M(b.cassa),costi?'Copertura '+U.decimi.format(b.cassa/costi)+' mesi di costi di sede':'Nessun costo di sede')+
            stat('Patrimonio netto',M(b.patrimonio))+stat('Ricavi del mese',M(r.ricavi))+stat('Risultato ante imposte',U.valore(r.imponibile))+
            stat('Debito bancario',M(b.mutui))+stat('Scorte contabili',M(b.scorte))+stat('Addetti',N(sum(c.sedi.map(x=>x.personale))))+
            stat('Sedi attive',N(attive.length)+' / '+N(c.sedi.length))+'</div>'+
            '<div class="enterprise-grid">'+card('Produzione', '<div class="stats">'+stat('Fabbriche',N(piano.linee.length))+stat('Prodotti distinti',N(prodotti.size))+stat('Materiali scoperti',N(piano.fabbisogni.filter(m=>m.scoperto).length))+'</div><div class="row">'+link('Piano di produzione','produzione')+link('Stabilimenti','stabilimenti')+link('Sedi e personale','sedi')+link('Filiere','filiere')+'</div>')+
            card('Commerciale e logistica','<div class="stats">'+stat('Negozi attivi',N(attive.filter(x=>x.tipo==='negozio').length))+stat('Depositi attivi',N(attive.filter(x=>x.tipo==='deposito').length))+stat('Spedizioni',N(c.transito.length))+'</div><div class="row">'+link('Mercati','mercato')+link('Commesse','commesse')+link('Mappa','mappa')+'</div>')+
            card('Finanza e risultati','<div class="stats">'+stat('Ultimo utile chiuso',last?U.valore(last.utile):'—')+stat('Scaduti',M(b.scaduti))+'</div><div class="row">'+link('Bilancio','bilancio')+link('Credito e borsa','banche')+link('Patrimonio e cassa','patrimonio')+'</div>')+
            card('Priorità della direzione',allarmi.length?allarmi.slice(0,6).map(a=>'<div class="row between executive-alert"><span><b>'+E(a.titolo)+'</b><small>'+E(a.nota)+'</small></span>'+btn('Apri',a.sede?'sede':'go',a.sede||a.pagina)+'</div>').join(''):no('Nessun allarme operativo.'))+'</div>';
    };
    U.views.produzione=()=>{
        const c=U.own(),piano=D.pianoProduzione(U.s,c),f=U.filters;
        const all=piano.linee;
        const lines=all.filter(l=>(f.prodStadio==null||f.prodStadio===''||D.prodotti[l.x.p].livello===Number(f.prodStadio)) &&
            (!f.prodCritici || l.x.aperta&&(l.stima.collo||l.x.ultimo.causa||!l.x.personale||!l.x.ritmo)));
        const max=Math.max(1,...D.prodotti.map(p=>p.livello));
        const materiali=piano.fabbisogni;
        return heading(c.nome,'Controllo produzione','Pianifica volumi, turni, priorità e approvvigionamenti per ogni impianto.',btn('Nuovo impianto','build-tipo','impianto:'+U.filters.luogo+':'+U.filters.prodotto,'primary')+link('Filiere','filiere'))+
            '<div class="stats">'+stat('Linee attive',N(all.filter(l=>l.x.aperta).length))+stat('Unità pianificate (beni diversi)',N(sum(all.map(l=>l.stima.piano))))+stat('Unità prodotte (beni diversi)',N(sum(all.map(l=>l.prodotte))))+stat('Fabbisogni scoperti',N(materiali.filter(m=>m.scoperto).length))+'</div>'+
            card('Piano materiali condiviso','<p class="muted">Orizzonte impostato per linea. Scorte locali e arrivi sono conteggiati una sola volta; la produzione futura e gli acquisti non confermati non sono inclusi.</p>'+
                (materiali.length?table(['Materiale / città','Fabbisogno residuo','Orizzonte','Stock','In arrivo','Scoperto','Azione'],materiali.map(m=>[E(D.prodotti[m.p].nome)+'<small>'+E(D.citta[m.luogo].nome)+' · '+m.sedi+' linee</small>',N(m.mensile),N(m.richiesto),N(m.scorte),N(m.arrivi),'<b class="'+(m.scoperto?'down':'up')+'">'+N(m.scoperto)+'</b>',btn('Forniture','piano-mercato',m.luogo+':'+m.p)])):no('Nessun materiale richiesto dalle linee attive.')))+
            '<div class="row between">'+label('Stadio produttivo','<select data-change="prod-stadio">'+option('','Tutti',f.prodStadio??'')+Array.from({length:max},(_,i)=>option(i+1,'Stadio '+(i+1),f.prodStadio)).join('')+'</select>')+btn(f.prodCritici?'Mostra tutte':'Solo linee critiche','prod-critici','',''+(f.prodCritici?'active':''))+'</div>'+
            '<div class="enterprise-grid">'+(lines.map(pianoCard).join('')||no('Nessuna linea corrispondente.'))+'</div>';
    };
    U.views.stabilimenti=()=>{
        const c=U.own(),s=U.s,sedi=c.sedi.filter(x=>x.tipo==='impianto'),comuni=[...new Set(sedi.map(x=>x.luogo))];
        return heading(c.nome,'Stabilimenti e distretti','Gestisci insieme le linee dello stesso comune; lotti e organici restano distinti.',link('Produzione','produzione'))+
            (comuni.length?comuni.map(i=>{const linee=sedi.filter(x=>x.luogo===i);return card(D.citta[i].nome,'<div class="stats">'+stat('Linee',N(linee.length))+stat('Addetti',N(sum(linee.map(x=>x.personale))))+stat('Immobilizzazioni',M(sum(linee.map(x=>x.valore))))+stat('Spazio libero comune',N(D.spazio(c,i)))+'</div><div class="enterprise-grid">'+linee.map(x=>'<div class="card"><h3>'+E(name(x))+'</h3><small>'+E(state(x))+' · '+N(D.capacita(c,x))+' u./mese</small><div class="row">'+btn('Gestisci fabbrica','fabbrica-desk',x.id,'primary')+btn('Piano','piano-linea',x.id)+btn('Dettaglio','sede',x.id)+'</div></div>').join('')+'</div>'+btn('Aggiungi linea','build-tipo','impianto:'+i+':'+linee[0].p));}).join(''):no('Non hai ancora stabilimenti.'))+
            btn('Nuova fabbrica','build-tipo','impianto:'+U.filters.luogo+':'+U.filters.prodotto,'primary');
    };
    U.actions.fabbrica=id=>{
        const x=find(id);if(!x||x.tipo!=='impianto')return;
        const c=U.own();
        const rep=D.REPARTI.map(k=>{const m=D.reparto(x,k),cost=D.costoMacchina(x,k),man=D.costoManutenzione(x,k);
            return '<section class="card reparto-industriale"><div class="row between"><b>'+E(D.NOMI_REPARTI[k])+'</b>'+pill(m.fermo?'Guasto':D.fattoreReparto(m)<=D.fattoreLinea(x)+.000001?'Vincolo capacità':'Operativo',m.fermo?'red':'')+'</div><small>Macchina livello '+m.livello+'/3 · Stato '+N(m.stato)+'% · Capacità relativa '+P(D.fattoreReparto(m))+'</small><progress max="100" value="'+m.stato+'" aria-label="Condizione macchinario"></progress><div class="row">'+btn('Potenzia · '+M(cost),'upgrade-macchina',x.id+':'+k,'primary',m.livello>=3||D.cassa(c)<cost)+btn('Manutenzione · '+M(man),'manutenzione-macchina',x.id+':'+k,'',!man||D.cassa(c)<man)+'</div></section>';}).join('');
        const fonti=D.prodotti[x.p].input.map(([p,dose])=>{const possibili=c.sedi.filter(y=>y.tipo==='impianto'&&y.p===p&&y.luogo!==x.luogo);
            return '<form class="grid-form line" data-form="collega-linea" data-id="'+E(id)+'" data-p="'+p+'">'+label(D.prodotti[p].nome+' · '+dose+' u./prodotto',selectName('fonte',option('','Rete normale',x.fonti?.[p]||'')+(x.fonti?.[p]&&!possibili.some(y=>y.id===x.fonti[p])?option(x.fonti[p],'Fonte non disponibile — seleziona un’altra',x.fonti[p]):'')+possibili.map(y=>option(y.id,city(y)+' · '+name(y)+' · '+y.id,x.fonti?.[p])).join('')))+send('Salva collegamento')+'</form>';}).join('');
        U.apri('Fabbrica · '+name(x),'<div class="stats">'+stat('Capacità effettiva',N(D.capacita(c,x))+' u./mese')+stat('Fattore reparti',P(D.fattoreLinea(x)))+stat('Costo variabile relativo',P(D.fattoreEnergia(x)))+'</div><p class="muted">Il reparto più lento limita la linea. L’usura dettagliata si attiva al primo investimento; la manutenzione ripristina il reparto.</p>'+rep+card('Forniture interne prioritarie','<p class="muted">Trasferimenti da impianti della stessa società in comuni diversi prima degli acquisti normali. Scorte condivise, non prenotate.</p>'+(fonti||no('Nessun materiale richiesto.'))),'cassetto');
    };
    for(const [azione,cmd] of [['upgrade-macchina','macchina'],['manutenzione-macchina','manutenzioneMacchina']])U.actions[azione]=key=>{const [id,reparto]=key.split(':');U.comando(cmd,{id,reparto},'Reparto aggiornato',()=>U.actions.fabbrica(id));};
    U.forms['collega-linea']=(f,el)=>{const id=el.dataset.id;U.comando('collegaLinea',{id,p:Number(el.dataset.p),fonte:f.get('fonte')},'Collegamento aggiornato',()=>U.actions.fabbrica(id));};
    U.actions['prod-critici']=()=>{U.filters.prodCritici=!U.filters.prodCritici;U.render();};
    U.changes['prod-stadio']=v=>{U.filters.prodStadio=v;U.render();};
    U.actions['piano-mercato']=id=>{
        const [i,p]=id.split(':').map(Number);
        Object.assign(U.filters,{luogo:i,zona:D.citta[i].zona,prodotto:p,mercato:'ingrosso'});U.go('mercato');
    };
    U.actions['piano-linea']=id=>{
        const x=find(id);if(!x)return;
        const opts=(name,values,sel)=>selectName(name,values.map(([v,t])=>option(v,t,sel)).join(''));
        U.apri('Piano · '+name(x),'<form class="grid-form" data-form="piano-linea" data-id="'+E(id)+'">'+
            label('Obiettivo mensile (0 = piena capacità)',inputNum('obiettivo',x.obiettivo||0,0,20000))+
            label('Ritmo (%)',inputNum('ritmo',x.ritmo,0,100))+
            label('Turni',opts('turni',[[1,'1 turno'],[2,'2 turni'],[3,'3 turni']],x.turni||1))+
            label('Priorità tra linee dello stesso stadio',opts('priorita',[[1,'Bassa'],[2,'Normale'],[3,'Alta']],x.priorita??2))+
            label('Orizzonte approvvigionamenti (giorni)',inputNum('giorniScorta',x.giorniScorta??6,1,15))+
            label('Approvvigionamento',opts('approvv',[['interno','Scorte proprie'],['misto','Acquisti automatici + scorte']],x.approvv))+
            '<p class="muted full">La priorità determina quale linea dello stesso stadio lavora per prima; non riserva scorte. Verifica il personale dopo aver cambiato i turni.</p>'+send('Applica piano')+'</form>','cassetto');
    };
    U.forms['piano-linea']=(f,el)=>{
        const d={id:el.dataset.id,approvv:f.get('approvv')};
        for(const k of ['obiettivo','ritmo','turni','priorita','giorniScorta'])d[k]=Number(f.get(k));
        U.comando('pianoLinea',d,'Piano salvato',()=>U.chiudi());
    };
})();
