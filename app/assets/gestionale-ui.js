'use strict';
(() => {
    const U=UI,D=DI,F=U.filters;
    const {money:M,num:N,pct:P,escape:E,stat,card,btn,heading,label,option,table,no,pill,send}=U;
    const link=(t,p,css='')=>btn(t,'go',p,css);
    const name=x=>D.prodotti[x.p].nome, city=x=>D.citta[x.luogo].nome;
    const sect=(title,body)=>'<section class="card ux-section"><h3>'+E(title)+'</h3>'+body+'</section>';
    const meter=(v,max=1)=>'<progress value="'+Math.max(0,Math.min(max,v))+'" max="'+Math.max(1,max)+'" aria-label="Avanzamento"></progress>';
    const icon=(k)=>({factory:'▥',store:'▣',warehouse:'▤',finance:'€',market:'⇄',map:'◇',alert:'!',company:'▦'}[k]||'•');
    const tile=(i,t,desc,action,id)=>'<button class="ux-tile" type="button" data-action="'+E(action)+'" data-id="'+E(id)+'"><span class="ux-icon" aria-hidden="true">'+icon(i)+'</span><span><b>'+E(t)+'</b><small>'+E(desc)+'</small></span><span class="ux-chevron" aria-hidden="true">›</span></button>';
    const find=id=>U.own().sedi.find(x=>x.id===id&&x.tipo==='impianto');
    function stato(l){
        const x=l.x;
        if(!x.aperta)return {rank:4,t:'Sospesa',note:'Riattiva la linea dal dettaglio della sede.',css:'warm'};
        if(!x.personale)return {rank:0,t:'Senza personale',note:'Assumi addetti prima di produrre.',css:'red'};
        if(D.fattoreLinea(x)===0)return {rank:0,t:'Macchinario guasto',note:'Ripara i reparti fermi.',css:'red'};
        if(!x.ritmo)return {rank:1,t:'Piano fermo',note:'Imposta un ritmo di lavoro superiore a zero.',css:'warm'};
        if(l.stima.collo||x.ultimo.causa)return {rank:1,t:'Da controllare',note:x.ultimo.causa||l.stima.collo,css:'warm'};
        return {rank:3,t:'Operativa',note:'Nessun vincolo rilevato nella stima corrente.',css:''};
    }
    function linea(l){
        const {x,stima,prodotte}=l,s=stato(l),p=D.prodotti[x.p];
        const perc=stima.piano?Math.min(1,prodotte/stima.piano):0;
        return '<article class="card ux-line"><button class="ux-line-title" data-action="fabbrica-desk" data-id="'+E(x.id)+'"><span class="ux-icon" aria-hidden="true">▥</span><span><b>'+E(p.nome)+'</b><small>'+E(city(x))+' · '+E(p.settore)+'</small></span><span aria-hidden="true">›</span></button>'+
            '<div class="row between">'+pill(s.t,s.css)+'<small>'+N(x.personale)+' addetti · '+N(x.turni||1)+' turni</small></div>'+
            '<div class="ux-line-metrics"><div><small>Prodotto questo mese</small><b>'+N(prodotte)+' <small>/ '+N(stima.piano)+'</small></b></div><div><small>Costo variabile stimato</small><b>'+U.decimi.format(stima.costo)+' €/u.</b></div></div>'+
            meter(perc)+'<small>'+E(s.note)+'</small><div class="ux-input-chips">'+(p.input.map(([i,q])=>'<span>'+E(D.prodotti[i].nome)+' × '+N(q)+'</span>').join('')||'<span>Risorsa locale</span>')+'</div>'+
            '<div class="row">'+btn('Gestisci fabbrica','fabbrica-desk',x.id,'primary')+btn('Modifica piano','piano-linea',x.id)+'</div></article>';
    }
    function materialiCards(materiali){
        return '<div class="ux-materials">'+(materiali.map(m=>{
            const copertura=m.richiesto?Math.min(1,(m.scorte+m.arrivi)/m.richiesto):1;
            return '<article class="card ux-material"><div class="row between"><div><h3>'+E(D.prodotti[m.p].nome)+'</h3><small>'+E(D.citta[m.luogo].nome)+' · '+N(m.sedi)+' linee</small></div>'+pill(m.scoperto?'Da acquistare':'Coperto',m.scoperto?'red':'')+'</div>'+
                '<div class="ux-line-metrics"><div><small>Fabbisogno breve termine</small><b>'+N(m.richiesto)+'</b></div><div><small>Quantità mancante</small><b class="'+(m.scoperto?'down':'up')+'">'+N(m.scoperto)+'</b></div></div>'+meter(copertura)+
                '<small>Stock '+N(m.scorte)+' · In viaggio '+N(m.arrivi)+' · Residuo mese '+N(m.mensile)+'</small>'+btn('Trova fornitori','piano-mercato',m.luogo+':'+m.p,m.scoperto?'primary':'')+'</article>';
        }).join('')||no('Nessun fabbisogno da mostrare.'))+'</div>';
    }
    U.views.impresa=()=>{
        const c=U.own(),s=U.s,b=D.bilancio(c),r=D.risultato(c),last=U.last(c),plan=D.pianoProduzione(s,c);
        const allarmi=D.allarmi(s,c),attive=c.sedi.filter(x=>x.aperta),critiche=plan.linee.filter(l=>stato(l).rank<=1);
        const prossima=!c.sedi.length?tile('factory','Apri la tua prima attività','Scegli prodotto, città e investimento','start-attivita',''):
            !plan.linee.length?tile('factory','Avvia la prima fabbrica','Scegli il prodotto finale e scopri la sua filiera','ux-tab','filiera'):
            critiche.length?tile('alert','Sistema la produzione',critiche.length+' linee da controllare','ux-critici',''):
            plan.fabbisogni.some(m=>m.scoperto)?tile('market','Rifornisci i materiali','Visualizza i fabbisogni scoperti','ux-tab','materiali'):
            tile('market','Cerca nuove opportunità','Confronta prodotti e filiere','go','filiere');
        return '<section class="card ux-welcome"><div class="row between"><span class="eyebrow">La tua impresa</span>'+pill(U.date(s.mese))+'</div><h2>'+E(c.nome)+'</h2><small>'+E(D.settori[c.settore]||'')+' · '+E(D.citta[c.hq].nome)+'</small>'+
            '<div class="ux-head-kpi"><div><small>Liquidità disponibile</small><strong>'+M(b.cassa)+'</strong></div><div><small>Risultato ante imposte del mese</small><strong>'+U.valore(r.imponibile)+'</strong></div></div>'+
            '<div class="row">'+btn('Avanza un giorno','passo','giorno','primary')+btn('Chiudi mese','ux-chiudi-mese')+link('Bilancio','bilancio')+'</div></section>'+
            sect('Da fare adesso',prossima+(allarmi.length?'<div class="ux-task-list">'+allarmi.slice(0,3).map(a=>tile('alert',a.titolo,a.nota,a.sede?'ux-allarme-sede':'go',a.sede||a.pagina)).join('')+'</div>':'<small>Nessun allarme attivo.</small>'))+
            '<section class="ux-dash-grid">'+tile('factory','Produzione',plan.linee.length+' fabbriche · '+critiche.length+' da controllare','go','produzione')+
            tile('warehouse','Stabilimenti',attive.filter(x=>x.tipo==='deposito').length+' depositi attivi · '+c.transito.length+' spedizioni','go','stabilimenti')+
            tile('store','Vendite e mercati',attive.filter(x=>x.tipo==='negozio').length+' negozi attivi','go','mercato')+
            tile('market','Filiere e prodotti','Ricette, costi e fornitori','go','filiere')+
            tile('finance','Finanza e banche',M(b.mutui)+' debiti bancari','go','banche')+
            tile('company','Organizzazione','Reparti aziendali e risultati','go','organizzazione')+
            tile('company','Società e partecipazioni',D.controllate(s).length+' società controllate','go','gruppo')+
            tile('map','Territorio','Mappa, lotti e trasporti','go','mappa')+
            tile('company','Tutte le sedi',c.sedi.length+' sedi · '+N(D.sum(c.sedi.map(x=>x.personale)))+' addetti','go','sedi')+'</section>'+
            '<div class="stats">'+stat('Patrimonio netto',M(b.patrimonio))+stat('Ricavi del mese',M(r.ricavi))+stat('Ultimo utile chiuso',last?U.valore(last.utile):'—')+stat('Valore delle scorte',M(b.scorte))+'</div>'+U.visuale.trend(c);
    };
    U.views.produzione=()=>{
        const c=U.own(),p=D.pianoProduzione(U.s,c),tab=F.uxTab||'linee';
        const crit=p.linee.filter(l=>stato(l).rank<=1).length,scop=p.fabbisogni.filter(m=>m.scoperto).length;
        const cities=[...new Set(p.linee.map(l=>l.x.luogo))];
        const query=(F.uxQuery||'').toLocaleLowerCase('it').trim();
        const linee=p.linee.filter(l=>(!F.uxCrit||stato(l).rank<=1)&&(!F.uxCity||String(l.x.luogo)===F.uxCity)&&(!query||(name(l.x)+' '+city(l.x)+' '+D.prodotti[l.x.p].settore).toLocaleLowerCase('it').includes(query))).sort((a,b)=>stato(a).rank-stato(b).rank||name(a.x).localeCompare(name(b.x),'it'));
        return heading(c.nome,'Produzione','Gestisci le linee oppure controlla i materiali mancanti.',btn('Nuova fabbrica','start-attivita','impianto','primary'))+
            '<div class="stats">'+stat('Linee',N(p.linee.length))+stat('Da controllare',N(crit))+stat('Materiali scoperti',N(scop))+stat('Comuni produttivi',N(cities.length))+'</div>'+
            '<div class="ux-tabs" aria-label="Sezioni produzione">'+[['linee','Linee ('+p.linee.length+')'],['materiali','Materiali ('+scop+')'],['filiera','Filiera guidata']].map(([id,t])=>btn(t,'ux-tab',id,tab===id?'active':'')).join('')+'</div>'+
            (tab==='linee'?'<div class="ux-filters"><form class="ux-search" data-form="ux-search">'+label('Cerca prodotto o città','<input type="search" name="query" value="'+E(F.uxQuery||'')+'" placeholder="Es. farina">')+send('Cerca')+'</form>'+
                label('Comune','<select data-change="ux-city">'+option('','Tutti',F.uxCity||'')+cities.map(i=>option(i,D.citta[i].nome,F.uxCity)).join('')+'</select>')+btn(F.uxCrit?'Mostra tutte':'Solo criticità','ux-critici','',F.uxCrit?'active':'')+'</div>'+
                '<div class="enterprise-grid">'+(linee.map(linea).join('')||no(p.linee.length?'Nessuna linea con questi filtri.':'Costruisci una fabbrica per iniziare a produrre.'))+'</div>':
             tab==='materiali'?'<p class="muted">Fabbisogno aggregato per materiale e comune, al netto delle scorte e degli arrivi confermati.</p>'+materialiCards(p.fabbisogni):
             wizard());
    };
    function wizard(){
        const s=U.s,c=U.own(),p=Number(F.uxProd??F.prodotto),i=Number(F.uxPlace??F.luogo),prod=D.prodotti[p];
        const need=new Map([[p,1]]);
        function visit(k,q){for(const [m,d] of D.prodotti[k].input){need.set(m,(need.get(m)||0)+q*d);visit(m,q*d);}}
        visit(p,1);
        const rows=[...need].sort(([a],[b])=>D.prodotti[a].livello-D.prodotti[b].livello||a-b);
        return sect('Costruisci una filiera', '<p class="muted">Scegli il prodotto finale. Il gioco mostra tutte le materie e i semilavorati necessari, le fabbriche che possiedi e le attività mancanti. Gli investimenti restano individuali.</p>'+
            '<div class="ux-filters">'+label('Prodotto finale','<select data-change="ux-prod">'+U.prodotti(p)+'</select>')+
            label('Comune di riferimento','<select data-change="ux-place">'+U.luoghi(i)+'</select>')+'</div>'+
            '<div class="ux-chain">'+rows.map(([k,q])=>{
                const d=D.prodotti[k],own=c.sedi.filter(x=>x.tipo==='impianto'&&x.p===k&&x.aperta);
                const loc=d.risorsa&&!s.riserve[i][k]?D.citta.findIndex((_,j)=>s.riserve[j][k]>0):i;
                const pre=loc>=0?D.preventivoSede(s,c,'impianto',k,loc):{errore:'Risorsa non disponibile'};
                return '<div class="ux-chain-step"><span class="ux-step">'+d.livello+'</span><div><b>'+E(d.nome)+'</b><small>'+N(q)+' u. per 1 '+E(prod.nome)+' · '+(own.length?own.length+' linee attive':'Nessuna linea attiva')+'</small>'+
                    '<small>'+E(d.input.map(([a,b])=>D.prodotti[a].nome+' × '+b).join(' + ')||'Estrazione locale')+'</small>'+
                    (own.length?'<div class="row">'+own.map(x=>btn(city(x),'fabbrica-desk',x.id)).join('')+'</div>':'<small>'+(pre.totale?'Investimento indicativo '+M(pre.totale)+' · '+E(D.citta[loc].nome):E(pre.errore||''))+'</small>')+'</div>'+
                    (loc>=0?btn(own.length?'Espandi':'Costruisci','build-tipo','impianto:'+loc+':'+k,own.length?'':'primary'):pill('Non disponibile','warm'))+'</div>';
            }).join('')+'</div>'+btn('Apri ricetta dettagliata','ux-ricetta',p));
    }
    U.views['fabbrica-desk']=()=>{
        const c=U.own(),s=U.s,x=find(F.uxFactory);
        if(!x)return heading(c.nome,'Fabbrica non disponibile','La sede è stata ceduta o appartiene a un’altra società.',link('Torna alla produzione','produzione','primary'));
        const l=D.pianoProduzione(s,c).linee.find(y=>y.x.id===x.id),a=stato(l),p=D.prodotti[x.p],t=l.stima;
        const tab=F.uxFactoryTab||'panoramica';
        const mat=t.input.map(m=>{const req=Math.ceil(l.orizzonte*m.dose),gap=Math.max(0,req-m.scorte-m.inArrivo);return {p:m.p,luogo:x.luogo,sedi:1,richiesto:req,mensile:l.residuo*m.dose,scorte:m.scorte,arrivi:m.inArrivo,scoperto:gap};});
        const costi=D.costiMensiliSede(s,x),fissi=D.sum(Object.values(costi)),costoPieno=t.piano?t.costo+fissi/t.piano:null;
        return heading(city(x)+' · '+c.nome,name(x),a.t+' · '+a.note,btn('Modifica piano','piano-linea',x.id,'primary')+btn('Dettaglio sede','sede',x.id))+
            '<div class="ux-factory-summary"><div class="stats">'+stat('Produzione mese',N(l.prodotte)+' / '+N(t.piano))+stat('Capacità mensile',N(t.capacita)+' u.')+stat('Scorte locali',N(D.scorta(c,x.luogo,x.p)))+stat('Addetti',N(x.personale)+' / '+N(D.organico(x)))+'</div>'+meter(t.piano?Math.min(1,l.prodotte/t.piano):0)+'</div>'+
            '<div class="ux-tabs">'+[['panoramica','Panoramica'],['reparto-mappa','Pianta'],['andamento','Andamento'],['materiali','Materiali'],['reparti','Macchinari'],['costi','Costi'],['personale','Personale']].map(([id,t])=>btn(t,'ux-factory-tab',id,tab===id?'active':'')).join('')+'</div>'+
            (tab==='reparto-mappa'?U.visuale.pianta(x):tab==='andamento'?U.visuale.andamento(x):tab==='panoramica'?sect('Come funziona questa fabbrica','<div class="ux-process"><div><small>1 · Materiali</small><b>'+E(p.input.map(([i])=>D.prodotti[i].nome).join(', ')||'Risorsa locale')+'</b>'+btn('Controlla scorte','ux-factory-tab','materiali')+'</div><div><small>2 · Lavorazione</small><b>'+N(x.turni||1)+' turni · '+N(x.ritmo)+'%</b>'+btn('Controlla reparti','ux-factory-tab','reparti')+'</div><div><small>3 · Prodotto finito</small><b>'+E(p.nome)+'</b>'+btn('Apri mercato','piano-mercato',x.luogo+':'+x.p)+'</div></div>')+
                sect('Decisioni operative','<div class="ux-dash-grid">'+tile('factory','Piano di lavoro','Volumi, turni e priorità','piano-linea',x.id)+tile('market','Rete industriale','Collega gli impianti della società','rete-fabbrica',x.id)+tile('warehouse','Magazzini e logistica','Scorte, depositi e trasferimenti','go','sedi')+tile('market','Mercato del prodotto','Prezzi e acquirenti','piano-mercato',x.luogo+':'+x.p)+'</div>'):
            tab==='materiali'?sect('Materiali della linea','<small>Scorte locali condivise con gli altri impianti. Per gli acquisti complessivi usa il piano materiali.</small>'+materialiCards(mat)+btn('Forniture interne','fabbrica',x.id,'primary')):
            tab==='reparti'?sect('Macchinari e capacità',D.REPARTI.map(k=>{const m=D.reparto(x,k),up=D.costoMacchina(x,k),man=D.costoManutenzione(x,k);return '<div class="ux-machine"><div class="row between"><b>'+E(D.NOMI_REPARTI[k])+'</b>'+pill(m.fermo?'Guasto':D.fattoreReparto(m)<=D.fattoreLinea(x)+.000001?'Collo di bottiglia':'Operativo',m.fermo?'red':'')+'</div><small>Livello '+m.livello+'/3 · Condizione '+N(m.stato)+'% · Capacità relativa '+P(D.fattoreReparto(m))+'</small>'+meter(m.stato,100)+'<div class="row">'+btn('Potenzia · '+M(up),'ux-macchina',x.id+':'+k,'primary',m.livello>=3||D.cassa(c)<up)+btn('Ripara · '+M(man),'ux-manutenzione',x.id+':'+k,'',!man||D.cassa(c)<man)+'</div></div>';}).join('')+'<small>Il reparto meno efficiente limita tutta la linea. L’usura dettagliata si attiva al primo investimento.</small>'):
            tab==='costi'?sect('Stima dei costi mensili','<div class="stats">'+stat('Costo variabile unitario',U.decimi.format(t.costo)+' €')+stat('Costi fissi e ammortamenti',M(fissi))+stat('Costo pieno al volume pianificato',costoPieno===null?'—':U.decimi.format(costoPieno)+' €')+'</div>'+table(['Voce','Stima mensile'],[['Stipendi',M(costi.stipendi)],['Costi fissi',M(costi.fissi)],['Imposte locali',M(costi.tasseLocali)],['Ammortamenti',M(costi.ammortamenti)]])+'<small>Stime, non consuntivo. Il costo pieno dipende dalle quantità effettivamente prodotte.</small>'+btn('Contabilità della sede','ux-sede-tab',x.id+':costi')):
            sect('Personale e condizioni','<div class="stats">'+stat('Addetti',N(x.personale)+' / '+N(D.organico(x)))+stat('Morale',N(x.morale)+'%')+stat('Formazione',N(x.formazione)+'/5')+stat('Condizione sede',N(x.stato)+'%')+'</div>'+btn('Gestisci organico','ux-sede-tab',x.id+':stato','primary')));
    };
    U.actions['fabbrica-desk']=id=>U.go('fabbrica-desk',true,{uxFactory:id,uxFactoryTab:'panoramica'});
    U.actions['ux-factory-tab']=id=>{F.uxFactoryTab=id;U.render(true);};
    U.actions['ux-tab']=id=>{F.uxTab=id;U.pagina==='produzione'?U.render(true):U.go('produzione');};
    U.actions['ux-critici']=()=>{F.uxTab='linee';F.uxCrit=U.pagina==='produzione'?!F.uxCrit:true;F.uxQuery='';F.uxCity='';U.pagina==='produzione'?U.render():U.go('produzione');};
    U.forms['ux-search']=f=>{F.uxQuery=String(f.get('query')||'');U.render();};
    U.changes['ux-city']=v=>{F.uxCity=v;U.render();};
    U.changes['ux-prod']=v=>{F.uxProd=Number(v);U.render();};
    U.changes['ux-place']=v=>{F.uxPlace=Number(v);U.render();};
    U.actions['ux-ricetta']=p=>{F.prodotto=Number(p);F.luogo=Number(F.uxPlace??F.luogo);U.go('filiere');};
    U.actions['ux-chiudi-mese']=()=>U.conferma('Chiudi il mese','Saranno simulati i giorni rimanenti, gli stipendi e la chiusura contabile.',()=>U.actions.passo('mese'),'Chiudi mese');
    U.actions['ux-allarme-sede']=id=>find(id)?U.actions['fabbrica-desk'](id):U.actions.sede(id);
    U.actions['ux-sede-tab']=key=>{const [id,tab]=key.split(':');U.actions.sede(id);const button=U.choices.querySelector('[data-action="pannello-sede"][data-id="'+tab+'"]');if(button)U.actions['pannello-sede'](tab,button);};
    for(const [a,cmd] of [['ux-macchina','macchina'],['ux-manutenzione','manutenzioneMacchina']])U.actions[a]=key=>{const [id,reparto]=key.split(':');U.comando(cmd,{id,reparto},'Reparto aggiornato');};
    U.actions['start-attivita']=tipo=>{
        if(tipo==='impianto')return U.actions['build-tipo']('impianto:'+F.luogo+':'+F.prodotto);
        U.apri('Quale attività vuoi aprire?','<div class="ux-task-list">'+tile('factory','Fabbrica','Trasforma materie prime in prodotti','build-tipo','impianto:'+F.luogo+':'+F.prodotto)+tile('store','Negozio','Vendi prodotti ai consumatori','build-tipo','negozio:'+F.luogo+':'+F.prodotto)+tile('warehouse','Magazzino','Amplia lo spazio di stoccaggio','build-tipo','deposito:'+F.luogo+':'+F.prodotto)+'</div>');
    };
})();
