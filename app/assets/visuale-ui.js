'use strict';
(()=>{
    const U=UI,D=DI,F=U.filters;
    const {money:M,num:N,pct:P,escape:E,stat,card,btn,heading,label,option,table,no,pill}=U;
    const name=x=>D.prodotti[x.p].nome,city=x=>D.citta[x.luogo].nome;
    const find=id=>U.own().sedi.find(x=>x.id===id&&x.tipo==='impianto');
    const meter=(v,max=100)=>'<progress max="'+max+'" value="'+Math.min(max,Math.max(0,v))+'"></progress>';
    const pict=(key)=>'<svg viewBox="0 0 48 48" aria-hidden="true">'+({
        input:'<path d="M5 15l19-9 19 9v23H5z M5 15l19 9 19-9 M24 24v14 M16 10l19 9"/>',
        preparazione:'<path d="M8 6h32L30 23v15l-12 5V23z M8 12h32 M18 28h12"/>',
        lavorazione:'<path d="M6 36h36V16H6z M13 16V7h22v9 M12 26h24 M17 22v8 M24 22v8 M31 22v8"/>',
        finitura:'<path d="M7 13l17-7 17 7v24l-17 6-17-6z M7 13l17 8 17-8 M24 21v22 M16 10l17 7"/>',
        output:'<path d="M4 28h18v15H4z M26 28h18v15H26z M15 6h18v18H15z M12 28v7 M34 28v7 M24 6v9"/>'
    }[key]||'')+'</svg>';
    function pianta(x){
        const c=U.own(),p=D.prodotti[x.p],lim=D.fattoreLinea(x);
        const node=(id,t,sub,extra,action,key,cls='')=>'<button type="button" class="plant-node '+cls+'" data-action="'+action+'" data-id="'+E(key)+'">'+pict(id)+'<b>'+E(t)+'</b><small>'+E(sub)+'</small>'+extra+'</button>';
        const input=node('input','Materie prime',p.input.map(([i,q])=>D.prodotti[i].nome+' × '+q).join(' · ')||'Riserva naturale','<small>Apri scorte e forniture</small>','ux-factory-tab','materiali');
        const rep=D.REPARTI.map(k=>{
            const m=D.reparto(x,k),limit=D.fattoreReparto(m)<=lim+1e-8,cls=m.fermo?'plant-fault':limit?'plant-limit':'';
            return node(k,D.NOMI_REPARTI[k],'Livello '+m.livello+'/3 · '+(m.fermo?'Guasto':limit?'Collo di bottiglia':'Operativo'),meter(m.stato)+'<small>Condizione '+N(m.stato)+'%</small>','plant-machine',x.id+':'+k,cls);
        });
        const output=node('output','Prodotto finito',name(x)+' · '+N(D.scorta(c,x.luogo,x.p))+' u. in stock','<small>Apri mercato</small>','piano-mercato',x.luogo+':'+x.p);
        return card('Pianta interattiva della linea','<p class="muted">Tocca un reparto per intervenire. Schema funzionale, non planimetria fisica.</p><div class="plant-floor">'+[input,...rep,output].map((h,i)=>(i?'<div class="plant-arrow" aria-hidden="true">→</div>':'')+h).join('')+'</div><div class="row">'+pill('Capacità '+N(D.capacita(c,x))+' u./mese')+pill('Fattore reparti '+P(lim))+btn('Rete forniture','rete-fabbrica',x.id,'primary')+'</div>');
    }
    function andamento(x){
        const s=U.s,c=U.own(),r=x.ultimo,rows=r.diario||[],closed=!s.aperto;
        const max=Math.max(1,...rows.flatMap(d=>[d.q,d.piano]));
        const sum=k=>D.sum(rows.map(d=>d[k]));
        const att=rows.length?'<div class="ux-bars" role="img" aria-label="Grafico giornaliero: prodotto effettivo e piano nominale">'+rows.map(d=>'<div class="ux-day" title="Giorno '+d.g+': '+d.q+' prodotti, '+d.piano+' piano"><div class="ux-bar-pair"><i class="plan-bar" style="height:'+d.piano/max*100+'%"></i><i class="actual-bar" style="height:'+d.q/max*100+'%"></i></div><small>'+d.g+'</small></div>').join('')+'</div>':'<p class="muted">Avanza di un giorno per registrare i primi dati. I giorni precedenti all’aggiornamento non sono ricostruiti.</p>';
        const history=c.storico.flatMap(m=>{const v=m.centri?.sedi?.find(y=>y.id===x.id);return v?[{mese:m.mese,q:v.prodotte,costo:v.costoPieno,utilizzo:v.utilizzo}]:[];}).slice(-12);
        return card(closed?'Ultimo mese chiuso · diario':'Mese in corso · diario','<div class="stats">'+stat('Giorni registrati',N(rows.length))+stat('Prodotti registrati',N(sum('q')))+stat('Piano nominale',N(sum('piano')))+stat('Costo lotti registrato',M(sum('costo')))+'</div>'+att+'<div class="row ux-chart-legend"><span>■ Piano nominale</span><span>■ Prodotto effettivo</span></div>'+
            (rows.length?'<details><summary>Dettaglio giornaliero</summary>'+table(['Giorno','Piano','Prodotti','Capacità','Costo lotti'],rows.map(d=>[N(d.g),N(d.piano),N(d.q),N(d.cap),M(d.costo)]))+'</details>':'')+
            '<small>Il costo dei lotti non comprende i costi fissi mensili. Il piano può variare quando cambiano le condizioni della fabbrica.</small>')+
            card('Consuntivi ultimi 12 mesi',history.length?U.spark(history.map(v=>v.q),'Unità prodotte',N)+table(['Mese','Unità','Costo pieno/u.','Utilizzo'],history.slice().reverse().map(v=>[U.date(v.mese),N(v.q),v.q?U.decimi.format(v.costo)+' €':'—',P(v.utilizzo)])):no('Nessun consuntivo per questa fabbrica.'));
    }
    function trend(c){
        const h=c.storico.slice(-12);
        if(h.length<2)return '';
        return card('Andamento economico · ultimi 12 mesi','<div class="enterprise-grid">'+U.spark(h.map(x=>x.ricavi),'Ricavi',M)+U.spark(h.map(x=>x.utile),'Utile netto',M)+U.spark(h.map(x=>x.cassa),'Liquidità',M)+U.spark(h.map(x=>x.patrimonio),'Patrimonio netto',M)+'</div>');
    }
    U.visuale={pianta,andamento,trend};
    U.actions['plant-machine']=key=>{
        const [id,k]=key.split(':'),x=find(id);if(!x||!D.REPARTI.includes(k))return;
        const c=U.own(),m=D.reparto(x,k),up=D.costoMacchina(x,k),man=D.costoManutenzione(x,k);
        U.apri(D.NOMI_REPARTI[k],'<div class="stats">'+stat('Livello',m.livello+'/3')+stat('Condizione',N(m.stato)+'%')+stat('Capacità relativa',P(D.fattoreReparto(m)))+stat('Fermo residuo',N(m.fermo)+' g.')+'</div>'+meter(m.stato)+'<p class="muted">Gli investimenti incrementano le immobilizzazioni. La manutenzione è un costo di esercizio.</p><div class="row">'+btn('Potenzia · '+M(up),'plant-up',key,'primary',m.livello>=3||D.cassa(c)<up)+btn('Ripara · '+M(man),'plant-repair',key,'',!man||D.cassa(c)<man)+'</div>','cassetto');
    };
    for(const [a,cmd] of [['plant-up','macchina'],['plant-repair','manutenzioneMacchina']])U.actions[a]=key=>{
        const [id,reparto]=key.split(':');U.comando(cmd,{id,reparto},'Reparto aggiornato',()=>U.actions['plant-machine'](key));
    };
    U.actions['rete-fabbrica']=id=>U.go('rete-industriale',true,{reteFactory:id});
    U.changes['rete-factory']=v=>{F.reteFactory=v;U.render();};
    U.views['rete-industriale']=()=>{
        const s=U.s,c=U.own(),linee=c.sedi.filter(x=>x.tipo==='impianto'),x=find(F.reteFactory)||linee[0];
        if(!x)return heading(c.nome,'Rete industriale','Costruisci una fabbrica per visualizzare i collegamenti.',btn('Avvia fabbrica','start-attivita','impianto','primary'));
        const rete=D.reteIndustriale(s,c,x.id);
        const fab=y=>btn(name(y)+' · '+city(y),'fabbrica-desk',y.id);
        const inputs=rete.ingressi.map(m=>{
            const p=D.prodotti[m.p],fonte=m.fonte;
            return '<section class="network-card"><h4>'+E(p.nome)+' × '+N(m.dose)+'</h4><small>'+N(m.scorte)+' u. locali · '+N(m.arrivi)+' in viaggio</small>'+
                (fonte?'<div class="network-connection explicit">'+pill(fonte.aperta?'Fonte prioritaria':'Fonte sospesa',fonte.aperta?'blue':'warm')+fab(fonte)+'</div>':m.impostata?'<small class="down">Fonte configurata non disponibile.</small>':'<small>Nessuna fonte prioritaria configurata.</small>')+
                (m.locali.length?'<div class="network-connection"><small>Produzione nello stesso comune (stock condiviso)</small>'+m.locali.map(fab).join('')+'</div>':'')+
                '<form class="grid-form" data-form="network-source" data-id="'+E(x.id)+'" data-p="'+m.p+'">'+label('Fornitore interno prioritario','<select name="fonte">'+option('','Rete normale',fonte?.id||'')+m.remote.map(y=>option(y.id,name(y)+' · '+city(y)+(y.aperta?'':' (sospesa)'),fonte?.id)).join('')+'</select>')+'<button class="primary" type="submit">Collega</button></form>'+btn('Mercato materiale','piano-mercato',x.luogo+':'+m.p)+'</section>';
        }).join('');
        const outputs=rete.uscite.map(o=>'<section class="network-card">'+pill(o.esplicita?'Collegamento prioritario':o.locale?'Stock condiviso':'Possibile cliente interno',o.esplicita?'blue':'')+'<b>'+E(name(o.x))+'</b><small>'+E(city(o.x))+' · '+E(D.TIPI[o.x.tipo])+'</small>'+ (o.x.tipo==='impianto'?fab(o.x):btn('Apri negozio','sede',o.x.id))+'</section>').join('');
        return heading(c.nome,'Rete industriale','Materie, impianti collegati e destinazioni del prodotto.',btn('Mappa territorio','go','mappa'))+
            label('Fabbrica da analizzare','<select data-change="rete-factory">'+linee.map(y=>option(y.id,name(y)+' · '+city(y),x.id)).join('')+'</select>')+
            '<section class="card"><div class="network-grid"><div><h3>Fornitori / input</h3>'+(inputs||no('Estrazione diretta dalla riserva locale.'))+'</div><div class="network-middle"><h3>Fabbrica</h3><div class="network-center">'+pict('lavorazione')+'<h3>'+E(name(x))+'</h3><small>'+E(city(x))+'</small><b>'+N(D.capacita(c,x))+' u./mese</b>'+fab(x)+'</div></div><div><h3>Destinazioni / output</h3>'+(outputs||no('Nessuna attività a valle della società.'))+btn('Mercato prodotto','piano-mercato',x.luogo+':'+x.p)+'</div></div><small>Solo i collegamenti prioritari configurati attivano la regola di trasferimento dedicata. Le destinazioni compatibili non sono ordini né spedizioni confermate.</small></section>'+
            card('Spedizioni pertinenti in corso',rete.viaggi.length?table(['Merce','Da','A','Unità','Arrivo','Nolo'],rete.viaggi.map(t=>[E(D.prodotti[t.p].nome),E(D.citta[t.a].nome),E(D.citta[t.b].nome),N(t.q),U.dataGiorno(t.arriva),M(t.costo)])):no('Nessuna spedizione pertinente in viaggio.'));
    };
    U.forms['network-source']=(f,el)=>U.comando('collegaLinea',{id:el.dataset.id,p:Number(el.dataset.p),fonte:f.get('fonte')},'Collegamento salvato');
    U.views.organizzazione=()=>{
        const c=U.own(),s=U.s,r=D.risultato(c),b=D.bilancio(c),att=c.sedi.filter(x=>x.aperta);
        const gruppi=[
            ['Industria',att.filter(x=>x.tipo==='impianto'),'produzione','Fabbriche, reparti e capacità'],
            ['Commerciale',att.filter(x=>x.tipo==='negozio'),'mercato','Negozi, mercati e vendite'],
            ['Logistica',att.filter(x=>x.tipo==='deposito'),'sedi','Depositi e scorte'],
        ];
        return heading(c.nome,'Organizzazione aziendale','Accesso per funzione, con indicatori calcolati dalla società attiva.',btn('Società e partecipazioni','go','gruppo'))+
            '<div class="org-root"><h3>Direzione generale</h3><b>'+E(c.nome)+'</b><small>'+N(D.sum(c.sedi.map(x=>x.personale)))+' addetti complessivi · '+N(c.sedi.length)+' sedi</small>'+btn('Direzione','go','impresa','primary')+'</div>'+
            '<div class="org-grid">'+gruppi.map(([t,sites,page,desc])=>card(t,'<small>'+E(desc)+'</small><div class="stats">'+stat('Sedi attive',N(sites.length))+stat('Addetti attivi',N(D.sum(sites.map(x=>x.personale))))+'</div>'+btn('Gestisci','go',page))).join('')+
            card('Finanza e controllo','<div class="stats">'+stat('Liquidità',M(b.cassa))+stat('Debito bancario',M(b.mutui))+stat('Ricavi mese',M(r.ricavi))+stat('Risultato ante imposte',U.valore(r.imponibile))+'</div><div class="row">'+btn('Bilanci','go','bilancio')+btn('Banche','go','banche')+'</div>')+
            card('Ricerca e sviluppo','<div class="stats">'+stat('Progetti in corso',N(Object.keys(c.progetti||{}).length))+stat('Prodotti con ricerca',N(Object.values(c.ricerca||{}).filter(v=>v>0).length))+'</div>'+btn('Prodotti e ricerca','go','filiere'))+'</div>'+
            '<small>Le funzioni sono accessi gestionali; non sono ancora dipartimenti con manager assunti o budget autonomi.</small>';
    };
})();
