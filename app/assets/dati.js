'use strict';

globalThis.DI = (() => {
    const settori = {
        agro:'Agroalimentare', edif:'Edilizia', legno:'Legno e arredo', met:'Metallurgia', energia:'Energia',
        chim:'Chimica', tess:'Tessile', elet:'Elettronica', mac:'Meccanica e trasporti', salute:'Sanità', imball:'Carta e imballaggi'
    };
    const prodotti = [];
    const indice = {};
    // I primi 15 codici conservano gli indici usati dai salvataggi precedenti.
    function bene(id,nome,settore,famiglia,prezzo,base,cap,costo,cantiere,ricetta = {},scadenza = 0) {
        const input = Object.entries(ricetta).map(([codice,q]) => {
            if (indice[codice] === undefined) throw Error('Ingrediente sconosciuto: ' + codice);
            return [indice[codice],q];
        });
        const costiMateriali = input.reduce((totale,[p,q]) => totale + prodotti[p].prezzo * q * 0.60,0);
        const valore = Math.max(prezzo,Math.ceil((costiMateriali + costo) * 1.48));
        const livelli = input.map(([p]) => prodotti[p].livello);
        const record = {
            id, nome, settore:settori[settore], settoreId:settore, famiglia,
            prezzo:valore, base, cap, costo, cantiere, input,
            livello:livelli.length ? 1 + Math.max(...livelli) : 1,
            risorsa:famiglia === 'Risorsa', consumo:famiglia === 'Consumo', scadenza
        };
        indice[id] = prodotti.length;
        prodotti.push(record);
    }

    bene('grano','Grano','agro','Risorsa',13,215,280,4,9500);
    bene('farina','Farina','agro','Semilavorato',32,160,170,5,14500,{grano:2});
    bene('pane','Pane','agro','Consumo',62,275,175,9,19000,{farina:1},2);
    bene('argilla','Argilla','edif','Risorsa',16,175,230,5,10000);
    bene('laterizi','Laterizi','edif','Semilavorato',49,180,155,10,17000,{argilla:2});
    bene('legname','Legname','legno','Risorsa',25,135,220,6,11000);
    bene('tavole','Tavole','legno','Semilavorato',58,150,160,9,16800,{legname:2});
    bene('minerale-ferro','Minerale di ferro','met','Risorsa',30,140,210,7,13500);
    bene('carbone','Carbone','energia','Risorsa',24,145,210,6,12000);
    bene('acciaio','Acciaio','met','Semilavorato',98,165,150,13,22000,{'minerale-ferro':2,carbone:1});
    bene('ferramenta','Ferramenta','met','Semilavorato',161,135,125,21,24500,{acciaio:1});
    bene('uva','Uva','agro','Risorsa',22,145,230,5,10400,{},3);
    bene('vino','Vino','agro','Consumo',79,185,155,11,18400,{uva:2});
    bene('arredi','Arredi','legno','Consumo',315,105,92,29,29600,{tavole:2,ferramenta:1});
    bene('kit-edile','Kit edilizio','edif','Semilavorato',219,125,103,25,26400,{laterizi:2,acciaio:1});

    bene('sabbia','Sabbia silicea','edif','Risorsa',14,130,260,4,10500);
    bene('calcare','Calcare','edif','Risorsa',18,130,238,5,11300);
    bene('rame','Minerale di rame','met','Risorsa',35,126,198,7,14300);
    bene('bauxite','Bauxite','met','Risorsa',38,121,206,7,14600);
    bene('petrolio','Petrolio greggio','energia','Risorsa',54,138,170,13,24300);
    bene('gas','Gas naturale','energia','Risorsa',35,125,190,8,17800);
    bene('sale','Sale grezzo','chim','Risorsa',12,101,220,3,9200);
    bene('cotone','Cotone','tess','Risorsa',27,124,208,6,11800);
    bene('lana','Lana grezza','tess','Risorsa',33,112,184,7,12300);
    bene('latte','Latte crudo','agro','Risorsa',24,148,218,5,12600,{},2);
    bene('pomodoro','Pomodori','agro','Risorsa',20,153,210,5,9880,{},2);
    bene('olive','Olive','agro','Risorsa',31,135,200,6,11900,{},3);
    bene('pesce','Pesce fresco','agro','Risorsa',38,134,179,9,16000,{},1);
    bene('erbe','Piante officinali','salute','Risorsa',31,108,180,8,14200,{},3);
    bene('litio','Minerale di litio','met','Risorsa',62,111,151,13,20700);
    bene('zolfo','Zolfo','chim','Risorsa',26,105,186,6,12900);
    bene('gomma','Lattice naturale','chim','Risorsa',41,115,171,8,14800);

    bene('cemento','Cemento','edif','Semilavorato',61,158,176,12,19300,{calcare:2,carbone:1});
    bene('vetro','Vetro piano','edif','Semilavorato',75,156,167,15,20000,{sabbia:2,gas:1});
    bene('ceramiche','Piastrelle','edif','Consumo',118,155,152,17,20900,{argilla:2,gas:1});
    bene('cls','Calcestruzzo','edif','Semilavorato',112,183,175,14,20200,{cemento:1,sabbia:2});
    bene('infissi','Infissi','edif','Consumo',219,120,118,22,25600,{vetro:1,tavole:1,ferramenta:1});
    bene('polpa','Polpa di cellulosa','imball','Semilavorato',56,153,178,10,17500,{legname:2});
    bene('carta','Carta','imball','Semilavorato',80,167,172,13,18500,{polpa:1});
    bene('cartone','Scatole di cartone','imball','Semilavorato',103,185,170,12,18800,{carta:1});
    bene('imballo-vetro','Bottiglie e vasetti','imball','Semilavorato',122,172,155,14,20500,{vetro:1});
    bene('r-rame','Rame raffinato','met','Semilavorato',105,153,144,16,22600,{rame:2,carbone:1});
    bene('alluminio','Alluminio','met','Semilavorato',131,157,141,17,23000,{bauxite:2,gas:1});
    bene('carburante','Carburante','energia','Semilavorato',103,178,166,20,26300,{petrolio:1,gas:1});
    bene('resina','Resina polimerica','chim','Semilavorato',122,152,155,18,24900,{petrolio:2});
    bene('solvente','Solventi industriali','chim','Semilavorato',93,132,165,15,20600,{petrolio:1,zolfo:1});
    bene('fertilizzante','Fertilizzante','chim','Semilavorato',89,159,172,13,19600,{gas:1,zolfo:1});
    bene('silicio','Silicio purificato','elet','Semilavorato',99,143,150,17,22900,{sabbia:2,carbone:1});
    bene('filato-c','Filato di cotone','tess','Semilavorato',68,152,165,13,18200,{cotone:2});
    bene('filato-l','Filato di lana','tess','Semilavorato',80,135,155,15,19000,{lana:2});
    bene('tessuto','Tessuti misti','tess','Semilavorato',135,170,156,15,19900,{'filato-c':1,'filato-l':1});
    bene('filo-sint','Fibre sintetiche','tess','Semilavorato',118,135,148,13,21400,{resina:1,solvente:1});
    bene('olio','Olio d’oliva','agro','Consumo',98,176,151,11,18600,{olive:2});
    bene('formaggio','Formaggio','agro','Consumo',118,194,154,15,19900,{latte:3,sale:1},4);
    bene('conserva','Conserve','agro','Consumo',159,191,146,18,22400,{pomodoro:2,sale:1,'imballo-vetro':1});
    bene('congelati','Pesce surgelato','agro','Consumo',153,157,142,18,22800,{pesce:2,cartone:1},5);
    bene('pasta','Pasta secca','agro','Consumo',97,237,164,11,18200,{farina:2});
    bene('compensato','Pannelli multistrato','legno','Semilavorato',135,156,151,18,21600,{tavole:2,resina:1});
    bene('vernice','Vernici','chim','Semilavorato',173,156,146,17,21900,{resina:1,solvente:1});
    bene('sedia','Sedie e tavoli','legno','Consumo',285,136,111,22,25000,{tavole:2,ferramenta:1,vernice:1});
    bene('cucine','Cucine componibili','legno','Consumo',598,93,81,40,31400,{compensato:2,ferramenta:1,infissi:1});
    bene('abbigliamento','Abbigliamento','tess','Consumo',245,204,116,22,24600,{tessuto:2,cartone:1});
    bene('tessili-tec','Tessuti tecnici','tess','Semilavorato',207,145,109,23,26700,{tessuto:1,'filo-sint':1,resina:1});
    bene('gomma-tec','Gomma vulcanizzata','chim','Semilavorato',110,146,142,15,20100,{gomma:2,zolfo:1});
    bene('pneumatici','Pneumatici','mac','Consumo',244,151,101,27,25100,{'gomma-tec':2,acciaio:1});
    bene('cavi','Cavi elettrici','elet','Semilavorato',213,155,112,22,24600,{'r-rame':1,resina:1});
    bene('contatti','Contatti e sensori','elet','Semilavorato',218,145,112,24,25800,{'r-rame':1,silicio:1});
    bene('chip','Chip','elet','Semilavorato',390,177,89,38,34300,{silicio:2,contatti:1});
    bene('schede','Schede elettroniche','elet','Semilavorato',690,150,81,47,36800,{chip:1,cavi:1,contatti:1});
    bene('celle','Celle al litio','elet','Semilavorato',298,151,104,30,30700,{litio:2,alluminio:1,resina:1});
    bene('accumulo','Moduli di accumulo','energia','Semilavorato',1040,121,74,66,39000,{celle:2,schede:1,cavi:1});
    bene('pannello','Moduli fotovoltaici','energia','Semilavorato',575,157,84,44,33800,{silicio:2,vetro:1,alluminio:1,cavi:1});
    bene('inverter','Inverter','energia','Semilavorato',910,128,74,58,38300,{schede:1,cavi:1,alluminio:1});
    bene('fotovoltaico','Impianti fotovoltaici','energia','Bene capitale',2560,96,56,115,47000,{pannello:2,inverter:1,acciaio:1});
    bene('ingranaggi','Ingranaggi','mac','Semilavorato',223,145,111,26,25900,{acciaio:2,ferramenta:1});
    bene('idraulica','Componenti idraulici','mac','Semilavorato',276,150,102,31,27200,{acciaio:1,'gomma-tec':1,ferramenta:1});
    bene('telaio','Telai','mac','Semilavorato',382,150,101,35,29100,{acciaio:2,alluminio:1,vernice:1});
    bene('motore','Motori elettrici','mac','Semilavorato',575,146,86,56,35500,{ingranaggi:1,cavi:1,'r-rame':1});
    bene('strumenti','Attrezzi da officina','mac','Consumo',372,177,109,29,27100,{ingranaggi:1,ferramenta:1});
    bene('macchine','Macchine utensili','mac','Bene capitale',2940,105,64,125,44500,{telaio:1,schede:1,motore:1,idraulica:1});
    bene('robot','Robot industriali','mac','Bene capitale',4800,87,48,184,57800,{macchine:1,schede:1,contatti:1});
    bene('pompe','Pompe di calore','energia','Consumo',1920,132,62,88,41200,{motore:1,idraulica:1,inverter:1,telaio:1});
    bene('elettrodom','Elettrodomestici','elet','Consumo',1750,160,69,78,39600,{schede:1,motore:1,acciaio:1,resina:1});
    bene('bici','Bici elettriche','mac','Consumo',2100,129,70,98,42000,{telaio:1,motore:1,accumulo:1,pneumatici:1});
    bene('furgoni','Furgoni elettrici','mac','Bene capitale',7800,91,36,251,64500,{telaio:2,motore:2,accumulo:2,pneumatici:2,schede:1});
    bene('display','Display','elet','Semilavorato',830,150,76,57,37400,{vetro:1,schede:1,contatti:1});
    bene('tablet','Tablet','elet','Consumo',1950,151,69,83,42000,{display:1,chip:1,celle:1,alluminio:1});
    bene('server','Server industriali','elet','Bene capitale',3950,103,51,142,52800,{schede:2,chip:2,acciaio:1,accumulo:1});
    bene('telemetria','Centraline di telemetria','elet','Bene capitale',2740,105,55,128,47700,{schede:2,contatti:2,celle:1});
    bene('antise','Disinfettanti','salute','Consumo',108,178,156,15,19900,{solvente:1,erbe:1});
    bene('estratti','Estratti officinali','salute','Semilavorato',151,135,134,17,23600,{erbe:2,solvente:1});
    bene('farmaci','Farmaci confezionati','salute','Consumo',299,164,115,29,28900,{estratti:1,'imballo-vetro':1,cartone:1});
    bene('garze','Materiale sterile','salute','Consumo',176,153,124,24,25700,{'filato-c':1,antise:1,cartone:1});
    bene('kit-diag','Kit diagnostici','salute','Consumo',510,127,92,40,33100,{estratti:1,contatti:1,resina:1,cartone:1});
    bene('diagnostica','Apparecchi diagnostici','salute','Bene capitale',3560,88,47,157,54500,{telemetria:1,display:1,telaio:1});
    bene('paletti','Prefabbricati','edif','Bene capitale',441,145,105,31,29200,{cls:2,acciaio:1});
    bene('moduli-edili','Moduli abitativi','edif','Bene capitale',1650,108,61,89,43000,{'kit-edile':2,paletti:1,infissi:1});
    bene('alimentazione','Quadri elettrici','energia','Bene capitale',2480,115,57,133,48200,{inverter:1,acciaio:1,telemetria:1});
    bene('luci','Illuminazione LED','elet','Consumo',391,170,108,29,27800,{contatti:1,vetro:1,cavi:1});
    bene('cartotecnica','Quaderni e cancelleria','imball','Consumo',165,195,143,16,21100,{carta:1,cartone:1});
    bene('imballi-prot','Imballaggi tecnici','imball','Semilavorato',256,152,123,21,26500,{cartone:1,resina:1,'tessili-tec':1});
    bene('dotazioni','Dotazioni da lavoro','tess','Consumo',488,136,98,35,31900,{'tessili-tec':1,'gomma-tec':1,ferramenta:1});
    bene('gruppo-freddo','Refrigerazione industriale','mac','Bene capitale',3810,105,56,132,49100,{pompe:1,telemetria:1,telaio:1});
    bene('vetrine','Vetrine refrigerate','mac','Bene capitale',4180,99,53,144,51200,{'gruppo-freddo':1,vetro:1,ferramenta:1});
    bene('linea-imb','Linee di confezionamento','mac','Bene capitale',8330,78,39,233,65200,{robot:1,macchine:1,telemetria:1});
    bene('stoccaggio','Stoccaggio di rete','energia','Bene capitale',6650,82,42,212,62900,{accumulo:2,alimentazione:1,server:1});
    bene('serra','Serre automatizzate','agro','Bene capitale',6380,86,42,199,61600,{paletti:2,vetro:2,robot:1,telemetria:1});
    bene('data-room','Centri dati modulari','elet','Bene capitale',14500,64,28,393,79900,{'moduli-edili':1,server:2,stoccaggio:1,'gruppo-freddo':1});
    bene('pasti','Pasti pronti','agro','Consumo',236,211,130,22,26900,{pasta:1,conserva:1,cartone:1},3);
    bene('kit-veter','Kit veterinari','salute','Consumo',675,123,83,46,34900,{'kit-diag':1,garze:1,antise:1});

    const citta = [
        {nome:'Borgovento',tipo:'Città',zona:0,x:48,y:45,abitanti:38000,domanda:1,costo:1,paga:310,risorse:{grano:15000,argilla:6500,pomodoro:12000,latte:11000},profilo:'Capoluogo agricolo e snodo stradale. Sede iniziale del gruppo.'},
        {nome:'Portoriva',tipo:'Città',zona:0,x:76,y:58,abitanti:71000,domanda:1.52,costo:1.18,paga:365,risorse:{argilla:8000,pesce:15000,sale:9000},profilo:'Porto commerciale. Grande domanda, salari e costi d’insediamento elevati.'},
        {nome:'Valchiara',tipo:'Città',zona:0,x:19,y:48,abitanti:26000,domanda:.76,costo:.86,paga:277,risorse:{grano:11000,uva:12000,olive:11500},profilo:'Vigneti, oleifici e domanda orientata alla trasformazione alimentare.'},
        {nome:'Camposecco',tipo:'Paese',zona:0,x:30,y:75,abitanti:4100,domanda:.25,costo:.66,paga:228,risorse:{grano:18500,uva:10500,latte:12000,pomodoro:13000},profilo:'Pianura agricola con terreni e allevamenti a basso costo.'},
        {nome:'Selvafonda',tipo:'Paese',zona:0,x:20,y:17,abitanti:2900,domanda:.19,costo:.65,paga:222,risorse:{legname:18600,erbe:8700},profilo:'Paese forestale. Il bosco si rigenera se il taglio è contenuto.'},
        {nome:'Roccaferrata',tipo:'Paese',zona:0,x:45,y:17,abitanti:3800,domanda:.24,costo:.71,paga:275,risorse:{'minerale-ferro':9500,carbone:4200,rame:6800},profilo:'Borgo minerario. Le riserve si esauriscono con l’estrazione.'},
        {nome:'Carbonera',tipo:'Paese',zona:0,x:72,y:22,abitanti:2100,domanda:.17,costo:.60,paga:246,risorse:{carbone:16000,calcare:11000},profilo:'Distretto carbonifero. Punto di approvvigionamento per cementifici e siderurgia.'},
        {nome:'Fontargilla',tipo:'Paese',zona:0,x:57,y:82,abitanti:3300,domanda:.23,costo:.62,paga:225,risorse:{argilla:16000,sabbia:12500},profilo:'Cave e sabbie alluvionali lungo il fiume.'},
        {nome:'Boscoalto',tipo:'Paese',zona:0,x:86,y:37,abitanti:1900,domanda:.16,costo:.59,paga:218,risorse:{legname:24000,uva:4700,lana:7400},profilo:'Altopiano con boschi, pascoli e una strada verso Portoriva.'},
        {nome:'Altaponte',tipo:'Città',zona:1,x:37,y:52,abitanti:59000,domanda:1.29,costo:1.05,paga:344,risorse:{bauxite:12000,calcare:20000},profilo:'Città manifatturiera con poli per alluminio e meccanica.'},
        {nome:'Serrargento',tipo:'Paese',zona:1,x:73,y:20,abitanti:5700,domanda:.33,costo:.67,paga:261,risorse:{litio:13400,rame:14400,zolfo:10000},profilo:'Giacimenti utili a elettronica, chimica e accumulo.'},
        {nome:'Calcepiana',tipo:'Paese',zona:1,x:19,y:22,abitanti:4600,domanda:.29,costo:.62,paga:240,risorse:{calcare:26000,argilla:11200,bauxite:15500},profilo:'Polo estrattivo per cementifici, fornaci e alluminio.'},
        {nome:'Pianlana',tipo:'Paese',zona:1,x:67,y:76,abitanti:6700,domanda:.36,costo:.73,paga:245,risorse:{lana:20000,latte:12500,erbe:7300},profilo:'Allevamenti e forniture per tessile, formaggi e officinali.'},
        {nome:'Tecnovalle',tipo:'Città',zona:1,x:81,y:50,abitanti:93000,domanda:1.75,costo:1.27,paga:415,risorse:{sabbia:10000},profilo:'Grande distretto ad alta domanda di componenti e beni strumentali.'},
        {nome:'Marinafredda',tipo:'Città',zona:2,x:23,y:44,abitanti:67000,domanda:1.44,costo:1.10,paga:349,risorse:{pesce:21000,sale:23000},profilo:'Porto ittico e accesso alle importazioni.'},
        {nome:'Darsena Est',tipo:'Città',zona:2,x:71,y:64,abitanti:82000,domanda:1.61,costo:1.21,paga:377,risorse:{petrolio:18000,gas:26200},profilo:'Raffinerie e terminale del gas. Nodo strategico per energia e chimica.'},
        {nome:'Saline Grigie',tipo:'Paese',zona:2,x:52,y:22,abitanti:5200,domanda:.32,costo:.66,paga:242,risorse:{sale:25600,zolfo:17000},profilo:'Saline costiere e depositi di zolfo.'},
        {nome:'Sabbioro',tipo:'Paese',zona:2,x:19,y:77,abitanti:3800,domanda:.24,costo:.60,paga:230,risorse:{sabbia:25000,pesce:8500},profilo:'Sabbie silicee per vetro e semiconduttori.'},
        {nome:'Rioverde',tipo:'Città',zona:3,x:24,y:43,abitanti:51000,domanda:1.18,costo:.92,paga:300,risorse:{cotone:17200,olive:16000,pomodoro:17000},profilo:'Mercati alimentari e distretto della filatura.'},
        {nome:'Litoranea',tipo:'Città',zona:3,x:76,y:70,abitanti:57000,domanda:1.24,costo:1.06,paga:333,risorse:{pesce:16000,gomma:10500},profilo:'Scalo del Sud. Domanda di imballaggi e refrigerazione.'},
        {nome:'Cotoneto',tipo:'Paese',zona:3,x:63,y:22,abitanti:4800,domanda:.31,costo:.65,paga:232,risorse:{cotone:24500,gomma:18500},profilo:'Piantagioni per filatura e industria della gomma.'},
        {nome:'Vallermia',tipo:'Paese',zona:3,x:25,y:78,abitanti:3400,domanda:.24,costo:.60,paga:229,risorse:{erbe:22600,uva:14500,latte:10000},profilo:'Vigneti e colture officinali specializzate.'}
    ];
    citta.forEach(luogo => {
        luogo.risorse = Object.fromEntries(Object.entries(luogo.risorse).map(([id,q]) => {
            if (indice[id] === undefined) throw Error('Risorsa sconosciuta: ' + id);
            return [indice[id],q];
        }));
    });
    const regioni = ['Valle dell’Orsa','Appennino di Ferro','Costa delle Saline','Piana Meridiana'];
    const strade = [
        [0,2,28],[0,3,23],[0,5,30],[0,7,23],[0,1,33],[1,7,21],[1,8,25],[2,3,22],[2,4,28],
        [4,5,26],[5,6,24],[6,8,20],[6,0,29],[3,7,26],[5,11,49],[6,9,68],[9,11,28],[9,12,37],
        [9,10,31],[9,13,40],[10,13,27],[12,13,39],[13,15,80],[1,14,55],[14,16,26],[14,17,22],
        [14,15,43],[16,15,30],[17,15,41],[15,19,73],[17,18,63],[3,18,96],[18,20,34],
        [18,21,26],[18,19,47],[20,19,45],[21,19,33]
    ];
    const distanze = citta.map((_,i) => citta.map((__,j) => i === j ? 0 : Infinity));
    for (const [a,b,km] of strade) distanze[a][b] = distanze[b][a] = km;
    for (let k=0;k<citta.length;k++) for (let i=0;i<citta.length;i++) for (let j=0;j<citta.length;j++) {
        distanze[i][j] = Math.min(distanze[i][j],distanze[i][k] + distanze[k][j]);
    }
    const rotte = distanze.map(riga => riga.map((_,i) => i).sort((a,b) => riga[a] - riga[b]));
    const rinnovabili = Object.fromEntries(Object.entries({grano:460,legname:180,uva:286,cotone:330,lana:270,latte:440,
        pomodoro:420,olive:280,pesce:310,erbe:200,gomma:225}).map(([id,q]) => [indice[id],q]));
    const imprese = [
        {id:'TSP',nome:'Tre Spighe Alimentari',settore:'agro',hq:0,cassa:105000,stile:'Volume e prezzi accessibili.',priorita:['grano','farina','pane','pasta','pasti']},
        {id:'VDR',nome:'Vetrine di Riva',settore:'agro',hq:1,cassa:125000,stile:'Punta su qualità e marchio.',priorita:['uva','vino','olive','olio','conserva']},
        {id:'CDP',nome:'Cave del Ponte',settore:'edif',hq:7,cassa:110000,stile:'Vende materiali ai cantieri.',priorita:['argilla','laterizi','calcare','cemento','cls','paletti']},
        {id:'FDN',nome:'Falegnamerie del Nord',settore:'legno',hq:4,cassa:100000,stile:'Integra legno, pannelli e arredo.',priorita:['legname','tavole','arredi','sedia','cucine']},
        {id:'ACC',nome:'Acciai della Costa',settore:'met',hq:9,cassa:165000,stile:'Capacità industriale e forniture metalliche.',priorita:['minerale-ferro','carbone','acciaio','ferramenta','alluminio']},
        {id:'ORA',nome:'Ora Energia',settore:'energia',hq:15,cassa:225000,stile:'Raffinazione, generazione e accumulo.',priorita:['petrolio','gas','carburante','pannello','accumulo']},
        {id:'ELV',nome:'Elettrovalle',settore:'elet',hq:13,cassa:205000,stile:'Elettronica e macchine specializzate.',priorita:['silicio','contatti','chip','schede','luci','telemetria']},
        {id:'MER',nome:'Tessitura Meridiana',settore:'tess',hq:18,cassa:125000,stile:'Filati, tessuti e abbigliamento.',priorita:['cotone','lana','filato-c','filato-l','tessuto','abbigliamento']},
        {id:'FOR',nome:'Forgia Mobilità',settore:'mac',hq:9,cassa:190000,stile:'Meccanica, officine e trasporto.',priorita:['ingranaggi','telaio','motore','strumenti','bici']},
        {id:'VIT',nome:'Vitaria Laboratori',settore:'salute',hq:18,cassa:155000,stile:'Officinali e prodotti diagnostici.',priorita:['erbe','estratti','farmaci','garze','kit-diag']},
        {id:'POL',nome:'Polis Chimica',settore:'chim',hq:15,cassa:150000,stile:'Forniture ai settori plastica e tessile.',priorita:['petrolio','resina','solvente','vernice','gomma-tec']},
        {id:'CAR',nome:'Cartiera del Porto',settore:'imball',hq:14,cassa:125000,stile:'Carta, scatole e imballaggi industriali.',priorita:['legname','polpa','carta','cartone','cartotecnica']}
    ];
    const banche = [
        {id:'valle',nome:'Banca della Valle',spread:.027,leva:1.65,capitale:19000,mesi:[12,24,36],soglia:0,deposito:.012,profilo:'Credito locale, criteri accessibili e importi contenuti.'},
        {id:'porto',nome:'Credito Portuale',spread:.019,leva:2.10,capitale:15000,mesi:[12,24,36,48,60],soglia:1,deposito:.017,profilo:'Finanziamenti lunghi per imprese con risultati documentati.'},
        {id:'industria',nome:'Istituto Industriale',spread:.021,leva:2.55,capitale:12500,mesi:[24,36,48,60],soglia:2,deposito:.021,profilo:'Credito a lungo termine e maggiore capacità per imprese solide.'}
    ];
    const eventi = [
        {nome:'Economia stabile',domanda:1,energia:1,tasso:0,nota:'Gli ordini seguono il ciclo stagionale.'},
        {nome:'Fiera delle comunità',domanda:1.05,energia:1,tasso:0,settore:'agro',nota:'Ristorazione e dettaglio alimentare ordinano più merce.'},
        {nome:'Stretta energetica',domanda:.97,energia:1.25,tasso:.006,settore:'energia',nota:'Aumentano il costo dei trasporti e i tassi sui prestiti variabili.'},
        {nome:'Frenata dei consumi',domanda:.86,energia:.96,tasso:-.006,nota:'Le famiglie rinviano gli acquisti. Le scorte tendono ad accumularsi.'},
        {nome:'Cantieri regionali',domanda:1.06,energia:1.07,tasso:.003,settore:'edif',nota:'Più richieste di prefabbricati, cemento e forniture per l’edilizia.'},
        {nome:'Siccità agricola',domanda:1.02,energia:1.07,tasso:.003,settore:'agro',nota:'Calano i raccolti e gli importatori aumentano i prezzi degli alimenti.'},
        {nome:'Piano di automazione',domanda:1.07,energia:1,tasso:.002,settore:'mac',nota:'Le imprese accelerano gli investimenti in meccanica e robotica.'},
        {nome:'Innovazione digitale',domanda:1.04,energia:1.05,tasso:.001,settore:'elet',nota:'Crescono gli ordini di chip, centraline e apparecchiature.'},
        {nome:'Riapertura delle rotte',domanda:1.02,energia:.88,tasso:-.002,nota:'I noli scendono e i grossisti ricostituiscono le scorte.'}
    ];

    return {prodotti,indice,settori,citta,regioni,strade,distanze,rotte,rinnovabili,imprese,banche,eventi};
})();
