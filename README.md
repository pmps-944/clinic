# Clinic Billing Management System

A premium, glassmorphic web application for clinic management and patient appointment booking.

## Features
- **Patient Portal**: Book appointments with specialists (Pulmonologist, Neurologist, etc.).
- **OP Number Generation**: Instant, unique outpatient numbers.
- **Admin Dashboard**: Track appointments, view patient data, and monitor clinic stats.
- **Modern UI**: Fully responsive, dark-themed glassmorphism design.

## Prerequisites
- Python 3.8+
- SQLite (Built-in with Python)

## Installation

1. **Clone/Navigate** to the project directory:
   ```bash
   cd "/Users/akshayrv/Documents/GPT Games/AntiGravity"
   ```

2. **Install Dependencies**:
   ```bash
   pip install Flask Flask-SQLAlchemy
   ```

## Running the Application

1. **Start the Server**:
   ```bash
   python3 app.py
   ```
   *Note: This will also initialize the database with seed data on the first run.*

2. **Access the App**:
   - **Patient Booking**: [http://localhost:5000](http://localhost:5000)
   - **Admin Portal**: [http://localhost:5000/admin](http://localhost:5000/admin)

## Project Structure
- `app.py`: Main Flask application and database models.
- `templates/`: HTML files (`index.html`, `admin.html`).
- `static/`: CSS and JavaScript files.
- `instance/clinic.db`: SQLite database file.
