# ManoLab

ManoLab e' un piccolo atelier didattico per disegnare con la mano usando webcam, p5.js e ml5.js.

## Obiettivo

Il progetto privilegia poche funzioni precise:

- disegno con la punta dell'indice
- gomma, colore e spessore tratto
- salvataggio PNG locale
- prompt creativi per attivita' guidate
- nessun account e nessun invio di immagini a server applicativi

## Sviluppo

```bash
npm install
npm run dev
```

La webcam richiede un browser moderno e un contesto sicuro. `localhost` e' accettato dai browser.

## Struttura sorgente

- `src/app`: orchestrazione UI, stato e lifecycle p5
- `src/drawing`: rendering video, overlay canvas e tratti
- `src/tracking`: integrazione ml5 e normalizzazione punti mano
- `src/shared`: tipi condivisi e dichiarazioni vendor
- `src/styles`: CSS applicativo

## Privacy

Il flusso webcam viene usato nel browser per stimare la posizione della mano. ManoLab non implementa upload, account o salvataggi remoti.

## Note didattiche

L'interfaccia e' pensata per una sessione condivisa in classe, laboratorio o workshop: un insegnante puo' proporre un prompt, lasciare sperimentare il gesto e salvare il risultato come immagine.

## Uso consigliato

Per ottenere tratti stabili:

- usa una stanza ben illuminata
- mostra chiaramente l'indice alla webcam
- attendi lo stato "Indice agganciato"
- inizia con movimenti lenti e ampi
