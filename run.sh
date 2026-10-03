
#!/usr/bin/env bash
set -e  

cd "$(dirname "$0")"

if [ ! -d "venv" ]; then
  echo "Creating virtual environment..."
  python3 -m venv venv
fi

echo "Activating virtual environment..."
source venv/bin/activate

echo "Installing dependencies..."
pip install --upgrade pip -q
pip install -r requirements.txt

echo "====================="

echo "Starting server on http://localhost:8000 ..."
python src/main.py