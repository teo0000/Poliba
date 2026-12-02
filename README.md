# Poliba
Project, for teacher Mongiello of the software partner architeture


Proposal 4 – Pattern Arena: Real-Time Multiplayer Serious Game
Objective: Let teams of students compete in real time on recognising and applying design patterns, 
with fair and replayable matches. Each round presents a design problem or a code fragment, and at the 
end of the match every move can be reviewed step by step for debriefing in class.
Architecture:
• CQRS and Event Sourcing: every player action is stored as an event, so the match state can be 
rebuilt, audited and replayed.
• Real-Time Communication: live scoreboards and game state pushed to clients via WebSocket.

## Database Supabase

Il backend usa direttamente PostgreSQL tramite `psycopg`: non serve installare l'SDK
Supabase e il frontend non deve mai ricevere la stringa di connessione o la password
del database.

1. Crea un progetto Supabase e copia la **connection string PostgreSQL** da
   **Connect** nella dashboard. Usa la stringa adatta al tuo ambiente di rete
   (se Docker non raggiunge l'endpoint diretto, scegli il Session pooler). Verifica
   che la stringa richieda TLS, ad esempio con `sslmode=require`.
2. Copia `.env.example` in `.env` nella root del progetto e sostituisci il valore
   di `DATABASE_URL` con la stringa copiata. Codifica in URL eventuali caratteri
   speciali presenti nella password.
3. Nel Supabase **SQL Editor**, esegui `Database/init.sql` una sola volta sul
   database vuoto: crea tabelle, indici, viste e inserisce le sfide iniziali.
   Gli inserimenti delle sfide non sono idempotenti.
4. Avvia l'applicazione con `docker compose up --build`.

Il file `.env` è ignorato da Git. Non inserire mai le credenziali reali in
`.env.example`, nel codice o nelle variabili `VITE_*` del frontend.
