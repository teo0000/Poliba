# ============================================================
# Dockerfile — Backend FastAPI
#
# Multi-stage non necessario per un progetto didattico,
# ma usiamo una build pulita con dipendenze fissate.
# ============================================================

FROM python:3.12-slim

# Imposta la directory di lavoro dentro il container
WORKDIR /app

# 1. Copia prima solo requirements.txt per sfruttare la cache Docker:
#    se non cambia, lo strato pip install non viene rieseguito.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 2. Copia tutto il resto del codice sorgente
COPY . .

# Espone la porta su cui Uvicorn ascolterà
EXPOSE 8000

# Avvia FastAPI con Uvicorn.
# --host 0.0.0.0 è necessario per essere raggiungibile dall'esterno del container.
# --reload attiva il hot-reload (utile in sviluppo; rimuovere in produzione).
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
