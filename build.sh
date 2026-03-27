#!/usr/bin/env bash
# Build script for Render
pip install -r requirements.txt
python -c "from app import app, db, init_db; init_db()"
