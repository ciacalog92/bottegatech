#!/bin/bash
# BottegaTech Diagnosi: doppio clic per avviare. La prima volta prepara tutto da solo.
cd "$(dirname "$0")" || exit 1
APP="$HOME/Library/Application Support/BottegaTech Diagnosi"
clear
echo "BottegaTech Diagnosi"
echo "---------------"

if ! /usr/bin/python3 -c 'import sys; sys.exit(0 if sys.version_info >= (3, 9) else 1)' >/dev/null 2>&1; then
  echo ""
  echo "Serve Python 3, che Apple installa con gli \"Strumenti da riga di comando\"."
  echo "Si apre la finestra di installazione: premi Installa e attendi la fine."
  xcode-select --install >/dev/null 2>&1
  echo ""
  echo "Al termine riapri \"Avvia BottegaTech Diagnosi\". Premi un tasto per chiudere."
  read -r -n 1
  exit 1
fi

mkdir -p "$APP"
if [ ! -x "$APP/venv/bin/python" ]; then
  echo "Prima installazione: preparo il programma (1-2 minuti)..."
  /usr/bin/python3 -m venv "$APP/venv" || { echo "Errore nella preparazione."; read -r -n 1; exit 1; }
fi
if ! cmp -s requirements.txt "$APP/requirements.txt"; then
  echo "Installo i componenti per leggere iPhone e iPad..."
  "$APP/venv/bin/python" -m pip install --quiet --upgrade pip
  if "$APP/venv/bin/python" -m pip install --quiet -r requirements.txt; then
    cp requirements.txt "$APP/requirements.txt"
  else
    echo ""
    echo "Installazione non riuscita: controlla la connessione a internet e riapri il programma."
    read -r -n 1
    exit 1
  fi
fi

exec "$APP/venv/bin/python" bottegatech_diagnosi.py "$@"
